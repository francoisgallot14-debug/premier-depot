// Le personnage du joueur : se déplacer, viser, frapper tout seul, encaisser, tomber, se relever.
// Rien ne le tourne à la place du joueur, sauf la Charge.
import { SOLDAT, SORTS, RAISONS } from './data.js';
import { CLASSES, VITESSE_INCANTE } from './classes.js';
import { collide, steer, facteurSol } from './map.js';
import { angleDiff, clamp, dist, emit, turn, yawTo } from './outils.js';
import { enleveEffets, poseEffet, sansEffet, stepEffets, vitesseDe } from './effets.js';
import { castSpell, spellStatus, stepWhirl, toucheDuCoup, explose, finIncante, stepIncante } from './sorts.js';
import { getWolf, goHome, hurtMob } from './mobs.js';
import { apprendGestes, gestesRecus } from './gestes.js';
import { finRepas, stepRepas } from './repas.js';

/** Un personnage neuf, debout au départ de la zone. Sa vie et sa force sont calculées ensuite par recalcule() (niveaux.js). */
export function createHero({ classe = 'soldat', spe = null, niveau = 1, xp = 0, talents = {} } = {}, lieu = { x: 0, z: 0, yaw: 0 }) {
  return {
    x: lieu.x, z: lieu.z, yaw: lieu.yaw || 0, vx: 0, vz: 0, speed: 0, tourneV: 0,
    classe, spe, niveau, xp, xpMax: 0, talents, points: 0,
    sorts: [], mods: null, puissance: 0, force: 1, vigueur: 1,       // refaits par recalcule()
    hp: 0, maxHp: 0,
    alive: true, deadT: 0,
    effets: sansEffet(),
    targetId: null,           // le monstre choisi…
    amiId: null,              // …ou la personne choisie : jamais les deux
    attaque: false,           // le bouton Attaque : tant qu'il est allumé, il frappe sa cible dès qu'elle est à portée et devant lui
    inCombat: false, lastFight: -99,
    swingCd: 0,
    rappelT: -99,             // dernière fois qu'on lui a dit « Tu ne lui fais pas face »
    vus: { ids: [], t: -99 }, // monstres déjà proposés par le bouton « cible suivante »
    blow: null,               // geste en cours : {kind:'auto' ou id d'un sort, variant, t, hitAt, dur, targetId, landed}
    variant: 0,
    incante: null,            // {id, t (temps écoulé), dur, targetId}
    shield: null,             // Bouclier ou Voile : {amount, max, t (temps restant), sort, pris (encaissé)}
    mur: null,                // Mur d'acier : {t}
    whirl: null,              // {t (temps écoulé), nextTick, ticks, dur}
    charge: null,             // {t, targetId, dx, dz}
    repas: null,              // il mange : {t (temps écoulé)}
    bond: null,               // {t, dur, x0, z0, x1, z1, genre}
    cds: Object.fromEntries(Object.keys(SORTS).map((s) => [s, 0])),
    queued: null,             // {id, t}
    // petites mémoires des talents
    immobile: 0, riposte: false, piste: null, elan: 0, sursaut: 0, sansViser: 0, etincelles: 0, flammeche: false,
  };
}

export const fight = (state) => { state.hero.lastFight = state.time; };

// ───────────────────────── La cible ─────────────────────────

/** La cible du personnage, seulement si elle est vivante. */
export function getTarget(state) {
  const w = state.hero.targetId == null ? null : getWolf(state, state.hero.targetId);
  return w && w.mode !== 'dead' ? w : null;
}
/** La personne choisie, ou null. */
export function getAmi(state) {
  const { amiId } = state.hero;
  return amiId == null ? null : state.pnj.find((p) => p.id === amiId) || null;
}
/** Distance jusqu'à un monstre, comme s'il avait la taille d'un loup : on touche un gros monstre de plus loin. */
export const ecart = (h, m) => dist(h, m) - (m.rayon - 0.5);
export const targetDistance = (state) => {
  const t = getTarget(state);
  return t ? ecart(state.hero, t) : Infinity;
};
/** Le personnage regarde-t-il sa cible ? Il ne se tourne jamais tout seul : c'est le joueur qui l'oriente. */
export function faitFace(state, marge = 0) {
  const h = state.hero, t = getTarget(state);
  return !!t && Math.abs(angleDiff(h.yaw, yawTo(h, t))) <= SOLDAT.face + marge;
}
/** Portée de l'attaque automatique (et des sorts de contact). */
export const porteeAuto = (h) => CLASSES[h.classe].portee + (CLASSES[h.classe].projectile ? h.mods.portee : 0);

const nousAttaque = (w) => w.mode === 'chase' || w.mode === 'alert';

/**
 * Choisit un monstre (son numéro) ou une personne (son nom de code) ; null = plus personne. Renvoie true si ça a marché.
 * Choisir ne frappe jamais : c'est le bouton Attaque qui décide (basculeAttaque). Passer à un monstre qui ne nous a rien
 * demandé arrête l'attaque : on ne réveille personne par accident.
 */
export function selectTarget(state, id, auto = false) {
  const h = state.hero;
  if (id == null) {
    basculeAttaque(state, false);
    if (h.targetId != null || h.amiId != null) { h.targetId = h.amiId = null; emit(state, 'target', { id: null, auto }); }
    return true;
  }
  if (typeof id === 'string') {
    if (!h.alive || !state.pnj.some((p) => p.id === id)) return false;
    basculeAttaque(state, false);
    if (h.amiId !== id) { h.targetId = null; h.amiId = id; emit(state, 'target', { id, auto, ami: true }); }
    return true;
  }
  const w = getWolf(state, id);
  if (!h.alive || !w || w.mode === 'dead') return false;
  if (h.targetId !== id) {
    if (!nousAttaque(w)) basculeAttaque(state, false);
    h.targetId = id; h.amiId = null;
    emit(state, 'target', { id, auto });
  }
  return true;
}

/**
 * Le bouton Attaque : l'allume ou l'éteint. Allumé, le personnage frappe sa cible dès qu'elle est à portée et devant lui.
 * Sans cible, il prend l'ennemi le plus proche devant nous. L'éteindre retient même le coup qui partait.
 * @returns {{ok:boolean, code?:string, reason?:string}}
 */
export function basculeAttaque(state, on = !state.hero.attaque) {
  const h = state.hero;
  if (!on) {
    if (h.attaque) {
      h.attaque = false;
      if (h.blow?.kind === 'auto' && !h.blow.landed) h.blow = null;
      emit(state, 'attaque', { on: false });
    }
    return { ok: true };
  }
  if (!h.alive) return refus('mort');
  if (!getTarget(state)) {
    if (h.amiId != null) return refus('ami');
    let w = null, wd = SOLDAT.attaqueCherche;
    for (const m of state.mobs) { const d = dist(h, m); if (m.mode !== 'dead' && d < wd && Math.abs(angleDiff(h.yaw, yawTo(h, m))) <= SOLDAT.face) { wd = d; w = m; } }
    if (!w) return refus('sans_cible');
    selectTarget(state, w.id);
  }
  if (!h.attaque) { h.attaque = true; h.rappelT = -99; emit(state, 'attaque', { on: true }); }
  return { ok: true };
}

/**
 * Bouton « cible suivante » : passe d'un monstre à l'autre, du plus proche au plus loin, sans revenir tout de suite
 * sur les mêmes. Au milieu d'une meute, il ne propose que ceux qui attaquent.
 * @param {number} [regard] direction de la caméra : hors combat, les monstres derrière elle passent après
 * @returns {boolean} false s'il n'y a personne d'autre
 */
export function cycleTarget(state, regard = state.hero.yaw) {
  const h = state.hero;
  if (!h.alive) return false;
  const proches = state.mobs.filter((w) => w.mode !== 'dead' && dist(h, w) <= SOLDAT.porteeCible);
  const attaquent = proches.filter((w) => w.mode === 'chase' || w.mode === 'alert');
  const choix = attaquent.length > 1 || (attaquent.length && attaquent[0].id !== h.targetId) ? attaquent : proches;
  if (state.time - h.vus.t > SOLDAT.oubliCible) h.vus.ids.length = 0;
  h.vus.t = state.time;
  if (h.targetId != null && !h.vus.ids.includes(h.targetId)) h.vus.ids.push(h.targetId);
  const cout = (w) => dist(h, w) + (attaquent.length || Math.abs(angleDiff(regard, yawTo(h, w))) < 1.2 ? 0 : 100);
  const autres = choix.filter((w) => w.id !== h.targetId).sort((a, b) => cout(a) - cout(b));
  if (!autres.length) return false;
  let w = autres.find((o) => !h.vus.ids.includes(o.id));
  if (!w) { h.vus.ids = []; w = autres[0]; }   // tour complet : on recommence
  h.vus.ids.push(w.id);
  return selectTarget(state, w.id);
}

/**
 * La cible est morte ou s'en va : on enchaîne sur le monstre le plus proche qui nous attaque (l'attaque reste allumée), sinon plus de cible.
 * @param {boolean} [garde] elle est encore debout : on ne la quitte que si quelqu'un d'autre nous attaque
 */
export function nextTarget(state, garde = false) {
  const h = state.hero;
  let best = null, bd = CLASSES[h.classe].projectile ? 14 : 9;
  for (const w of state.mobs) {
    if (!nousAttaque(w)) continue;
    const d = dist(h, w);
    if (d < bd) { bd = d; best = w; }
  }
  if (best || !garde) selectTarget(state, best ? best.id : null, true);
}

// ───────────────────────── Un pas de temps ─────────────────────────

export function stepHero(state, input, dt) {
  const h = state.hero;
  if (!h.alive) { h.deadT += dt; h.vx = h.vz = h.speed = 0; return; }
  for (const s of h.sorts) h.cds[s] = Math.max(0, h.cds[s] - dt);
  h.swingCd = Math.max(0, h.swingCd - dt);
  h.elan = Math.max(0, h.elan - dt);
  h.sursaut = Math.max(0, h.sursaut - dt);
  h.sansViser = Math.max(0, h.sansViser - dt);

  if (h.shield) {
    h.shield.t -= dt;
    if (h.shield.t <= 0) finBouclier(state, 'fini');
  }
  if (h.mur) {
    if (h.mods.murSoin) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * h.mods.murSoin * dt);
    if ((h.mur.t -= dt) <= 0) { h.mur = null; emit(state, 'mur_fin', {}); }
  }
  stepRepas(state, input, dt);                 // la vie ne remonte jamais toute seule
  if (!stepEffets(state, h, dt)) return;

  const target = getTarget(state), choisi = target || getAmi(state);
  if (h.targetId != null && !target) nextTarget(state);
  else if (choisi ? dist(h, choisi) > SOLDAT.oublieLoin : h.amiId != null) selectTarget(state, null, true);
  if (h.charge) stepCharge(state, dt);
  else if (h.bond) stepBond(state, dt);
  else moveHero(state, input, dt);
  // après le déplacement : un sort gardé pendant la Charge part à l'instant même de l'arrivée
  if (h.queued) {
    h.queued.t -= dt;
    const { id, t } = h.queued;
    if (spellStatus(state, id).usable) castSpell(state, id);
    else if (t <= 0) h.queued = null;
  }
  if (h.whirl) stepWhirl(state, dt);
  else if (h.incante) stepIncante(state, dt);
  else if (!h.charge && !h.bond) stepBlow(state, dt);
}

/** Un pouce n'est jamais parfaitement droit : près d'un axe, le petit écart `a` ne compte pas. */
const redresse = (a, longueur, marge) => (Math.abs(a) <= marge * longueur ? 0 : (a - Math.sign(a) * marge * longueur) / (1 - marge));

/**
 * Les deux joysticks → commandes. À gauche on se déplace sans se tourner : devant, derrière, pas de côté.
 * À droite on regarde : le personnage pivote avec la caméra (tourne) et on lève ou baisse les yeux (incline, 1 = vers le ciel).
 * @param {{x:number, y:number}} gauche @param {{x:number, y:number}} droite x vers la droite, y vers le haut, longueur 0 à 1
 */
export function commandes(gauche, droite, out = {}) {
  const l = Math.hypot(gauche.x, gauche.y), c = redresse(gauche.x, l, 0.16), a = redresse(gauche.y, l, 0.16);
  const k = l ? Math.min(1, l / 0.8) / Math.hypot(a, c) : 0;   // plein élan un peu avant le bord
  out.avance = a * k; out.cote = c * k;
  const m = Math.hypot(droite.x, droite.y);
  const t = redresse(droite.x, m, 0.12);
  out.tourne = t && Math.sign(t) * Math.min(1, Math.abs(t) / 0.95) ** 1.3;
  const i = redresse(droite.y, m, 0.4);   // plus de marge : en tournant, le regard ne monte ni ne descend tout seul
  out.incline = i && Math.sign(i) * Math.min(1, Math.abs(i) / 0.9) ** 1.15;
  return out;
}

/** Tout ce qui change sa vitesse : talents, terrain, effets, incantation. */
function vitesse(state) {
  const h = state.hero;
  return SOLDAT.vitesse * (1 + h.mods.vitesse + (h.elan > 0 ? h.mods.elanTue : 0)) * vitesseDe(h) * facteurSol(state.map, h.x, h.z)
    * (h.incante ? Math.min(1, VITESSE_INCANTE + h.mods.viseLibre) : 1);
}

function moveHero(state, input, dt) {
  const h = state.hero, t = getTarget(state), k = 1 - Math.exp(-dt * 14);
  let av = clamp(input?.avance || 0, -1, 1), co = clamp(input?.cote || 0, -1, 1);
  const to = h.effets.etourdi ? 0 : clamp(input?.tourne || 0, -1, 1), force = Math.hypot(av, co);
  h.immobile = force > 0.05 ? 0 : h.immobile + dt;
  h.tourneV += (-to * SOLDAT.rotation - h.tourneV) * k;
  h.yaw += h.tourneV * dt;
  if (force > 1) { av /= force; co /= force; }
  // en diagonale, la vitesse passe en douceur de celle d'un sens à celle de l'autre
  const part = force ? Math.abs(co) / Math.hypot(av, co) : 0;
  const v = vitesse(state) * (part * part * SOLDAT.vitesseCote + (1 - part * part) * (av < 0 ? CLASSES[h.classe].recul ?? SOLDAT.vitesseRecul : 1));
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  let ix = (s * av - c * co) * v, iz = (c * av + s * co) * v;   // sa droite est (−cos, sin)
  if (t && !h.whirl && !(t.haut > 2)) {
    // Au contact, s'il avance à peu près vers la cible, il s'arrête contre elle sans la pousser ni glisser à côté.
    // Au-delà d'environ 60° d'écart il veut passer : seule la part qui pousserait le monstre est retirée.
    const d = dist(h, t) || 1, ux = (t.x - h.x) / d, uz = (t.z - h.z) / d, droit = ix * ux + iz * uz;
    const arret = clamp((SOLDAT.contact + (t.rayon - 0.5) + 0.55 - d) / 0.4, 0, 1);
    if (droit > 0 && arret > 0) {
      const vise = clamp((droit / Math.hypot(ix, iz) - 0.35) / 0.2, 0, 1);
      ix = (ix - ux * droit * arret) * (1 - vise * arret); iz = (iz - uz * droit * arret) * (1 - vise * arret);
    }
  }
  h.vx += (ix - h.vx) * k;
  h.vz += (iz - h.vz) * k;
  const x0 = h.x, z0 = h.z;
  h.x += h.vx * dt;
  h.z += h.vz * dt;
  collide(state.map, h, SOLDAT.rayon);
  h.speed = Math.hypot(h.x - x0, h.z - z0) / dt;
}

function stepCharge(state, dt) {
  const h = state.hero, s = SORTS.charge, c = h.charge;
  const t = getWolf(state, c.targetId);
  c.t += dt;
  const alive = t && t.mode !== 'dead', arret = s.arret + (alive ? t.rayon - 0.5 : 0);
  const d = alive ? dist(h, t) : 0;
  if (!alive || d <= arret || c.t >= s.dureeMax) {
    h.charge = null;
    h.vx = h.vz = 0;
    const reached = !!alive && ecart(h, t) <= SOLDAT.portee;
    if (reached) h.swingCd = 0; // l'épée part dès l'arrivée
    emit(state, 'charge_end', { x: h.x, z: h.z, reached, targetId: c.targetId });
    if (reached && h.mods.chargeEtourdit) poseEffet(state, t, 'etourdi', { duree: h.mods.chargeEtourdit });
    return;
  }
  const dir = steer(state.map, h.x, h.z, (t.x - h.x) / d, (t.z - h.z) / d, SOLDAT.rayon, 4.5, d);
  c.dx = dir.x; c.dz = dir.z;
  const v = Math.min(s.vitesse * dt, d - arret + 0.01);
  h.x += dir.x * v;
  h.z += dir.z * v;
  collide(state.map, h, SOLDAT.rayon);
  h.speed = s.vitesse;
  h.yaw = turn(h.yaw, Math.atan2(dir.x, dir.z), 25 * dt);
  h.tourneV = 0;
  fight(state);
}

/** Dérobade ou Saut de brume : l'arrivée est connue dès le départ, il y va tout droit. */
function stepBond(state, dt) {
  const h = state.hero, b = h.bond, x = h.x, z = h.z;
  b.t = Math.min(b.dur, b.t + dt);
  const u = b.t / b.dur;
  h.x = b.x0 + (b.x1 - b.x0) * u; h.z = b.z0 + (b.z1 - b.z0) * u;
  h.speed = Math.hypot(h.x - x, h.z - z) / dt;
  if (u < 1) return;
  h.bond = null; h.vx = h.vz = 0;
  emit(state, 'bond_fin', { x: h.x, z: h.z, genre: b.genre });
  if (b.genre === 'saut_brume' && h.mods.sautOnde) toucheDuCoup(state, { kind: 'onde_froide', targetId: null });
}

// ───────────────────────── Le geste ─────────────────────────

export function startBlow(state, kind) {
  const h = state.hero, d = SORTS[kind] || CLASSES[h.classe];
  h.variant = (h.variant + 1) % 3;
  h.blow = { kind, variant: h.variant, t: 0, hitAt: d.impact, dur: d.dureeGeste, targetId: h.targetId, landed: false };
  // Un sort ne fait pas perdre l'attaque automatique, il la décale un peu
  h.swingCd = kind === 'auto' ? cadence(state) : Math.max(h.swingCd, d.dureeGeste);
  fight(state);
  emit(state, 'swing', { kind, variant: h.variant, targetId: h.targetId });
}

const cadence = (state) => {
  const h = state.hero, t = getTarget(state);
  return CLASSES[h.classe].cadence / (1 + (t?.effets.saigne ? h.mods.hateSaigne : 0));
};

function stepBlow(state, dt) {
  const h = state.hero;
  if (h.effets.etourdi) { h.blow = null; return; }
  if (h.blow) {
    h.blow.t += dt;
    if (h.blow.t >= h.blow.hitAt) landBlow(state);
    if (h.blow && h.blow.t >= h.blow.dur) h.blow = null;
  }
  if (!h.attaque || h.blow || h.swingCd > 0 || targetDistance(state) > porteeAuto(h)) return;
  if (faitFace(state)) startBlow(state, 'auto');
  else if (state.time - h.rappelT >= SOLDAT.rappelFace) { h.rappelT = state.time; emit(state, 'pas_en_face', { targetId: h.targetId }); }
}

/** Le geste en cours fait son effet (une seule fois). */
export function landBlow(state) {
  const b = state.hero.blow;
  if (!b || b.landed) return;
  b.landed = true;
  toucheDuCoup(state, b);
}

// ───────────────────────── Encaisser ─────────────────────────

/**
 * Le personnage reçoit des dégâts (déjà réglés sur le niveau du monstre).
 * @param {string} source 'morsure' (au contact), 'tir', 'technique', 'zone', 'poison'…
 * @returns {number} ce qui a vraiment touché sa vie
 */
export function hurtHero(state, amount, mob, source = 'morsure') {
  const h = state.hero, m = h.mods, fromId = mob?.id ?? null;
  if (!h.alive) return 0;
  if (mob) mob.lien = mob.promene = 0;
  fight(state);
  const reduit = (1 - m.recu) * (h.immobile >= 0.5 ? 1 - m.campe : 1) * (h.whirl ? 1 - m.tourbillonGarde : 1) * (h.mur ? 1 - SORTS.mur_acier.reduit : 1) * (mob ? gestesRecus(state, mob) : 1);
  let left = reduit < 1 ? Math.max(1, Math.round(amount * reduit)) : amount;
  if (mob && mob.mode !== 'dead') {
    if (h.mur) hurtMob(state, mob, Math.max(1, Math.round(amount * SORTS.mur_acier.renvoie)), 'renvoi');
    if (source === 'morsure' && m.cuirasse && mob.mode !== 'dead') poseEffet(state, mob, 'ralenti', { k: 1 - m.cuirasse, duree: 2.5, sort: 'cuirasse_de_glace' });
  }
  if (h.shield) {
    const a = Math.min(h.shield.amount, left);
    h.shield.amount -= a; h.shield.pris += a;
    left -= a;
    if (m.riposte) h.riposte = true;
    emit(state, 'absorb', { amount: a, x: h.x, z: h.z, fromId });
    if (h.shield.amount <= 0) finBouclier(state, 'brise');
  }
  finRepas(state);
  if (left > 0) {
    h.hp = Math.max(0, h.hp - left);
    emit(state, 'hit', { source, target: 'hero', amount: left, x: h.x, z: h.z, fromId });
  }
  if (h.hp <= 0) meurt(state);
  else {
    if (m.sursaut && h.sursaut <= 0 && h.hp < h.maxHp * 0.3) { h.sursaut = 60; soin(state, h.maxHp * m.sursaut); }
    if (mob && !getTarget(state)) selectTarget(state, mob.id, true);
  }
  return left;
}

function finBouclier(state, reason) {
  const h = state.hero, s = h.shield;
  h.shield = null;
  emit(state, 'shield_end', { reason });
  if (h.mods.eclats && s.pris > 0) explose(state, 'eclats', h.x, h.z, 4, s.pris * h.mods.eclats);
}

function meurt(state) {
  const h = state.hero;
  h.alive = false; h.deadT = 0;
  if (h.incante) finIncante(state, false);
  h.blow = h.whirl = h.charge = h.bond = h.shield = h.mur = h.queued = null;
  h.targetId = h.amiId = null; h.attaque = false;
  enleveEffets(state, h);
  emit(state, 'hero_death', { x: h.x, z: h.z });
  for (const w of state.mobs) {
    if (w.mode === 'chase') apprendGestes(state, w);
    if (w.mode === 'chase' || w.mode === 'alert') goHome(state, w);
  }
}

/** Rend de la vie. */
export function soin(state, amount) {
  const h = state.hero, a = Math.min(h.maxHp - h.hp, Math.round(amount));
  if (!h.alive || a <= 0) return;
  h.hp += a;
  emit(state, 'soin', { target: 'hero', amount: a });
}
/** Remet le personnage en pleine forme (au refuge, une quête…). */
export function soigne(state) {
  soin(state, state.hero.maxHp);
  enleveEffets(state, state.hero);
}

export const refus = (code) => ({ ok: false, code, reason: RAISONS[code] || '' });
