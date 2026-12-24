// Caméra à la 3e personne, pensée pour un seul pouce : elle suit le soldat, tourne doucement
// quand on court de côté, et montre la cible si elle est hors de l'image. Elle ne lutte jamais
// contre le joueur : dès qu'il glisse le doigt, elle le laisse faire.
import { Vector3 } from 'three';
import { getTarget, angleDiff } from '../core/game.js';

const RAD = Math.PI / 180;

/** Tous les réglages de la caméra. Distances en mètres, angles en degrés. */
export const CAMERA = {
  // dist : recul ; fov : ouverture ; haut/avant : point regardé, par rapport aux pieds du soldat
  paysage: { dist: 6.2, fov: 43, haut: 1.25, avant: 1.1 },
  portrait: { dist: 7.7, fov: 62, haut: 1.25, avant: 1.9 },
  // écran titre : plus près, plus bas ; cote : décale le soldat vers la droite de l'image
  titrePaysage: { dist: 5, fov: 40, haut: 1.05, avant: 0, cote: 1.05, angle: 7 },
  titrePortrait: { dist: 6.2, fov: 50, haut: 1.15, avant: 0, cote: 0, angle: 8 },
  angle: 22, angleMin: 4, angleMax: 62,
  distMin: 4.5, distMax: 13,
  tour: 1.1,              // rad/s quand le joystick est à fond sur le côté
  tourTitre: [0.07, 0.36], // rad/s : lent quand on voit son visage, plus vite dans son dos
  calme: 1.1,             // secondes sans toucher avant que la caméra reprenne la main
  aide: 2.3,              // rad/s max pour aller chercher la cible hors de l'image
  // corps à corps : la caméra se met de côté et un peu plus haut (sinon le soldat cache le loup), et regarde
  // entre lui et la meute. En portrait, l'image est étroite : moins de côté, plus de hauteur.
  duelPaysage: { cote: 0.72, angle: 9, meute: 0.45 },
  duelPortrait: { cote: 0.5, angle: 15, meute: 0.55 },
  recul: 0.08,            // recule d'autant par loup en plus autour du soldat (0,08 = 8 %)
  glisse: 0.0058,         // rad par pixel de doigt
  suivi: 13,              // rapidité pour suivre le soldat
  inertie: 17,            // plus petit = plus de glisse après le doigt
  solMin: 0.4,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Rapproche x de son but, de la même façon à 20 ou à 120 images par seconde. */
const ease = (x, goal, k, dt) => goal + (x - goal) * Math.exp(-k * dt);
/** Pareil quand le but se déplace de `from` à `to` pendant dt (solution exacte : pas d'à-coups). */
const chase = (x, from, to, k, dt) => {
  const lag = (to - from) / dt / k;
  return to - lag + (x - from + lag) * Math.exp(-k * dt);
};

/**
 * @param {import('three').PerspectiveCamera} camera
 * @param {{height(x:number,z:number):number}} map
 * @param {{reduced?: boolean}} [opts] reduced : pas de secousses ni de zooms d'action (réglage du téléphone)
 */
export function createCameraRig(camera, map, opts = {}) {
  const reduced = opts.reduced ?? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let ready = false, orbiting = false, startOrbit = false;
  let yaw = 0, yawGoal = 0, pitch = CAMERA.angle * RAD, pitchGoal = pitch;
  let userZoom = 1;
  let quiet = 99;                     // temps depuis le dernier glissement
  let turnRate = 0;                   // vitesse de rotation automatique, adoucie
  let assist = false, assistDir = 0;
  let settle = 0;                     // 1 → 0 : retour doux derrière le soldat après l'écran titre
  let duelUp = 0;                     // 0 → 1 : vue un peu plus haute au corps à corps
  let packX = 0, packZ = 0, packN = 0, meleeX = 0, meleeZ = 0, crowd = 0;   // milieu des loups proches, vu du soldat
  let wide = 0, back = 0;             // élan : ouverture et recul pendant Charge et Tourbillon
  let trauma = 0, shakeT = 0, terre = 0;                                     // terre : 0 → 1 quand il est tombé
  let lastHp = null, lastKills = null, lastCharge = false;
  const cur = { dist: 0, fov: 0, haut: 0, avant: 0, cote: 0 };
  const goal = { dist: 0, fov: 0, haut: 0, avant: 0, cote: 0 };
  const foc = { x: 0, y: 0, z: 0 }, prev = { x: 0, y: 0, z: 0 };
  const _look = new Vector3(), _t = new Vector3();

  /** 0 = paysage, 1 = portrait ; entre les deux pour les écrans presque carrés. */
  const portraitness = () => clamp((1.45 - camera.aspect) / 0.85, 0, 1);

  function computeGoal() {
    const p = portraitness();
    const a = orbiting ? CAMERA.titrePaysage : CAMERA.paysage;
    const b = orbiting ? CAMERA.titrePortrait : CAMERA.portrait;
    goal.fov = lerp(a.fov, b.fov, p);
    goal.haut = lerp(a.haut, b.haut, p);
    goal.cote = lerp(a.cote || 0, b.cote || 0, p);
    const base = lerp(a.dist, b.dist, p);
    goal.dist = orbiting ? base : clamp(base * userZoom, CAMERA.distMin, CAMERA.distMax);
    goal.avant = lerp(a.avant, b.avant, p) * (goal.dist / base);
  }

  function place(h) {
    const y = map.height(h.x, h.z);
    foc.x = prev.x = h.x; foc.y = prev.y = y; foc.z = prev.z = h.z;
  }

  /** Milieu des loups qui se battent tout près, par rapport au soldat. */
  function computePack(state) {
    const h = state.hero;
    packX = packZ = packN = 0;
    if (!h.alive || h.charge || orbiting) return;
    for (const w of state.wolves) {
      if (w.mode !== 'chase' && !(w.id === h.targetId && w.mode !== 'dead')) continue;
      const dx = w.x - h.x, dz = w.z - h.z, k = 1 - smooth(3.2, 5, Math.hypot(dx, dz));
      packX += dx * k; packZ += dz * k; packN += k;
    }
    if (packN > 0) { packX /= Math.max(1, packN); packZ /= Math.max(1, packN); }
  }

  /** Vrai si la cible est bien dans l'image ; `side`, `low` : part utilisable sur les côtés et en bas (1 = tout). */
  function inFrame(t, side, low) {
    _t.set(t.x, map.height(t.x, t.z) + 0.6, t.z).applyMatrix4(camera.matrixWorldInverse);
    if (_t.z > -0.8) return false;
    const e = camera.projectionMatrix.elements;
    const nx = (_t.x * e[0]) / -_t.z, ny = (_t.y * e[5]) / -_t.z;
    return Math.abs(nx) < side && ny > -low && ny < 0.95;
  }

  /** Vitesse voulue pour ramener la cible dans l'image (0 si elle y est, ou si le joueur s'en occupe). */
  function assistRate(state, move, n) {
    const h = state.hero, t = getTarget(state);
    if (!t || !(h.inCombat || h.charge) || quiet < CAMERA.calme + 0.4) { assist = false; return 0; }
    const bearing = Math.atan2(t.x - h.x, t.z - h.z);
    const d = angleDiff(yawGoal, bearing), p = portraitness(); // en portrait, la barre de sorts cache le bas
    if (assist) assist = !inFrame(t, 0.62, lerp(0.6, 0.46, p)) && Math.abs(d) > 0.12;
    else if (!inFrame(t, 0.93, lerp(0.8, 0.58, p)) && Math.abs(d) > 0.3) { assist = true; assistDir = 0; }
    if (!assist) return 0;
    // cible pile derrière : on choisit un côté et on s'y tient
    if (!assistDir || Math.abs(d) < 2.5) {
      assistDir = !assistDir && Math.abs(d) > 2.5 && Math.abs(move.x) > 0.2 ? -Math.sign(move.x) : Math.sign(d) || 1;
    }
    let k = 1;
    if (!h.charge && n > 0.1) {
      // s'il court, on n'aide que s'il va vers la cible ; s'il fuit, on ne touche à rien
      const a = yaw + Math.atan2(-move.x, move.y);
      k = 1 - n * (1 - 0.45 * smooth(0.1, 0.9, Math.cos(angleDiff(a, bearing))));
    }
    return assistDir * Math.min(CAMERA.aide * (h.charge ? 1.6 : 1), 0.5 + Math.abs(d) * 2) * k;
  }

  const rig = {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get dist() { return cur.dist; },
    get orbiting() { return orbiting; },

    /** Glissement du doigt, en pixels : à droite = on regarde à droite, vers le bas = on regarde d'en haut. */
    drag(dx, dy) {
      if (orbiting) return;
      yawGoal -= dx * CAMERA.glisse;
      pitchGoal = clamp(pitchGoal + dy * CAMERA.glisse * 0.8, CAMERA.angleMin * RAD, CAMERA.angleMax * RAD);
      quiet = 0; turnRate = 0; assist = false; settle = 0;
    },

    /** Pincement : facteur > 1 (doigts qui s'écartent) = on se rapproche. */
    zoom(factor) {
      if (orbiting || !(factor > 0)) return;
      const p = portraitness(), base = lerp(CAMERA.paysage.dist, CAMERA.portrait.dist, p);
      userZoom = clamp(userZoom / factor, CAMERA.distMin / base, CAMERA.distMax / base);
    },

    /** Secousse courte, force de 0 à 1. Les coups reçus, les loups tués et la fin de charge la déclenchent déjà. */
    shake(force) { if (!reduced) trauma = Math.max(trauma, clamp(force, 0, 1)); },

    /** Direction du joystick (haut = s'éloigner de la caméra) → direction dans le monde. */
    toWorld(joyX, joyY, out) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      out.x = s * joyY - c * joyX;
      out.z = c * joyY + s * joyX;
      return out;
    },

    /** Écran titre : tour lent autour du soldat. orbit(false) revient en douceur derrière lui. */
    orbit(on) {
      if (on && !orbiting) startOrbit = true;
      if (!on && orbiting) settle = 1;
      orbiting = !!on;
    },

    /** Se replace d'un coup derrière le soldat (nouvelle partie, « Se relever »). */
    snap(state) {
      const h = state.hero;
      yaw = yawGoal = h.yaw;
      pitch = pitchGoal = CAMERA.angle * RAD;
      turnRate = trauma = wide = back = settle = terre = duelUp = meleeX = meleeZ = crowd = 0;
      quiet = 99; assist = false;
      computeGoal();
      Object.assign(cur, goal);
      place(h);
      lastHp = h.hp; lastKills = state.kills;
      ready = true;
      apply(0);
    },

    /**
     * Une fois par image, après le soldat et les loups, avant fx.update.
     * @param {number} dt @param {object} state
     * @param {{x:number,y:number}|null} move joystick brut (y vers le haut), longueur 0 à 1
     */
    update(dt, state, move) {
      const h = state.hero;
      dt = clamp(dt, 1e-4, 0.1);
      if (!ready) rig.snap(state);
      if (Math.hypot(h.x - prev.x, h.z - prev.z) > 5) place(h); // il a changé d'endroit d'un coup
      const m = move || ZERO;
      const n = Math.min(1, Math.hypot(m.x, m.y));
      quiet += dt;

      // secousses, lues directement dans l'état du jeu
      if (lastHp != null && h.hp < lastHp - 0.5) rig.shake(0.35 + Math.min(0.3, (lastHp - h.hp) / 40));
      if (lastKills != null && state.kills > lastKills) rig.shake(0.55);
      if (lastCharge && !h.charge && h.alive) rig.shake(0.45);
      lastHp = h.hp; lastKills = state.kills; lastCharge = !!h.charge;

      if (startOrbit) {
        startOrbit = false;
        yaw = yawGoal = h.yaw + Math.PI + 0.6;          // de trois quarts face
        computeGoal(); Object.assign(cur, goal);
        pitch = pitchGoal = lerp(CAMERA.titrePaysage.angle, CAMERA.titrePortrait.angle, portraitness()) * RAD;
      }
      if (settle === 1) {
        yawGoal = yaw + angleDiff(yaw, h.yaw);
        pitchGoal = CAMERA.angle * RAD;
      }
      settle = Math.max(0, settle - dt / 1.6);

      // rotation automatique
      let rate = 0, near = 0;
      if (orbiting) rate = lerp(CAMERA.tourTitre[0], CAMERA.tourTitre[1], 0.5 + 0.5 * Math.cos(yaw - h.yaw));
      else if (!h.alive) rate = quiet > CAMERA.calme ? 0.09 : 0;
      else if (quiet > CAMERA.calme && settle < 0.4) {
        const t = h.inCombat ? getTarget(state) : null;
        near = t && !h.charge ? 1 - smooth(3.6, 5.5, Math.hypot(t.x - h.x, t.z - h.z)) : 0;
        if (!h.charge && n > 0.05) {
          const toward = 1 - smooth(0.1, 0.72, -m.y / Math.hypot(m.x, m.y)); // vers la caméra : elle ne tourne pas
          // corps à corps : on tourne autour du loup, la caméra se calme
          rate = -m.x * CAMERA.tour * toward * (1 - 0.6 * near) * smooth(CAMERA.calme, CAMERA.calme + 0.7, quiet);
        }
        if (near && !h.whirl) {
          const off = angleDiff(yawGoal, Math.atan2(t.x - h.x, t.z - h.z)), side = off > 0.12 ? 1 : -1; // par défaut le loup passe côté épée
          const miss = lerp(CAMERA.duelPaysage.cote, CAMERA.duelPortrait.cote, portraitness()) - off * side;
          if (miss > 0) rate -= side * Math.min(0.8, miss * 2.5) * near * (1 - 0.7 * n);
        }
        const help = assistRate(state, m, n);
        if (help) rate = rate * 0.3 + help;
      } else assist = false;
      const kr = orbiting ? 2 : 6, er = Math.exp(-kr * dt), y0 = yawGoal;
      yawGoal += rate * dt + ((turnRate - rate) * (1 - er)) / kr;
      turnRate = rate + (turnRate - rate) * er;

      const kYaw = lerp(CAMERA.inertie, 3.2, smooth(0, 0.7, settle));
      yaw = chase(yaw, y0, yawGoal, kYaw, dt);
      pitch = clamp(ease(pitch, pitchGoal, kYaw, dt), CAMERA.angleMin * RAD, CAMERA.angleMax * RAD);

      // élan
      const w = reduced ? 0 : h.charge ? 1 : h.whirl ? 0.55 : 0;
      wide = ease(wide, w, w > wide ? 7 : 3, dt);
      duelUp = ease(duelUp, near, 2, dt);
      computePack(state);
      const kp = lerp(CAMERA.duelPaysage.meute, CAMERA.duelPortrait.meute, portraitness());
      meleeX = ease(meleeX, packX * kp, 3, dt);
      meleeZ = ease(meleeZ, packZ * kp, 3, dt);
      crowd = ease(crowd, clamp(packN - 1, 0, 2) * CAMERA.recul, 2, dt);
      terre = ease(terre, h.alive ? 0 : 1, 1.8, dt);
      const b = h.charge ? 0.1 : h.whirl ? 0.16 : h.alive ? 0 : -0.2;
      back = ease(back, b, 4, dt);

      computeGoal();
      const kd = orbiting || settle > 0 ? 3 : 8;
      for (const key in cur) cur[key] = ease(cur[key], goal[key], kd, dt);

      const gy = map.height(h.x, h.z);
      foc.x = chase(foc.x, prev.x, h.x, CAMERA.suivi, dt);
      foc.z = chase(foc.z, prev.z, h.z, CAMERA.suivi, dt);
      foc.y = chase(foc.y, prev.y, gy, 7, dt);
      prev.x = h.x; prev.y = gy; prev.z = h.z;

      trauma = Math.max(0, trauma - dt * 2.6);
      shakeT += dt;
      apply(trauma * trauma);
    },
  };

  function apply(force) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);        // devant ; la droite de l'image est (-fz, fx)
    const d = clamp(cur.dist * (1 + back + crowd), CAMERA.distMin * 0.8, CAMERA.distMax * 1.15);
    const p = Math.min(pitch + terre * 12 * RAD + duelUp * lerp(CAMERA.duelPaysage.angle, CAMERA.duelPortrait.angle, portraitness()) * RAD, CAMERA.angleMax * RAD);
    const flat = Math.cos(p) * d;
    const ox = foc.x + meleeX + fz * cur.cote, oz = foc.z + meleeZ - fx * cur.cote, oy = foc.y + lerp(cur.haut, 0.25, terre);
    const x = ox - fx * flat, z = oz - fz * flat;
    const y = Math.max(oy + Math.sin(p) * d, map.height(x, z) + CAMERA.solMin);
    camera.position.set(x, y, z);
    const av = cur.avant * (1 - 0.65 * duelUp) * (1 - terre) - lerp(1.7, 0.9, portraitness()) * terre;          // au corps à corps, le combat remonte vers le milieu de l'image
    _look.set(ox + fx * av, oy, oz + fz * av);
    camera.up.set(0, 1, 0);
    camera.lookAt(_look);
    if (force > 0.0005) {
      const s = shakeT * 38;
      camera.rotateX(force * 0.03 * Math.sin(s * 1.13 + 1));
      camera.rotateY(force * 0.03 * Math.sin(s * 0.91));
      camera.rotateZ(force * 0.035 * Math.sin(s * 0.77 + 2));
    }
    const fov = cur.fov + wide * 9;
    if (Math.abs(camera.fov - fov) > 0.005) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);                      // met aussi à jour matrixWorldInverse
  }

  return rig;
}

const ZERO = { x: 0, y: 0 };
