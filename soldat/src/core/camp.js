// Le Guet et son camp : la renommée, les grades et ce qu'ils donnent ; ce qui se construit ; ce que la Blême laisse ouvert ; les relais.
// Les données (ce qui apparaît, quand, où) sont dans zones.js ; les mots et les nombres des grades, dans grades.js. Le plan : docs/CAMP.md.
import { ZONES } from './zones.js';
import { QUETES, vrai } from './conditions.js';
import { GRADES, RENOM } from './grades.js';
import { creeBrume, distFormes } from './brume.js';
import { degage } from './map.js';
import { REPAS, SOLDAT } from './data.js';
import { emit, fr } from './outils.js';

/** Les réglages du camp. */
export const CAMP = {
  lanternes: 3,          // combien de lanternes on peut planter
  sur: 6,                // m autour d'une lanterne où rien n'attaque
  ronde: 24,             // m autour de quelqu'un qui veille : les bêtes s'en vont
  loin: 26,              // m : ce qui doit partir attend qu'on soit aussi loin
  solde: 12,             // pièces, à chaque quête rendue (Bras droit)
  repas: 0.5,            // le prix d'un repas : au camp pour un Garde, partout pour un Émissaire
  vente: 1.15,           // ce que paient les marchands à un Émissaire
};
/** Ceux qu'on peut poster à un relais. */
export const RECRUES = ['odon', 'ysolde', 'petit_luc'];
/** De quoi faire les remparts. */
export const REMPARTS = [{ id: 'chene', nom: 'En chêne', dit: fr('Colin sera insupportable de fierté.') }, { id: 'pierre', nom: 'En pierre', dit: fr('Ça ne brûle pas, et ça ne penche pas.') }];
/** Les couleurs du camp : ses bannières les portent. */
export const COULEURS = [
  { id: 'or', nom: 'Or', hex: '#c9912e' }, { id: 'rouge', nom: 'Rouge', hex: '#a8322c' }, { id: 'bleu', nom: 'Bleu', hex: '#2f5f95' },
  { id: 'vert', nom: 'Vert', hex: '#3f7a45' }, { id: 'violet', nom: 'Violet', hex: '#6d4a8e' }, { id: 'nuit', nom: 'Nuit', hex: '#33394a' },
];

// ───────────────────────── La renommée et les grades ─────────────────────────

const pour = (q) => (q.contrat ? RENOM.contrat : q.camp ? RENOM.camp : q.histoire ? RENOM.histoire : RENOM.annexe);
/** Ce qu'une quête rapporte de renommée. */
export const renomDe = (id) => pour(QUETES[id]);
/** La renommée : tout ce qu'on a fait pour les gens. Elle ne se perd jamais. */
export const renom = (state) => state.quetes.faites.reduce((n, id) => n + pour(QUETES[id]), 0) + (state.camp?.contrats || 0) * RENOM.contrat;

/** Le grade qu'on va te donner : son rang, ou 0 si ce n'est pas encore l'heure. */
export function promotionPrete(state) {
  const g = GRADES[(state.camp?.grade || 0) + 1];
  return g && renom(state) >= g.renom && vrai(state, g.si) ? g.rang : 0;
}
/** Où on en est, pour l'écran : { grade, suivant (ou null), renom, de, a (bornes de la barre), prete, manque (ce qu'il reste à faire en plus, ou '') }. */
export function etatCamp(state) {
  const grade = GRADES[state.camp.grade], suivant = GRADES[state.camp.grade + 1] || null, n = renom(state);
  const manque = suivant?.si && !vrai(state, suivant.si) ? fr(`Rendre « ${QUETES[suivant.si].titre} »`) : '';
  return { grade, suivant, renom: n, de: grade.renom, a: suivant ? suivant.renom : Math.max(n, grade.renom), prete: !!promotionPrete(state), manque };
}
/** Reçoit son nouveau grade (Brune le donne : l'écran de dialogue appelle ceci quand elle a fini de parler). */
export function promeut(state) {
  const rang = promotionPrete(state);
  if (!rang) return { ok: false, code: 'pas_encore', reason: fr('Ce n’est pas encore l’heure') };
  state.camp.grade = rang;
  state.monde.change = true;
  emit(state, 'promotion', { rang, nom: GRADES[rang].nom });
  return { ok: true, rang };
}

/** Une quête vient d'être rendue : ce que ton grade te vaut en plus. */
export function surRenduCamp(state, id) {
  const c = state.camp, q = QUETES[id];
  if (q.contrat) c.contrats++;
  emit(state, 'renom', { n: pour(q), total: renom(state) });
  if (c.grade >= 3 && q.zone === 'foret' && state.repas < REPAS.max) { state.repas++; emit(state, 'repas_offert', { n: 1, total: state.repas }); }
  if (c.grade >= 4) { state.pieces += CAMP.solde; emit(state, 'solde', { pieces: CAMP.solde, total: state.pieces }); }
}
/** Par quoi se multiplie le prix d'un repas dans cette zone. */
export const rabaisRepas = (state, zone) => ((state?.camp?.grade || 0) >= (zone === 'foret' ? 1 : 5) ? CAMP.repas : 1);
/** Par quoi se multiplie ce qu'on nous paie. */
export const primeVente = (state) => ((state?.camp?.grade || 0) >= 5 ? CAMP.vente : 1);

/** Les choix du Bras droit : quoi = 'rempart' ou 'couleur'. */
export function choisitCamp(state, quoi, id) {
  const liste = quoi === 'rempart' ? REMPARTS : COULEURS;
  if (state.camp.grade < 4 || !['rempart', 'couleur'].includes(quoi) || !liste.some((o) => o.id === id)) return { ok: false, code: 'impossible', reason: fr('Ce n’est pas possible') };
  state.camp[quoi] = id;
  state.monde.change = true;
  emit(state, 'camp_choix', { quoi, id });
  return { ok: true };
}

// ───────────────────────── Ce qui existe en ce moment ─────────────────────────

const RELAIS = Object.fromEntries(ZONES.foret.relais.map((r) => [r.id, r]));
/** Le relais où cette personne est postée : { id, nom, x, z, yaw } (sa place à elle), ou null. */
export function posteDe(state, pnj) {
  const l = state.camp?.relais;
  if (l) for (const id in l) if (l[id] === pnj) {
    const r = RELAIS[id];
    return { id: pnj, relais: id, x: r.x + Math.sin(r.yaw + 1.2) * 1.3, z: r.z + Math.cos(r.yaw + 1.2) * 1.3, yaw: r.yaw };
  }
  return null;
}

/**
 * Quelqu'un veille-t-il assez près pour que cette meute s'en aille ? Jamais une bête qui a un nom, ni celles qu'une quête attend là.
 * Rien d'autre à regarder : poster quelqu'un ne peut donc jamais ramener une bête. Qu'il en reste toujours à chercher, c'est la carte qui le garantit (voir `relais`, dans zones.js).
 */
const craint = (meute) => !meute.nom && !meute.rang && !meute.jusqua;
const chassee = (state, zone, meute) => zone === 'foret' && !!state.camp && craint(meute) && gardee(state, meute);
/** Une recrue est-elle de garde à portée de cet endroit ? */
function gardee(state, p) {
  const l = state.camp.relais;
  for (const id in l) if (l[id] !== 'lanterne' && Math.hypot(RELAIS[id].x - p.x, RELAIS[id].z - p.z) < CAMP.ronde) return true;
  return false;
}
// (dans une partie d'essai où tout est ouvert, on n'attend l'heure de personne)
const la = (state, zone, m) => (state.camp?.tout || vrai(state, m.des)) && !(m.jusqua && vrai(state, m.jusqua)) && !(zone === state.zone && state.map.brume && state.map.brume.dist(m.x, m.z) > -1.5);
/** Cette meute vit-elle là en ce moment ? Son heure est venue, la Blême ne couvre pas son coin, et personne n'y veille. */
export const existe = (state, zone, meute) => la(state, zone, meute) && !chassee(state, zone, meute);

/** Les lanternes plantées dans cette zone : [{ id, x, z, qui }]. */
export const lanternes = (state) => (state.zone === 'foret' ? Object.entries(state.camp?.relais || {}).map(([id, qui]) => ({ id, x: RELAIS[id].x, z: RELAIS[id].z, qui })) : []);
/** Est-on tout près d'une lanterne ? Rien n'y attaque. */
export function sousLanterne(state, x, z) {
  if (state.zone !== 'foret' || !state.camp) return false;
  for (const id in state.camp.relais) if (Math.hypot(RELAIS[id].x - x, RELAIS[id].z - z) < CAMP.sur) return true;
  return false;
}
/** Où l'on se relève quand on est tombé en `p` : au refuge, ou à une lanterne si elle est plus proche ; au pied du poteau alors, du côté du sentier. */
export function ouRevenir(state, p = state.hero) {
  const r = state.map.refuge;
  let best = null, d = Math.hypot(p.x - r.x, p.z - r.z);
  for (const l of lanternes(state)) { const k = Math.hypot(p.x - l.x, p.z - l.z); if (k < d) { d = k; best = RELAIS[l.id]; } }
  return best ? { x: best.x + Math.sin(best.yaw) * 1.3, z: best.z + Math.cos(best.yaw) * 1.3 } : { x: r.x, z: r.z };
}

// ───────────────────────── Les relais ─────────────────────────

const nomDe = { odon: 'Odon', ysolde: 'Ysolde', petit_luc: 'le petit Luc' };
/** Y a-t-il, autour de ce relais, une meute que quelqu'un ferait partir en venant y veiller ? */
const aChasser = (state, r) => ZONES.foret.meutes.some((m) => craint(m) && Math.hypot(r.x - m.x, r.z - m.z) < CAMP.ronde && existe(state, 'foret', m));
/** Peut-on agir sur ce relais ? Il faut être Vigie. */
export const relaisUtile = (state) => state.zone === 'foret' && (state.camp?.grade || 0) >= 2;
/**
 * Ce qu'on peut faire à un relais : { id, nom, qui: null | 'lanterne' | une recrue, reste (lanternes en poche), choix: [{ code, texte, detail }] }.
 * code : 'planter' | 'reprendre' | 'rappeler' | 'poster:<recrue>'.
 */
export function choixRelais(state, id) {
  const r = RELAIS[id], c = state.camp;
  if (!r || !relaisUtile(state)) return null;
  const qui = c.relais[id] || null, reste = CAMP.lanternes - Object.keys(c.relais).length, choix = [];
  const met = (code, texte, detail) => choix.push({ code, texte: fr(texte), detail: fr(detail) });
  if (!qui) { if (reste > 0) met('planter', 'Planter une lanterne', 'Rien n’attaque tout près, et tu te relèves ici si c’est le plus proche.'); } else {
    if (qui !== 'lanterne') met('rappeler', `Rappeler ${nomDe[qui]}`, 'Retour au camp.');
    if (c.grade >= 3) for (const p of RECRUES) {
      if (p === qui || !vrai(state, 'g3')) continue;
      const ailleurs = Object.keys(c.relais).find((k) => c.relais[k] === p);
      met(`poster:${p}`, `Poster ${nomDe[p]}`, ailleurs ? `En ce moment : ${RELAIS[ailleurs].nom.replace(/^Le /, 'le ')}.` : RECRUES.includes(qui) ? `${nomDe[qui].replace(/^l/, 'L')} rentre au camp.` : aChasser(state, r) ? 'Les bêtes s’éloignent de ce coin.' : 'Le coin est déjà calme.');
    }
    if (qui === 'lanterne') met('reprendre', 'Reprendre la lanterne', 'Pour la planter ailleurs.');
  }
  return { id, nom: r.nom, qui, reste, choix };
}
/** Fait ce que dit un des choix de choixRelais. */
export function agitRelais(state, id, code) {
  const c = choixRelais(state, id), l = state.camp.relais;
  if (!c?.choix.some((o) => o.code === code)) return { ok: false, code: 'impossible', reason: fr('Ce n’est pas possible') };
  const r = RELAIS[id];
  if (code === 'planter' || code === 'rappeler') l[id] = 'lanterne';
  else if (code === 'reprendre') delete l[id];
  else {
    const qui = code.slice(7), avant = Object.keys(l).find((k) => l[k] === qui);
    if (avant) l[avant] = 'lanterne';
    l[id] = qui;
  }
  state.monde.change = true;
  emit(state, 'relais', { id, nom: r.nom, action: code.split(':')[0], qui: l[id] || null, x: r.x, z: r.z });
  return { ok: true };
}

// ───────────────────────── Le camp dans la partie : le lire, le garder ─────────────────────────

const objet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
/** La Blême lâche ce coin, et ceux par où l'on y va. `nouveaux` : la liste où noter ce qui vient de s'ouvrir. */
function lache(c, T, t, nouveaux) {
  if (!t || c.ouverts.includes(t.id)) return;
  lache(c, T, T.find((o) => o.id === t.par), nouveaux);
  c.ouverts.push(t.id); nouveaux?.push(t);
}

/**
 * Installe state.camp. `brut` : ce que disait la sauvegarde, ou undefined. `ouvert` : tout est ouvert (essais, démonstrations).
 * Une partie d'avant le camp (elle a des quêtes, mais pas de camp) est rattrapée : ce qu'il aurait fallu faire pour en être là est compté comme fait.
 * La liste en est gardée (`camp.rattrapees`) : le journal dit « Faite sans toi ». Et state.monde.rattrape, lui, n'est pas gardé : l'écran en fait une page, une seule fois (ui/reprise.js). monde.js y ajoute `donne` : ce que f2 ou f3, sautée, a donné quand même.
 */
export function initCamp(state, brut, ouvert) {
  const Q = state.quetes, b = objet(brut) ? brut : null, neuf = !Q.faites.length && !Object.keys(Q.encours).length, T = ZONES.foret.territoires;
  const nombre = (v, a, z) => (Number.isFinite(v) ? Math.max(a, Math.min(z, Math.floor(v))) : a);
  const c = state.camp = { grade: nombre(b?.grade, 0, GRADES.length - 1), contrats: nombre(b?.contrats, 0, 1e6), ouverts: [], relais: {}, rempart: 'chene', couleur: 'or', rattrapees: [], tout: !!ouvert };
  if (b) {
    if (Array.isArray(b.ouverts)) for (const t of T) if (b.ouverts.includes(t.id)) lache(c, T, t);
    if (REMPARTS.some((r) => r.id === b.rempart)) c.rempart = b.rempart;
    if (COULEURS.some((r) => r.id === b.couleur)) c.couleur = b.couleur;
    if (Array.isArray(b.rattrapees)) c.rattrapees = Q.faites.filter((id) => b.rattrapees.includes(id));
    if (objet(b.relais)) for (const r of ZONES.foret.relais) {
      const qui = b.relais[r.id];
      if (qui && Object.keys(c.relais).length < CAMP.lanternes) c.relais[r.id] = RECRUES.includes(qui) && !Object.values(c.relais).includes(qui) ? qui : 'lanterne';
    }
  } else if (!neuf) {
    // l'histoire est allée jusque-là : ce qu'elle demande aujourd'hui avant ces quêtes est fait. Un à-côté, lui, ne fait rien sauter : avant le camp, il demandait autre chose.
    const vu = new Set(), monte = (id) => { for (const r of QUETES[id].requiert) if (!vu.has(r)) { vu.add(r); monte(r); if (!Q.faites.includes(r) && !Q.encours[r]) { Q.faites.push(r); c.rattrapees.push(r); } } };
    for (const id of [...Q.faites, ...Object.keys(Q.encours)]) if (QUETES[id].histoire) monte(id);
    while (promotionPrete(state)) c.grade++;                       // les grades mérités, sans la cérémonie
    // les endroits déjà vus restent ouverts
    for (const t of T) if (ZONES.foret.lieux.some((l) => state.decouvertes.includes(l.id) && distFormes(t.formes, l.x, l.z) < 0)) lache(c, T, t);
    state.monde.rattrape = { grade: c.grade, ajoutees: [...c.rattrapees], debut: !Q.faites.includes('g1') };
  }
}
/** Ce qu'il faut garder du camp. */
export const exporteCamp = ({ camp: { grade, contrats, ouverts, relais, rempart, couleur, rattrapees } }) => ({ grade, contrats, ouverts: [...ouverts], relais: { ...relais }, rempart, couleur, ...(rattrapees.length ? { rattrapees: [...rattrapees] } : {}) });

// ───────────────────────── Ce qui change sous nos yeux ─────────────────────────

/** Les évolutions en place : ce qui doit être là, plus ce qui aurait dû partir mais qu'on a encore sous les yeux. */
function enPlace(state, Z, avant) {
  const h = state.hero;
  let attend = false;
  const l = (Z.evolutions || []).filter((e) => {
    if (!vrai(state, e.si)) return false;
    if (!(e.jusqua && vrai(state, e.jusqua))) return true;
    if (!e.traine || !avant?.includes(e.id) || Math.hypot(h.x - e.props[0].x, h.z - e.props[0].z) > CAMP.loin) return false;
    return (attend = true);
  });
  return { l, attend };
}

/**
 * Met la carte de la zone d'accord avec l'histoire : la Blême, les constructions, la taille du refuge. À appeler quand une quête bouge.
 * `muet` : on vient d'arriver, rien à raconter. Raconte : territoire, brume_levee, construit, camp_change.
 */
export function majCamp(state, muet = false) {
  const Z = ZONES[state.zone], c = state.camp, map = state.map, T = Z.territoires;
  if (T) {
    const nouveaux = [];
    for (const t of T) if (vrai(state, t.si)) lache(c, T, t, nouveaux);
    const libre = c.tout || (Z.toutOuvert && vrai(state, Z.toutOuvert)), cle = libre ? 'libre' : T.filter((t) => c.ouverts.includes(t.id)).map((t) => t.id).join();
    if (map.brumeCle !== cle) {
      const avait = map.brume;
      map.brumeCle = cle;
      map.brume = libre ? null : creeBrume(T.filter((t) => c.ouverts.includes(t.id)).flatMap((t) => t.formes), cle, map.brume);
      map.version++;
      if (!muet) {
        if (libre && avait) emit(state, 'brume_levee', { zone: Z.id });
        else for (const t of nouveaux) emit(state, 'territoire', { id: t.id, nom: t.nom, texte: fr(t.texte || '') });
      }
    }
  }
  const avant = map.evolutions, { l, attend } = enPlace(state, Z, avant), ids = l.map((e) => e.id), pierre = c.rempart === 'pierre';
  const poteaux = relaisUtile(state) ? Z.relais.map((r) => ({ type: 'relais', x: r.x, z: r.z, rot: r.yaw, s: 1 })) : [];      // on ne les remarque qu'une fois Vigie
  const cle = `${ids.join()}|${pierre}|${poteaux.length}`;
  state.monde.traine = attend;
  if (map.evolutionsCle === cle) return;
  map.evolutionsCle = cle;
  map.evolutions = ids;
  map.construit(l.flatMap((e) => (e.props || []).map((p) => ({ ...p, type: pierre && p.type === 'rempart' ? 'rempart_pierre' : p.type, evolution: e.id }))), poteaux);
  map.refuge.r = Math.max(Z.refuge.r, ...l.map((e) => e.rayon || 0));
  map.feuxAllumes = l.flatMap((e) => e.allume || []);
  if (muet || !avant) return;
  degage(map, state.hero, SOLDAT.rayon);
  const bati = l.filter((e) => !avant.includes(e.id));
  for (const e of bati) emit(state, 'construit', { id: e.id, texte: fr(e.texte || ''), x: e.props?.[0]?.x ?? 0, z: e.props?.[0]?.z ?? 0 });
  emit(state, 'camp_change', { ajoute: bati.map((e) => e.id), retire: avant.filter((id) => !ids.includes(id)) });
}

/** On bute contre la Blême : la phrase du premier coin fermé qu'on a droit devant soi (à 30 m au plus), ou une phrase qui va partout s'il n'y en a pas. */
export function refusBrume(state) {
  const h = state.hero, v = Math.hypot(h.vx, h.vz), dx = v > 0.1 ? h.vx / v : Math.sin(h.yaw), dz = v > 0.1 ? h.vz / v : Math.cos(h.yaw);
  const fermes = (ZONES[state.zone].territoires || []).filter((t) => !state.camp.ouverts.includes(t.id));
  for (let d = 2; d <= 30; d += 2) { const t = fermes.find((o) => distFormes(o.formes, h.x + dx * d, h.z + dz * d) < 0); if (t) return fr(t.refus); }
  return fr('La Blême est trop épaisse par ici.');
}
