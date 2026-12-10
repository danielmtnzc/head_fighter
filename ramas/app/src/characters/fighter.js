// Entidad luchador: estado, movimiento, ataques y animación.
// No sabe nada de un personaje concreto: todo lo lee de su configuración (cfg).
import { BASE_SPEED, BASE_JUMP, HEALTH_SCALE, approach } from '../config.js';
import { MOVES, BLOCK, CHAIN_MAX, CHAIN_SCALE, CHAIN_LINK } from '../combat/moves.js';
import { SPECIALS } from '../combat/specials/index.js';
import { SpeechBubble } from '../combat/specials/bubble.js';
import { makePose, targetPose, lerpPose } from './poses.js';
import { sfx } from '../engine/audio.js';
import { pj } from '../i18n/index.js';

const NEUTRAL = { x: 0, jump: false, punch: false, kick: false, special: false };
const BUFFER = 0.14; // segundos que se recuerda una pulsación
const DIZZY_SPEED = 0.7; // velocidad al andar mareado
const ATTACK_WALK = 0.7; // fracción de la velocidad al andar mientras se da un puñetazo o patada

const PALE_SKIN = '#e6ecd6'; // blanco verdoso del blancazo
const paleCache = new WeakMap();
/** Copia del aspecto con la piel pálida (solo visual; se guarda para no crearla cada vez). */
function paleLook(cfg) {
  let look = paleCache.get(cfg);
  if (!look) {
    const b = cfg.body;
    const head = cfg.head.art ? { ...cfg.head, art: { ...cfg.head.art, skin: PALE_SKIN } } : cfg.head;
    const body = { ...b, skin: PALE_SKIN, gloves: b.gloves === b.skin ? PALE_SKIN : b.gloves, shirt: b.shirt === b.skin ? PALE_SKIN : b.shirt };
    look = { ...cfg, head, body };
    paleCache.set(cfg, look);
  }
  return look;
}

export class Fighter {
  constructor(cfg, side = 0) {
    this.cfg = cfg;
    this.side = side; // 0 = izquierda, 1 = derecha
    this.controller = null;
    this.pose = makePose();
    this.reset();
  }

  reset() {
    this.x = this.side === 0 ? -210 : 210;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 0 ? 1 : -1;
    this.onGround = true;
    this.noGravity = false;
    this.hp = this.maxHp;
    this.energy = 40;
    this.state = 'idle'; // idle | hurt | ko | win | lose | dazed (esperando el remate)
    this.action = null; // ataque en curso
    this.hurtT = 0;
    this.invulnT = 0;
    this.dizzyT = 0; // mareado: controles invertidos y más lento
    this.paleT = 0; // blancazo: pálido, sin fuerzas y sin poder moverse
    this.burpeeT = 0; // castigado haciendo burpees: no puede moverse
    this.guarding = false; // anda hacia atrás: frena lo que venga de frente
    this.blockT = 0; // acaba de bloquear: no puede actuar
    this.flashT = 0;
    this.kneeOutT = 0; // solo dibujo: le falta la rótula
    this.legStretchT = 0; // solo dibujo: tiene la pierna delantera estirada fuera (especial rubberLeg)
    this.ridingT = 0; // solo dibujo: va montado y lo pinta su montura (especial cavalry)
    this.animT = this.side * 1.5; // desfasa la animación de los dos
    this.walkPhase = 0;
    this.stepping = false; // anda mientras ataca (para mover las piernas)
    this.intro = false;
    this.buf = { jump: 0, punch: 0, kick: 0, special: 0 };
  }

  get maxHp() {
    return this.cfg.stats.health * HEALTH_SCALE;
  }

  /** Aspecto actual: el suyo o el de una transformación en curso (a.s.form). */
  get look() {
    const base = this.action?.s?.form || this.cfg;
    return this.paleT > 0 && this.state !== 'ko' ? paleLook(base) : base;
  }

  get canAct() {
    return !this.action && this.state === 'idle' && this.blockT <= 0;
  }

  /** @param input mandos de este paso: { x, jump, punch, kick, special } */
  update(dt, world, input = NEUTRAL) {
    this.animT += dt;
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    this.kneeOutT = Math.max(0, this.kneeOutT - dt);
    this.legStretchT = Math.max(0, this.legStretchT - dt);
    this.ridingT = Math.max(0, this.ridingT - dt);
    this.dizzyT = Math.max(0, this.dizzyT - dt);
    this.paleT = Math.max(0, this.paleT - dt);
    this.burpeeT = Math.max(0, this.burpeeT - dt);
    this.blockT = Math.max(0, this.blockT - dt);

    const live = world.phase === 'fight';
    let inp = live && this.state !== 'ko' ? input : NEUTRAL;
    if (this.dizzyT > 0) inp = { ...inp, x: -inp.x * DIZZY_SPEED };
    if (this.paleT > 0 || this.burpeeT > 0) inp = NEUTRAL; // blancazo o burpees: no responde a nada
    for (const k in this.buf) this.buf[k] = inp[k] ? BUFFER : Math.max(0, this.buf[k] - dt);
    if (live) this.energy = Math.min(100, this.energy + (100 / this.cfg.special.cooldown) * dt);

    const opp = world.opponentOf(this);
    this.stepping = false;
    if (this.state === 'hurt') {
      this.hurtT -= dt;
      if (this.hurtT <= 0 && this.onGround) this.state = 'idle';
    }

    if (this.canAct) {
      if (opp && this.onGround && Math.abs(opp.x - this.x) > 6) this.facing = opp.x > this.x ? 1 : -1;
      const target = inp.x * BASE_SPEED * this.cfg.stats.speed;
      this.vx = approach(this.vx, target, (this.onGround ? 3600 : 1900) * dt);
      if (this.onGround) this.walkPhase += Math.abs(this.vx) * dt * 0.05;

      if (this.onGround && this.buf.jump > 0) {
        this.buf.jump = 0;
        this.vy = -BASE_JUMP * this.cfg.stats.jump;
        this.onGround = false;
        world.fx.dust(this.x, 0, 5);
        sfx.jump();
      }
      if (this.buf.special > 0 && this.energy >= 100) this.startSpecial(world);
      else if (this.buf.kick > 0) this.startMove('kick');
      else if (this.buf.punch > 0) this.startMove('punch');
    } else if (this.onGround && this.state === 'idle' && inp.x && this.action && this.action.kind !== 'special') {
      // se puede andar mientras se pega; la embestida del golpe no se frena antes por andar hacia delante
      const target = inp.x * BASE_SPEED * this.cfg.stats.speed * ATTACK_WALK;
      const faster = this.vx * Math.sign(inp.x) > Math.abs(target);
      this.vx = approach(this.vx, target, (faster ? 1800 : 3600) * dt);
      this.walkPhase += Math.abs(this.vx) * dt * 0.05;
      this.stepping = true;
    } else if (this.onGround && !this.action?.keepVel) {
      // fricción cuando no se controla (golpeado, atacando, K.O.)
      this.vx = approach(this.vx, 0, (this.state === 'ko' ? 1100 : 1800) * dt);
    }

    // en pleno bloqueo la guardia se mantiene aunque se suelte la dirección
    this.guarding = this.onGround && this.state === 'idle' && !this.action && (this.blockT > 0 || inp.x * this.facing < -0.3);

    if (this.action?.chains) this.tryChain();
    const a = this.action;
    if (a) {
      a.t += dt;
      if (a.kind === 'special') {
        if (a.handler.update(this, a.sp, world, dt, a)) this.endAction();
      } else {
        const m = a.move;
        if (!a.hit && a.t >= m.startup && a.t < m.startup + m.active) {
          const hb = m.hitbox;
          const box = { x: this.facing > 0 ? this.x + hb.x : this.x - hb.x - hb.w, y: this.y + hb.y, w: hb.w, h: hb.h };
          const link = a.kind === 'punch' && a.chain < CHAIN_MAX - 1;
          const spec = { ...m.hit, damage: m.hit.damage * this.cfg.stats.power * CHAIN_SCALE[a.chain], breaksGuard: m.breaksGuard, chain: a.chain, ...(link && CHAIN_LINK) };
          if (world.tryHit(this, opp, box, spec)) {
            a.hit = true;
            a.chains = link && opp.blockT <= 0; // bloqueado no se enlaza
          }
        }
        if (a.t >= m.startup + m.active + m.recovery) this.endAction();
      }
    }
  }

  /** Enlaza el siguiente golpe del combo si se ha pedido y el anterior ya ha terminado de pegar. */
  tryChain() {
    const a = this.action;
    if (a.t < a.move.startup + a.move.active) return;
    const next = this.buf.kick > 0 ? 'kick' : this.buf.punch > 0 ? 'punch' : null;
    if (next) this.startMove(next, a.chain + 1);
  }

  startMove(name, chain = 0) {
    const move = MOVES[name];
    this.buf[name] = 0;
    this.action = { kind: name, move, t: 0, hit: false, chain, chains: false };
    if (this.onGround) this.vx = this.facing * move.lunge;
    sfx.swing();
  }

  startSpecial(world) {
    const sp = this.cfg.special;
    const handler = SPECIALS[sp.type];
    if (!handler) return console.warn(`Tipo de especial desconocido: ${sp.type}`);
    this.buf.special = 0;
    this.energy = 0;
    this.action = { kind: 'special', sp, handler, t: 0, s: {}, keepVel: false };
    handler.start(this, sp, world, this.action);
    // frase que grita al lanzarlo (special.params.say), sea cual sea el tipo
    if (sp.params?.say) world.spawn(new SpeechBubble(this, pj(this.cfg, 'special.params.say'), (sp.params.startup ?? 0.4) + 1.7));
    world.onSpecialStart(this, sp);
  }

  endAction() {
    this.action = null;
    this.noGravity = false;
  }

  /** Aplica un golpe ya confirmado por el sistema de combate. */
  takeHit(spec, dir) {
    // `dir` es hacia dónde empuja: de frente es contrario a donde mira
    if (this.guarding && !spec.breaksGuard && dir === -this.facing) return this.block(spec, dir);
    this.guarding = false;
    this.blockT = 0;
    this.hp = Math.max(0, this.hp - spec.damage);
    if (this.action?.kind === 'special') this.action.handler.cancel?.(this, this.action);
    this.endAction();
    const w = this.cfg.stats.weight;
    this.vx = (dir * spec.knockback.x) / w;
    if (spec.knockback.y) {
      this.vy = spec.knockback.y / w;
      this.onGround = false;
    }
    this.flashT = 0.1;
    if (spec.dizzy) this.dizzyT = Math.max(this.dizzyT, spec.dizzy);
    if (spec.pale) this.paleT = Math.max(this.paleT, spec.pale);
    if (spec.burpee) this.burpeeT = Math.max(this.burpeeT, spec.burpee);
    if (this.hp <= 0) {
      this.dizzyT = 0;
      this.paleT = 0;
      this.burpeeT = 0;
      this.state = 'ko';
      this.vx = dir * 520;
      this.vy = -760;
      this.onGround = false;
      this.invulnT = 999;
    } else {
      this.state = 'hurt';
      this.hurtT = spec.hitstun;
      this.invulnT = spec.invuln ?? spec.hitstun + 0.14;
    }
  }

  /** Golpe frenado: poco daño (nunca deja K.O.), menos empuje y sin efectos de estado. */
  block(spec, dir) {
    this.hp = Math.max(Math.min(this.hp, 1), this.hp - spec.damage * (spec.special ? BLOCK.specialDamage : BLOCK.damage));
    this.vx = (dir * spec.knockback.x * BLOCK.knockback) / this.cfg.stats.weight;
    this.blockT = BLOCK.stun;
    // un especial bloqueado protege tanto como recibido: sus otras partes no vuelven a pegar
    this.invulnT = spec.invuln ?? (spec.special ? spec.hitstun + 0.14 : BLOCK.stun);
    return true;
  }

  onLand(world, bounce) {
    world.fx.dust(this.x, 0, bounce || this.state === 'ko' ? 10 : 5);
    sfx.land();
    if (this.state === 'ko') world.camera.shake(7);
    // un ataque básico aéreo se corta al aterrizar
    if (this.action && this.action.kind !== 'special') this.endAction();
    this.pose.sx = 1.16;
    this.pose.sy = 0.84;
  }

  expression() {
    if (this.state === 'ko') return 'ko';
    if (this.state === 'hurt' || this.state === 'lose' || this.state === 'dazed') return 'hurt';
    if (this.paleT > 0 && !this.action) return 'pale';
    if ((this.dizzyT > 0 || this.burpeeT > 0) && !this.action) return 'hurt';
    if (this.state === 'win') return 'win';
    if (this.action) return 'attack';
    return 'idle';
  }

  /** Nombre de la pose que corresponde al estado actual. */
  animName() {
    if (this.state === 'ko') return this.onGround ? 'koDown' : 'koAir';
    if (this.state === 'win') return 'win';
    if (this.state === 'lose') return 'lose';
    if (this.state === 'dazed') return 'pale';
    if (this.state === 'hurt') return this.onGround ? 'hurt' : 'hurtAir';
    const a = this.action;
    if (a) {
      if (a.kind === 'special') return a.handler.pose(this, a, a.sp);
      const m = a.move;
      if (a.t < m.startup) return a.kind + 'Wind';
      if (a.t < m.startup + m.active + 0.05) return a.kind + 'Hit';
      return 'recover';
    }
    if (!this.onGround) return this.vy < 0 ? 'jumpUp' : 'jumpDown';
    if (this.blockT > 0) return 'block';
    if (this.paleT > 0) return 'pale';
    if (this.burpeeT > 0) return 'burpee';
    if (Math.abs(this.vx) > 30) return 'walk';
    return this.intro ? 'intro' : 'idle';
  }

  /** Avanza la animación (interpolación de pose). Se llama una vez por paso. */
  animate(dt) {
    const [tgt, rate] = targetPose(this);
    lerpPose(this.pose, tgt, Math.min(1, rate * dt));
  }
}
