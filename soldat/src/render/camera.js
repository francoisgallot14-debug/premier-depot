// Caméra à la 3e personne, dans le dos du soldat. Le joystick droit les tourne ensemble, et lève ou baisse le regard.
// Un doigt qui glisse au-dessus des joysticks permet de regarder autour, même derrière, sans tourner le soldat, tant
// qu'il reste posé ; une fois levé, la caméra revient dans le dos dès que le soldat bouge. Elle ne se tourne jamais
// vers la cible : c'est le joueur qui s'oriente. Quatre vues au choix (VUES), de la plus proche à la plus haute : chacune a son
// recul, sa hauteur et son cadrage, et la hauteur ou le zoom que le joueur règle partent d'elle. En vue proche, au corps à corps,
// elle monte un peu pour voir le loup par-dessus le soldat, tant que le joueur n'a pas réglé la hauteur lui-même : après, plus
// rien ne la change à sa place. Les vues hautes montrent déjà tout : elles ne bougent jamais d'elles-mêmes.
import { Vector3 } from 'three';
import { getTarget, angleDiff } from '../core/game.js';
import { gabarit } from './betes/especes.js';
import { colle, gene, volumes } from './degage.js';

const RAD = Math.PI / 180;

/** Les vues que le joueur peut choisir, dans l'ordre où on les propose. Leurs chiffres sont dans CAMERA.vues. */
export const VUES = [{ id: 'proche', nom: 'Proche' }, { id: 'haute', nom: 'Haute' }, { id: 'tres_haute', nom: 'Très haute' }, { id: 'ciel', nom: 'Du ciel' }];
export const VUE_PAR_DEFAUT = 'ciel';
const DEPUIS = 2;       // a augmenté avec la vue de départ : une vue notée avant n'avait peut-être pas été choisie, on l'oublie une fois

/** Tous les réglages de la caméra. Distances en mètres, angles en degrés. */
export const CAMERA = {
  // dist : recul ; fov : ouverture ; haut/avant : point regardé, par rapport aux pieds du soldat
  // monte : décale toute l'image vers le haut (part de sa hauteur), pour que la barre de sorts ne cache pas le soldat
  // angle : de combien on regarde d'en haut ; distMax : le plus loin où l'on peut dézoomer
  // aide : 1 = au corps à corps elle monte, recule et se recentre toute seule ; 0 = on voit déjà tout, elle ne bouge pas
  vues: {
    proche: { angle: 22, distMax: 13, aide: 1, paysage: { dist: 6.4, fov: 43, haut: 1.3, avant: 1.1, monte: 0.05 }, portrait: { dist: 7.7, fov: 62, haut: 1.25, avant: 1.9, monte: 0 } },
    haute: { angle: 39, distMax: 17, aide: 0, paysage: { dist: 11.5, fov: 43, haut: 1, avant: 2, monte: 0.03 }, portrait: { dist: 12.5, fov: 62, haut: 1, avant: 2, monte: 0 } },
    tres_haute: { angle: 49, distMax: 21, aide: 0, paysage: { dist: 15.5, fov: 43, haut: 1, avant: 2.6, monte: 0.02 }, portrait: { dist: 16, fov: 62, haut: 1, avant: 2.4, monte: 0 } },
    ciel: { angle: 63, distMax: 26, aide: 0, paysage: { dist: 19.5, fov: 43, haut: 1, avant: 2.4, monte: 0.03 }, portrait: { dist: 20, fov: 62, haut: 1, avant: 2.6, monte: 0 } },
  },
  // écran titre : plus près, plus bas ; cote : décale le soldat vers la droite de l'image
  titrePaysage: { dist: 5, fov: 40, haut: 1.05, avant: 0, cote: 1.05, angle: 7 },
  titrePortrait: { dist: 6.2, fov: 50, haut: 1.15, avant: 0, cote: 0, angle: 8 },
  angleMin: -22, angleMax: 78,
  angleSol: 0,            // plus bas que ça, la caméra ne descend plus : elle lève le nez vers le ciel
  aMoi: 4,                // le joueur a bougé la hauteur de plus que ça (degrés) : elle est à lui, plus aucune aide automatique
  distMin: 4.5,
  passe: 0.9,             // secondes pour passer d'une vue à l'autre
  tourTitre: [0.07, 0.36], // rad/s : lent quand on voit son visage, plus vite dans son dos
  // corps à corps : la caméra monte (sinon le soldat cache le loup devant lui) et regarde entre lui et la meute
  duelPaysage: { angle: 21, meute: 0.45, monte: 0.05 },
  duelPortrait: { angle: 22, meute: 0.55, monte: 0 },
  // un monstre bien plus haut que nous (de `de` à `a` mètres) : elle recule de `recul` pour voir sa tête, et monte moins,
  // puisqu'on le voit déjà par-dessus le personnage
  grand: { de: 2, a: 3.3, recul: 0.68, reculPortrait: 0.16, angle: 1, anglePortrait: 0.65, monte: -0.13, montePortrait: -0.06, loin: 11 },
  // conversation : elle se met de côté pour montrer les deux, puis revient exactement où le joueur l'avait laissée.
  // Si une tente, un mur ou un passant cache le visage, elle essaie d'autres côtés, d'autres hauteurs, puis de plus près (le prix de chacun : le plus bas gagne).
  // buste : ce qu'on doit voir de l'autre au-dessus du panneau, sous le milieu de la tête et au-dessus (m) ; jour : le bord de l'image, laissé vide au-dessus de lui
  parle: {
    cote: 38, angle: 13, distPaysage: 4.7, distPortrait: 5.6, montePaysage: 0.2, montePortrait: 0.13, haut: 1.15,
    cotes: [[38, 0], [26, 0.4], [52, 0.35], [68, 0.7], [85, 1.1]], angles: [[13, 0], [22, 0.45], [33, 1]], pres: [[1, 0], [0.8, 0.5], [0.64, 1.2]],
    buste: [0.40, 0.24], jourPaysage: 0.03, jourPortrait: 0.055, tete: 1.58,
  },
  recul: 0.08,            // recule d'autant par loup en plus autour du soldat (0,08 = 8 %)
  glisse: 0.0058,         // rad par pixel de doigt
  incline: 1.6,           // rad/s : joystick droit à fond vers le haut ou le bas
  suivi: 13,              // rapidité pour suivre le soldat
  dos: 13,                // rapidité pour rester dans son dos quand il tourne
  inertie: 17,            // plus petit = plus de glisse après le doigt
  retour: 3.4,            // rapidité du retour dans le dos, doigt levé, quand le soldat bouge
  retourMax: 0.8,         // à l'arrêt, jamais plus vite que 80 % de la rotation demandée du même côté : l'image ne part pas à l'envers du pouce
  dosCharge: 5,           // plus souple quand la Charge le tourne d'un coup
  solMin: 0.5,
  butte: { buste: 1.15, marge: 0.3, max: 5 },   // relief entre l'œil et le soldat : l'œil monte assez pour voir son buste par-dessus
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

/** Le monstre qui compte : la cible, sinon le plus proche de ceux qui attaquent (ou null). */
export function loupEnFace(state) {
  const h = state.hero, t = getTarget(state);
  if (t) return t;
  let best = null, bd = 9;
  for (const w of state.wolves) {
    if (w.mode !== 'chase' && w.mode !== 'alert') continue;
    const d = Math.hypot(w.x - h.x, w.z - h.z);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}

/**
 * @param {import('three').PerspectiveCamera} camera
 * @param {{height(x:number,z:number):number}} map
 * @param {{reduced?: boolean}} [opts] reduced : pas de secousses ni de zooms d'action (réglage du téléphone)
 */
export function createCameraRig(camera, map, opts = {}) {
  const reduced = opts.reduced ?? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let ready = false, orbiting = false, startOrbit = false;
  let vue = VUE_PAR_DEFAUT, V = CAMERA.vues[vue], passe = 0;     // la vue choisie, ses chiffres ; passe : 1 → 0 pendant qu'on y va
  let yaw = 0, yawGoal = 0, pitch = V.angle * RAD, pitchGoal = pitch;
  const zooms = [1, 1];               // rapprochement choisi : téléphone couché, téléphone debout. Chaque sens garde le sien
  let sienne = null;                  // la hauteur choisie par le joueur : elle survit aux portes, à la mort et au titre
  let dos = 0;                        // direction du dos du soldat, adoucie ; yaw = dos + regard
  let regard = 0, regardGoal = 0, tenu = false, revient = 0;   // le doigt qui regarde autour
  let capH = 0;                       // direction du soldat à l'image d'avant
  let souple = 0;                     // 1 → 0 : après une Charge, la caméra se replace en douceur
  let turnRate = 0;                   // vitesse de rotation sur l'écran titre et quand il est à terre, adoucie
  let settle = 0;                     // 1 → 0 : retour doux derrière le soldat après l'écran titre
  let duelUp = 0;                     // 0 → 1 : au corps à corps
  let aLui = false, cadreAuto = 0;    // aLui : le joueur a choisi sa hauteur, la caméra ne la change plus ; cadreAuto : recadrage du corps à corps, figé à ce moment-là
  let packX = 0, packZ = 0, packN = 0, meleeX = 0, meleeZ = 0, crowd = 0;   // milieu des loups proches, vu du soldat
  let grand = 0;                      // 0 → 1 : le monstre en face est très haut
  let parle = 0, enParole = false, parleX = 0, parleZ = 0, parleYaw = 0;       // conversation : 0 → 1, l'autre par rapport au soldat, côté choisi
  let parleAngle = 0, parlePres = 1, parleTete = 0, libre = 1, libreVu = 1, bord = 1, bordVu = 1;    // sa hauteur et son recul ; le visage de l'autre (hauteur au-dessus du sol du soldat) ; ce que le panneau laisse libre, demandé et adouci : au-dessus de lui, à sa gauche
  let leve = 0;                       // de combien l'œil est monté pour voir par-dessus une butte
  let wide = 0, back = 0;             // élan : ouverture et recul pendant Charge et Tourbillon
  let trauma = 0, shakeT = 0, terre = 0, corpsX = 0, corpsZ = 0;             // terre : 0 → 1 quand il est tombé ; corps : milieu du corps couché
  let lastHp = null, lastKills = null, lastCharge = false;
  const cur = { dist: 0, fov: 0, haut: 0, avant: 0, cote: 0, monte: 0, max: 0 };
  const goal = { dist: 0, fov: 0, haut: 0, avant: 0, cote: 0, monte: 0, max: 0 };      // max : le recul le plus grand de cette vue
  const cadre = camera.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 };
  const foc = { x: 0, y: 0, z: 0 }, prev = { x: 0, y: 0, z: 0 };
  const _look = new Vector3(), _t = new Vector3();

  /** 0 = paysage, 1 = portrait ; entre les deux pour les écrans presque carrés. */
  const portraitness = () => clamp((1.45 - camera.aspect) / 0.85, 0, 1);

  function computeGoal() {
    const p = portraitness();
    const a = orbiting ? CAMERA.titrePaysage : V.paysage;
    const b = orbiting ? CAMERA.titrePortrait : V.portrait;
    goal.fov = lerp(a.fov, b.fov, p);
    goal.haut = lerp(a.haut, b.haut, p);
    goal.cote = lerp(a.cote || 0, b.cote || 0, p);
    goal.monte = lerp(a.monte || 0, b.monte || 0, p) + cadreAuto * lerp(CAMERA.duelPaysage.monte, CAMERA.duelPortrait.monte, p) * (1 - grand) + grand * lerp(CAMERA.grand.monte, CAMERA.grand.montePortrait, p);
    const base = lerp(a.dist, b.dist, p);
    goal.dist = orbiting ? base : clamp(base * lerp(zooms[0], zooms[1], p), CAMERA.distMin, V.distMax);
    goal.max = V.distMax;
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
    if (!h.alive || h.charge || orbiting || !V.aide) return;
    for (const w of state.wolves) {
      if (w.mode !== 'chase' && !(w.id === h.targetId && w.mode !== 'dead')) continue;
      const dx = w.x - h.x, dz = w.z - h.z, k = 1 - smooth(3.2, 5, Math.hypot(dx, dz));
      packX += dx * k; packZ += dz * k; packN += k;
    }
    if (packN > 0) { packX /= Math.max(1, packN); packZ /= Math.max(1, packN); }
  }

  /** Ce que la caméra ajoute d'elle-même au corps à corps, tant que le joueur n'a rien réglé. */
  const aide = () => (aLui ? 0 : duelUp * (1 - lerp(CAMERA.grand.angle, CAMERA.grand.anglePortrait, portraitness()) * grand) * lerp(CAMERA.duelPaysage.angle, CAMERA.duelPortrait.angle, portraitness()) * RAD);
  /** De combien la tête de ce monstre dépasse la nôtre : 0 (un loup, un homme) à 1 (le Roi Vesse, la Vouivre). */
  const hautDe = (w) => smooth(CAMERA.grand.de, CAMERA.grand.a, gabarit(w.espece).hauteur * (w.size || 1) + (w.haut || 0));

  /** Le joueur lève ou baisse le regard. L'aide en cours devient sa hauteur à lui : aucun saut à l'image. */
  function penche(d) {
    const borne = (v) => clamp(v, CAMERA.angleMin * RAD, CAMERA.angleMax * RAD);
    pitchGoal = borne(pitchGoal + d);
    if (aLui) { sienne = pitchGoal; return; }
    if (Math.abs(pitchGoal - V.angle * RAD) < CAMERA.aMoi * RAD) return;
    const a = aide();
    aLui = true;
    pitch = borne(pitch + a); pitchGoal = sienne = borne(pitchGoal + a);
  }

  const rig = {
    get yaw() { return yaw; },
    /** Hauteur du regard telle qu'on la voit : > 0 = on regarde d'en haut, < 0 = vers le ciel. */
    get pitch() { return pitch + aide(); },
    get dist() { return cur.dist; },
    get orbiting() { return orbiting; },

    /** Glissement du doigt, en pixels : à droite = on regarde à droite, vers le bas = on regarde d'en haut. */
    drag(dx, dy) {
      if (orbiting) return;
      regardGoal -= dx * CAMERA.glisse;
      tenu = true; revient = 0;
      penche(dy * CAMERA.glisse);
    },

    /** Le doigt se lève : la caméra reviendra dans le dos dès que le soldat bougera. */
    release() { tenu = false; },

    /** Joystick droit, vers le haut (1) ou le bas (−1) : lève ou baisse le regard. Il reste où on le laisse. */
    incline(v, dt) {
      if (orbiting || !v) return;
      penche(-v * CAMERA.incline * dt);
    },

    /** Pincement : facteur > 1 (doigts qui s'écartent) = on se rapproche. */
    zoom(factor) {
      if (orbiting || !(factor > 0)) return;
      const p = portraitness(), base = lerp(V.paysage.dist, V.portrait.dist, p), z = clamp(lerp(zooms[0], zooms[1], p) / factor, CAMERA.distMin / base, V.distMax / base);
      if (p < 1) zooms[0] = z; if (p > 0) zooms[1] = z;       // un écran presque carré règle les deux
    },

    /** La vue choisie (un identifiant de VUES). */
    get vue() { return vue; },
    /** Passe en douceur à cette vue, avec sa hauteur et son recul à elle : ce que le joueur avait réglé dans l'autre est oublié. Rend la vue en place. */
    choisitVue(id) {
      if (!CAMERA.vues[id]) return vue;
      const vu = pitch + aide();
      vue = id; V = CAMERA.vues[id];
      zooms[0] = zooms[1] = 1; sienne = null; aLui = false;
      if (!ready) return vue;
      if (!orbiting) { pitch = vu - aide(); pitchGoal = V.angle * RAD; passe = 1; }      // l'aide en cours repart d'où l'on est : aucun saut
      return vue;
    },

    /** Ce que le joueur a choisi (vue, hauteur, rapprochement couché et debout), à garder d'une zone à l'autre et d'un jour à l'autre. */
    get reglages() { return { vue, hauteur: sienne, zooms: [...zooms], depuis: DEPUIS }; },
    /** À donner avant snap(). Tout ce qui n'est pas un nombre raisonnable est ignoré. Des réglages d'avant (voir DEPUIS) sont oubliés, sauf s'ils sont déjà ceux de la vue de départ. */
    reprend(r) {
      const n = (v) => typeof v === 'number' && Number.isFinite(v), connue = typeof r?.vue === 'string' && Object.hasOwn(CAMERA.vues, r.vue) && (r.depuis === DEPUIS || r.vue === VUE_PAR_DEFAUT);
      vue = connue ? r.vue : VUE_PAR_DEFAUT; V = CAMERA.vues[vue];
      sienne = connue && n(r.hauteur) ? clamp(r.hauteur, CAMERA.angleMin * RAD, CAMERA.angleMax * RAD) : null;
      for (let i = 0; i < 2; i++) { const base = (i ? V.portrait : V.paysage).dist, z = connue ? r.zooms?.[i] : null; zooms[i] = n(z) ? clamp(z, CAMERA.distMin / base, V.distMax / base) : 1; }
      return rig;
    },

    /** Secousse courte, force de 0 à 1. Les coups reçus, les loups tués et la fin de charge la déclenchent déjà. */
    shake(force) { if (!reduced) trauma = Math.max(trauma, clamp(force, 0, 1)); },

    /** Écran titre : tour lent autour du soldat. orbit(false) revient en douceur derrière lui. */
    orbit(on) {
      if (on && !orbiting) startOrbit = true;
      if (!on && orbiting) settle = 1;
      orbiting = !!on;
    },

    /**
     * Une conversation avec quelqu'un placé là (ou null : elle est finie). Les réglages du joueur ne bougent pas.
     * tete : la hauteur de son visage au-dessus de ses pieds (m). haut, gauche : la part de l'image laissée libre au-dessus du panneau, à sa gauche (1 : toute l'image) ; elle peut changer d'une page à l'autre.
     * gens : ceux qui peuvent passer devant.
     */
    parle(qui, h, { tete = CAMERA.parle.tete, haut = 1, gauche = 1, gens = [] } = {}) {
      if (qui) { libre = haut; bord = gauche; }
      if (qui && !enParole) {
        parleX = qui.x - h.x; parleZ = qui.z - h.z; if (!parle) { libreVu = haut; bordVu = gauche; }
        parleTete = map.height(qui.x, qui.z) - map.height(h.x, h.z) + tete;
        choisitCote(h, gens.filter((g) => Math.hypot(g.x - qui.x, g.z - qui.z) > 0.5));
      }
      enParole = !!qui;
    },

    /** Se replace d'un coup derrière le soldat (nouvelle partie, « Se relever »). La hauteur et le rapprochement choisis restent. */
    snap(state) {
      const h = state.hero;
      if (sienne != null) sienne = Math.max(sienne, CAMERA.angleSol * RAD);      // lever le nez vers le ciel est un geste, pas un réglage : il s'arrête là
      yaw = yawGoal = h.yaw;
      pitch = pitchGoal = sienne ?? V.angle * RAD;
      capH = dos = h.yaw;
      regard = regardGoal = revient = 0; tenu = false; aLui = sienne != null; cadreAuto = 0;
      passe = turnRate = souple = trauma = wide = back = settle = terre = corpsX = corpsZ = duelUp = meleeX = meleeZ = crowd = grand = parle = 0; enParole = false;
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
     */
    update(dt, state) {
      const h = state.hero;
      dt = clamp(dt, 1e-4, 0.1);
      if (!ready) rig.snap(state);
      if (Math.hypot(h.x - prev.x, h.z - prev.z) > 5) place(h); // il a changé d'endroit d'un coup

      // secousses, lues directement dans l'état du jeu
      if (lastHp != null && h.hp < lastHp - 0.5) rig.shake(0.35 + Math.min(0.3, (lastHp - h.hp) / 40));
      if (lastKills != null && state.kills > lastKills) rig.shake(0.55);
      if (lastCharge && !h.charge && h.alive) rig.shake(0.45);
      lastHp = h.hp; lastKills = state.kills; lastCharge = !!h.charge;

      if (startOrbit) {
        startOrbit = false;
        dos = yaw = yawGoal = h.yaw + Math.PI + 0.6; regard = regardGoal = 0;          // de trois quarts face
        computeGoal(); Object.assign(cur, goal);
        pitch = pitchGoal = lerp(CAMERA.titrePaysage.angle, CAMERA.titrePortrait.angle, portraitness()) * RAD;
      }
      if (settle === 1) {
        dos = yaw; regard = regardGoal = 0;
        yawGoal = yaw + angleDiff(yaw, h.yaw);
        if (sienne != null) sienne = Math.max(sienne, CAMERA.angleSol * RAD);
        pitchGoal = sienne ?? V.angle * RAD; aLui = sienne != null;
      }
      settle = Math.max(0, settle - dt / 1.6);
      passe = Math.max(0, passe - dt / CAMERA.passe);

      const cible = loupEnFace(state);
      const near = V.aide && cible && h.alive && h.inCombat && !h.charge && !orbiting ? 1 - smooth(3.6, 5.5, Math.hypot(cible.x - h.x, cible.z - h.z)) : 0;
      // le tour de l'écran titre, et un très lent mouvement quand il est à terre
      const rate = orbiting ? lerp(CAMERA.tourTitre[0], CAMERA.tourTitre[1], 0.5 + 0.5 * Math.cos(yaw - h.yaw)) : h.alive ? 0 : 0.09;
      const er = Math.exp(-2 * dt), y0 = yawGoal;
      yawGoal += rate * dt + ((turnRate - rate) * (1 - er)) / 2;
      turnRate = rate + (turnRate - rate) * er;
      // en jeu : dans son dos
      const suit = !orbiting && h.alive;
      if (suit) yawGoal += angleDiff(yawGoal, h.yaw);
      souple = h.charge ? 1 : Math.max(0, souple - dt * 2);
      const kYaw = lerp(lerp(CAMERA.dos, CAMERA.dosCharge, souple), 3.2, smooth(0, 0.7, settle));
      dos = chase(dos, suit ? yawGoal - angleDiff(capH, h.yaw) : y0, yawGoal, kYaw, dt);
      capH = h.yaw;
      // regarder autour ; doigt levé, elle ne revient que si le soldat bouge ou se tourne
      if (!tenu && (h.speed > 0.4 || Math.abs(h.tourneV || 0) > 0.3 || h.charge)) {
        if (!revient) { const tours = regardGoal - angleDiff(0, regardGoal); regardGoal -= tours; regard -= tours; }   // par le plus court
        revient = Math.min(1, revient + dt * 2.5);
        const r0 = regardGoal, tv = h.tourneV || 0;
        regardGoal = ease(regardGoal, 0, CAMERA.retour * revient, dt);
        if (!h.charge && h.speed < 1 && tv * r0 > 0 && Math.abs(tv) > 0.3) { const m = Math.abs(tv) * CAMERA.retourMax * dt; regardGoal = r0 + clamp(regardGoal - r0, -m, m); }
      } else revient = 0;
      regard = ease(regard, regardGoal, CAMERA.inertie, dt);
      yaw = dos + regard;
      const doux = passe ? lerp(9, 1, smooth(0, 1, passe)) : 0;          // d'une vue à l'autre : on part doucement et on arrive sans traîner
      pitch = clamp(ease(pitch, pitchGoal, doux || CAMERA.dos, dt), CAMERA.angleMin * RAD, CAMERA.angleMax * RAD);

      // élan
      const w = reduced ? 0 : h.charge ? 1 : h.whirl ? 0.55 : 0;
      wide = ease(wide, w, w > wide ? 7 : 3, dt);
      duelUp = ease(duelUp, near, 2, dt);
      const pres = V.aide && cible && h.alive && !orbiting ? 1 - smooth(CAMERA.grand.loin - 2, CAMERA.grand.loin, Math.hypot(cible.x - h.x, cible.z - h.z)) : 0;
      grand = ease(grand, pres && hautDe(cible) * pres, 1.6, dt);
      parle = ease(parle, enParole ? 1 : 0, enParole ? 4 : 6, dt);
      if (!enParole && parle < 1e-4) parle = 0;
      if (enParole) { libreVu = ease(libreVu, libre, 7, dt); bordVu = ease(bordVu, bord, 7, dt); }
      if (!aLui) cadreAuto = passe ? ease(cadreAuto, duelUp, 6, dt) : duelUp;
      computePack(state);
      const kp = lerp(CAMERA.duelPaysage.meute, CAMERA.duelPortrait.meute, portraitness());
      meleeX = ease(meleeX, packX * kp, 3, dt);
      meleeZ = ease(meleeZ, packZ * kp, 3, dt);
      crowd = ease(crowd, clamp(packN - 1, 0, 2) * CAMERA.recul, 2, dt);
      terre = ease(terre, h.alive ? 0 : 1, 1.8, dt);
      // il tombe sur le dos : le milieu du corps est derrière ses pieds
      const recule = lerp(0.6, 0.75, portraitness()) * terre;
      corpsX = -Math.sin(h.yaw) * recule; corpsZ = -Math.cos(h.yaw) * recule;
      const b = h.charge ? 0.1 : h.whirl ? 0.16 : h.alive ? 0 : lerp(-0.2, -0.12, portraitness());
      back = ease(back, b, 4, dt);

      computeGoal();
      const kd = orbiting || settle > 0 ? 3 : doux || 8;
      for (const key in cur) cur[key] = ease(cur[key], goal[key], kd, dt);

      const gy = map.height(h.x, h.z);
      foc.x = chase(foc.x, prev.x, h.x, CAMERA.suivi, dt);
      foc.z = chase(foc.z, prev.z, h.z, CAMERA.suivi, dt);
      foc.y = chase(foc.y, prev.y, gy, 7, dt);
      prev.x = h.x; prev.y = gy; prev.z = h.z;

      trauma = Math.max(0, trauma - dt * 2.6);
      shakeT += dt;
      apply(trauma * trauma, dt);
    },
  };

  /** D'où regarder ces deux-là : du côté le plus proche de l'image actuelle, sauf si quelque chose cache le visage de l'autre. */
  function choisitCote(h, gens) {
    const P = CAMERA.parle, D = lerp(P.distPaysage, P.distPortrait, portraitness()), sol = map.height(h.x, h.z), vers = Math.atan2(parleX, parleZ), mx = h.x + parleX * 0.5, mz = h.z + parleZ * 0.5;
    const v = volumes(map, mx, mz, D + 1, gens), visage = { x: h.x + parleX, y: sol + parleTete, z: h.z + parleZ }, buste = { ...visage, y: visage.y - P.buste[0] }, moi = { x: h.x, y: sol + 1.6, z: h.z };
    let mieux = Infinity;
    for (const [pres, a] of P.pres) for (const [angle, b] of P.angles) for (const [cote, c] of P.cotes) for (const g of [-1, 1]) {
      const y = angleDiff(yaw, vers + g * cote * RAD), prix = a + b + c + Math.abs(y) * 0.1;
      if (prix >= mieux) continue;
      const cap = yaw + y, plat = Math.cos(angle * RAD) * D * pres, x = mx - Math.sin(cap) * plat, z = mz - Math.cos(cap) * plat, oeil = { x, y: Math.max(sol + P.haut + Math.sin(angle * RAD) * D * pres, map.height(x, z) + CAMERA.solMin), z };
      const total = prix + 4 * gene(v, oeil, visage) + 2 * gene(v, oeil, buste) + gene(v, oeil, moi) + 5 * colle(v, oeil);
      if (total < mieux) { mieux = total; parleYaw = y; parleAngle = angle * RAD; parlePres = pres; }
    }
  }
  /** De combien monter l'image (part de sa hauteur) pour que ce visage passe au-dessus du panneau. `tan` : la moitié de l'image, à un mètre. */
  function monteParle(tan, port) {
    const P = CAMERA.parle, voulu = lerp(P.montePaysage, P.montePortrait, port) * clamp(1 - 2 * (1 - bordVu), 0, 1), jour = lerp(P.jourPaysage, P.jourPortrait, port);
    _t.set(foc.x + parleX, foc.y + parleTete, foc.z + parleZ).applyMatrix4(camera.matrixWorldInverse);
    if (_t.z > -0.5) return voulu;
    const m = 0.5 / (tan * -_t.z), tete = 0.5 - _t.y * m, bas = tete + P.buste[0] * m - (libreVu - 0.02), haut = tete - P.buste[1] * m - jour;      // bas : ce qu'il faut au moins ; haut : au-delà, il sort par le haut
    return Math.min(Math.max(voulu, bas + 0.25 * Math.max(0, haut - bas)), Math.max(haut, (bas + haut) / 2));
  }
  /** De combien lever l'œil pour voir le soldat par-dessus le relief (0 presque partout). */
  function butte(x, y, z) {
    const buste = foc.y + CAMERA.butte.buste; let plus = 0;
    for (let i = 2; i < 10; i++) { const u = i / 10, il = buste + (map.height(foc.x + (x - foc.x) * u, foc.z + (z - foc.z) * u) + CAMERA.butte.marge - buste) / u - y; if (il > plus) plus = il; }
    return Math.min(plus, CAMERA.butte.max);
  }
  function apply(force, dt = 0) {
    const P = CAMERA.parle, port = portraitness(), cap = yaw + parleYaw * parle;
    const fx = Math.sin(cap), fz = Math.cos(cap);        // devant ; la droite de l'image est (-fz, fx)
    const d = lerp(clamp(cur.dist * (1 + back + crowd + grand * lerp(CAMERA.grand.recul, CAMERA.grand.reculPortrait, port)), CAMERA.distMin * 0.8, cur.max * 1.15), lerp(P.distPaysage, P.distPortrait, port) * parlePres, parle);
    const vu = lerp(pitch + aide(), parleAngle, parle);
    const voulu = Math.min(lerp(vu, Math.max(vu, Math.min(Math.max(vu, CAMERA.vues.proche.angle * RAD) + 12 * RAD, 55 * RAD)), terre), CAMERA.angleMax * RAD);   // à terre, on le regarde toujours d'en haut
    const p = Math.max(voulu, CAMERA.angleSol * RAD), nez = p - voulu;      // nez : ce qu'il reste à lever une fois au ras du sol
    const flat = Math.cos(p) * d;
    const cote = cur.cote;
    const ox = foc.x + meleeX + corpsX + fz * cote + parleX * 0.5 * parle, oz = foc.z + meleeZ + corpsZ - fx * cote + parleZ * 0.5 * parle, oy = foc.y + lerp(lerp(cur.haut, P.haut, parle), 0.25, terre);
    const x = ox - fx * flat, z = oz - fz * flat;
    const bas = Math.max(oy + Math.sin(p) * d, map.height(x, z) + CAMERA.solMin);
    leve = ease(leve, butte(x, bas, z), dt ? 7 : Infinity, dt || 1);
    const y = bas + leve;
    camera.position.set(x, y, z);
    const av = cur.avant * (1 - 0.65 * cadreAuto) * (1 - terre) * (1 - parle) - lerp(1.15, 0.9, portraitness()) * terre;          // au corps à corps, le combat remonte vers le milieu de l'image
    _look.set(ox + fx * av, oy, oz + fz * av);
    camera.up.set(0, 1, 0);
    camera.lookAt(_look);
    if (nez > 0) camera.rotateX(nez);
    if (force > 0.0005) {
      const s = shakeT * 38;
      camera.rotateX(force * 0.03 * Math.sin(s * 1.13 + 1));
      camera.rotateY(force * 0.03 * Math.sin(s * 0.91));
      camera.rotateZ(force * 0.035 * Math.sin(s * 0.77 + 2));
    }
    const fov = cur.fov + wide * 9;
    if (parle) camera.updateMatrixWorld(true);
    const monte = parle ? lerp(cur.monte, monteParle(Math.tan(fov * RAD / 2), port), parle) : cur.monte;
    const cale = parle * (1 - bordVu) / 2;                 // panneau à droite : les deux au milieu de ce qui reste à gauche
    if (Math.abs(camera.fov - fov) > 0.005 || Math.abs(cadre.offsetY - monte) > 1e-5 || Math.abs(cadre.offsetX - cale) > 1e-5 || (!parle && cadre.offsetX)) { camera.fov = fov; cadre.offsetX = cale; cadre.offsetY = monte; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);                      // met aussi à jour matrixWorldInverse
  }

  return rig;
}
