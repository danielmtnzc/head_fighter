// Efectos de sonido sintetizados con WebAudio (sin archivos).
// Cadena: cada sonido → (paneo) → bus seco / bus saturado + envío a reverb → compresor → altavoz.
// La aleatoriedad de aquí (Math.random) solo afecta al sonido, nunca a la simulación.
let ac = null;
let master = null; // entrada común antes del compresor
let crunch = null; // bus con saturación suave para golpes
let reverb = null; // envío a una sala corta
let muted = false;

export function initAudio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();

  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 8;
  comp.ratio.value = 5;
  comp.attack.value = 0.002;
  comp.release.value = 0.12;
  const out = ac.createGain();
  out.gain.value = 0.9;
  comp.connect(out).connect(ac.destination);

  master = ac.createGain();
  master.gain.value = 0.55;
  master.connect(comp);

  crunch = ac.createWaveShaper();
  crunch.curve = curvaSaturacion(2.2);
  crunch.oversample = '2x';
  const crunchOut = ac.createGain();
  crunchOut.gain.value = 0.8;
  crunch.connect(crunchOut).connect(master);

  reverb = ac.createConvolver();
  reverb.buffer = impulsoSala(0.9, 2.6);
  const wet = ac.createGain();
  wet.gain.value = 0.5;
  reverb.connect(wet).connect(master);
}

function curvaSaturacion(k) {
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}

// Respuesta de una sala pequeña: ruido estéreo que se apaga
function impulsoSala(seg, caida) {
  const len = Math.floor(ac.sampleRate * seg);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, caida);
  }
  return buf;
}

/** Con la app en segundo plano no debe sonar nada. */
export function suspendAudio(hidden) {
  if (ac) hidden ? ac.suspend() : ac.resume();
}

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}

// Conecta la fuente al bus que toque, con paneo y envío a reverb
function salida(node, t, { pan = 0, rev = 0.12, sat = false }) {
  let n = node;
  if (pan && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), t);
    n = n.connect(p);
  }
  n.connect(sat ? crunch : master);
  if (rev > 0) {
    const s = ac.createGain();
    s.gain.value = rev;
    n.connect(s).connect(reverb);
  }
}

// attack: segundos que tarda en subir el volumen (0 = de golpe)
// fdur: segundos que tarda el tono en llegar a f2 (por defecto, todo el sonido)
// lp: filtro paso bajo opcional (Hz) para suavizar ondas ásperas
export function tone({ type = 'square', f = 440, f2 = null, dur = 0.1, vol = 0.2, delay = 0, attack = 0, fdur = null, lp = 0, pan = 0, rev, sat = false }) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + Math.min(fdur ?? dur, dur));
  envelope(g.gain, t, vol, dur, attack);
  let n = o;
  if (lp) {
    const fl = ac.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = lp;
    n = n.connect(fl);
  }
  n.connect(g);
  salida(g, t, { pan, rev, sat });
  o.start(t);
  o.stop(t + dur + 0.02);
}

function envelope(gain, t, vol, dur, attack) {
  if (attack > 0) {
    gain.setValueAtTime(0.001, t);
    gain.linearRampToValueAtTime(vol, t + Math.min(attack, dur * 0.9));
  } else gain.setValueAtTime(vol, t);
  gain.exponentialRampToValueAtTime(0.001, t + dur);
}

let noiseBuf = null;
// f2: el filtro barre de freq a f2 (silbidos, barridos, explosiones que se apagan)
export function noise({ dur = 0.1, vol = 0.3, freq = 1200, f2 = null, delay = 0, q = 0.8, type = 'lowpass', loop = false, attack = 0, pan = 0, rev, sat = false }) {
  if (!ac || muted) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true; // el búfer dura medio segundo y se empieza en un punto al azar
  void loop; // se mantiene por compatibilidad
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(freq, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  fl.Q.value = q;
  const g = ac.createGain();
  envelope(g.gain, t, vol, dur, attack);
  src.connect(fl).connect(g);
  salida(g, t, { pan, rev, sat });
  // empieza en un punto distinto del búfer para que no suene siempre igual
  src.start(t, Math.random() * 0.2);
  src.stop(t + dur + 0.02);
}

// pequeña variación de tono para que los sonidos repetidos no cansen
const v = (x, amt = 0.06) => x * (1 + (Math.random() * 2 - 1) * amt);

/** Paneo a partir de la x del escenario (-520..520). */
export function panX(x) {
  return Math.max(-0.6, Math.min(0.6, (x / 520) * 0.6));
}

export const sfx = {
  swing(pan = 0) {
    // silbido de aire que barre hacia agudos
    noise({ type: 'bandpass', freq: v(700), f2: v(3400), q: 1.4, dur: 0.13, vol: 0.22, attack: 0.04, pan, rev: 0.04 });
  },
  hit(power = 1, pan = 0) {
    const p = Math.max(1, Math.min(3, power));
    // chasquido inicial
    noise({ type: 'highpass', freq: 3500, dur: 0.025, vol: 0.32, pan, rev: 0 });
    // crujido carnoso, saturado
    noise({ type: 'bandpass', freq: v(1700 - p * 350), q: 1.1, dur: 0.07 + p * 0.03, vol: 0.45 + p * 0.1, pan, sat: true, rev: 0.06 });
    // cuerpo: bombo que cae rápido
    tone({ type: 'sine', f: v(170 - p * 20), f2: 42, fdur: 0.07, dur: 0.13 + p * 0.05, vol: 0.55 + p * 0.08, pan, sat: true, rev: 0.05 });
    if (p >= 2) tone({ type: 'triangle', f: v(95), f2: 35, fdur: 0.12, dur: 0.22, vol: 0.3, pan, rev: 0.1 });
    if (p >= 3) {
      noise({ freq: 900, f2: 120, dur: 0.45, vol: 0.35, pan, rev: 0.3, sat: true });
      tone({ type: 'sine', f: 60, f2: 28, dur: 0.5, vol: 0.45, rev: 0.2 });
    }
  },
  block(pan = 0) {
    // parada: golpe seco con algo de resonancia, menos grave que un impacto
    noise({ type: 'highpass', freq: 2600, dur: 0.04, vol: 0.3, pan, rev: 0.05 });
    tone({ type: 'triangle', f: v(820), f2: 640, dur: 0.09, vol: 0.18, pan, rev: 0.12 });
    tone({ type: 'sine', f: v(220), f2: 90, fdur: 0.05, dur: 0.08, vol: 0.3, pan, rev: 0 });
  },
  jump(pan = 0) {
    tone({ type: 'triangle', f: v(260), f2: 560, dur: 0.11, vol: 0.14, lp: 2500, pan, rev: 0.03 });
    noise({ type: 'bandpass', freq: 600, f2: 1800, q: 1, dur: 0.1, vol: 0.08, pan, rev: 0 });
  },
  land(pan = 0) {
    tone({ type: 'sine', f: v(120), f2: 48, fdur: 0.06, dur: 0.1, vol: 0.32, pan, rev: 0 });
    noise({ freq: 450, dur: 0.08, vol: 0.18, pan, rev: 0.03 });
  },
  special() {
    // subida de energía: diente de sierra filtrado + ruido que sube + golpe final
    tone({ type: 'sawtooth', f: 160, f2: 900, dur: 0.34, vol: 0.16, lp: 3000, rev: 0.25 });
    tone({ type: 'sawtooth', f: 163, f2: 912, dur: 0.34, vol: 0.12, lp: 3000, rev: 0.25 });
    noise({ type: 'bandpass', freq: 400, f2: 5000, q: 2, dur: 0.32, vol: 0.22, attack: 0.25, rev: 0.2 });
    tone({ type: 'sine', f: 140, f2: 40, fdur: 0.1, dur: 0.3, vol: 0.45, delay: 0.3, sat: true, rev: 0.25 });
  },
  boom(pan = 0) {
    noise({ freq: v(1600), f2: 90, dur: 0.6, vol: 0.6, pan, sat: true, rev: 0.3 });
    noise({ type: 'highpass', freq: 3000, dur: 0.04, vol: 0.3, pan, rev: 0 });
    tone({ type: 'sine', f: v(110), f2: 26, fdur: 0.25, dur: 0.6, vol: 0.6, sat: true, rev: 0.15 });
  },
  shoot(pan = 0) {
    noise({ type: 'bandpass', freq: v(2400), f2: 500, q: 1.2, dur: 0.22, vol: 0.32, pan, rev: 0.12 });
    tone({ type: 'sawtooth', f: v(560), f2: 130, dur: 0.22, vol: 0.12, lp: 2200, pan, rev: 0.1 });
  },
  whistle() {
    // silbato con vibrato: dos tonos casi iguales que baten
    tone({ type: 'sine', f: 1500, f2: 2500, dur: 0.16, vol: 0.18, rev: 0.15 });
    tone({ type: 'sine', f: 1530, f2: 2540, dur: 0.16, vol: 0.1, rev: 0.15 });
    tone({ type: 'sine', f: 2500, f2: 1300, dur: 0.24, vol: 0.18, delay: 0.17, rev: 0.15 });
    tone({ type: 'sine', f: 2540, f2: 1330, dur: 0.24, vol: 0.1, delay: 0.17, rev: 0.15 });
    noise({ type: 'bandpass', freq: 2200, q: 3, dur: 0.4, vol: 0.05, rev: 0 });
  },
  glass() {
    noise({ type: 'highpass', freq: 5000, dur: 0.3, vol: 0.32, rev: 0.25 });
    [2100, 2900, 3700, 4600].forEach((f, i) =>
      tone({ type: 'triangle', f: v(f), f2: f * 0.85, dur: 0.14 + i * 0.02, vol: 0.1, delay: i * 0.035 + Math.random() * 0.02, rev: 0.3, pan: (Math.random() - 0.5) * 0.6 })
    );
  },
  splash() {
    noise({ type: 'bandpass', freq: v(500), f2: 2200, q: 2, dur: 0.18, vol: 0.35, rev: 0.15 });
    noise({ freq: 1400, f2: 300, dur: 0.5, vol: 0.3, delay: 0.08, rev: 0.25 });
    for (let i = 0; i < 4; i++) tone({ type: 'sine', f: v(600 + i * 250, 0.2), f2: 1500, dur: 0.05, vol: 0.06, delay: 0.12 + Math.random() * 0.25, rev: 0.2 });
  },
  inhale() {
    // calada: chisporroteo suave de la brasa
    noise({ type: 'bandpass', freq: 3800, q: 2, dur: 0.5, vol: 0.12, attack: 0.15, rev: 0.05 });
    for (let i = 0; i < 6; i++) noise({ type: 'highpass', freq: 5000, dur: 0.012, vol: 0.12, delay: Math.random() * 0.45, rev: 0 });
  },
  exhale() {
    // soplido largo de humo
    noise({ type: 'bandpass', freq: 1200, f2: 500, q: 0.7, dur: 0.75, vol: 0.32, attack: 0.08, rev: 0.15 });
    tone({ type: 'sine', f: 140, f2: 90, dur: 0.5, vol: 0.06 });
  },
  shotgun(pan = 0) {
    noise({ type: 'highpass', freq: 4000, dur: 0.04, vol: 0.5, pan, rev: 0 });
    noise({ freq: v(2200), f2: 200, dur: 0.4, vol: 0.55, pan, sat: true, rev: 0.35 });
    tone({ type: 'sine', f: v(300), f2: 45, fdur: 0.08, dur: 0.2, vol: 0.55, pan, sat: true, rev: 0.1 });
  },
  ko() {
    // golpe enorme, cola larga y campana grave
    sfx.hit(3);
    tone({ type: 'sawtooth', f: 440, f2: 55, dur: 1, vol: 0.14, lp: 1800, rev: 0.4 });
    tone({ type: 'triangle', f: 220, f2: 200, dur: 1.4, vol: 0.18, delay: 0.05, rev: 0.5 });
    noise({ freq: 700, f2: 100, dur: 0.9, vol: 0.3, rev: 0.4 });
  },
  beep() {
    tone({ type: 'square', f: 520, dur: 0.14, vol: 0.12, lp: 2400, rev: 0.12 });
    tone({ type: 'sine', f: 1040, dur: 0.1, vol: 0.06, rev: 0.12 });
  },
  go() {
    tone({ type: 'square', f: 780, dur: 0.1, vol: 0.13, lp: 3000, rev: 0.15 });
    tone({ type: 'square', f: 1040, dur: 0.4, vol: 0.13, delay: 0.1, lp: 3200, rev: 0.25 });
    tone({ type: 'sawtooth', f: 523, dur: 0.4, vol: 0.06, delay: 0.1, lp: 2000, rev: 0.25 });
    noise({ type: 'bandpass', freq: 800, f2: 4000, q: 1.5, dur: 0.25, vol: 0.12, delay: 0.1, rev: 0.2 });
  },
  // un diente de la ruleta del rival
  tick() {
    tone({ type: 'square', f: v(1100, 0.03), dur: 0.025, vol: 0.04, lp: 4000, rev: 0 });
  },
  // aparece el rival
  reveal() {
    noise({ type: 'bandpass', freq: 600, f2: 5000, q: 1.5, dur: 0.3, vol: 0.25, rev: 0.2 });
    tone({ type: 'sawtooth', f: 220, f2: 880, dur: 0.28, vol: 0.12, lp: 3000, rev: 0.2 });
    tone({ type: 'sine', f: 120, f2: 40, fdur: 0.1, dur: 0.3, vol: 0.4, delay: 0.26, sat: true, rev: 0.2 });
  },
  select() {
    // clic de botón: corto y suave
    tone({ type: 'sine', f: v(1250, 0.03), f2: 900, dur: 0.05, vol: 0.14, rev: 0 });
    tone({ type: 'triangle', f: v(2500, 0.03), dur: 0.02, vol: 0.05, rev: 0 });
  },
  coin() {
    tone({ type: 'square', f: 1320, dur: 0.07, vol: 0.06, lp: 5000, rev: 0.15 });
    tone({ type: 'triangle', f: 1320, dur: 0.07, vol: 0.1, rev: 0.15 });
    tone({ type: 'square', f: 1980, dur: 0.22, vol: 0.06, delay: 0.07, lp: 5000, rev: 0.2 });
    tone({ type: 'triangle', f: 1980, dur: 0.25, vol: 0.1, delay: 0.07, rev: 0.2 });
  },
  snore() {
    noise({ type: 'bandpass', freq: 300, f2: 180, q: 4, dur: 0.6, vol: 0.14, attack: 0.2, rev: 0.05 });
  },
  bell() {
    // campana de boxeo: fundamental + parciales inarmónicos
    [0, 0.22, 0.44].forEach((d) => {
      tone({ type: 'sine', f: 1250, f2: 1230, dur: 0.6, vol: 0.18, delay: d, rev: 0.3 });
      tone({ type: 'sine', f: 3380, dur: 0.25, vol: 0.06, delay: d, rev: 0.3 });
      tone({ type: 'sine', f: 2010, dur: 0.4, vol: 0.07, delay: d, rev: 0.3 });
      noise({ type: 'highpass', freq: 6000, dur: 0.02, vol: 0.12, delay: d, rev: 0 });
    });
  },
  win() {
    // arpegio de fanfarria con acorde final
    [523, 659, 784].forEach((f, i) => {
      tone({ type: 'square', f, dur: 0.15, vol: 0.08, delay: i * 0.11, lp: 3500, rev: 0.2 });
      tone({ type: 'triangle', f: f * 2, dur: 0.15, vol: 0.06, delay: i * 0.11, rev: 0.2 });
    });
    [1046, 1318, 1568].forEach((f) => {
      tone({ type: 'square', f, dur: 0.55, vol: 0.06, delay: 0.33, lp: 4000, rev: 0.35 });
      tone({ type: 'triangle', f: f / 2, dur: 0.6, vol: 0.08, delay: 0.33, rev: 0.35 });
    });
    noise({ type: 'highpass', freq: 7000, dur: 0.5, vol: 0.06, delay: 0.33, rev: 0.3 });
  },
};
