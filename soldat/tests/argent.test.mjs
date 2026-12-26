// Vérifie l'argent : les prix, qui achète, la vente, ce que le grade y change, la sauvegarde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, prixDe, prixRepas, marchandDe, vendre, acheteRepas, dialogue, sauve, charge, sauvePartie, reprend, tireObjet, PNJS, ZONES, SAC, RARETES, ARGENT, REPAS, CAMP, GRADES } from '../src/core/index.js';

const objet = (uid, base = 'gants_cuir', score = 10, rarete = 'commun') => ({ uid, base, score, rarete });
/** Les quêtes à rendre pour que quelqu'un achète dans cette zone : Perrine n'est au camp qu'après ses saucisses. */
const AVANT = { foret: ['f1', 'f2', 'f3'] };
/** Une partie, à côté de celui qui achète dans cette zone. */
function chez(zone = 'foret', sac = [], opts = {}) {
  const s = createGame({ seed: 3, zone, sac, prochainUid: 500, quetes: { faites: AVANT[zone] || [] }, ...opts }), qui = marchandDe(zone, s), p = s.pnj.find((x) => x.id === qui);
  Object.assign(s.hero, { x: p.x + 1.5, z: p.z });
  s.events.length = 0;
  return { s, qui };
}

test('le prix suit le score et la rareté : à score égal, plus c’est rare, plus c’est cher', () => {
  assert.equal(prixDe(objet(1, 'gants_cuir', 12)), 12);
  const prix = Object.keys(RARETES).map((r) => prixDe(objet(1, 'gants_cuir', 20, r)));
  assert.deepEqual(prix, [20, 40, 100, 240]);
  assert.equal(prixDe(null), 0); assert.equal(prixDe({ base: 'n_existe_pas', score: 50 }), 0);
  // tout ce que le jeu fait tomber vaut au moins une pièce, et un nombre entier
  const s = createGame({ seed: 5 });
  for (let i = 0; i < 400; i++) { const o = tireObjet(s, { niveau: 1 + (i % 15), rarete: Object.keys(RARETES)[i % 4] }), p = prixDe(o); assert.ok(Number.isInteger(p) && p >= 1, `${o.base} ${o.score} : ${p}`); }
});

test('une personne par refuge achète, et elle a ses mots ; une fois là, elle y reste', () => {
  for (const zone in ZONES) {
    const la = ZONES[zone].pnj.filter((p) => PNJS[p.id].achete), au = la.at(-1);
    assert.deepEqual([...new Set(la.map((p) => p.id))], [au.id], `${zone} : une seule`);
    assert.ok(!au.jusqua && Math.hypot(au.x - ZONES[zone].refuge.x, au.z - ZONES[zone].refuge.z) < ZONES[zone].refuge.r, `${zone} : au refuge, jusqu’à la fin`);
    assert.equal(au.des, AVANT[zone]?.at(-1), `${zone} : dès le début, sauf Perrine`);
    assert.equal(marchandDe(zone), au.id);
    assert.equal(PNJS[au.id].achete.length, 2);
    const { s, qui } = chez(zone);
    assert.equal(dialogue(s, qui).achete, true);
  }
  assert.equal(dialogue(createGame({}), 'tancrede').achete, false);
  assert.equal(marchandDe('nulle part'), null);
});

test('au tout début, personne n’achète dans la forêt : Perrine est d’abord sur la route, puis à sa cuisine', () => {
  const avec = (faites) => { const s = createGame({ seed: 3, quetes: { faites } }), p = s.pnj.find((x) => x.id === 'perrine'); return [marchandDe('foret', s), p && s.map.estRefuge(p.x, p.z)]; };
  assert.deepEqual(avec([]), [null, undefined]);
  assert.deepEqual(avec(['f1', 'f2']), ['perrine', false]);
  assert.deepEqual(avec(AVANT.foret), ['perrine', true]);
});

test('vendre : les objets partent, les pièces arrivent, le reste ne bouge pas', () => {
  const { s, qui } = chez('foret', [objet(11), objet(12, 'casque_cuir', 9, 'soigne'), objet(13, 'bottes_cuir', 7)]);
  const porte = JSON.stringify(s.equipement);
  const r = vendre(s, qui, [11, 12]);
  assert.deepEqual([r.ok, r.pieces, r.objets.map((o) => o.uid)], [true, 28, [11, 12]]);
  assert.deepEqual([s.pieces, s.sac.map((o) => o.uid), JSON.stringify(s.equipement)], [28, [13], porte]);
  const e = s.events.find((x) => x.type === 'vente');
  assert.deepEqual([e.pnj, e.pieces, e.total], [qui, 28, 28]);
  assert.equal(vendre(s, qui, [13]).ok, true); assert.deepEqual([s.pieces, s.sac.length], [35, 0]);
});

test('vendre : tout ou rien, jamais deux fois, jamais ce qu’on porte, jamais de loin', () => {
  const { s, qui } = chez('cols', [objet(11), objet(12)]);
  const rien = (r, code) => { assert.deepEqual([r.ok, r.code, s.sac.length, s.pieces], [false, code, 2, 0]); assert.ok(r.reason, code); };
  rien(vendre(s, qui, []), 'objet_absent');
  rien(vendre(s, qui, [11, 999]), 'objet_absent');
  rien(vendre(s, qui, [Object.values(s.equipement).find(Boolean).uid]), 'objet_absent');
  rien(vendre(s, 'eloi', [11]), 'pas_marchand');
  rien(vendre(s, 'perrine', [11]), 'pas_marchand');            // elle est dans une autre zone
  rien(vendre(s, 'toString', [11]), 'pas_marchand');
  s.hero.x += ARGENT.portee + 2; rien(vendre(s, qui, [11]), 'trop_loin'); s.hero.x -= ARGENT.portee + 2;
  s.hero.alive = false; rien(vendre(s, qui, [11]), 'mort'); s.hero.alive = true;
  assert.equal(vendre(s, qui, [11, 11]).pieces, 10, 'le même numéro deux fois ne paie qu’une fois');
  assert.equal(vendre(s, qui, [11]).code, 'objet_absent');
});

test('un sac plein se vend d’un coup ; la bourse a un plafond', () => {
  const { s, qui } = chez('marais', Array.from({ length: SAC.places }, (_, i) => objet(100 + i)));
  assert.equal(vendre(s, qui, s.sac.map((o) => o.uid)).pieces, SAC.places * 10);
  s.pieces = ARGENT.max - 3; s.sac = [objet(900)];
  vendre(s, qui, [900]); assert.equal(s.pieces, ARGENT.max);
});

test('les pièces se gardent ; une partie d’avant commence à zéro ; un texte abîmé ne casse rien', () => {
  const { s, qui } = chez('foret', [objet(11, 'epee_guet', 40, 'legendaire')]);
  vendre(s, qui, [11]);
  assert.equal(s.pieces, 480);
  assert.equal(reprend(sauvePartie(s, 1)).pieces, 480);
  const lu = JSON.parse(sauve(s)); delete lu.pieces;
  assert.equal(reprend(JSON.stringify(lu)).pieces, 0);
  for (const [v, veut] of [[-5, 0], ['12', 0], [null, 0], [12.9, 12], [1e12, ARGENT.max], [{}, 0]]) assert.equal(charge(JSON.stringify({ ...lu, pieces: v })).pieces, veut, String(v));
});

test('acheter à manger : le prix de la zone, tout ou rien, jamais plus qu’on ne peut porter', () => {
  const prix = ARGENT.repas.marais, { s, qui } = chez('marais', [], { pieces: 5 * prix, repas: 3 });
  assert.deepEqual(acheteRepas(s, qui, 2), { ok: true, n: 2, pieces: 2 * prix });
  assert.deepEqual([s.pieces, s.repas], [3 * prix, 5]);
  const rien = (r, code) => { assert.deepEqual([r.ok, r.code, s.pieces, s.repas], [false, code, 3 * prix, 5]); assert.ok(r.reason); };
  rien(acheteRepas(s, qui, 4), 'pas_assez'); rien(acheteRepas(s, qui, REPAS.max), 'trop_de_repas');
  for (const n of [0, -3, 1.5, NaN, '2']) rien(acheteRepas(s, qui, n), 'trop_de_repas');
  rien(acheteRepas(s, 'firmin', 1), 'pas_marchand');
});

test('le grade change les prix : le camp nourrit un Garde à moitié prix, tous les refuges un Émissaire, qui vend aussi mieux', () => {
  const garde = GRADES.findIndex((g) => g.id === 'garde'), emissaire = GRADES.findIndex((g) => g.id === 'emissaire'), moitie = (z) => Math.ceil(ARGENT.repas[z] * CAMP.repas);
  for (const zone in ZONES) for (let grade = 0; grade < GRADES.length; grade++) {
    const { s, qui } = chez(zone, [objet(11, 'gants_cuir', 40), objet(12, 'casque_cuir', 20, 'rare')], { pieces: 1000, repas: 0, camp: { grade } }), dit = `${zone}, ${GRADES[grade].nom}`;
    const prix = grade >= (zone === 'foret' ? garde : emissaire) ? moitie(zone) : ARGENT.repas[zone];
    assert.equal(prixRepas(zone, s), prix, dit);
    assert.equal(acheteRepas(s, qui, 2).pieces, 2 * prix, `${dit} : on paie ce qui est écrit`);
    const somme = s.sac.reduce((n, o) => n + prixDe(o, s), 0);
    assert.equal(somme, grade >= emissaire ? Math.round(40 * CAMP.vente) + Math.round(100 * CAMP.vente) : 140, dit);
    assert.equal(vendre(s, qui, [11, 12]).pieces, somme, `${dit} : on reçoit ce qui est écrit`);
  }
  // sans partie sous la main, c'est le prix de tout le monde
  for (const zone in ZONES) assert.equal(prixRepas(zone), ARGENT.repas[zone]);
});
