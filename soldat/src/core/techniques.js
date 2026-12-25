// Les grosses attaques annoncées : une forme se dessine au sol, et le joueur a le temps d'en sortir.
// Les formes et les chiffres sont dans le bestiaire (voir « Les TECHNIQUES »). Ici : quand elles partent, comment elles avancent, qui elles touchent.
//
// state.annonces : les formes au sol en ce moment, { uid, id, nom, de (id du monstre), forme, x, z, yaw, rayon, angle, longueur, largeur, t, delai }.
// mob.technique  : { id, def, t, delai, reste, pause, ouvertes, touche, course, canal }, tant que le monstre est occupé par elle.
import { POURSUITE } from './data.js';
import { angleDiff, clamp, dist, emit, entre, turn, yawTo } from './outils.js';
import { poseEffet } from './effets.js';
import { hurtHero } from './heros.js';
import { zone } from './sorts.js';
import { getWolf, lancePar, poseMob, walk } from './mobs.js';
import { collide } from './map.js';

const VOL = 0.55;              // un bond quitte le sol 0,55 s avant de retomber
const ENSEMBLE = 2;            // au plus deux monstres ordinaires annoncent en même temps : sur un téléphone, il faut pouvoir lire
const DEUX_TOURS = Math.PI * 2;

// ───────────────────────── Choisir ─────────────────────────

/** Le monstre lance-t-il une technique maintenant ? Renvoie true s'il commence. */
export function choisitTechnique(state, w, d, dt) {
  const f = w.fiche;
  if (w.entree) { const def = w.entree; w.entree = null; commence(state, w, def); return true; }
  if ((w.repos -= dt * w.allant ** 2) > 0 || w.effets.racine) return false;
  const tour = f.tours[w.phase] || f.tours[0], h = state.hero;
  for (const i of tour) {
    const def = f.liste[i];
    if (w.attente[i] > 0 || !def.depuis || d < def.depuis[0] || d > def.depuis[1]) continue;
    if (def.arriere && Math.abs(angleDiff(w.yaw, yawTo(w, h))) < 1.7) continue;                      // la queue ne fouette que ce qui est derrière
    if (!def.arriere && !def.ou && def.forme !== 'appel' && Math.abs(angleDiff(w.yaw, yawTo(w, h))) > 1) continue;   // il s'est d'abord tourné vers toi
    if (w.rang === 'normal' && occupes(state) >= ENSEMBLE) return false;
    w.attente[i] = entre(state, def.recharge);
    commence(state, w, def);
    return true;
  }
  return false;
}
function occupes(state) {
  let n = 0;
  for (const o of state.mobs) if (o.technique && o.rang === 'normal') n++;
  return n;
}

function commence(state, w, def) {
  w.bite = null;
  w.pare = 0;
  w.technique = { id: def.id, def, t: 0, delai: def.delai, reste: (def.fois || 1) - 1, prochain: def.pause || 0, ouvertes: 0, touche: false, course: null, canal: 0 };
  if (def.forme === 'appel') {
    emit(state, 'appel', { id: w.id, x: w.x, z: w.z, delai: def.delai, espece: def.appelle.espece, n: def.appelle.n, nom: def.nom });
    return;
  }
  annonce(state, w, def);
}

/**
 * Où il vise : là où tu es. Mais un chef (ou un élite) qu'on promène depuis un moment sans qu'il touche vise là où tu vas :
 * courir toujours du même côté ne suffit plus, il faut regarder le sol et changer de direction (voir POURSUITE).
 */
const _vise = { x: 0, z: 0 };
function viseDevant(state, w, def) {
  const h = state.hero;
  if (w.rang === 'normal' || w.promene < POURSUITE.reprend[w.rang]) return h;
  const t = Math.min(def.delai, 1.4) * POURSUITE.devine;
  _vise.x = h.x + h.vx * t; _vise.z = h.z + h.vz * t;
  return collide(state.map, _vise, 0.4);
}

/** Dessine la ou les formes au sol. Elles ne bougent plus ensuite : ce qu'on voit est ce qui va frapper. */
function annonce(state, w, def) {
  const h = viseDevant(state, w, def), n = def.n || 1, face = yawTo(w, h) + (def.arriere ? Math.PI : 0), tour = n > 1 && def.forme === 'cercle' ? state.rng.range(0, DEUX_TOURS) : 0;
  for (let i = 0; i < n; i++) {
    let x = w.x, z = w.z, yaw = face;
    if (def.forme === 'cercle') {
      if (def.ou === 'joueur') { x = h.x; z = h.z; }
      if (i > 0) { const a = tour + (i / (n - 1)) * DEUX_TOURS; x += Math.sin(a) * def.ecart; z += Math.cos(a) * def.ecart; }   // le premier sur toi, les autres autour
    } else yaw += (i - (n - 1) / 2) * (def.ecart || 0);
    const a = {
      uid: state.prochainUidTir++, id: def.id, nom: def.nom, de: w.id, def, forme: def.forme, x, z, yaw,
      rayon: def.rayon || 0, angle: def.angle || 0, longueur: def.longueur || 0, largeur: def.largeur || 0, t: 0, delai: def.delai,
    };
    state.annonces.push(a);
    w.technique.ouvertes++;
    emit(state, 'technique', { id: def.id, uid: a.uid, de: w.id, espece: w.espece, nom: def.nom, forme: a.forme, x, z, yaw, rayon: a.rayon, angle: a.angle, longueur: a.longueur, largeur: a.largeur, delai: a.delai, genre: def.sol?.genre || def.tire?.genre || w.espece });
  }
  if (def.bondit) prepareBond(w, def, state.annonces[state.annonces.length - n]);
}

// ───────────────────────── Pendant ─────────────────────────

function prepareBond(w, def, a) {
  w.saut = { t: -(def.delai - (def.envol || VOL)), dur: def.envol || VOL, x0: w.x, z0: w.z, x1: a.x, z1: a.z, h: def.envol ? 6 : 1.9 };
}

/** Le monstre pendant sa technique : il se tourne, bondit, fonce, tournoie. */
export function stepTechnique(state, w, dt) {
  const q = w.technique, { def } = q, h = state.hero;
  q.t += dt;
  w.speed = 0;
  if (def.forme === 'appel') { if (q.t >= def.delai) { appelle(state, w, def.appelle); termine(state, w, true); } return; }
  // la suite de la série (trois bonds, trois flèches…)
  if (q.reste > 0 && (q.prochain -= dt) <= 0) { q.reste--; q.prochain = def.pause; annonce(state, w, def); }

  if (w.saut) stepSaut(state, w, dt);
  else if (q.course) stepCourse(state, w, q, dt);
  else if (q.canal > 0) {                                     // le moulinet : il avance vers toi en tournoyant
    q.canal -= dt;
    if (dist(w, h) > 1.4) walk(state, w, h, def.suit, 5, dt);
  } else if (q.ouvertes > 0 && !def.arriere) {
    const a = derniere(state, w);
    if (a) w.yaw = turn(w.yaw, a.forme === 'cercle' ? yawTo(w, h) : def.n > 1 ? yawTo(w, h) : a.yaw, 12 * dt);
  }
  if (w.technique !== q) return;
  if (!q.ouvertes && !q.reste && !q.course && !w.saut && !(q.canal > 0)) termine(state, w, q.touche);
}
function derniere(state, w) {
  for (let i = state.annonces.length - 1; i >= 0; i--) if (state.annonces[i].de === w.id) return state.annonces[i];
  return null;
}

function stepSaut(state, w, dt) {
  const s = w.saut, f = w.fiche;
  s.t += dt;
  if (s.t < 0) { w.yaw = turn(w.yaw, Math.atan2(s.x1 - w.x, s.z1 - w.z), 10 * dt); return; }
  if (s.t - dt < 0) { s.x0 = w.x; s.z0 = w.z; }
  const u = Math.min(1, s.t / s.dur), x = w.x, z = w.z;
  w.x = s.x0 + (s.x1 - s.x0) * u; w.z = s.z0 + (s.z1 - s.z0) * u;
  w.haut = f.hauteur + 4 * s.h * u * (1 - u);
  w.speed = Math.hypot(w.x - x, w.z - z) / dt;
  if (u >= 1) { w.saut = null; w.haut = f.hauteur; collide(state.map, w, w.rayon); }
}

/** Il fonce le long de la ligne annoncée. */
function stepCourse(state, w, q, dt) {
  const c = q.course, h = state.hero, { def } = q, x = w.x, z = w.z, v = Math.min(def.fonce * dt, c.reste);
  w.x += c.dx * v; w.z += c.dz * v; c.reste -= v; c.fait += v;
  const vx = w.x, vz = w.z;
  collide(state.map, w, w.rayon);
  if (Math.hypot(w.x - vx, w.z - vz) > 0.25) c.reste = 0;      // un arbre l'arrête net
  w.speed = Math.hypot(w.x - x, w.z - z) / dt;
  w.yaw = Math.atan2(c.dx, c.dz);
  if (!c.touche && h.alive && !h.bond && dist(w, h) <= def.largeur / 2 + 0.45 && dansLigne(c.a, h)) { c.touche = true; touche(state, w, c.a); }
  if (w.technique !== q) return;                               // ce coup l'a tué (renvoyé par le Mur d'acier), ou t'a tué : tout est déjà annulé
  if (def.sol && (c.trace -= v) <= 0) { c.trace = 2.6; laisseAuSol(state, w, def, w.x, w.z, def.largeur / 2 + 0.3); }
  if (c.reste > 0) return;
  if (!c.touche) emit(state, 'technique_touche', { uid: c.a.uid, x: w.x, z: w.z, touche: false });
  ferme(state, w, c.a);
  q.course = null;
}

function laisseAuSol(state, w, def, x, z, rayon) {
  const s = def.sol;
  zone(state, { genre: s.genre, de: w.id, x, z, rayon, duree: s.duree, intervalle: s.intervalle, degats: s.degats?.map((v) => v * w.forceT), effets: s.effets, suit: def.suit ? w.id : null });
}

// ───────────────────────── Le moment venu ─────────────────────────

const dansLigne = (a, p) => {
  const dx = p.x - a.x, dz = p.z - a.z, sx = Math.sin(a.yaw), sz = Math.cos(a.yaw), loin = dx * sx + dz * sz;
  return loin >= -0.3 && loin <= a.longueur && Math.abs(dx * sz - dz * sx) <= a.largeur / 2;
};
/** Un point est-il dans la forme ? On compte le milieu du personnage : un pied sur le bord, c'est dehors. */
export function dansForme(a, p) {
  if (a.forme === 'ligne') return dansLigne(a, p);
  const d = Math.hypot(p.x - a.x, p.z - a.z);
  return d <= a.rayon && (a.forme === 'cercle' || d < 0.3 || Math.abs(angleDiff(a.yaw, yawTo(a, p))) <= a.angle / 2);
}

export function stepAnnonces(state, dt) {
  const h = state.hero;
  // dans l'ordre où elles ont été annoncées
  for (let i = 0; i < state.annonces.length; i++) {
    const a = state.annonces[i], w = getWolf(state, a.de), { def } = a;
    if (a.t >= a.delai) continue;                              // déjà partie : c'est une course en cours
    a.t += dt;
    if (def.suit && w) { a.x = w.x; a.z = w.z; }
    if (a.t < a.delai || !w?.technique) continue;
    const q = w.technique;
    if (def.fonce) {
      const sx = Math.sin(a.yaw), sz = Math.cos(a.yaw);
      q.course = { a, dx: sx, dz: sz, reste: a.longueur, fait: 0, touche: false, trace: 1 };
      continue;
    }
    if (def.tire) {
      lancePar(state, w, a.yaw, { genre: def.tire.genre, vitesse: def.tire.vitesse, portee: a.longueur, rayon: a.largeur / 2, degats: entre(state, def.degats) * w.forceT, effets: def.effets, technique: a.uid });
      ferme(state, w, a); i--;
      continue;
    }
    const pris = h.alive && !h.bond && dansForme(a, h);
    if (pris) touche(state, w, a); else emit(state, 'technique_touche', { uid: a.uid, x: a.x, z: a.z, touche: false });
    if (def.sol) {
      laisseAuSol(state, w, def, a.x, a.z, a.rayon);
      if (def.suit) q.canal = def.sol.duree;
    }
    const avant = state.annonces.length;
    ferme(state, w, a);
    if (state.annonces.length < avant) i--;
    if (w.saut && !w.technique) w.saut = null;
  }
}

function touche(state, w, a) {
  const h = state.hero, { def } = a;
  if (w.technique) w.technique.touche = true;
  emit(state, 'technique_touche', { uid: a.uid, x: h.x, z: h.z, touche: true });
  hurtHero(state, Math.max(1, Math.round(entre(state, def.degats) * w.forceT)), w, 'technique');
  if (def.effets && h.alive) for (const type in def.effets) poseEffet(state, h, type, def.effets[type]);
}

function ferme(state, w, a, annulee = false) {
  const i = state.annonces.indexOf(a);
  if (i >= 0) state.annonces.splice(i, 1);
  if (w?.technique) w.technique.ouvertes = Math.max(0, w.technique.ouvertes - 1);
  emit(state, 'technique_fin', annulee ? { uid: a.uid, annulee } : { uid: a.uid });
}

function termine(state, w, touche) {
  const { def } = w.technique, f = w.fiche;
  w.technique = null;
  w.repos = entre(state, f.repos);
  w.biteCd = Math.max(w.biteCd, 0.5);
  w.haut = f.hauteur;
  if (!def.epuise) return;
  // touché, il se reprend vite ; manqué, il reste planté et déséquilibré : c'est le moment de frapper
  w.recup = w.recupMax = touche ? def.epuise * 0.4 : def.epuise;
  if (touche) return;
  w.desequilibre = def.epuise;
  emit(state, 'desequilibre', { id: w.id, duree: def.epuise, x: w.x, z: w.z });
}

/** Coupe court à ce qu'il préparait (étourdi, mort, rentré chez lui). */
export function annule(state, w) {
  if (!w.technique) return;
  finTechniques(state, w.id);
  w.technique = null;
  w.saut = null;
  w.haut = w.fiche.hauteur;
  w.repos = Math.max(w.repos, 1.5);
}
/** Efface les formes au sol d'un monstre (ou de tous). */
export function finTechniques(state, id = null) {
  for (let i = state.annonces.length - 1; i >= 0; i--) {
    const a = state.annonces[i];
    if (id == null || a.de === id) ferme(state, getWolf(state, a.de), a, true);
  }
}

/** Des renforts arrivent du bord de la clairière. */
function appelle(state, w, { espece, n }) {
  const h = state.hero, tour = state.rng.range(0, DEUX_TOURS);
  for (let i = 0; i < n; i++) {
    const a = tour + (i / n) * DEUX_TOURS, d = 8, lim = state.map.radius - 1;
    const x = clamp(w.x + Math.sin(a) * d, -lim, lim), z = clamp(w.z + Math.cos(a) * d, -lim, lim);
    const o = poseMob(state, espece, x, z, { niveau: w.niveau, renfort: true, maitre: w.id, camp: w.camp });
    collide(state.map, o, o.rayon);
    Object.assign(o, { homeX: w.homeX, homeZ: w.homeZ, mode: 'chase', yaw: yawTo(o, h), biteCd: 0.8 + i * 0.4 });
    emit(state, 'mob_apparait', { id: o.id, espece, x: o.x, z: o.z });
  }
}
