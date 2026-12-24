// L'équipement : le catalogue des objets, le sac, ce que le personnage porte, le butin des monstres.
// Un objet tient en trois mots : { uid (son numéro, unique), base (sa ligne du catalogue), score }.
// Aucune 3D ici : l'affichage lit state.equipement, state.sac et state.butins.
//
// LE SCORE NE CHANGE RIEN AU COMBAT. Il sert seulement à comparer deux objets.
// Le jour où il y aura des statistiques, elles se brancheront à deux endroits, marqués « STATISTIQUES » plus bas.
import { BUTIN, SAC, EQUIPEMENT_DEPART, RAISONS } from './data.js';
import { collide } from './map.js';

// ───────────────────────── Catalogue ─────────────────────────

/** Les 11 emplacements, dans l'ordre d'affichage. */
export const EMPLACEMENTS = ['tete', 'cou', 'epaules', 'dos', 'torse', 'mains', 'taille', 'jambes', 'pieds', 'arme', 'bouclier'];
export const NOMS_EMPLACEMENTS = {
  tete: 'Tête', cou: 'Cou', epaules: 'Épaules', dos: 'Dos', torse: 'Torse', mains: 'Mains',
  taille: 'Taille', jambes: 'Jambes', pieds: 'Pieds', arme: 'Arme', bouclier: 'Bouclier',
};

/** Les ensembles visuels : des pièces dessinées pour aller ensemble. Aucun n'est « rare » : ce ne sont que des styles. */
export const ENSEMBLES = { depart: 'Départ', cuir: 'Cuir', mailles: 'Mailles', plaques: 'Plaques' };

// Une ligne = un objet : ensemble, identifiant, nom, article (un, une, « un+ » et « une+ » au pluriel), phrase d'ambiance.
// L'identifiant est écrit dans les sauvegardes : on peut changer un nom ou une phrase, jamais un identifiant.
const LISTE = {
  tete: [
    ['cuir', 'casque_cuir', 'Casque de cuir', 'un', 'Il sent encore le feu de bois et la pluie.'],
    ['mailles', 'coiffe_mailles', 'Coiffe de mailles', 'une', 'Elle tinte à peine quand on tourne la tête.'],
    ['plaques', 'heaume_acier', 'Heaume d’acier', 'un', 'Le monde y paraît plus étroit, et plus calme.'],
  ],
  cou: [
    ['cuir', 'col_cuir', 'Col de cuir', 'un', 'Un peu raide au début, puis on l’oublie.'],
    ['mailles', 'gorgerin_mailles', 'Gorgerin de mailles', 'un', 'Froid le matin, tiède après une heure de marche.'],
    ['plaques', 'hausse_col_acier', 'Hausse-col d’acier', 'un', 'On se tient plus droit dès qu’on le ferme.'],
  ],
  epaules: [
    ['cuir', 'epaulieres_cuir', 'Épaulières de cuir', 'une+', 'Les branches basses y ont laissé leurs griffures.'],
    ['mailles', 'epaulieres_mailles', 'Épaulières de mailles', 'une+', 'Chaque anneau a été refermé à la main, un soir d’hiver.'],
    ['plaques', 'epaulieres_acier', 'Épaulières d’acier', 'une+', 'La pluie y joue une petite musique.'],
  ],
  dos: [
    ['cuir', 'cape_laine', 'Cape de laine', 'une', 'Couverture la nuit, abri sous l’averse.'],
    ['mailles', 'cape_guet', 'Cape du guet', 'une', 'Elle a connu plus de nuits blanches que de batailles.'],
    ['plaques', 'cape_apparat', 'Cape d’apparat', 'une', 'Trop belle pour la boue, et pourtant la voilà.'],
  ],
  torse: [
    ['depart', 'tunique_toile', 'Tunique de toile', 'une', 'Reprisée aux coudes par quelqu’un qui t’aimait bien.'],
    ['cuir', 'plastron_cuir', 'Plastron de cuir', 'un', 'Il craque doucement quand on respire fort.'],
    ['mailles', 'cotte_mailles', 'Cotte de mailles', 'une', 'Lourde sur la chaise, plus légère une fois ceinturée.'],
    ['plaques', 'cuirasse_acier', 'Cuirasse d’acier', 'une', 'Le forgeron y a laissé son poinçon, tout petit, à l’intérieur.'],
  ],
  mains: [
    ['cuir', 'gants_cuir', 'Gants de cuir', 'un+', 'Usés là où d’autres mains ont tenu l’épée.'],
    ['mailles', 'gants_mailles', 'Gants de mailles', 'un+', 'Avec eux, on ne cueille plus de fraises des bois.'],
    ['plaques', 'gantelets_acier', 'Gantelets d’acier', 'un+', 'Chaque doigt plie, même le plus petit.'],
  ],
  taille: [
    ['depart', 'ceinture_corde', 'Ceinture de corde', 'une', 'Un bon nœud vaut bien une boucle.'],
    ['cuir', 'ceinturon_cuir', 'Ceinturon de cuir', 'un', 'Un trou de plus a été percé pour les jours maigres.'],
    ['mailles', 'ceinture_mailles', 'Ceinture de mailles', 'une', 'Elle garde tout en place, même quand on court.'],
    ['plaques', 'ceinturon_acier', 'Ceinturon d’acier', 'un', 'Sa boucle se ferme d’un claquement net.'],
  ],
  jambes: [
    ['depart', 'braies_toile', 'Braies de toile', 'une+', 'Confortables, et déjà tachées d’herbe.'],
    ['cuir', 'jambieres_cuir', 'Jambières de cuir', 'une+', 'Les ronces y renoncent en premier.'],
    ['mailles', 'chausses_mailles', 'Chausses de mailles', 'une+', 'Il faut s’asseoir pour les enfiler, et un ami pour les nouer.'],
    ['plaques', 'jambieres_acier', 'Jambières d’acier', 'une+', 'On t’entend venir, et c’est parfois une politesse.'],
  ],
  pieds: [
    ['depart', 'bottes_usees', 'Bottes usées', 'une+', 'Elles connaissent mieux le chemin que toi.'],
    ['cuir', 'bottes_cuir', 'Bottes de cuir', 'une+', 'Graissées avec soin, elles passent les ruisseaux.'],
    ['mailles', 'bottes_mailles', 'Bottes de mailles', 'une+', 'Elles laissent dans la mousse une trace d’anneaux.'],
    ['plaques', 'solerets_acier', 'Solerets d’acier', 'un+', 'Faits pour tenir bon plutôt que pour danser.'],
  ],
  arme: [
    ['depart', 'epee_emoussee', 'Épée émoussée', 'une', 'Elle a surtout coupé du pain, mais elle a du cœur.'],
    ['cuir', 'epee_chasse', 'Épée de chasse', 'une', 'Courte et franche, faite pour les sous-bois.'],
    ['mailles', 'epee_guet', 'Épée du guet', 'une', 'Des générations de veilleurs ont poli sa poignée.'],
    ['plaques', 'epee_chevalier', 'Épée de chevalier', 'une', 'On ne la tire pas sans une bonne raison.'],
  ],
  bouclier: [
    ['depart', 'bouclier_bois', 'Bouclier de bois', 'un', 'Taillé dans une porte qui ne servait plus.'],
    ['cuir', 'rondache_cuir', 'Rondache de cuir', 'une', 'Des couches de cuir collées, séchées tout un été.'],
    ['mailles', 'bouclier_ferre', 'Bouclier ferré', 'un', 'Son cercle de fer a déjà été redressé deux fois.'],
    ['plaques', 'ecu_acier', 'Écu d’acier', 'un', 'Posé debout, il fait un bon dossier au bivouac.'],
  ],
};

/** Le catalogue : OBJETS.casque_cuir → { id, nom, emplacement, ensemble, article, genre ('m' ou 'f'), pluriel, texte }. */
export const OBJETS = {};
for (const emplacement of EMPLACEMENTS) {
  for (const [ensemble, id, nom, a, texte] of LISTE[emplacement]) {
    const pluriel = a.endsWith('+'), genre = a.startsWith('une') ? 'f' : 'm';
    // STATISTIQUES (1) : ce que chaque pièce apporte s'écrira dans sa ligne du catalogue, puis ici.
    OBJETS[id] = { id, nom, emplacement, ensemble, article: pluriel ? 'des' : a, genre, pluriel, texte };
  }
}

/** La ligne du catalogue d'un objet (ou d'un identifiant), null si elle n'existe pas. */
export function baseDe(objet) {
  const id = typeof objet === 'string' ? objet : objet?.base;
  return typeof id === 'string' && Object.hasOwn(OBJETS, id) ? OBJETS[id] : null;
}

/** Le nom dans une phrase : « une cape de laine », ou « la cape de laine » avec defini = true. */
export function avecArticle(objet, defini = false) {
  const b = baseDe(objet);
  if (!b) return '';
  const nom = b.nom[0].toLowerCase() + b.nom.slice(1);
  if (!defini) return `${b.article} ${nom}`;
  if (b.pluriel) return `les ${nom}`;
  // l’épée, l’écu ; mais le heaume, le hausse-col : leur h empêche l'élision
  return /^[aeiouyéèê]/.test(nom) ? `l’${nom}` : `${b.genre === 'f' ? 'la' : 'le'} ${nom}`;
}

// ───────────────────────── Équipement et sac ─────────────────────────

const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });
const emit = (state, type, data) => state.events.push({ type, ...data });
const equipementVide = () => Object.fromEntries(EMPLACEMENTS.map((e) => [e, null]));
const nouvelObjet = (state, base, score) => ({ uid: state.prochainUid++, base, score });

/** Score global : la moyenne des 11 emplacements, un emplacement vide compte 0. Ne sert qu'à l'affichage. */
export function scoreGlobal(equipement) {
  let total = 0;
  for (const e of EMPLACEMENTS) total += equipement?.[e]?.score || 0;
  return Math.round(total / EMPLACEMENTS.length);
}

/** Ce que porte un nouveau personnage (voir EQUIPEMENT_DEPART dans data.js). */
function equipementDepart() {
  const equipement = equipementVide();
  for (const base of EQUIPEMENT_DEPART.pieces) equipement[OBJETS[base].emplacement] = { base, score: EQUIPEMENT_DEPART.score };
  return equipement;
}

/**
 * Remet de l'ordre dans un équipement et un sac venus d'ailleurs (sauvegarde, démo) : objets inconnus retirés,
 * numéros en double refaits, pièce au mauvais emplacement remise dans le sac. Renvoie toujours des copies.
 * Sans équipement du tout, on reçoit celui du départ.
 */
export function rangeEquipement({ equipement, sac, prochainUid } = {}) {
  const estObjet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const numero = (n) => Number.isInteger(n) && n > 0 && n < 1e9;
  const vus = new Set();
  let suivant = numero(prochainUid) ? prochainUid : 1;
  const lit = (brut) => {
    if (!estObjet(brut) || !baseDe(brut)) return null;
    const uid = numero(brut.uid) && !vus.has(brut.uid) ? brut.uid : 0;   // 0 : à numéroter plus bas
    if (uid) { vus.add(uid); suivant = Math.max(suivant, uid + 1); }
    // score illisible : mieux vaut un objet faible qu'un objet perdu
    const score = Number.isFinite(brut.score) ? Math.max(1, Math.min(9999, Math.round(brut.score))) : 1;
    return { uid, base: brut.base, score };
  };
  const porte = equipementVide(), range = [];
  const source = estObjet(equipement) ? equipement : equipementDepart();
  for (const e of EMPLACEMENTS) {
    const o = lit(source[e]);
    if (o && baseDe(o).emplacement === e) porte[e] = o;
    else if (o) range.push(o);
  }
  if (Array.isArray(sac)) range.push(...sac.map(lit).filter(Boolean));
  range.length = Math.min(range.length, SAC.places);
  for (const o of [...Object.values(porte), ...range]) if (o && !o.uid) o.uid = suivant++;
  return { equipement: porte, sac: range, prochainUid: suivant };
}

/** Un changement d'équipement n'est possible ni à terre, ni pendant la Charge ou le Tourbillon. En combat, oui. */
function empeche(state) {
  const h = state.hero;
  return !h.alive ? 'mort' : h.charge ? 'charge' : h.whirl ? 'canalise' : null;
}

/** À appeler après tout changement : l'affichage refait le personnage. */
function change(state, emplacement) {
  // STATISTIQUES (2) : c'est ici, et au départ dans createGame, qu'on recalculera ce que l'équipement apporte au soldat.
  emit(state, 'equip_change', { emplacement });
}

/** Porte un objet du sac. La pièce déjà portée prend sa place dans le sac (donc possible même sac plein). */
export function equiper(state, uid) {
  const code = empeche(state);
  if (code) return refus(code);
  const i = state.sac.findIndex((o) => o.uid === uid);
  if (i < 0) return refus('objet_absent');
  const objet = state.sac[i], { emplacement } = baseDe(objet), avant = state.equipement[emplacement];
  if (avant) state.sac[i] = avant; else state.sac.splice(i, 1);
  state.equipement[emplacement] = objet;
  change(state, emplacement);
  return { ok: true, objet, avant };
}

/** Enlève une pièce et la met dans le sac. */
export function retirer(state, emplacement) {
  const code = empeche(state);
  if (code) return refus(code);
  const objet = EMPLACEMENTS.includes(emplacement) ? state.equipement[emplacement] : null;
  if (!objet) return refus('emplacement_vide');
  if (state.sac.length >= SAC.places) return refus('sac_plein');
  state.equipement[emplacement] = null;
  state.sac.push(objet);
  change(state, emplacement);
  return { ok: true, objet };
}

/** Jette un objet du sac, pour de bon (c'est à l'affichage de demander confirmation). Une pièce portée ne se jette pas. */
export function jeter(state, uid) {
  const i = state.sac.findIndex((o) => o.uid === uid);
  if (i < 0) return refus('objet_absent');
  return { ok: true, objet: state.sac.splice(i, 1)[0] };
}

/** Écart de score avec la pièce portée : +3 = meilleur de 3. Marche aussi pour un objet encore au sol. null : objet inconnu. */
export function comparer(state, uid) {
  const la = (o) => o?.uid === uid;
  const objet = state.sac.find(la) || Object.values(state.equipement).find(la) || state.butins.flatMap((b) => b.objets).find(la);
  return objet ? objet.score - (state.equipement[baseDe(objet).emplacement]?.score || 0) : null;
}

// ───────────────────────── Butin ─────────────────────────

/** Choisit un objet dans la table d'une espèce (voir LOUP.butin). */
function tireObjet(state, table) {
  const rng = state.rngButin, ensembles = Object.entries(table.ensembles);
  let part = rng.next() * ensembles.reduce((s, [, poids]) => s + poids, 0);
  const ensemble = (ensembles.find(([, poids]) => (part -= poids) < 0) || ensembles[0])[0];
  const base = rng.pick(Object.values(OBJETS).filter((o) => o.ensemble === ensemble)).id;
  // comme deux dés qu'on additionne : le milieu sort souvent, les extrêmes rarement
  const [min, max] = table.score, moitie = Math.floor((max - min) / 2);
  return nouvelObjet(state, base, min + rng.int(0, moitie) + rng.int(0, max - min - moitie));
}

/** Une place libre à côté du corps : ni dans un arbre, ni dans un rocher, ni sur un autre butin. */
function placeLibre(state, corps) {
  const { map, butins } = state, r = BUTIN.marge, tour = state.rngButin.range(0, Math.PI * 2);
  const libre = (x, z) => {
    let ok = Math.hypot(x, z) <= map.radius - r && butins.every((b) => Math.hypot(b.x - x, b.z - z) > 2 * r);
    map.forNear(x, z, r + 1.5, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.r + r) ok = false; });
    return ok;
  };
  for (let d = BUTIN.ecart; d < BUTIN.ecart + 3; d += 0.4) {
    for (let i = 0; i < 12; i++) {
      const a = tour + i * Math.PI / 6, x = corps.x + Math.sin(a) * d, z = corps.z + Math.cos(a) * d;
      if (libre(x, z)) return { x, z };
    }
  }
  return collide(map, { x: corps.x, z: corps.z }, r);
}

/** Un monstre vient de mourir : il laisse peut-être un objet à côté de lui. */
export function laisseButin(state, corps, table) {
  // Tirages faits avec state.rngButin, jamais state.rng : le butin ne change pas le déroulement des combats.
  if (!table || state.rngButin.next() >= table.chance) return;
  const b = { id: state.prochainButin++, ...placeLibre(state, corps), objets: [tireObjet(state, table)], t: 0 };
  state.butins.push(b);
  emit(state, 'loot_drop', { id: b.id, x: b.x, z: b.z, objets: b.objets.slice(), fromId: corps.id });
}

/** Le temps passe pour les butins au sol. */
export function stepButins(state, dt) {
  for (let i = state.butins.length - 1; i >= 0; i--) {
    if ((state.butins[i].t += dt) >= BUTIN.duree) state.butins.splice(i, 1);
  }
}

const distance = (state, b) => Math.hypot(b.x - state.hero.x, b.z - state.hero.z);

/** Le butin le plus proche que le soldat peut ramasser d'où il est, ou null. */
export function butinProche(state) {
  let best = null, bd = BUTIN.portee;
  if (!state.hero.alive) return null;
  for (const b of state.butins) {
    const d = distance(state, b);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

/** Met un butin dans le sac. Ce qui ne rentre pas reste au sol. Renvoie { ok: true, objets } ou { ok: false, code, reason }. */
export function ramasser(state, id) {
  if (!state.hero.alive) return refus('mort');
  const i = state.butins.findIndex((b) => b.id === id), b = state.butins[i];
  if (!b) return refus('butin_parti');
  if (distance(state, b) >= BUTIN.portee) return refus('trop_loin');
  const place = SAC.places - state.sac.length;
  if (place <= 0) return refus('sac_plein');
  const objets = b.objets.splice(0, place);
  state.sac.push(...objets);
  if (!b.objets.length) state.butins.splice(i, 1);
  emit(state, 'loot_take', { id, objets, x: b.x, z: b.z });
  return { ok: true, objets };
}
