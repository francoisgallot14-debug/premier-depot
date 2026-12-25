// La garde-robe : pour chaque objet du catalogue (src/core/objets.js), les pièces à montrer et leurs couleurs.
// Un ensemble de plus = une ligne par emplacement dans ENSEMBLES. Une pièce légendaire = une ligne dans LEGENDES (elle part de la pièce à qui elle ressemble).
//
// Une ligne : { p: [pièces], c: [4 couleurs], d: [pièces de dessous], dc: [leurs couleurs] }.
// Une couleur : « matière #teinte » (matières : voir matiere.js). Les quatre couleurs sont celles des zones 0 à 3 de la pièce :
//   veste (rodeur) : étoffe claire, étoffe sombre et basques, cuir, métal     tunique (paysan) : toile, chemise, cuir, métal
//   plaques et mailles : la plaque, son bord, sangles, boucles                cape : étoffe, bordure, emblème
//   robe, manches larges, mantelet : étoffe, bande du bas, broderie           armes et boucliers : bois ou lame, cuir, pierre ou corde, métal
import { OBJETS } from '../../core/objets.js';

const VESTE = ['torse/rodeur', 'manches/rodeur'], TUNIQUE = ['torse/paysan', 'manches/paysan'];
const ceinture = ['ceinture/haute', 'ceinture/basse'], fer = 'metal #767c86', acier = 'metal #a3afbd', laiton = 'metal #b98a3e', or = 'metal #dba144', argent = 'metal #bccbdc';

/** Sans rien : la tenue de toile. Jamais nu. */
export const TOILE = {
  torse: { p: TUNIQUE, c: ['etoffe #9c8a6c', 'etoffe #d8ccb2', 'cuir #6b4a30', fer] },
  jambes: { p: ['jambes/paysan'], c: ['etoffe #7a6750', 'etoffe #7a6750', 'cuir #5a3f2a', fer] },
  pieds: { p: ['pieds/paysan'], c: ['cuir #6a4c33', 'cuir #7a5a3e', 'cuir #4e3625', fer] },
};

export const ENSEMBLES = {
  // ───────── Pour tous : le premier jour ─────────
  depart: {
    torse: { p: TUNIQUE, c: ['etoffe #5f7f8f', 'etoffe #e8dcc0', 'cuir #7a5232', fer] },
    taille: { p: ['cousu/ceinture/corde'], c: ['etoffe #c9ab74', 'etoffe #a98a58', 'etoffe #a98a58', fer] },
    jambes: { p: ['jambes/paysan'], c: ['etoffe #8a6f4e', 'etoffe #8a6f4e', 'cuir #6a4a30', fer] },
    pieds: { p: ['pieds/paysan'], c: ['cuir #7c5736', 'cuir #96704a', 'cuir #553a25', fer] },
    arme: { p: ['epee/emoussee'], c: ['metal #a3a6a8', 'cuir #6b4a30', fer, 'metal #6e6a66'] },
    bouclier: { p: ['bouclier/bois'], c: ['etoffe #a5794a', 'cuir #64452c', 'etoffe #a5794a', 'metal #6e6a66'] },
    arc: { p: ['arc/noueux'], c: ['etoffe #8a6038', 'cuir #b89a6a', 'etoffe #e2d6b8', fer] },
    baton: { p: ['baton/marche'], c: ['etoffe #8f6a42', 'cuir #b89a6a', 'etoffe #8f6a42', 'metal #6e6a66'] },
  },
  // ───────── Cuir : soldat et rôdeur, niveaux 1 à 5 ─────────
  cuir: {
    tete: { p: ['cousu/casque'], c: ['cuir #8a4f2c', 'etoffe #e0b57a', 'cuir #5a3420', laiton], coiffe: 'casque' },
    cou: { p: ['cousu/col'], c: ['cuir #7d4727', 'etoffe #e0b57a', 'cuir #5a3420', laiton] },
    epaules: { p: ['epauliere', '~epauliere'], c: ['cuir #93552f', 'cuir #7a4526', 'cuir #7a4526', 'metal #94623a'] },
    dos: { p: ['cousu/cape/courte'], c: ['etoffe #a83a2c', 'etoffe #7d241d', 'etoffe #e9c06a', 'metal #c99a4a'], attache: 1 },
    torse: { p: VESTE, c: ['etoffe #8f3527', 'cuir #7c4a2b', 'cuir #90562f', laiton] },
    mains: { p: ['mitaines', 'doigts:peau', 'brassards'], c: ['cuir #93552f', 'cuir #7a4526', 'cuir #7a4526', laiton] },
    taille: { p: ceinture, c: ['cuir #6b3f24', 'cuir #6b3f24', 'cuir #6b3f24', laiton] },
    jambes: { p: ['jambes/rodeur'], c: ['etoffe #7d654a', 'etoffe #6e5136', 'cuir #6b3f24', laiton] },
    pieds: { p: ['pieds/rodeur'], c: ['cuir #7a4a2b', 'cuir #7a4a2b', 'cuir #643a21', laiton] },
    arme: { p: ['epee/chasse'], c: ['metal #c3cad2', 'cuir #8a3f2a', laiton, laiton] },
    bouclier: { p: ['bouclier/rondache'], c: ['cuir #9c5a34', 'cuir #5a3420', 'cuir #b8402e', laiton] },
    arc: { p: ['arc/frene'], c: ['etoffe #c48b4c', 'cuir #8a3f2a', 'etoffe #efe3c4', laiton] },
  },
  // ───────── Mailles : soldat, niveaux 4 à 10. Le bleu du Guet ─────────
  mailles: {
    tete: { p: ['capuche'], c: ['mailles #b6c0cb', 'mailles #b6c0cb', 'cuir #6b4a30', acier], coiffe: 'capuche' },
    cou: { p: ['cousu/gorgerin'], c: ['mailles #7f8d9d', 'etoffe #326196', 'cuir #6b4a30', laiton] },
    epaules: { p: ['epauliere', '~epauliere'], c: [acier, laiton, 'cuir #6b4a30', acier] },
    dos: { p: ['cousu/cape/longue'], c: ['etoffe #2f5a8c', 'etoffe #1f3d66', 'etoffe #f0cf7c', laiton], attache: 1 },
    torse: { p: ['cousu/tabard'], c: ['etoffe #326196', 'etoffe #213f69', 'etoffe #f0cf7c', laiton], d: VESTE, dc: ['etoffe #326196', 'mailles #a7b2bd', 'cuir #6b4a30', laiton] },
    mains: { p: ['mains:gant', 'brassards'], c: ['mailles #aab5c1', 'cuir #5d4632', 'cuir #6b4a30', acier] },
    taille: { p: ['cousu/ceinture/large', 'cousu/sacoches'], c: ['cuir #5d4632', 'etoffe #cba36a', 'cuir #4a3626', laiton] },
    jambes: { p: ['jambes/rodeur'], c: ['mailles #98a3ae', 'mailles #98a3ae', 'cuir #5d4632', acier] },
    pieds: { p: ['pieds/rodeur'], c: ['mailles #aab5c1', 'cuir #5d4632', 'cuir #4f3a29', acier] },
    arme: { p: ['epee/guet'], c: ['metal #d3dbe4', 'cuir #2f4f7c', 'lueur #7fc4ff', laiton] },
    bouclier: { p: ['bouclier/ferre'], c: ['etoffe #a57848', 'cuir #5d4632', 'etoffe #326196', acier] },
  },
  // ───────── Plaques : soldat, niveaux 9 à 15. Acier clair, or et pourpre ─────────
  plaques: {
    tete: { p: ['cousu/heaume', 'cousu/cimier'], c: [acier, or, 'etoffe #b32636', or], coiffe: 'casque' },
    cou: { p: ['cousu/gorgerin'], c: [acier, or, 'cuir #5a2c26', or] },
    epaules: { p: ['cousu/spalieres'], c: [acier, or, 'cuir #5a2c26', or] },
    dos: { p: ['cousu/cape/longue'], c: ['soie #a01f33', 'soie #6b1426', 'soie #f4c766', or], attache: 1 },
    torse: { p: ['cousu/cuirasse'], c: [acier, or, 'cuir #5a2c26', or], d: VESTE, dc: ['mailles #8f99a4', 'etoffe #7d1c2c', 'cuir #4c2a22', or] },
    mains: { p: ['mains:gant', 'cousu/gantelets'], c: [acier, or, 'cuir #43302a', acier] },
    taille: { p: ['cousu/ceinture/large'], c: ['cuir #5a2c26', 'etoffe #e0b57a', 'cuir #43302a', or] },
    jambes: { p: ['cousu/cuissots'], c: [acier, or, 'cuir #5a2c26', or], d: ['jambes/rodeur'], dc: ['mailles #8f99a4', 'mailles #8f99a4', 'cuir #43302a', acier] },
    pieds: { p: ['pieds/rodeur'], c: [acier, 'mailles #8f99a4', 'metal #a9b2bd', or] },
    arme: { p: ['epee/chevalier'], c: ['metal #e2e9f0', 'cuir #7d1c2c', 'lueur #ff5a4a', or] },
    bouclier: { p: ['bouclier/ecu'], c: ['etoffe #a01f33', 'cuir #5a2c26', 'metal #f4c766', acier] },
  },
  // ───────── Affût : rôdeur, niveaux 4 à 10. Mousse, feuille morte ─────────
  affut: {
    tete: { p: ['capuche'], c: ['etoffe #55703c', 'etoffe #6b8349', 'cuir #6a4a2c', laiton], coiffe: 'capuche' },
    cou: { p: ['cousu/foulard'], c: ['etoffe #b8793a', 'etoffe #8a5526', 'etoffe #e2b063', laiton] },
    epaules: { p: ['cousu/mantelet'], c: ['etoffe #5c7a40', 'etoffe #3f5a2c', 'etoffe #c98f42', laiton] },
    dos: { p: ['cousu/cape/dechiree'], c: ['etoffe #486234', 'etoffe #354a27', 'etoffe #c98f42', laiton], attache: 1 },
    torse: { p: VESTE, c: ['etoffe #6d8a48', 'etoffe #4a5b35', 'cuir #7c5530', laiton] },
    mains: { p: ['mitaines', 'doigts:peau', 'brassards'], c: ['cuir #6a4a2c', 'cuir #4d5a34', 'cuir #7c5530', laiton] },
    taille: { p: ['cousu/ceinture/large', 'cousu/sacoches'], c: ['cuir #7c5530', 'etoffe #b8793a', 'cuir #5a3d22', laiton] },
    jambes: { p: ['jambes/rodeur'], c: ['etoffe #6e6440', 'etoffe #5a5233', 'cuir #6a4a2c', laiton] },
    pieds: { p: ['pieds/rodeur'], c: ['cuir #6a4a2c', 'cuir #4d5a34', 'cuir #5a3d22', laiton] },
    arc: { p: ['arc/affut'], c: ['etoffe #9a6a38', 'cuir #4d5a34', 'etoffe #e2b063', laiton] },
  },
  // ───────── Nuit : rôdeur, niveaux 9 à 15. Presque noir, violet et argent ─────────
  nuit: {
    tete: { p: ['capuche'], c: ['soie #2c2a44', 'soie #4a3f78', 'cuir #1f1d2c', argent], coiffe: 'capuche' },
    cou: { p: ['cousu/plumes'], c: ['soie #4a4378', 'soie #7a68b8', 'etoffe #35304f', argent] },
    epaules: { p: ['epauliere', '~epauliere'], c: ['cuir #3d3757', argent, 'cuir #2b2940', 'metal #6d6890'] },
    dos: { p: ['cousu/cape/dechiree'], c: ['soie #28263c', 'soie #4a3f78', 'soie #b9a8ff', argent], attache: 1 },
    torse: { p: VESTE, c: ['soie #3a3560', 'cuir #25233a', 'cuir #3b3550', argent] },
    mains: { p: ['mains:gant', 'brassards'], c: ['cuir #2b2940', 'cuir #34304e', 'cuir #2b2940', argent] },
    taille: { p: [...ceinture, 'cousu/sacoches'], c: ['cuir #2f2c42', 'cuir #4a3f78', 'cuir #2b2940', argent] },
    jambes: { p: ['jambes/rodeur'], c: ['etoffe #302d45', 'etoffe #28263a', 'cuir #25233a', argent] },
    pieds: { p: ['pieds/rodeur'], c: ['cuir #2f2c42', 'cuir #3d3757', 'cuir #25233a', argent] },
    arc: { p: ['arc/nuit'], c: ['etoffe #35304f', 'cuir #4a3f78', 'lueur #b59cff', argent] },
  },
  // ───────── Laine : mage, niveaux 1 à 5. Bleu pastel et fourrure ─────────
  laine: {
    tete: { p: ['cousu/bonnet'], c: ['etoffe #5d86b0', 'etoffe #f0dfba', 'etoffe #5d86b0', laiton], coiffe: 'casque' },
    cou: { p: ['cousu/echarpe'], c: ['etoffe #d9a441', 'etoffe #b57f2c', 'etoffe #f7e3b0', laiton] },
    epaules: { p: ['cousu/mantelet'], c: ['etoffe #e2d3ae', 'etoffe #4d739c', 'etoffe #fff2cf', laiton] },
    dos: { p: ['cousu/cape/courte'], c: ['etoffe #8b7a62', 'etoffe #e2d3ae', 'etoffe #e2d3ae', laiton], attache: 1 },
    torse: { p: ['cousu/jupe', 'cousu/manches/larges'], c: ['etoffe #4d739c', 'etoffe #35557a', 'etoffe #f0dfba', laiton], d: TUNIQUE, dc: ['etoffe #4d739c', 'etoffe #5b83ae', 'cuir #7a5232', laiton], robe: true },
    mains: { p: ['mitaines', 'doigts:peau'], c: ['etoffe #d9a441', 'etoffe #b57f2c', 'etoffe #d9a441', laiton] },
    taille: { p: ['cousu/ceinture/corde'], c: ['etoffe #d9a441', 'etoffe #d9a441', 'etoffe #d9a441', laiton] },
    jambes: { p: ['jambes/paysan'], c: ['etoffe #7d8aa0', 'etoffe #7d8aa0', 'cuir #6a4a30', fer] },
    pieds: { p: ['pieds/paysan', 'cousu/revers'], c: ['cuir #8a6442', 'cuir #9a7450', 'cuir #6a472c', 'etoffe #e8dcc2'] },
    baton: { p: ['baton/coudrier'], c: ['etoffe #a3764a', 'etoffe #8fc05a', 'lueur #ffd98a', laiton] },
  },
  // ───────── Encre : mage, niveaux 4 à 10. Bleu nuit, parchemin et cuivre ─────────
  encre: {
    tete: { p: ['cousu/chapeau'], c: ['etoffe #27365f', 'etoffe #d49a4f', 'etoffe #e8d3a0', laiton], coiffe: 'chapeau' },
    cou: { p: ['cousu/amulette'], c: [laiton, 'lueur #6fb1ff', 'metal #b98a4a', laiton] },
    epaules: { p: ['cousu/mantelet'], c: ['etoffe #223055', 'etoffe #d49a4f', 'etoffe #f0dfba', laiton] },
    dos: { p: ['cousu/cape/longue'], c: ['etoffe #1f2b4c', 'etoffe #b57f3c', 'etoffe #f0dfba', laiton], attache: 1 },
    torse: { p: ['cousu/jupe', 'cousu/manches/larges'], c: ['etoffe #2b3c6b', 'etoffe #8f5f2e', 'etoffe #f0d79c', laiton], d: VESTE, dc: ['etoffe #2b3c6b', 'etoffe #223055', 'cuir #8f5f2e', laiton], robe: true },
    mains: { p: ['mains:gant'], c: ['etoffe #1b2440', 'etoffe #1b2440', 'etoffe #1b2440', laiton] },
    taille: { p: ['cousu/ceinture/large', 'cousu/grimoire'], c: ['cuir #8f5f2e', 'lueur #6fb1ff', 'etoffe #f0e2c0', laiton] },
    jambes: { p: ['jambes/rodeur'], c: ['etoffe #35426a', 'etoffe #2b3658', 'cuir #6b4a30', laiton] },
    pieds: { p: ['pieds/rodeur'], c: ['cuir #46365a', 'cuir #35426a', 'cuir #3a2c33', laiton] },
    baton: { p: ['baton/copiste'], c: ['etoffe #4a3a4c', 'cuir #27365f', 'lueur #5aa8ff', laiton] },
  },
  // ───────── Givrelune : mage, niveaux 9 à 15. Blanc de neige, bleu de glace, argent ─────────
  givrelune: {
    tete: { p: ['cousu/couronne', 'cousu/couronne/cristaux'], c: [argent, argent, 'lueur #9fe4ff', argent], coiffe: null },
    cou: { p: ['cousu/amulette'], c: [argent, 'lueur #9fe4ff', 'metal #aebfd2', argent] },
    epaules: { p: ['cousu/spalieres', 'cousu/epaules/cristaux'], c: ['metal #bcd0e4', argent, 'lueur #9fe4ff', argent] },
    dos: { p: ['cousu/cape/longue'], c: ['soie #dfeaf5', 'soie #5f8fc4', 'soie #4f80bb', argent], attache: 1 },
    torse: { p: ['cousu/jupe', 'cousu/manches/larges'], c: ['soie #e6eff8', 'soie #5f8fc4', 'soie #ffffff', argent], d: VESTE, dc: ['soie #e6eff8', 'soie #6a98cb', 'cuir #46658c', argent], robe: true },
    mains: { p: ['mains:gant', 'brassards'], c: ['soie #6a98cb', 'soie #46658c', 'cuir #46658c', argent] },
    taille: { p: ['cousu/ceinture/large'], c: ['cuir #46658c', 'lueur #9fe4ff', 'cuir #35506f', argent] },
    jambes: { p: ['jambes/rodeur'], c: ['soie #a9c3de', 'soie #8fb0d2', 'cuir #46658c', argent] },
    pieds: { p: ['pieds/rodeur', 'cousu/revers'], c: ['cuir #5f86b4', 'cuir #6a98cb', 'cuir #46658c', 'etoffe #eef4fa'] },
    baton: { p: ['baton/givrelune'], c: ['metal #6d86a8', 'cuir #46658c', 'lueur #9fe4ff', argent] },
  },
};

const nuitOr = 'metal #4a4650', braise = 'lueur #ff9a3c';
/** Les pièces légendaires : ce qui change par rapport à la pièce à qui elles ressemblent (`comme` dans objets.js). */
export const LEGENDES = {
  derniere_veille: { p: ['epee/veille'], c: ['metal #dcd6d0', 'cuir #3a2430', braise, or] },
  porte_matin: { p: ['bouclier/matin'], c: ['metal #8f3b2c', 'cuir #3a2430', 'lueur #ffb84a', or] },
  cuirasse_premier_guet: { c: [nuitOr, or, 'cuir #3a2430', or], p: ['cousu/cuirasse', 'cousu/tabard'], dc: ['mailles #5d5a66', 'soie #6b2a1c', 'cuir #2c2028', or] },
  murmure: { p: ['arc/murmure'], c: ['etoffe #dccfb4', 'cuir #4a5b35', 'lueur #a8f0b0', or] },
  capuche_sans_lune: { c: ['soie #1c1a2a', 'lueur #7a5cff', 'cuir #1a1824', argent] },
  pas_du_renard: { c: ['cuir #c1602a', 'cuir #3b2620', 'cuir #e08a42', or] },
  braise_mere: { p: ['baton/braise'], c: ['etoffe #3b2a2c', 'cuir #7d2a1c', braise, or] },
  robe_cinq_feux: { c: ['soie #7d1f24', 'soie #3f1018', 'lueur #ffb04a', or], dc: ['soie #7d1f24', 'soie #5a1520', 'cuir #3a1c1c', or] },
  gants_gardienne: { c: ['soie #7d1f24', 'cuir #5a1520', 'cuir #3a1c1c', or] },
  manteau_des_passeurs: { c: ['etoffe #2d5a5c', 'etoffe #183a3e', 'lueur #ffcf7a', or] },
  larme_de_suie: { c: ['metal #4a4650', 'lueur #ff8a3c', 'metal #4a4650', or] },
  ceinture_isaure: { c: ['cuir #2d5a5c', 'etoffe #e8d3a0', 'cuir #6a4a2c', or] },
};

const CLE = { epee: 'arme', bouclier: 'bouclier', arc: 'arc', baton: 'baton' };
const TENUES = {};
/** La tenue (pièces et couleurs) d'une ligne du catalogue ; null si elle n'existe pas. */
export function tenue(base) {
  if (base in TENUES) return TENUES[base]; const o = OBJETS[base]; if (!o) return null;
  const t = o.comme ? { ...tenue(o.comme), ...LEGENDES[base] } : ENSEMBLES[o.ensemble]?.[CLE[o.famille] || o.emplacement] || null;
  return (TENUES[base] = t);
}
