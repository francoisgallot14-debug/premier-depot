// Les sorts : savoir s'ils peuvent partir, les lancer, les incanter, et tout ce qui vole ou reste au sol.
// Les chiffres sont dans data.js et classes.js, les talents dans talents.js.
import { SOLDAT, SORTS, RAISONS } from './data.js';
import { CLASSES } from './classes.js';
import { collide } from './map.js';
import { angleDiff, clamp, dist, emit, entre, yawTo } from './outils.js';
import { enleveEffet, estGele, poseEffet } from './effets.js';
import {
  ecart, faitFace, fight, getTarget, hurtHero, landBlow, refus, soin, startBlow, targetDistance,
} from './heros.js';
import { getWolf, hurtMob } from './mobs.js';

const MEMOIRE_TOUCHE = 0.3;       // un sort demandé juste avant d'être prêt part dès qu'il l'est
const ATTENTE_FACE = 0.7;         // une incantation finie attend un peu que le joueur se tourne vers sa cible
const DECISIF = 1.8;              // un coup décisif
const VIRAGE = 1.5;               // radians par seconde : un projectile qui te cherche vire lentement, un vrai crochet le sème
const vise = (s) => s.type === 'tir' || s.type === 'frappe' || s.type === 'charge';     // ceux qui demandent une cible

// ───────────────────────── Peut-il partir ? ─────────────────────────

/** Portée d'un sort, talents compris. */
export function porteeSort(state, id) {
  const s = SORTS[id], h = state.hero;
  return id === 'charge' ? s.porteeMax : s.type === 'frappe' ? SOLDAT.portee : (s.portee || 0) + (s.portee && s.classe !== 'soldat' ? h.mods.portee : 0);
}
/** Recharge d'un sort, talents compris. */
export function rechargeSort(state, id) {
  const m = state.hero.mods;
  return SORTS[id].recharge - (id === 'piege' ? m.piegeRecharge : id === 'eclat_givre' ? m.eclatRecharge : 0);
}
/** Durée de l'incantation : 0 si elle part tout de suite. */
export function dureeIncantation(state, id) {
  const h = state.hero, s = SORTS[id];
  if (!s.incantation || (id === 'tir_appuye' && h.sansViser > 0) || (id === 'boule_braise' && h.flammeche)) return 0;
  return s.incantation - (id === 'boule_braise' ? h.mods.incanteVite : 0);
}

function raison(state, id) {
  const h = state.hero, s = SORTS[id], d = targetDistance(state);
  const garde = s.type === 'garde';                 // une protection part toujours, même en pleine Charge
  if (!h.alive) return 'mort';
  if (!h.sorts.includes(id)) return 'pas_appris';
  if (h.effets.etourdi) return 'etourdi';
  if (!garde && h.whirl) return 'canalise';
  if (!garde && h.charge) return 'charge';
  if (!garde && h.bond) return 'bond';
  if (!garde && h.incante) return 'incante';
  if (h.cds[id] > 0) return 'recharge';
  if (h.effets.racine && (id === 'charge' || (id === 'derobade' && !h.mods.bondLibre))) return 'racine';
  if (vise(s)) {
    if (d === Infinity) return 'sans_cible';
    if (s.porteeMin && d < s.porteeMin) return 'trop_pres';
    if (d > porteeSort(state, id)) return 'trop_loin';
    if (!s.sansFace && !faitFace(state)) return 'pas_en_face';
  }
  if (s.type === 'zone_sol' && d !== Infinity && d > porteeSort(state, id)) return 'trop_loin';
  return null;
}

/** Temps qu'il reste à l'effet du sort (sur soi, ou sur la cible), pour la barre. */
function enCours(state, id) {
  const h = state.hero, s = SORTS[id];
  if (id === 'tourbillon') return h.whirl ? h.whirl.dur - h.whirl.t : 0;
  if (id === 'charge') return h.charge ? 1 : 0;
  if (id === 'mur_acier') return h.mur ? h.mur.t : 0;
  if (s.type === 'garde') return h.shield ? h.shield.t : 0;
  const c = getTarget(state);
  if (c && (id === 'bolas' || s.effets)) for (const e in c.effets) if (c.effets[e]?.sort === id && e !== 'poison') return c.effets[e].t;
  return 0;
}

/** État d'un sort pour la barre : prêt ou non, pourquoi, temps de recharge, effet en cours. */
export function spellStatus(state, id) {
  const code = raison(state, id);
  return {
    id, usable: !code, code, reason: code ? RAISONS[code] : '',
    cd: state.hero.cds[id], cdMax: rechargeSort(state, id), active: enCours(state, id), activeMax: SORTS[id].duree || 0,
  };
}

// ───────────────────────── Lancer ─────────────────────────

/** Lance un sort. Renvoie {ok:true} ou {ok:false, code, reason}. */
export function castSpell(state, id) {
  const h = state.hero, s = SORTS[id];
  if (!s || !Object.hasOwn(SORTS, id)) return { ok: false, code: 'inconnu', reason: '' };
  const code = raison(state, id);
  if (code) {
    const wait = code === 'recharge' ? h.cds[id] : code === 'canalise' ? h.whirl.dur - h.whirl.t : code === 'incante' ? h.incante.dur - h.incante.t : code === 'bond' ? h.bond.dur - h.bond.t : Infinity;
    if (wait <= MEMOIRE_TOUCHE || (code === 'bond' && h.cds[id] <= MEMOIRE_TOUCHE)) {
      h.queued = { id, t: wait + 0.05 + MEMOIRE_TOUCHE };
      return { ok: true, queued: true };
    }
    // demandé pendant la Charge : le sort part à l'arrivée
    if (code === 'charge' && h.cds[id] <= MEMOIRE_TOUCHE) {
      h.queued = { id, t: SORTS.charge.dureeMax - h.charge.t + MEMOIRE_TOUCHE };
      return { ok: true, queued: true };
    }
    return refus(code);
  }
  h.queued = null;
  const dur = dureeIncantation(state, id);
  if (dur > 0) {
    landBlow(state);                      // une flèche déjà partie touche avant
    h.blow = null;
    h.incante = { id, t: 0, dur, targetId: h.targetId };
    fight(state);
    emit(state, 'incante', { id, dur });
    return { ok: true };
  }
  if (id === 'tir_appuye') h.sansViser = 0;
  if (id === 'boule_braise') h.flammeche = false;
  part(state, id);
  return { ok: true };
}

/** Le sort part vraiment : sa recharge commence. */
function part(state, id) {
  const h = state.hero, s = SORTS[id], cible = getTarget(state);
  h.cds[id] = rechargeSort(state, id);
  emit(state, 'sort', { id, targetId: h.targetId, x: h.x, z: h.z });
  if (id === 'tourbillon') {
    landBlow(state);
    h.blow = null;
    h.whirl = { t: 0, nextTick: s.premierCoup, ticks: 0, dur: s.duree + h.mods.tourbillonDuree };
    emit(state, 'whirl_start', { x: h.x, z: h.z });
  } else if (id === 'mur_acier') {
    h.mur = { t: s.duree + h.mods.murDuree };
    emit(state, 'mur_debut', { duree: h.mur.t });
  } else if (s.type === 'garde') {
    const amount = Math.round(s.absorption * h.vigueur * (1 + h.mods.garde));
    h.shield = { amount, max: amount, t: s.duree, sort: id, pris: 0 };
    emit(state, 'shield_start', { x: h.x, z: h.z, sort: id });
  } else if (s.type === 'charge') {
    const d = dist(h, cible);
    h.blow = null;
    h.charge = { t: 0, targetId: cible.id, dx: (cible.x - h.x) / d, dz: (cible.z - h.z) / d };
    fight(state);
    emit(state, 'charge_start', { x: h.x, z: h.z, targetId: cible.id });
  } else if (s.type === 'bond') {
    bondit(state, id);
  } else {
    landBlow(state); // un coup normal déjà parti touche avant
    startBlow(state, id);
    if (!s.impact) landBlow(state);
  }
}

export function stepIncante(state, dt) {
  const h = state.hero, i = h.incante, s = SORTS[i.id];
  i.t += dt;
  fight(state);
  const cible = getTarget(state);
  if (vise(s) && !cible) { finIncante(state, false); return; }
  if (h.effets.etourdi) { finIncante(state, false); return; }
  if (i.t < i.dur) return;
  if (vise(s) && !faitFace(state, 0.35)) {           // il attend qu'on se tourne vers la cible
    if (i.t < i.dur + ATTENTE_FACE) return;
    finIncante(state, false);
    emit(state, 'pas_en_face', { targetId: h.targetId });
    return;
  }
  if (vise(s) && ecart(h, cible) > porteeSort(state, i.id) + 5) { finIncante(state, false); return; }
  finIncante(state, true);
  part(state, i.id);
}
export function finIncante(state, ok) {
  const { id } = state.hero.incante;
  state.hero.incante = null;
  emit(state, 'incante_fin', { id, ok });
}

/** Dérobade (en arrière) et Saut de brume (là où l'on marche) : on s'arrête au premier obstacle. */
const _p = { x: 0, z: 0 };
function bondit(state, id) {
  const h = state.hero, s = SORTS[id];
  let dx = -Math.sin(h.yaw), dz = -Math.cos(h.yaw);
  if (s.sens === 'marche') {
    const v = Math.hypot(h.vx, h.vz);
    if (v > 0.6) { dx = h.vx / v; dz = h.vz / v; } else { dx = -dx; dz = -dz; }
  }
  let x = h.x, z = h.z;
  for (let d = 0.25; d <= s.distance; d += 0.25) {
    _p.x = h.x + dx * d; _p.z = h.z + dz * d;
    const vx = _p.x, vz = _p.z;
    collide(state.map, _p, SOLDAT.rayon);
    if (Math.hypot(_p.x - vx, _p.z - vz) < 0.02) { x = vx; z = vz; }
    else if (s.sens !== 'marche') break;            // on se téléporte derrière un arbre, on ne saute pas à travers
  }
  const m = h.mods;
  landBlow(state);
  h.blow = null;
  if (id === 'saut_brume' || m.bondLibre) { enleveEffet(state, h, 'racine'); enleveEffet(state, h, 'ralenti'); }
  if (id === 'derobade' && m.bondLibre) h.sansViser = s.vol + m.bondLibre;
  if (id === 'derobade' && m.bondPiege) posePiege(state, h.x, h.z);
  if (id === 'saut_brume' && m.brumeTrace) zone(state, { genre: 'brume', de: 'hero', x: h.x, z: h.z, rayon: 3, duree: 5, effets: { ralenti: { k: m.brumeTrace, duree: 1 } } });
  h.bond = { t: 0, dur: s.vol, x0: h.x, z0: h.z, x1: x, z1: z, genre: id };
  emit(state, 'bond', { x0: h.x, z0: h.z, x, z, genre: id });
}

// ───────────────────────── Toucher ─────────────────────────

/** Le geste arrive au bout : attaque automatique ou sort. `b` : {kind, targetId}. */
export function toucheDuCoup(state, b) {
  const h = state.hero, w = b.targetId == null ? null : getWolf(state, b.targetId), id = b.kind;
  const s = id === 'auto' ? null : SORTS[id], vivant = w && w.mode !== 'dead';
  if (s?.type === 'zone_soi') { ondeFroide(state, id); return; }
  if (s?.type === 'piege') { posePiege(state, h.x, h.z); return; }
  if (s?.type === 'zone_sol') {
    const c = vivant ? w : { x: h.x + Math.sin(h.yaw) * 9, z: h.z + Math.cos(h.yaw) * 9 };
    zone(state, { genre: id, de: 'hero', x: c.x, z: c.z, rayon: s.rayon, delai: s.delai, duree: s.duree + (id === 'pluie_fleches' ? h.mods.pluieDuree : 0), intervalle: s.intervalle, degats: s.degats, effets: s.effets, sort: id });
    return;
  }
  if (!vivant) return;
  if (s?.type === 'tir' || (!s && CLASSES[h.classe].projectile)) { lanceTir(state, w, id); return; }
  // à l'épée
  if (ecart(h, w) > SOLDAT.portee + 0.8 || Math.abs(angleDiff(h.yaw, yawTo(h, w))) > SOLDAT.face + 0.5) return;
  if (id === 'entaille' && h.mods.entailleLarge) {
    for (const o of state.mobs) if (o !== w && o.mode !== 'dead' && ecart(h, o) <= SOLDAT.portee + 0.5 && Math.abs(angleDiff(h.yaw, yawTo(h, o))) <= SOLDAT.face) entaille(state, o);
  }
  if (id === 'entaille') entaille(state, w);
  else inflige(state, w, s ? s.degats : CLASSES[h.classe].degats, id, s);
}

function entaille(state, w) {
  inflige(state, w, SORTS.entaille.degats, 'entaille', SORTS.entaille);
  if (w.mode !== 'dead') saigne(state, w);
}
function saigne(state, w) {
  const s = SORTS.entaille, m = state.hero.mods;
  poseEffet(state, w, 'saigne', { parSeconde: s.saignement * state.hero.force * (1 + m.saigne), duree: s.dureeSaignement + m.saigneDuree, intervalle: s.intervalle, sort: 'entaille' });
}

/**
 * Un coup du personnage. Rassemble tout ce qui change ses dégâts : force, talents, état de la cible, coup décisif.
 * @param {string} source 'auto' ou l'id du sort (pour l'affichage)
 */
export function inflige(state, w, degats, source, s = null, k = 1) {
  const h = state.hero, m = h.mods, auto = source === 'auto', arc = h.classe === 'rodeur';
  k *= h.force;
  if (auto) {
    k *= 1 + m.auto;
    if (h.riposte) { k *= 1 + m.riposte; h.riposte = false; }
  } else {
    k *= 1 + m.sorts;
    if (source === 'tir_appuye' || source === 'perce_coeur') k *= 1 + m.tirAppuye;
    else if (source === 'eclat_givre' || source === 'onde_froide') k *= 1 + m.eclat;
    else if (source === 'piege') k *= 1 + m.piege;
    else if (source === 'coup_de_grace' && w.hp < w.maxHp * s.seuil) k *= s.force;
    if (w.effets.brule) k *= 1 + m.surBrulant;
  }
  if (arc && m.patience && h.immobile >= 0.5 && source !== 'pluie_fleches' && source !== 'piege') k *= 1 + m.patience;
  if (m.surGele && estGele(w)) k *= 1 + m.surGele;
  if (m.acheve && w.hp < w.maxHp * 0.35) k *= 1 + m.acheve;
  if (m.acharne && source !== 'pluie_fleches') {
    if (!h.piste || h.piste.id !== w.id) h.piste = { id: w.id, n: 0 };
    k *= 1 + m.acharne * h.piste.n;
    h.piste.n = Math.min(5, h.piste.n + 1);
  }
  const decisif = m.decisif > 0 && state.rng.next() < m.decisif;
  if (decisif) { k *= DECISIF; if (m.soif) soin(state, h.maxHp * m.soif); }
  let amount = entre(state, degats) * k;
  // la glace du Tombeau se brise au premier coup
  const glace = w.effets.etourdi?.glace;
  if (glace && source !== 'tombeau_glace') {
    amount += glace;
    enleveEffet(state, w, 'etourdi');
    emit(state, 'brise', { targetId: w.id, x: w.x, z: w.z });
  }
  if (source === 'boule_braise' && m.briser && (w.effets.racine || glace)) {
    amount *= 1 + m.briser;
    enleveEffet(state, w, 'racine');
    if (!glace) emit(state, 'brise', { targetId: w.id, x: w.x, z: w.z });
  }
  hurtMob(state, w, Math.max(1, Math.round(amount)), source, decisif);
}

/** Pose sur la cible les effets écrits dans la fiche d'un sort. */
function poseEffetsDuSort(state, w, s) {
  if (w.mode === 'dead' || !s.effets) return;
  const h = state.hero, m = h.mods;
  for (const [type, e] of Object.entries(s.effets)) {
    const plus = type === 'racine' && s.id === 'onde_froide' ? m.ondeDuree : 0;
    if (type === 'brule') brule(state, w, e, s.id);
    else if (type === 'poison') empoisonne(state, w, e.parSeconde, e.duree);
    else poseEffet(state, w, type, { k: e.k, duree: e.duree + plus, sort: s.id, glace: s.brise ? entre(state, s.brise) * h.force * (1 + m.sorts) : null });
  }
}
const brule = (state, w, e, sort) => poseEffet(state, w, 'brule', { parSeconde: e.parSeconde * state.hero.force * (1 + state.hero.mods.brule), duree: e.duree, sort });
function empoisonne(state, w, parSeconde, duree) {
  const h = state.hero, m = h.mods;
  poseEffet(state, w, 'poison', { parSeconde: parSeconde * h.force, duree: duree + m.poisonDuree, sort: 'poison' });
  if (m.venin) poseEffet(state, w, 'ralenti', { k: 1 - m.venin, duree: duree + m.poisonDuree, sort: 'venin' });
}

function ondeFroide(state, id) {
  const h = state.hero, s = SORTS[id];
  let hits = 0;
  for (const w of state.mobs) {
    if (w.mode === 'dead' || ecart(h, w) > s.rayon) continue;
    hits++;
    inflige(state, w, s.degats, id, s);
    poseEffetsDuSort(state, w, s);
  }
  emit(state, 'onde', { genre: id, x: h.x, z: h.z, rayon: s.rayon, hits });
}

/** Une explosion : des dégâts déjà calculés, à tout ce qui est autour. */
export function explose(state, genre, x, z, rayon, degats, saufId = null, effet = null) {
  let hits = 0;
  for (const w of state.mobs) {
    if (w.mode === 'dead' || w.id === saufId || Math.hypot(w.x - x, w.z - z) - (w.rayon - 0.5) > rayon) continue;
    hits++;
    hurtMob(state, w, Math.max(1, Math.round(degats)), genre);
    if (effet && w.mode !== 'dead') effet(w);
  }
  emit(state, 'explosion', { genre, x, z, rayon, hits });
}

export function stepWhirl(state, dt) {
  const h = state.hero, s = SORTS.tourbillon, w = h.whirl;
  w.t += dt;
  while (w.nextTick <= w.t && w.nextTick < w.dur) {
    w.nextTick += s.intervalle;
    w.ticks++;
    let hits = 0;
    for (const mob of state.mobs) {
      if (mob.mode === 'dead' || ecart(h, mob) > s.rayon) continue;
      hits++;
      inflige(state, mob, s.degats, 'tourbillon', s);
      if (mob.mode === 'dead') continue;
      if (h.mods.tourbillonSaigne && !mob.effets.saigne) saigne(state, mob);
      if (h.mods.tourbillonGarde) poseEffet(state, mob, 'ralenti', { k: 0.6, duree: 1.5, sort: 'tourbillon_de_fer' });
    }
    emit(state, 'whirl_tick', { x: h.x, z: h.z, hits });
  }
  if (w.t >= w.dur) {
    h.whirl = null;
    h.swingCd = Math.min(h.swingCd, 0.25);
    emit(state, 'whirl_end', {});
  }
}

// ───────────────────────── Ce qui vole ─────────────────────────
// state.tirs : { uid, genre, de ('hero' ou id du monstre), targetId, x, z (départ), t, dur, px, pz (où il est) }
//  du joueur, ou « cherche » : il va vers sa cible ; des monstres : tout droit, jusqu'à (x1, z1) — un arbre l'arrête.

function lanceTir(state, w, id) {
  const h = state.hero, auto = id === 'auto', s = auto ? null : SORTS[id], c = CLASSES[h.classe];
  const dur = Math.max(0.12, dist(h, w) / (auto ? c.vol : s.vitesseVol)), genre = auto ? c.projectile : id, uid = state.prochainUidTir++;
  state.tirs.push({ uid, genre, de: 'hero', targetId: w.id, x: h.x, z: h.z, t: 0, dur, px: h.x, pz: h.z, sort: id, x1: null, z1: null });
  if (id === 'bolas') emit(state, 'bolas_throw', { targetId: w.id, x: h.x, z: h.z, dur });
  emit(state, 'tir', { uid, genre, de: 'hero', x: h.x, z: h.z, targetId: w.id, dur });
}

/** Un tir du personnage arrive sur sa cible. */
function arrive(state, tir, w) {
  const h = state.hero, m = h.mods, id = tir.sort;
  if (id === 'auto') {
    inflige(state, w, CLASSES[h.classe].degats, 'auto');
    if (m.flammeche && h.classe === 'mage' && ++h.etincelles >= m.flammeche) { h.etincelles = 0; h.flammeche = true; h.cds.boule_braise = 0; emit(state, 'flammeche', {}); }
    if (m.rebond && !tir.rebond) {
      const o = voisin(state, w, 7);
      if (o) {
        const uid = state.prochainUidTir++, dur = Math.max(0.12, dist(w, o) / CLASSES.mage.vol);
        state.tirs.push({ uid, genre: tir.genre, de: 'hero', targetId: o.id, x: w.x, z: w.z, t: 0, dur, px: w.x, pz: w.z, sort: 'rebond', x1: null, z1: null });
        emit(state, 'tir', { uid, genre: tir.genre, de: 'hero', x: w.x, z: w.z, targetId: o.id, dur });
      }
    }
    return;
  }
  if (id === 'rebond') { inflige(state, w, CLASSES.mage.degats, 'auto', null, m.rebond); return; }
  const s = SORTS[id];
  if (id === 'nasse') {
    for (const o of state.mobs) if (o.mode !== 'dead' && Math.hypot(o.x - w.x, o.z - w.z) <= s.rayon) { inflige(state, o, s.degats, id, s); poseEffetsDuSort(state, o, s); }
    emit(state, 'explosion', { genre: id, x: w.x, z: w.z, rayon: s.rayon, hits: 0 });
    return;
  }
  if (id === 'bolas') {
    accroche(state, w);
    const o = m.bolasDouble ? voisin(state, w, m.bolasDouble) : null;
    if (o) accroche(state, o);
    return;
  }
  inflige(state, w, s.degats, id, s, tir.part || 1);
  poseEffetsDuSort(state, w, s);
  if (id === 'fleche_plombee') {
    if (m.plombeeMarque && w.mode !== 'dead') poseEffet(state, w, 'marque', { k: m.plombeeMarque, duree: s.effets.ralenti.duree, sort: id });
    if (m.empoisonne && w.mode !== 'dead') empoisonne(state, w, m.empoisonne, 6);
  }
  if (id === 'boule_braise' && m.braiseEclate) {
    const e = s.effets.brule;
    explose(state, 'cendres', w.x, w.z, 3.5, entre(state, s.degats) * h.force * (1 + m.sorts) * m.braiseEclate, w.id, (o) => brule(state, o, e, id));
  }
  if (id === 'eclat_givre' && m.eclatMultiple && !tir.part) {
    let reste = m.eclatMultiple;
    for (const o of state.mobs) {
      if (o === w || o.mode === 'dead' || !reste || dist(o, w) > 7) continue;
      reste--;
      const uid = state.prochainUidTir++, dur = Math.max(0.12, dist(w, o) / s.vitesseVol);
      state.tirs.push({ uid, genre: id, de: 'hero', targetId: o.id, x: w.x, z: w.z, t: 0, dur, px: w.x, pz: w.z, sort: id, part: 0.6, x1: null, z1: null });
      emit(state, 'tir', { uid, genre: id, de: 'hero', x: w.x, z: w.z, targetId: o.id, dur });
    }
  }
  if (id === 'tir_appuye' && m.traverse) {
    // la flèche continue tout droit derrière la cible
    const yaw = Math.atan2(w.x - tir.x, w.z - tir.z), sx = Math.sin(yaw), sz = Math.cos(yaw);
    for (const o of state.mobs) {
      if (o === w || o.mode === 'dead') continue;
      const dx = o.x - w.x, dz = o.z - w.z, loin = dx * sx + dz * sz;
      if (loin > 0 && loin <= m.traverse && Math.abs(dx * sz - dz * sx) <= o.rayon + 0.6) inflige(state, o, s.degats, id, s);
    }
  }
}

function accroche(state, w) {
  const s = SORTS.bolas;
  inflige(state, w, s.degats, 'bolas', s);
  if (w.mode !== 'dead') poseEffet(state, w, 'ralenti', { k: s.vitesseCible, duree: s.duree, sort: 'bolas' });
}
/** Le monstre vivant le plus proche d'un autre, à moins de `r` mètres. */
function voisin(state, w, r) {
  let best = null, bd = r;
  for (const o of state.mobs) {
    if (o === w || o.mode === 'dead') continue;
    const d = dist(o, w);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// Un tir droit s'arrête contre un tronc ou un rocher. (Fonction et variables à part : rien n'est créé à chaque image.)
let bx = 0, bz = 0, bloque = false;
const contreObstacle = (o) => { if (Math.hypot(o.x - bx, o.z - bz) < o.r) bloque = true; };

export function stepTirs(state, dt) {
  const h = state.hero;
  for (let i = state.tirs.length - 1; i >= 0; i--) {
    const t = state.tirs[i];
    t.t += dt;
    if (t.de === 'hero') {
      const w = getWolf(state, t.targetId), vivant = w && w.mode !== 'dead';
      if (vivant && t.t < t.dur) { const u = t.t / t.dur; t.px = t.x + (w.x - t.x) * u; t.pz = t.z + (w.z - t.z) * u; continue; }
      state.tirs.splice(i, 1);
      if (vivant) arrive(state, t, w);
      emit(state, 'tir_touche', { uid: t.uid, genre: t.genre, x: vivant ? w.x : t.px, z: vivant ? w.z : t.pz, target: vivant ? w.id : null });
      continue;
    }
    // un tir de monstre
    const ax = t.px, az = t.pz;
    if (t.cherche && h.alive) {                     // il tourne vers le personnage, sans virer trop court
      const d = clamp(angleDiff(t.yaw, Math.atan2(h.x - t.px, h.z - t.pz)), -VIRAGE * dt, VIRAGE * dt);
      t.yaw += d;
    }
    t.px += Math.sin(t.yaw) * t.vitesse * dt; t.pz += Math.cos(t.yaw) * t.vitesse * dt;
    let target = null, fini = t.t >= t.dur;
    if (h.alive && !h.bond && distSeg(h.x, h.z, ax, az, t.px, t.pz) <= t.rayon) {
      target = 'hero'; fini = true;
    } else {
      bx = t.px; bz = t.pz; bloque = false;
      state.map.forNear(bx, bz, 0.1, contreObstacle);
      if (bloque) fini = true;
    }
    if (!fini) continue;
    state.tirs.splice(i, 1);
    emit(state, 'tir_touche', { uid: t.uid, genre: t.genre, x: t.px, z: t.pz, target });
    if (target) {
      const mob = getWolf(state, t.de), pris = hurtHero(state, t.degats, mob, t.technique ? 'technique' : 'tir');
      if (t.technique) emit(state, 'technique_touche', { uid: t.technique, x: h.x, z: h.z, touche: true });
      if (t.effets && h.alive) for (const type in t.effets) poseEffet(state, h, type, t.effets[type]);
      if (t.draine && mob && mob.mode !== 'dead') mob.hp = Math.min(mob.maxHp, mob.hp + Math.round(pris * t.draine));
    }
  }
}
function distSeg(px, pz, ax, az, bx2, bz2) {
  const dx = bx2 - ax, dz = bz2 - az, u = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - ax - dx * u, pz - az - dz * u);
}

// ───────────────────────── Ce qui reste au sol ─────────────────────────
// state.zonesSol : { uid, genre, de, x, z, rayon, t (temps écoulé), delai, duree, … }

/** Pose une zone au sol. duree 0 : elle ne frappe qu'une fois, à la fin du délai. suit : id du monstre qu'elle accompagne. */
export function zone(state, z) {
  const o = { uid: state.prochainUidTir++, genre: z.genre, de: z.de, x: z.x, z: z.z, rayon: z.rayon, t: 0, delai: z.delai || 0, duree: z.duree || 0, intervalle: z.intervalle || 0.5, next: 0, degats: z.degats || null, effets: z.effets || null, sort: z.sort || null, suit: z.suit ?? null };
  state.zonesSol.push(o);
  emit(state, 'zone_sol', { uid: o.uid, genre: o.genre, de: o.de, x: o.x, z: o.z, rayon: o.rayon, delai: o.delai, duree: o.duree });
  return o;
}

function posePiege(state, x, z) {
  const s = SORTS.piege, max = s.max + state.hero.mods.deuxPieges, poses = state.zonesSol.filter((o) => o.genre === 'piege');
  if (poses.length >= max) finZone(state, state.zonesSol.indexOf(poses[0]));
  zone(state, { genre: 'piege', de: 'hero', x, z, rayon: s.rayon, delai: s.arme, duree: s.duree, degats: s.degats, effets: s.effets, sort: 'piege' });
}

function finZone(state, i) {
  const [z] = state.zonesSol.splice(i, 1);
  emit(state, 'zone_fin', { uid: z.uid, genre: z.genre, x: z.x, z: z.z });
}

export function stepZones(state, dt) {
  for (let i = state.zonesSol.length - 1; i >= 0; i--) {
    const z = state.zonesSol[i];
    if (!z) continue;                               // une explosion a pu en enlever
    z.t += dt;
    if (z.suit != null) {
      const m = getWolf(state, z.suit);
      if (!m || m.mode !== 'chase' || m.effets.etourdi) { finZone(state, i); continue; }
      z.x = m.x; z.z = m.z;
    }
    if (z.t < z.delai) continue;
    if (z.genre === 'piege') { if (piegeSeReferme(state, z) || z.t >= z.delai + z.duree) finZone(state, state.zonesSol.indexOf(z)); continue; }
    while (z.next <= z.t - z.delai && (z.next < z.duree - 1e-6 || (z.duree === 0 && z.next === 0))) {
      z.next += z.intervalle;
      frappeZone(state, z);
    }
    if (z.t < z.delai + z.duree) continue;
    const k = state.zonesSol.indexOf(z);
    if (k >= 0) finZone(state, k);
    if (z.genre === 'colonne_feu' && state.hero.mods.solBrulant) {
      zone(state, { genre: 'flammes', de: 'hero', x: z.x, z: z.z, rayon: z.rayon, duree: state.hero.mods.solBrulant, intervalle: 0.5, degats: [5, 7] });
    }
  }
}

function frappeZone(state, z) {
  let hits = 0;
  if (z.de === 'hero') {
    for (const w of state.mobs) {
      if (w.mode === 'dead' || Math.hypot(w.x - z.x, w.z - z.z) - (w.rayon - 0.5) > z.rayon) continue;
      hits++;
      const s = z.sort ? SORTS[z.sort] : null;
      if (z.degats) inflige(state, w, z.degats, z.sort || z.genre, s);
      if (s) poseEffetsDuSort(state, w, s);
      else if (z.effets && w.mode !== 'dead') for (const type in z.effets) poseEffet(state, w, type, z.effets[type]);
    }
  } else {
    const h = state.hero;
    if (h.alive && !h.bond && Math.hypot(h.x - z.x, h.z - z.z) <= z.rayon) {
      hits = 1;
      if (z.degats) hurtHero(state, Math.max(1, Math.round(entre(state, z.degats))), getWolf(state, z.de), 'zone');
      if (z.effets && h.alive) for (const type in z.effets) poseEffet(state, h, type, z.effets[type]);
    }
  }
  emit(state, 'zone_tick', { uid: z.uid, genre: z.genre, x: z.x, z: z.z, rayon: z.rayon, hits });
}

function piegeSeReferme(state, z) {
  for (const w of state.mobs) {
    if (w.mode === 'dead' || w.haut > 2 || Math.hypot(w.x - z.x, w.z - z.z) > z.rayon + w.rayon - 0.5) continue;
    inflige(state, w, z.degats, 'piege', SORTS.piege);
    emit(state, 'piege_ferme', { uid: z.uid, x: z.x, z: z.z, targetId: w.id });
    if (w.mode === 'dead') return true;
    poseEffetsDuSort(state, w, SORTS.piege);
    if (state.hero.mods.empoisonne) empoisonne(state, w, state.hero.mods.empoisonne, 6);
    return true;
  }
  return false;
}

// ───────────────────────── Quand un monstre meurt ─────────────────────────

/** Les talents qui réagissent à la mort d'un monstre. Appelé par hurtMob, avant que ses effets disparaissent. */
export function monstreTue(state, w, source) {
  const h = state.hero, m = h.mods;
  if (!h.alive) return;
  if (m.elanTue) { h.elan = 3; h.cds.charge = 0; }
  if (m.curee) soin(state, h.maxHp * m.curee);
  if (source === 'coup_de_grace' || (m.tireRelance && (source === 'tir_appuye' || source === 'perce_coeur'))) h.cds[source] = 0;
  const p = w.effets.poison;
  if (m.contagion && p) {
    let passe = false;
    for (const o of state.mobs) {
      if (o === w || o.mode === 'dead' || dist(o, w) > m.contagion) continue;
      passe = true;
      poseEffet(state, o, 'poison', { parSeconde: p.parSeconde, duree: 6 + m.poisonDuree, sort: 'poison' });
    }
    if (passe) emit(state, 'explosion', { genre: 'contagion', x: w.x, z: w.z, rayon: m.contagion, hits: 0 });
  }
  if (m.brasier && w.effets.brule) {
    const e = SORTS.boule_braise.effets.brule;
    explose(state, 'brasier', w.x, w.z, 4, entre(state, SORTS.boule_braise.degats) * h.force * (1 + m.sorts), w.id, (o) => brule(state, o, e, 'boule_braise'));
  }
}

// ───────────────────────── Pour l'écran ─────────────────────────

const arrondi = (v) => Math.round(v);
/** Les vrais chiffres d'un sort pour ce personnage : [{ nom, valeur }], à montrer sous son texte. */
export function detailsSort(state, id) {
  const h = state.hero, m = h.mods, s = SORTS[id], out = [];
  const k = h.force * (1 + m.sorts) * (id === 'tir_appuye' || id === 'perce_coeur' ? 1 + m.tirAppuye : id === 'eclat_givre' || id === 'onde_froide' ? 1 + m.eclat : id === 'piege' ? 1 + m.piege : 1);
  const de = ([a, b]) => `${arrondi(a * k)} à ${arrondi(b * k)}`;
  if (s.degats) out.push({ nom: s.intervalle && s.duree && s.type !== 'frappe' ? 'Dégâts à chaque coup' : 'Dégâts', valeur: de(s.degats) });
  if (s.brise) out.push({ nom: 'Quand la glace se brise', valeur: de(s.brise) });
  if (s.absorption) out.push({ nom: 'Encaisse', valeur: String(arrondi(s.absorption * h.vigueur * (1 + m.garde))) });
  const dot = id === 'entaille' ? ['Saignement', s.saignement * (1 + m.saigne)] : s.effets?.brule ? ['Brûlure', s.effets.brule.parSeconde * (1 + m.brule)] : s.effets?.poison ? ['Poison', s.effets.poison.parSeconde] : null;
  if (dot) out.push({ nom: dot[0], valeur: `${arrondi(dot[1] * h.force)} par seconde` });
  if (vise(s) || s.type === 'zone_sol') out.push({ nom: 'Portée', valeur: s.type === 'frappe' ? 'au contact' : `${s.porteeMin ? `${s.porteeMin} à ` : ''}${String(porteeSort(state, id)).replace('.', ',')} m` });
  if (s.incantation) out.push({ nom: s.classe === 'mage' ? 'Incantation' : 'Visée', valeur: `${(s.incantation - (id === 'boule_braise' ? m.incanteVite : 0)).toFixed(1).replace('.', ',')} s` });
  out.push({ nom: 'Recharge', valeur: `${String(rechargeSort(state, id)).replace('.', ',')} s` });
  return out;
}
