// Le monde vivant autour du personnage : gens, coffres, objets au sol, lieux à découvrir, portes entre les zones, Veilleuses.
// Ce fichier range l'état du monde et répond à une question simple : « que peut faire le bouton d'action, ici, maintenant ? »
import { ZONES } from './zones.js';
import { createMap, vivante } from './map.js';
import { createRng } from './rng.js';
import { PNJS, PAGES, INTRO, FIN_CHAPITRE, bavardage, dit, tenueDe } from './dialogues.js';
import { xpQuete, gagneXp } from './niveaux.js';
import { tireObjet, donneObjet, butinProche, noteButins, ramasser, relitButins, nomObjet } from './objets.js';
import { accordeMobs, creeMobs } from './mobs.js';
import { SOLDAT } from './data.js';
import { vrai } from './conditions.js';
import { GRADES } from './grades.js';
import { CAMP, RECRUES, choixRelais, exporteCamp, initCamp, majCamp, posteDe, promotionPrete, refusBrume, relaisUtile, sousLanterne } from './camp.js';
import { soigne } from './heros.js';
import { angleDiff, clamp, emit } from './outils.js';
import {
  OBJETS_QUETE, QUETES, attendParole, avanceLieu, avanceMort, avanceObjet, estPrete, lecture, lieuUtile, objetVoulu, present, quetesDuPnj, rangeQuetes, refaitSuivi, trouvePage, vaOu,
  gibierManquant, marqueur, paieSautees, verifieRecompenses,
} from './quetes.js';

/** Les réglages du monde. Durées en secondes de jeu : rien ne dépend de l'heure ni du jour, et rien n'est perdu à attendre. */
export const MONDE = {
  // à quelle distance le bouton d'action s'allume
  // (butin : il passe après tout le reste, sauf si l'on se tient dessus)
  portee: { pnj: 3, tableau: 2.6, relais: 2.6, coffre: 2.5, objet: 2.3, point: 2.7, veilleuse: 5.5, passage: 3.6, butin: 1.4 },
  decouverte: 0.05,                 // un lieu découvert donne 5 % d'un niveau
  coffre: {
    retour: 25 * 60,                // un petit coffre se remplit après 25 minutes de jeu
    loin: 22,                       // jamais sous les yeux du joueur
    xp: 0.02, objets: 1, raretes: { commun: 45, soigne: 45, rare: 10 },
  },
  coffreRare: {
    retour: 45 * 60,                // le coffre rare change de cache 45 minutes après avoir été ouvert
    lueur: 15,                      // l'image lui donne une lueur discrète à moins de 15 m
    xp: 0.12, objets: 2, raretes: { rare: 72, legendaire: 28 },
  },
  gibier: 14,                       // plus une seule bête debout de celles qu'une quête cherche : au bout de 14 s, la première tombée revient, même si on l'attend sur place
  rentre: 12,                       // un monstre qui rentre et n'avance plus pendant 12 s est remis chez lui (24 s si on le regarde)
  rare: 28,                         // une bête unique (La Borgne, Le Sonneur…) s'annonce à moins de 28 m
  brume: 7,                         // on n'explique la Blême qu'une fois toutes les 7 s
  salut: 5,                         // les gens se tournent vers toi à moins de 5 m
};

/** Ce qui s'affiche quand le bouton d'action ne peut rien faire. */
const REFUS = {
  rien: 'Il n’y a rien à faire ici',
  bleme: (porte) => `La Blême est trop épaisse. Il faut d’abord rallumer ${ZONES[porte.veilleuse].veilleuse.nom.replace(/^La /, 'la ')}.`,
  combat: 'Pas en plein combat',
};

const TIC = 0.2;                    // découvertes, coffres et repères : cinq fois par seconde suffisent
const loin2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const parmi = (rng, poids) => {
  let r = rng.next() * Object.values(poids).reduce((a, b) => a + b, 0);
  for (const k in poids) if ((r -= poids[k]) < 0) return k;
  return Object.keys(poids)[0];
};

// ───────────────────────── Départ, sauvegarde, changement de zone ─────────────────────────

/**
 * Installe le monde dans une partie. À appeler à la fin de createGame, quand state.hero, state.rng et state.rngButin existent.
 * opts (tout est facultatif, et vient d'exporteMonde) : { zone, quetes, coffres, caches, decouvertes, veilleuses, butins, camp }, à plat ou dans opts.monde.
 * opts.ouvert : la Blême ne ferme rien (essais, démonstrations). Une carte donnée exprès (opts.map) compte comme ouverte.
 * Ajoute à state : zone, quetes, camp, coffres, pnj, objetsSol, decouvertes, veilleuses, monde.
 */
export function initMonde(state, opts = {}) {
  const o = opts.monde && typeof opts.monde === 'object' ? opts.monde : opts, tab = (t) => (Array.isArray(t) ? t : []);
  state.zone = ZONES[state.zone] ? state.zone : ZONES[o.zone] ? o.zone : 'foret';
  state.map = vivante(state.map || createMap(state.zone, state.seed));
  state.quetes = rangeQuetes(o.quetes);
  verifieRecompenses(state);
  const lieux = Object.values(ZONES).flatMap((z) => z.lieux.map((l) => l.id));
  state.decouvertes = [...new Set(tab(o.decouvertes).filter((id) => lieux.includes(id)))];
  state.veilleuses = [...new Set(tab(o.veilleuses).filter((id) => ZONES[id]))];
  const m = state.monde = {
    attente: {},                    // petits coffres vides : secondes avant qu'ils se remplissent
    caches: {},                     // par zone : { id (la cache du coffre rare), attente }
    tours: {},                      // où chacun en est de ses bavardages
    butins: {},                     // ce qu'on a laissé au sol dans les autres zones
    sur: { x: state.hero.x, z: state.hero.z },
    rares: {},                      // les bêtes uniques déjà annoncées
    suivi: [], points: [], feu: false, change: true, horloge: 0, brumeT: -99,
    rattrape: null,                 // une partie d'avant le camp vient d'être rattrapée : ce qu'il faut en dire, une fois (voir initCamp)
    traine: false, attend: false,   // il reste à faire partir quelque chose (ou quelqu'un), et des monstres, dès qu'on sera loin
    proche: { type: '', id: null, action: '', nom: '', x: 0, z: 0, d: 0 }, procheT: -1, procheOk: false, procheNom: null, porte: null, rang: 0,
  };
  initCamp(state, o.camp, opts.ouvert || !!opts.map);
  const s = (v) => clamp(Number(v) || 0, 0, 1e5);
  const petits = Object.values(ZONES).flatMap((z) => z.coffres.map((c) => c.id));
  for (const id of petits) if (s(o.coffres?.[id])) m.attente[id] = s(o.coffres[id]);
  for (const z in ZONES) {
    const c = o.caches?.[z], connue = ZONES[z].caches.some((k) => k.id === c?.id);
    m.caches[z] = { id: connue ? c.id : tireCache(state, z), attente: connue ? s(c.attente) : 0 };
    const reste = relitButins(state, o.butins?.[z]);
    if (z === state.zone) state.butins.push(...reste); else if (reste.length) m.butins[z] = reste;
  }
  pose(state);
  if (m.rattrape) m.rattrape.donne = paieSautees(state, m.rattrape.ajoutees);
}

/** Ce qu'il faut garder du monde dans la sauvegarde (des nombres et des mots, rien d'autre). */
export function exporteMonde(state) {
  const { encours, faites, tableau, lots, pages, epingles } = state.quetes, coffres = {};
  for (const id in state.monde.attente) coffres[id] = Math.round(state.monde.attente[id]);
  const caches = Object.fromEntries(Object.entries(state.monde.caches).map(([z, c]) => [z, { id: c.id, attente: Math.round(c.attente) }]));
  const butins = {};
  for (const z in ZONES) { const l = noteButins(z === state.zone ? state.butins : state.monde.butins[z] || []); if (l.length) butins[z] = l; }
  return { zone: state.zone, quetes: { encours, faites, tableau, lots, pages, epingles }, coffres, caches, decouvertes: state.decouvertes, veilleuses: state.veilleuses, butins, camp: exporteCamp(state) };
}

const tireCache = (state, zone, sauf) => (state.rngButin || createRng(state.seed)).pick(ZONES[zone].caches.filter((c) => c.id !== sauf)).id;

const PORTE_ENTREE = 11.5;          // m : assez loin de la porte pour que son arche, dans le dos de la caméra, ne bouche pas la vue

/** Emmène le personnage dans une autre zone. Il arrive par la porte de la zone d'où il vient, sinon au départ. */
export function changeZone(state, id) {
  const Z = ZONES[id], h = state.hero, avant = state.zone;
  if (!Z) return { ok: false, code: 'inconnu', reason: REFUS.rien };
  if (state.butins?.length) state.monde.butins[avant] = state.butins;
  state.zone = id;
  state.map = vivante(createMap(id, state.seed));
  const porte = Z.passages.find((p) => p.vers === avant), y = porte ? porte.yaw : Z.depart.yaw;
  h.x = porte ? porte.x + Math.sin(arrivee(porte)) * PORTE_ENTREE : Z.depart.x;
  h.z = porte ? porte.z + Math.cos(arrivee(porte)) * PORTE_ENTREE : Z.depart.z;
  h.yaw = porte ? arrivee(porte) : y;
  h.vx = h.vz = h.speed = h.tourneV = 0;
  h.attaque = false;
  h.targetId = h.amiId = h.blow = h.whirl = h.charge = h.bond = h.incante = h.repas = h.queued = null;
  h.inCombat = false; h.lastFight = -99;
  state.tirs = []; state.zonesSol = [];
  state.butins = state.monde.butins[id] || [];
  delete state.monde.butins[id];
  state.pnj = [];
  pose(state);
  emit(state, 'zone_entree', { zone: id, nom: Z.nom, sousTitre: Z.sousTitre, depuis: avant });
  return { ok: true };
}
/** En arrivant par une porte, on regarde vers l'intérieur de la zone. */
const arrivee = (p) => Math.atan2(-p.x, -p.z);

/** Remet en place ce qui se voit dans la zone : monstres, coffres, gens, objets, repères. */
function pose(state) {
  const Z = ZONES[state.zone], m = state.monde;
  state.coffres = Z.coffres.map((c) => ({ id: c.id, x: c.x, z: c.z, rot: versSentier(state.map, c), rare: false, ouvert: !!m.attente[c.id] }));
  m.sur.x = state.hero.x; m.sur.z = state.hero.z;
  majCamp(state, true);            // d'abord l'histoire : elle dit ce qui est ouvert, donc qui vit où
  creeMobs(state, state.zone);
  poseRare(state);
  rafraichit(state);
  m.procheT = -1;
}
function poseRare(state) {
  const m = state.monde.caches[state.zone], c = !m.attente && ZONES[state.zone].caches.find((k) => k.id === m.id);
  if (c) state.coffres.push({ id: c.id, x: c.x, z: c.z, rot: versSentier(state.map, c), rare: true, ouvert: false });
}
/** Un coffre s'ouvre du côté d'où l'on vient. */
function versSentier(map, c) {
  const e = 2, gx = map.trailDistance(c.x - e, c.z) - map.trailDistance(c.x + e, c.z), gz = map.trailDistance(c.x, c.z - e) - map.trailDistance(c.x, c.z + e);
  return Math.atan2(gx, gz);
}

/** Après un pas dans une quête : qui est là, quels objets sont au sol, quels lieux répondent, que montrer dans le suivi. */
function rafraichit(state) {
  const Z = ZONES[state.zone], m = state.monde, avant = state.pnj || [];
  m.change = false;
  majCamp(state);
  // qui est là : à sa place, ou au relais où on l'a posté. Celui qui doit nous rejoindre au camp reste où il est tant qu'on peut le voir.
  const gens = Z.pnj.filter((p) => present(state, p));
  if (Z.relais) for (const id of RECRUES) { const p = posteDe(state, id); if (p) gens.push(p); }
  for (const p of avant) {
    if (!p.traine || gens.some((g) => g.id === p.id && g.x === p.x0) || loin2(state.hero, p) > CAMP.loin ** 2) continue;
    const i = gens.findIndex((g) => g.id === p.id);
    if (i >= 0) { gens[i] = { ...p, x: p.x0, z: p.z0, yaw: p.repos, reste: true }; m.traine = true; }
  }
  if (gens.length !== avant.length || gens.some((p, i) => avant[i].id !== p.id || avant[i].x0 !== p.x || !!avant[i].reste !== !!p.reste)) {
    state.pnj = gens.map((p) => ({ id: p.id, x: p.x, z: p.z, x0: p.x, z0: p.z, yaw: p.yaw, repos: p.yaw, traine: !!p.traine, reste: !!p.reste, nom: PNJS[p.id].nom, role: PNJS[p.id].role, perso: { ...PNJS[p.id].perso, nom: PNJS[p.id].nom }, equipement: tenueDe(p.id) }));
    if (avant.length) emit(state, 'pnj_change', {});
  }
  // une page du carnet attend toujours ; un objet de quête n'est là que si quelqu'un l'a demandé
  state.objetsSol = [];
  Z.objets.forEach((o, k) => {
    const page = o.objet.startsWith('page_') ? +o.objet.slice(5) : 0, cle = `${Z.id}:${k}`;
    if (page ? !state.quetes.pages.includes(page) : objetVoulu(state, o.objet, cle)) {
      state.objetsSol.push({ uid: cle, objet: page ? 'page' : o.objet, page, nom: page ? PAGES[page].titre : OBJETS_QUETE[o.objet][0], x: o.x, z: o.z });
    }
  });
  m.points = Z.points.filter((p) => lieuUtile(state, p.id, Z.id));
  m.attend = accordeMobs(state);
  m.feu = lieuUtile(state, 'veilleuse', Z.id);
  reveille(state);
  m.suivi = refaitSuivi(state);
  vaOu(state, m.suivi);
  m.procheT = -1;
}

/** Un chef déjà vaincu quand on accepte la quête qui le vise ? Il revient aussitôt (dès qu'on est loin de chez lui) : on ne l'attend jamais. */
function reveille(state) {
  for (const id in state.quetes.encours) QUETES[id].buts.forEach((b, i) => {
    if ((b.type !== 'tuer' && b.chance !== 1) || b.n !== 1 || state.quetes.encours[id].compte[i]) return;     // le vaincre, ou lui prendre ce qu'il garde à coup sûr
    for (const w of state.mobs) if (w.mode === 'dead' && w.espece === b.espece && !w.renfort && (!b.unique || b.unique === w.nom)) w.deadT = Math.max(w.deadT, 1e6);
  });
}

// ───────────────────────── Le temps qui passe ─────────────────────────

/** Fait vivre le monde. À appeler à chaque pas de jeu, après les déplacements. */
export function stepMonde(state, dt) {
  const h = state.hero, m = state.monde;
  for (const p of state.pnj) {
    const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < 0.95) { h.x = p.x + dx / d * 0.95; h.z = p.z + dz / d * 0.95; }              // on ne marche pas sur les gens
    const but = d < MONDE.salut && h.alive ? Math.atan2(dx, dz) : p.repos;
    p.yaw += angleDiff(p.yaw, but) * Math.min(1, dt * 4);
  }
  if (m.change) rafraichit(state);
  m.horloge += dt;
  if (m.horloge < TIC) return;
  const t = m.horloge;
  m.horloge = 0;
  for (const id in m.attente) m.attente[id] = Math.max(0, m.attente[id] - t);
  for (const z in m.caches) {
    const c = m.caches[z];
    if (c.attente > 0 && !(c.attente = Math.max(0, c.attente - t))) c.id = tireCache(state, z, c.id);
  }
  for (let i = state.coffres.length - 1; i >= 0; i--) {                                   // les coffres vides se remplissent, loin des yeux
    const c = state.coffres[i];
    if (!c.ouvert || loin2(h, c) < MONDE.coffre.loin ** 2) continue;
    if (c.rare) state.coffres.splice(i, 1);
    else if (!m.attente[c.id]) { c.ouvert = false; delete m.attente[c.id]; }
  }
  if (!m.caches[state.zone].attente && !state.coffres.some((c) => c.rare)) poseRare(state);
  if (h.alive) for (const l of ZONES[state.zone].lieux) {
    if (loin2(h, l) > l.r * l.r) continue;
    if (!state.decouvertes.includes(l.id)) {
      state.decouvertes.push(l.id);
      emit(state, 'decouverte', { lieu: l.id, nom: l.nom, x: l.x, z: l.z });
      gagneXp(state, xpQuete(clamp(state.hero.niveau, ...ZONES[state.zone].niveaux), MONDE.decouverte), 'decouverte');
    }
    avanceLieu(state, 'atteindre', l.id);
  }
  // une téléportation ou une poussée peut mener derrière une barrière : on revient au dernier endroit d'où l'on peut repartir à pied
  if (!h.bond && !h.charge) {
    if (state.map.ouvert(h.x, h.z)) { m.sur.x = h.x; m.sur.z = h.z; } else if (loin2(h, m.sur) > 4) { h.x = m.sur.x; h.z = m.sur.z; h.vx = h.vz = 0; emit(state, 'ramene', { x: h.x, z: h.z }); }
  }
  for (const w of state.mobs) {
    // un monstre rentre chez lui par où il est venu (mobs.js) : si quelque chose l'arrête quand même, on l'y remet, sinon il resterait coincé et une quête avec lui
    if (w.mode !== 'return') w.rentre = 0;
    else if ((w.rentre = (w.rentre || 0) + t) > (loin2(h, w) > 30 ** 2 ? MONDE.rentre : MONDE.rentre * 2) || (!w.fiche.traverse && !state.map.ouvert(w.x, w.z))) {
      w.trajet.length = 0; w.x = w.homeX; w.z = w.homeZ; w.rentre = 0; }
    // Aubin Vaur, une fois arrêté, est assis près du feu : il ne revient pas se battre dans la cour (voir `jusqua` dans les meutes)
    const fin = w.meute?.rang === 'chef' && w.meute.jusqua;
    if (fin && (state.quetes.faites.includes(fin) || (w.mode !== 'dead' && estPrete(state, fin)))) w.parti = true;
    if (w.rang !== 'elite' || !w.meute?.nom) continue;
    if (w.mode === 'dead') m.rares[w.meute.nom] = false;
    else if (!m.rares[w.meute.nom] && loin2(h, w) < MONDE.rare ** 2) { m.rares[w.meute.nom] = true; emit(state, 'rare', { espece: w.espece, nom: w.nom, x: w.x, z: w.z }); }
  }
  if (m.attend) m.attend = accordeMobs(state);
  gibierManquant(state, (w) => { if (w.deadT > MONDE.gibier && w.deadT < 1e6) w.deadT = 1e6; });
  if (m.traine && (state.pnj.some((p) => p.reste && loin2(h, p) > CAMP.loin ** 2) || !state.pnj.some((p) => p.reste))) m.change = true;
  // on bute contre la Blême : on dit pourquoi, sans insister (h.speed vaut 0 contre elle : c'est l'élan qui compte)
  const { brume } = state.map;
  if (brume && h.alive && Math.hypot(h.vx, h.vz) > 0.5 && state.time - m.brumeT > MONDE.brume && brume.dist(h.x, h.z) > -SOLDAT.rayon - 0.3) { m.brumeT = state.time; emit(state, 'brume', { texte: refusBrume(state), x: h.x, z: h.z }); }
  vaOu(state, m.suivi);
}

/** Ce qui vient d'arriver fait avancer les quêtes. À appeler pour chaque événement des règles (il ne réagit qu'à la mort des monstres). */
export function surEvenementMonde(state, e) {
  if (e.type !== 'mob_mort') return;
  const w = state.mobs.find((m) => m.id === e.id);
  avanceMort(state, e.espece || w?.espece, e.nom || w?.nom);
}

// ───────────────────────── Le bouton d'action ─────────────────────────

/**
 * Ce que ferait le bouton d'action ici : { type, id, action (« Parler »…), nom, x, z }, ou null s'il n'y a rien.
 * type : pnj | coffre | objet | point | veilleuse | passage | relais | butin. Un tableau d'affichage est un pnj (tableau: true dans PNJS).
 * C'est toujours le même objet, remis à jour : on peut l'appeler à chaque image, il ne faut pas le garder.
 */
export function interactionProche(state) {
  const m = state.monde, h = state.hero, Z = ZONES[state.zone], P = MONDE.portee, o = m.proche;
  if (m.procheT === state.time && !m.change) return m.procheOk ? o : null;
  if (m.change) rafraichit(state);
  m.procheT = state.time;
  m.rang = 1;                                      // le plus proche gagne, à portée égale
  if (h.alive && !h.charge && !h.bond) {
    // ce qu'une quête attend passe devant quelqu'un qui n'a rien de neuf à dire (la cage de Mahaut, et Mahaut dedans)
    for (const p of state.objetsSol) essaie(m, h, 'objet', p, P.objet, 'Ramasser', p.nom, p.uid);
    for (const p of m.points) essaie(m, h, 'point', p, P.point, p.action, p.nom);
    const attendu = m.rang < 1;
    for (const p of state.pnj) if (!attendu || (loin2(h, p) < P.pnj ** 2 && aDire(state, p.id))) essaie(m, h, 'pnj', p, P.pnj, 'Parler', p.nom);
    if (vrai(state, Z.tableau.si)) essaie(m, h, 'pnj', Z.tableau, P.tableau, 'Lire', PNJS[Z.tableau.id].nom);
    if (relaisUtile(state)) for (const r of Z.relais) {
      // plus de lanterne en poche ? On peut quand même toucher le poteau : la feuille dit pourquoi, et quoi faire
      if (state.map.ouvert(r.x, r.z)) essaie(m, h, 'relais', r, P.relais, state.camp.relais[r.id] ? 'Changer' : Object.keys(state.camp.relais).length < CAMP.lanternes ? 'Planter' : 'Regarder', r.nom);
    }
    for (const c of state.coffres) if (!c.ouvert) essaie(m, h, 'coffre', c, P.coffre, 'Ouvrir', c.rare ? 'Coffre ancien' : 'Coffre');
    if (m.feu) essaie(m, h, 'veilleuse', Z.veilleuse, P.veilleuse, 'Rallumer', Z.veilleuse.nom, Z.id);
    else if (h.hp < h.maxHp && !h.inCombat && state.veilleuses.includes(Z.id)) essaie(m, h, 'veilleuse', Z.veilleuse, P.veilleuse, 'Se réchauffer', Z.veilleuse.nom, Z.id);
    for (const p of Z.passages) essaie(m, h, 'passage', p, P.passage, 'Passer', p.nom, p.vers);
    const b = butinProche(state);
    if (b) {
      const n = b.objets[0];
      if (m.procheNom !== n) { m.procheNom = n; m.procheTexte = b.objets.length > 1 ? `${b.objets.length} objets` : nomObjet(n); }
      essaie(m, h, 'butin', b, m.rang === 1 ? Infinity : P.butin, 'Ramasser', m.procheTexte);
    }
  }
  m.procheOk = m.rang < 1;
  return m.procheOk ? o : null;
}
const aDire = (state, pnj) => { const q = marqueur(state, pnj); return q === 'prete' || q === 'nouvelle'; };
function essaie(m, h, type, p, portee, action, nom, id = p.id) {
  const d = Math.hypot(p.x - h.x, p.z - h.z), rang = portee === Infinity ? 0.999 : d / portee;
  if (rang >= m.rang) return;
  m.rang = rang;
  const o = m.proche;
  o.type = type; o.id = id; o.action = action; o.nom = nom; o.x = p.x; o.z = p.z; o.d = d;
}

/** Appuie sur le bouton d'action. Renvoie { ok, type, id… } ou { ok: false, code, reason }. */
export function interagit(state) {
  const p = interactionProche(state), h = state.hero;
  if (!p) return { ok: false, code: 'rien', reason: REFUS.rien };
  const { type, id } = p, Z = ZONES[state.zone];
  state.monde.procheT = -1;
  if (type === 'pnj') {
    const d = dialogue(state, id);
    emit(state, 'dialogue', { pnj: id });
    return { ok: true, type, id, dialogue: d };
  }
  if (type === 'butin') return { type, id, ...ramasser(state, id) };
  if (type === 'relais') { emit(state, 'relais_ouvre', { id }); return { ok: true, type, id, relais: choixRelais(state, id) }; }
  if (type === 'coffre') return ouvreCoffre(state, state.coffres.find((c) => c.id === id));
  if (type === 'objet') {
    const o = state.objetsSol.find((k) => k.uid === id);
    emit(state, 'ramasse', { objet: o.objet, nom: o.nom, x: o.x, z: o.z });
    if (o.page) trouvePage(state, o.page); else avanceObjet(state, o.objet, o.uid);
    rafraichit(state);
    return { ok: true, type, id };
  }
  if (type === 'point') {
    const l = Z.points.find((k) => k.id === id);
    emit(state, 'active', { lieu: id, nom: l.nom, x: l.x, z: l.z });
    if (lecture(id)) emit(state, 'lecture', { titre: l.nom, texte: lecture(id), lieu: id });
    avanceLieu(state, 'activer', id);
    rafraichit(state);
    return { ok: true, type, id };
  }
  if (type === 'passage') {
    const porte = Z.passages.find((k) => k.vers === id);
    if (porte.veilleuse && !state.veilleuses.includes(porte.veilleuse)) return { ok: false, type, id, code: 'bleme', reason: REFUS.bleme(porte) };
    if (h.inCombat) return { ok: false, type, id, code: 'combat', reason: REFUS.combat };
    return { type, id, ...changeZone(state, id) };
  }
  if (!state.monde.feu) { soigne(state); return { ok: true, type, id, repos: true }; }
  // le moment fort : la Veilleuse reprend feu
  if (!state.veilleuses.includes(state.zone)) state.veilleuses.push(state.zone);      // une quête abandonnée après coup la fait rallumer
  soigne(state);
  emit(state, 'veilleuse', { zone: state.zone, nom: Z.veilleuse.nom, x: Z.veilleuse.x, z: Z.veilleuse.z });
  emit(state, 'lecture', { titre: Z.veilleuse.nom, texte: lecture(`veilleuse_${state.zone}`), veilleuse: true });
  avanceLieu(state, 'activer', 'veilleuse');
  rafraichit(state);
  return { ok: true, type, id };
}

function ouvreCoffre(state, c) {
  const r = c.rare ? MONDE.coffreRare : MONDE.coffre, m = state.monde, objets = [];
  const niveau = clamp(state.hero.niveau, ...ZONES[state.zone].niveaux);
  for (let i = 0; i < r.objets; i++) objets.push(tireObjet(state, { niveau, rarete: parmi(state.rngButin, r.raretes), classe: state.hero.classe }));
  c.ouvert = true;
  if (c.rare) m.caches[state.zone].attente = r.retour; else m.attente[c.id] = r.retour;
  const gagnes = objets.filter(Boolean);
  emit(state, 'coffre_ouvert', { id: c.id, rare: c.rare, x: c.x, z: c.z, objets: gagnes });
  for (const o of gagnes) donneObjet(state, o);
  gagneXp(state, xpQuete(niveau, r.xp), 'coffre');
  return { ok: true, type: 'coffre', id: c.id, objets: gagnes };
}

/**
 * Parle à quelqu'un (ou lit un tableau) : { pnj, nom, role, tableau, achete, repliques, ecoute, proposees, encours, pretes }.
 * `ecoute` : la quête qui nous envoyait l'écouter (ses répliques passent alors avant le reste), sinon null.
 * `promotion` : Brune a un grade à donner : { rang, nom, charge, avantage, dit (ses répliques) }, à montrer avant tout le reste, puis promeut(state) ; sinon null.
 * Écouter un personnage attendu par une quête la fait avancer : à appeler quand on ouvre la conversation, pas à chaque image.
 */
export function dialogue(state, pnj) {
  const p = PNJS[pnj], attendu = attendParole(state, pnj), m = state.monde;
  let repliques;
  if (attendu) {
    repliques = dit(state, QUETES[attendu.id].buts[attendu.but].repliques || []);
    avanceLieu(state, 'parler', pnj, attendu.id);          // une seule à la fois : deux quêtes l'attendent peut-être, et chacune a ses répliques
    rafraichit(state);
  }
  const q = quetesDuPnj(state, pnj), rang = pnj === 'brune' ? promotionPrete(state) : 0, g = GRADES[rang];
  if (!repliques && p.enRoute && state.pnj.some((o) => o.id === pnj && o.reste)) repliques = [dit(state, p.enRoute)];
  if (!repliques) { m.tours[pnj] = m.tours[pnj] || 0; repliques = [bavardage(state, pnj, m.tours[pnj]++)]; }
  return { pnj, nom: p.nom, role: p.role, tableau: !!p.tableau, achete: !!p.achete, repliques, ecoute: attendu?.id || null, promotion: rang ? { rang, nom: g.nom, charge: g.charge, avantage: g.avantage, dit: dit(state, g.dit) } : null, ...q };
}

/** Aucun monstre n'entre ici : le refuge, le pied d'une Veilleuse allumée, le tour d'une lanterne qu'on a plantée. */
export function lieuSur(state, x, z) {
  const Z = ZONES[state.zone], v = Z.veilleuse;
  return state.map.estRefuge(x, z) || (state.veilleuses.includes(Z.id) && Math.hypot(x - v.x, z - v.z) < 8) || sousLanterne(state, x, z);
}

export { INTRO, FIN_CHAPITRE };
