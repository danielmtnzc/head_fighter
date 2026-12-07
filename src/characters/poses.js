// Biblioteca de poses. Una pose describe el esqueleto del personaje:
//   rot      rotación de todo el cuerpo alrededor de la cadera
//   dy       desplazamiento vertical extra
//   lean     inclinación del torso (positivo = hacia delante)
//   headTilt / headX / headY   cabeza respecto al torso
//   af / ab  brazo delantero / trasero  [ángulo hombro, flexión codo]
//   lf / lb  pierna delantera / trasera [ángulo cadera, flexión rodilla]
//   asF/asB/lsF/lsB  estiramiento "de goma" de brazos y piernas
//   sx / sy  aplastar y estirar
// Ángulos: 0 = hacia abajo, positivo = hacia delante (π/2 = horizontal al frente).
// El renderer interpola suavemente de la pose actual a la pose objetivo.

const BASE = {
  rot: 0, dy: 0, lean: 0.05, headTilt: 0, headX: 0, headY: 0,
  af: [0.55, 1.55], ab: [0.15, 1.75], lf: [0.3, -0.4], lb: [-0.35, -0.1],
  asF: 1, asB: 1, lsF: 1, lsB: 1, sx: 1, sy: 1,
};

const P = (o) => ({ ...BASE, ...o });

export function makePose() {
  return { ...BASE, af: [...BASE.af], ab: [...BASE.ab], lf: [...BASE.lf], lb: [...BASE.lb] };
}

export function lerpPose(cur, tgt, k) {
  for (const key in BASE) {
    const b = tgt[key];
    if (Array.isArray(b)) {
      cur[key][0] += (b[0] - cur[key][0]) * k;
      cur[key][1] += (b[1] - cur[key][1]) * k;
    } else {
      cur[key] += (b - cur[key]) * k;
    }
  }
}

// Poses estáticas con su velocidad de transición (rate, mayor = más seco).
const STATIC = {
  jumpUp: [P({ af: [2.3, 0.5], ab: [1.5, 0.9], lf: [1.1, -1.6], lb: [0.5, -1.3], sx: 0.95, sy: 1.07 }), 18],
  jumpDown: [P({ af: [1.9, 0.3], ab: [-1.2, -0.4], lf: [0.5, -0.5], lb: [-0.25, -0.3], headTilt: 0.05 }), 14],

  punchWind: [P({ lean: -0.12, af: [-0.6, 2.2], ab: [0.6, 1.5], headTilt: 0.05 }), 40],
  punchHit: [P({ lean: 0.3, af: [1.5, 0.05], asF: 2.4, ab: [-0.5, 1.3], lf: [0.55, -0.5], lb: [-0.65, 0.1], headTilt: -0.12, headX: 2 }), 55],
  kickWind: [P({ lean: -0.18, lf: [1.0, -1.8], af: [0.3, 1.2], ab: [-0.5, 1.0] }), 34],
  kickHit: [P({ lean: -0.38, lf: [1.9, 0], lsF: 3.6, lb: [-0.1, 0], af: [0.1, 1.0], ab: [-1.0, -0.5], headTilt: 0.18 }), 50],
  recover: [P({ lean: 0.1 }), 16],
  block: [P({ lean: -0.2, headTilt: 0.12, af: [1.1, 1.9], ab: [0.9, 2.0], lf: [0.5, -0.4], lb: [-0.45, -0.2] }), 55],

  hurt: [P({ lean: -0.45, headTilt: -0.35, headX: -3, af: [1.2, 0.4], ab: [-1.0, -0.6], lf: [0.5, -0.2], lb: [0.1, -0.4] }), 45],
  hurtAir: [P({ rot: -0.55, lean: -0.3, headTilt: -0.3, af: [1.6, 0.3], ab: [-1.4, -0.4], lf: [0.9, -0.5], lb: [0.3, -0.8] }), 30],
  koAir: [P({ rot: -1.25, lean: -0.2, headTilt: -0.3, af: [2.2, 0.3], ab: [-2.0, -0.3], lf: [1.0, -0.4], lb: [0.2, -0.9] }), 22],
  koDown: [P({ rot: -Math.PI / 2, dy: -12, lean: 0, headTilt: 0.1, af: [2.6, 0.2], ab: [-2.4, -0.2], lf: [0.9, -0.5], lb: [0.3, 0.5] }), 20],
  lose: [P({ lean: 0.45, headTilt: 0.35, headY: 4, af: [0.05, 0.1], ab: [-0.1, 0.15], lf: [0.2, -0.5], lb: [-0.2, -0.2] }), 6],

  // --- poses de ataques especiales
  castWind: [P({ lean: -0.28, af: [-1.0, 1.9], ab: [-0.8, 1.6], lf: [0.5, -0.7], lb: [-0.5, -0.2], headTilt: 0.1 }), 26],
  castThrow: [P({ lean: 0.34, af: [1.55, 0], ab: [1.4, 0.1], asF: 1.7, asB: 1.6, lf: [0.7, -0.6], lb: [-0.7, 0.1], headTilt: -0.15 }), 55],
  dashCharge: [P({ lean: 0.4, lf: [0.9, -1.4], lb: [-0.3, -0.9], af: [-0.8, 2.0], ab: [-1.0, 1.8], headTilt: -0.25 }), 26],
  dashGo: [P({ lean: 0.95, af: [1.5, 0], asF: 1.9, ab: [-1.3, -0.2], lf: [-0.5, -0.4], lb: [-1.1, -0.2], headTilt: -0.6, headX: 4 }), 50],
  slamUp: [P({ lean: -0.1, af: [2.9, 0.2], ab: [2.7, 0.2], asF: 1.3, asB: 1.3, lf: [1.0, -1.5], lb: [0.4, -1.2], headTilt: -0.15 }), 26],
  slamDown: [P({ lean: 0.55, af: [0.8, 0.2], ab: [0.6, 0.2], asF: 1.5, asB: 1.5, lf: [1.0, -1.8], lb: [-0.2, -1.2], headTilt: -0.3, sx: 1.12, sy: 0.9 }), 60],
  flurryA: [P({ lean: 0.28, af: [1.5, 0.05], asF: 2.3, ab: [-0.6, 2.1], lf: [0.5, -0.5], lb: [-0.6, 0.1], headTilt: -0.1 }), 70],
  flurryB: [P({ lean: 0.2, ab: [1.45, 0.05], asB: 2.4, af: [-0.6, 2.2], lf: [0.5, -0.5], lb: [-0.6, 0.1], headTilt: -0.05 }), 70],
  headbutt: [P({ lean: 0.75, headX: 16, headY: 4, headTilt: -0.1, af: [-0.9, 0.3], ab: [-1.1, 0.2], lf: [0.7, -0.7], lb: [-0.8, 0] }), 60],
  transform: [P({ lean: 0.25, headY: 5, af: [0.9, 1.9], ab: [0.6, 2.0], lf: [0.6, -0.9], lb: [-0.4, -0.7], sx: 1.06, sy: 0.92 }), 24],
  kneeWind: [P({ lean: -0.15, lf: [1.75, -2.2], lsF: 2, lb: [-0.15, -0.15], af: [0.9, 1.6], ab: [-0.6, 1.2], headTilt: 0.1 }), 26],
  kneeFly: [P({ dy: -24, lean: -0.22, lf: [1.75, -2.3], lsF: 3.1, lb: [-0.7, -0.7], af: [-0.7, 0.6], ab: [-1.2, 0.2], headTilt: -0.05 }), 50],
  sickWind: [P({ lean: -0.2, headTilt: -0.15, headY: 3, af: [0.5, 1.9], ab: [0.4, 1.9], lf: [0.5, -0.8], lb: [-0.4, -0.5], sx: 1.05, sy: 0.95 }), 18],
  sickGo: [P({ lean: 0.4, headTilt: 0.05, headX: 6, af: [-0.7, 0.4], ab: [-0.9, 0.3], lf: [0.6, -0.5], lb: [-0.6, 0.05] }), 40],
  smokeDrag: [P({ lean: -0.08, headTilt: -0.12, af: [1.84, 1.6], ab: [0.1, 1.6], lf: [0.35, -0.4], lb: [-0.4, -0.1], sx: 0.97, sy: 1.04 }), 16],
  smokeBlow: [P({ lean: 0.3, headTilt: 0.08, headX: 5, af: [0.75, 1.15], ab: [-0.5, 1.3], lf: [0.6, -0.5], lb: [-0.6, 0.05] }), 30],
  callWind: [P({ lean: -0.18, headTilt: -0.12, af: [1.9, 1.5], asF: 1.7, ab: [-0.5, 1.0], lf: [0.4, -0.4], lb: [-0.4, -0.1] }), 26],
  callGo: [P({ lean: 0.22, af: [1.6, 0], asF: 2, ab: [-0.7, 1.6], lf: [0.6, -0.5], lb: [-0.6, 0.05], headTilt: -0.05 }), 40],
  itemWind: [P({ lean: -0.15, af: [2.15, 0.45], ab: [0.9, 0.6], asF: 2.7, lf: [0.6, -0.6], lb: [-0.5, -0.2], headTilt: 0.05 }), 22],
  gunDraw: [P({ lean: -0.2, af: [2.5, 0.2], ab: [0.8, 1.2], asF: 1.2, lf: [0.5, -0.5], lb: [-0.4, -0.1], headTilt: -0.08 }), 30],
  gunAim: [P({ lean: 0.04, af: [1.55, 0.02], ab: [0.9, 0.9], asF: 1.4, lf: [0.6, -0.5], lb: [-0.6, 0.05], headTilt: 0.12 }), 30],
  gunRecoil: [P({ lean: -0.3, af: [1.9, 0.1], ab: [0.7, 1.1], asF: 1.25, lf: [0.7, -0.5], lb: [-0.7, 0.1], headTilt: -0.15 }), 60],
  // rótula voladora: se agarra la rodilla, la planta a la pata coja y chuta
  kneeGrab: [P({ lean: 0.62, headTilt: -0.15, headY: 4, af: [0.55, 0.25], asF: 1.7, ab: [0.35, 0.5], asB: 1.5, lf: [0.95, -1.35], lb: [-0.2, -0.35], sx: 1.04, sy: 0.96 }), 28],
  kneeHop: [P({ lean: -0.05, af: [1.5, 0.3], asF: 1.5, ab: [-1.7, -0.3], asB: 1.5, lf: [0.65, -1.9], lb: [-0.05, -0.05], headTilt: 0.08 }), 24],
  kneeShotWind: [P({ lean: 0.12, lf: [-1.0, -1.3], lsF: 1.5, lb: [0.1, -0.2], af: [1.7, 0.3], asF: 1.6, ab: [-1.3, -0.3], headTilt: 0.05 }), 30],
  kneeShot: [P({ lean: -0.34, lf: [1.55, -0.05], lsF: 3, lb: [-0.2, 0], af: [-0.8, 0.5], ab: [1.5, 0.3], asB: 1.5, headTilt: 0.14 }), 55],
  // sentado, con el puño en alto (encima de un montón)
  sit: [P({ lean: -0.1, headTilt: -0.08, lf: [1.5, -1.35], lb: [1.2, -1.15], af: [2.55, 0.35], asF: 2.4, ab: [-0.55, 0.5] }), 22],
  // pierna arrancada (remate penalty): la tira, salta a la pata coja y chuta con la que le queda
  legGrab: [P({ lean: 0.5, headTilt: -0.1, af: [0.5, 0.3], ab: [0.9, 0.4], lf: [0.5, -0.6], lb: [-0.8, 0.3] }), 28],
  legHop: [P({ lean: 0, af: [1.7, 0.4], asF: 1.4, ab: [-1.5, -0.3], lf: [0.1, -0.2], lb: [-0.1, -0.1] }), 24],
  legWind: [P({ lean: -0.2, dy: 4, lf: [-0.9, -1.4], lsF: 1.3, af: [1.4, 0.3], ab: [-1.3, -0.4], headTilt: 0.1 }), 30],
  legKick: [P({ lean: -0.38, dy: -18, lf: [1.7, -0.05], lsF: 2.4, af: [-0.7, 0.5], ab: [1.4, 0.3], headTilt: 0.14 }), 55],
  // saludo militar: la mano a la frente
  salute: [P({ lean: -0.1, headTilt: -0.06, af: [2.2, 0.75], asF: 2.8, ab: [-0.15, 0.2], lf: [0.12, -0.05], lb: [-0.12, 0] }), 30],
  uppercut: [P({ lean: -0.2, dy: -8, af: [2.75, 0.15], asF: 2.2, ab: [-0.7, 1.0], lf: [0.2, -0.1], lb: [-0.3, 0.2], headTilt: -0.2, sy: 1.1, sx: 0.94 }), 60],
};

/** Devuelve [poseObjetivo, rate] para el estado actual del luchador. */
export function targetPose(f) {
  const name = f.animName();
  const t = f.animT;
  switch (name) {
    case 'idle': {
      const b = Math.sin(t * 5);
      return [P({ dy: b * 1.2, headY: Math.sin(t * 5 + 1) * 0.9, af: [0.55 + b * 0.05, 1.55], ab: [0.15 - b * 0.05, 1.75] }), 16];
    }
    case 'intro': {
      // saltitos de calentamiento
      const b = Math.abs(Math.sin(t * 7));
      return [P({ dy: -b * 9, af: [0.7, 1.7 + b * 0.3], ab: [0.3, 1.9 - b * 0.3], lf: [0.25, -0.3 - b * 0.3], lb: [-0.3, -0.1 - b * 0.3] }), 20];
    }
    case 'walk': {
      const s = Math.sin(f.walkPhase);
      const c = Math.cos(f.walkPhase);
      const fwd = Math.sign(f.vx) === f.facing ? 1 : -1;
      return [
        P({
          dy: -Math.abs(c) * 2.5,
          lean: fwd > 0 ? 0.16 : -0.05,
          headY: Math.abs(s) * 1.2,
          lf: [s * 0.8, -0.3 - Math.max(0, c) * 0.7],
          lb: [-s * 0.8, -0.3 - Math.max(0, -c) * 0.7],
          af: [0.55 - s * 0.2, 1.55],
          ab: [0.15 + s * 0.2, 1.75],
        }),
        22,
      ];
    }
    case 'headRun': {
      // carrera con la cabeza por delante
      const s = Math.sin(f.walkPhase);
      const c = Math.cos(f.walkPhase);
      return [
        P({
          dy: -Math.abs(c) * 5, lean: 0.5, headX: 7, headTilt: -0.05,
          lf: [s * 1.2, -0.4 - Math.max(0, c) * 1.1], lb: [-s * 1.2, -0.4 - Math.max(0, -c) * 1.1],
          af: [-s * 1.2, 1.3], ab: [s * 1.2, 1.3],
        }),
        40,
      ];
    }
    case 'pale': {
      // blancazo: encogido, piernas flojas y balanceándose sin fuerzas
      const sw = Math.sin(t * 2.6);
      const k = Math.abs(Math.sin(t * 1.3));
      return [
        P({
          rot: sw * 0.07, lean: 0.32 + k * 0.08, headTilt: 0.28 - sw * 0.12, headY: 3,
          af: [0.08 + sw * 0.1, 0.25], ab: [-0.12 + sw * 0.1, 0.25],
          lf: [0.55, -0.95 - k * 0.25], lb: [-0.15, -0.85 - k * 0.25], sx: 1.03, sy: 0.93,
        }),
        6,
      ];
    }
    case 'burpee': {
      // un burpee cada 0,75 s: cuclillas, plancha, cuclillas y salto
      const squat = P({ dy: 12, lean: 0.55, headTilt: -0.2, af: [0.7, 0.1], ab: [0.5, 0.1], lf: [1.4, -2.3], lb: [0.7, -1.9], sy: 0.9, sx: 1.08 });
      const plank = P({ rot: 1.35, dy: -2, lean: 0, headTilt: -0.9, af: [1.45, 0], ab: [1.3, 0], lf: [0.05, 0], lb: [-0.15, 0] });
      const hop = P({ dy: -20, lean: 0, af: [2.8, 0.1], ab: [-2.8, -0.1], lf: [0.25, -0.2], lb: [-0.25, -0.2], sy: 1.08, sx: 0.95 });
      return [[squat, plank, squat, hop][Math.floor((t % 0.75) / 0.1875)], 28];
    }
    case 'win': {
      const b = Math.abs(Math.sin(t * 6.5));
      const w = Math.sin(t * 13) * 0.2;
      return [
        P({ dy: -b * 22, lean: 0, headTilt: Math.sin(t * 6.5) * 0.12, af: [2.05 + w, 0.15], ab: [-2.05 + w, -0.15], asF: 2.6, asB: 2.6, lf: [0.3, -0.2 - b * 0.9], lb: [-0.3, -0.1 - b * 0.9], sy: 1 + b * 0.05 }),
        22,
      ];
    }
    default: {
      const still = STATIC[name] || [BASE, 16];
      // puñetazo andando: el golpe del torso y los brazos, las piernas dando pasos (la patada no)
      if (!f.stepping || !(name === 'punchWind' || name === 'punchHit' || name === 'recover')) return still;
      const s = Math.sin(f.walkPhase);
      const c = Math.cos(f.walkPhase);
      return [{ ...still[0], lf: [s * 0.8, -0.3 - Math.max(0, c) * 0.7], lb: [-s * 0.8, -0.3 - Math.max(0, -c) * 0.7] }, still[1]];
    }
  }
}
