// La régie (src/jeu/regie.js) : ce que l'histoire change ne se bâtit, et la Blême ne recule, que quand on le voit ou qu'on en approche ; l'annonce part au même
// instant ; les règles, elles, n'attendent pas ; rien ne se perd. « node --test tests/regie.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ZONES } from '../src/core/index.js';
import { majCamp } from '../src/core/camp.js';
import { createRegie, utile, cote, REGIE } from '../src/jeu/regie.js';

const PAS = 1 / 30, DEBUT = ['f1', 'f2', 'f3'], SUD = { ouverts: ['clairiere', 'sous_bois'] };
const types = (l) => l.map((p) => p.type).sort().join();
/** Une partie, et une régie dont on tient les yeux : `regarde(x, z)` dit si ce point est dans l'image utile. */
function scene(faites = [], encours = {}, camp = {}) {
  const s = createGame({ seed: 7, quetes: { faites: [...faites], encours: structuredClone(encours) }, camp: { ouverts: faites.length > 1 ? ZONES.foret.territoires.map((t) => t.id) : ['clairiere'], ...camp } });
  const vu = { chantiers: 0, reculs: 0, mots: [] };
  const o = {
    s, vu, vue: { calme: true, occupe: false, debout: true, cap: 0, projette: (x, y, z) => o.regarde(x, z) },
    regarde: () => false,
    regie: createRegie({ camp: () => { vu.chantiers++; }, bleme: () => { vu.reculs++; }, dit: (e) => vu.mots.push(e), direct: (t) => t.startsWith('cage') }),
    /** L'histoire avance : les règles suivent, la régie l'apprend. Rend les événements qu'elle a laissés passer. */
    histoire(f) {
      f(s.quetes, s); s.events.length = 0; majCamp(s);
      const l = [...s.events]; s.events.length = 0;
      return l.filter((e) => !o.regie.note(e, s));
    },
    fait: (...ids) => o.histoire((q) => { for (const id of ids) { delete q.encours[id]; q.faites.push(id); } }),
    prend: (id, e = { compte: [], vus: [] }) => o.histoire((q) => { q.encours[id] = e; }),
    /** Le temps passe. en : où le héros marche, tout droit. */
    passe(t, en = null) { const n = Math.round(t / PAS), h = s.hero, dx = en ? (en[0] - h.x) / n : 0, dz = en ? (en[1] - h.z) / n : 0; for (let i = 0; i < n; i++) { h.x += dx; h.z += dz; o.regie.update(PAS, s, o.vue); } return o; },
    la(x, z) { Object.assign(s.hero, { x, z }); return o; },
    get dits() { return vu.mots.map((e) => e.id || e.type).join(); },
    get debout() { return o.regie.carte.constructions; },
    /** L'image a rattrapé les règles. */
    aJour() {
      assert.equal(types(o.debout), types(s.map.constructions)); assert.equal(o.regie.carte.brume, s.map.brume); assert.deepEqual(o.regie.carte.feuxAllumes, s.map.feuxAllumes); assert.ok(!o.regie.attend);
    },
  };
  o.regie.neuf(s); o.la(0, 0);
  return o;
}

describe('à l’ouverture', () => {
  test('tout est déjà en place : rien ne se bâtit, rien ne se dit', () => {
    const o = scene([...DEBUT, 'g1', 'f4']); o.regarde = () => true; o.passe(3);
    assert.ok(o.debout.length > 20); o.aJour(); assert.deepEqual(o.vu, { chantiers: 0, reculs: 0, mots: [] });
  });
  test('rouvrir la zone pendant une attente : tout est là, et plus rien n’attend', () => {
    const o = scene(['f1', 'f2']); o.la(19, 44); o.fait('f3'); assert.ok(o.regie.attend); o.regie.neuf(o.s); o.passe(3); o.aJour(); assert.equal(o.vu.mots.length, 0);
  });
  test('un événement d’une autre zone (le rideau tombe) ne touche pas à celle qu’on montre', () => {
    const o = scene(['f1']), autre = createGame({ seed: 7, zone: 'marais' }), avant = o.regie.carte.version;
    assert.equal(o.regie.note({ type: 'construit', id: 'x', texte: 'x' }, autre), false); assert.equal(o.regie.note({ type: 'camp_change' }, autre), false);
    o.regie.update(1, autre, o.vue); assert.equal(o.regie.carte.version, avant);
  });
});

describe('un chantier', () => {
  test('les règles n’attendent pas, l’image et l’annonce si : elles partent ensemble, quand on regarde', () => {
    const o = scene(['f1'], {}, SUD); o.la(-5, 8); const l = o.fait('f2');
    assert.ok(l.some((e) => e.type === 'camp_change') && !l.some((e) => e.type === 'construit'), 'la régie garde « construit »');
    assert.ok(o.s.map.constructions.some((p) => p.type === 'tas_peaux')); assert.ok(!o.debout.some((p) => p.type === 'tas_peaux'));
    o.passe(1.5); assert.equal(o.vu.chantiers, 0, 'loin et hors de l’image');
    o.regarde = (x) => x < 0; o.passe(REGIE.coup + 0.1); assert.equal(o.vu.chantiers, 1); assert.equal(o.dits, 'peaux'); assert.equal(o.vu.mots[0].texte, ZONES.foret.evolutions.find((e) => e.id === 'peaux').texte);
    assert.ok(o.debout.some((p) => p.type === 'tas_peaux'));
  });
  test('rien pendant une conversation, une page ou un brevet ; puis un souffle, le temps que la caméra revienne', () => {
    const o = scene(['f1'], {}, SUD); o.regarde = () => true; o.la(-5, -3); o.vue.calme = false; o.fait('f2'); o.passe(20); assert.equal(o.vu.chantiers + o.vu.mots.length, 0);
    o.vue.calme = true; o.passe(REGIE.souffle - 0.1); assert.equal(o.vu.chantiers, 0); o.passe(REGIE.coup + 0.2); assert.equal(o.vu.chantiers, 1);
  });
  test('rien tant qu’on est à terre, ni en plein combat', () => {
    const o = scene(['f1']); o.regarde = () => true; o.la(0, 0); o.fait('f2');
    o.s.hero.alive = false; o.passe(3); assert.equal(o.vu.chantiers, 0); o.s.hero.alive = true; o.s.hero.inCombat = true; o.passe(3); assert.equal(o.vu.chantiers, 0);
    o.s.hero.inCombat = false; o.passe(1); assert.equal(o.vu.chantiers, 1);
  });
  test('la caméra qui balaie en tournant ne compte pas : il faut qu’on ait le temps de voir', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2'], { g3: { compte: [1, 1, 1], vus: [] } }, { grade: 2 }); o.la(-4, -3); o.fait('g3'); o.passe(1);
    for (let k = 0; k < 4; k++) { o.regarde = () => true; o.passe(0.2); o.regarde = () => false; o.passe(0.2); } assert.equal(o.vu.chantiers, 0); o.regarde = () => true; o.passe(0.5); assert.equal(o.vu.chantiers, 1);
  });
  test('hors de l’image mais tout près : un moment pour se retourner, puis ça se fait', () => {
    const o = scene(['f1']); o.la(-4, 1); o.fait('f2'); o.passe(REGIE.souffle + REGIE.patience - 0.2); assert.equal(o.vu.chantiers, 0); o.passe(0.5); assert.equal(o.vu.chantiers, 1);
  });
  test('on tourne autour sans jamais regarder : au bout d’un moment ça se bâtit quand même, et on dit de quel côté se tourner', () => {
    const G3 = () => { const o = scene([...DEBUT, 'g1', 'f4', 'g2'], { g3: { compte: [1, 1, 1], vus: [] } }, { grade: 2 }); o.la(-6, -3); o.vue.cap = Math.PI; o.fait('g3'); return o; }, tentes = (o) => o.debout.filter((p) => p.type === 'tente').length;
    const o = G3(), n = tentes(o); o.passe(REGIE.tard - 1); assert.equal(o.vu.mots.length, 0); o.passe(2);
    const e = o.vu.mots.find((m) => m.id === 'recrues'); assert.ok(e.texte); assert.equal(e.cote, 'derrière toi'); assert.equal(tentes(o), n, 'on prévient d’abord');
    o.regarde = () => true; o.passe(0.5); assert.equal(tentes(o), n + 3, 'on se tourne : ça commence'); assert.equal(o.vu.mots.filter((m) => m.id === 'recrues').length, 1, 'une seule fois');
    const w = G3(); w.passe(REGIE.tard + REGIE.tourne + 1); assert.equal(tentes(w), n + 3, 'on ne se tourne pas : ça se fait quand même'); w.passe(9); assert.equal(w.vu.mots.filter((m) => m.id === 'recrues').length, 1);
    // cinq portes, une seule annonce : aucune ne se bâtit dans le dos pendant qu'on se tourne
    const d = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3', 'g4', 'f5'], { g5: { compte: [4, 5], vus: ['mur_1', 'mur_2', 'mur_3', 'mur_4', 'mur_5'] } }, { grade: 4 }), portes = () => d.debout.filter((p) => p.type === 'porte_rempart').length; d.la(0, 0); d.fait('g5');
    d.passe(REGIE.tard + 1); assert.equal(d.vu.mots.filter((m) => m.id === 'grand_camp').length, 1); assert.equal(portes(), 0); d.passe(REGIE.tourne + 1); assert.equal(portes(), 5); d.aJour();
    // une page, une conversation, un combat : ce temps-là ne compte pas ; plus loin que le camp non plus
    const p = G3(); p.vue.calme = false; p.passe(60); p.vue.calme = true; p.s.hero.inCombat = true; p.passe(60); p.s.hero.inCombat = false; p.la(-60, 20).passe(60); assert.equal(tentes(p), n);
    // une seule tente en vue : d'abord trop peu, puis assez ; et rien à dire de plus, puisqu'on la voit
    const q = G3(); q.regarde = (x, z) => x < -5 && x > -7 && z > 15; q.passe(REGIE.large - 0.5); assert.equal(tentes(q), n); q.passe(1.5); assert.equal(tentes(q), n + 3); assert.ok(!q.vu.mots.find((m) => m.id === 'recrues').cote);
  });
  test('de quel côté : comme on le dirait à quelqu’un', () => {
    assert.equal(cote(0, 9, 0), ''); assert.equal(cote(0, -9, 0), 'derrière toi'); assert.equal(cote(-9, 0, 0), 'à ta droite'); assert.equal(cote(9, 0, 0), 'à ta gauche');
    assert.equal(cote(0, 9, Math.PI / 2), 'à ta droite'); assert.equal(cote(0, 9, Math.PI), 'derrière toi'); assert.equal(cote(9, 1, Math.PI / 2), '');
  });
  test('debout, ce que la carte « Au camp » va dire ne commence pas dessous', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2'], { g3: { compte: [1, 1, 1], vus: [] } }, { grade: 2 }), vus = []; o.la(-6, -3); o.vue.projette = (x, y, z, carte) => { vus.push(carte); return false; };
    o.fait('g3'); o.passe(1); assert.ok(vus.includes(true)); vus.length = 0; o.passe(REGIE.large + 1); vus.length = 0; o.passe(0.1); assert.ok(!vus.includes(true), 'après un moment, on n’est plus si difficile');
  });
  test('ce qu’on bâtit de ses mains monte tout de suite, même si autre chose attendait avant', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2'], { g3: { compte: [1, 1, 1], vus: [] } }, { grade: 2 }); o.la(-5, -5); o.fait('g3'); o.passe(1); o.prend('g4', { compte: [4, 1, 0], vus: [] });
    o.la(1.6, -14.4); o.histoire((q) => { q.encours.g4 = { compte: [4, 1, 1], vus: ['chantier_tour'] }; }); o.regarde = () => true; o.passe(0.5); assert.ok(o.debout.some((p) => p.type === 'tour_guet')); assert.equal(o.dits.split(',').filter((id) => id === 'tour_guet').length, 1);
  });
  test('passer à côté sans regarder ne suffit pas ; marcher droit dessus, si', () => {
    const o = scene(['f1', 'f2']); o.la(3, 20).passe(1); o.fait('f3'); o.passe(2, [1, 8]); o.passe(1, [0, 3]); assert.equal(o.vu.mots.length, 0, 'l’étal était à huit mètres, dans son dos');
    o.passe(0.5, [2, 2.9]); assert.equal(o.dits, 'cuisine');
  });
  test('jamais de mur invisible : tout est debout avant qu’on puisse y toucher, même en courant et sans regarder', () => {
    const o = scene([...DEBUT], { g1: { compte: [1, 1, 5, 0], vus: [] } }); o.la(0, 0).passe(1);
    o.histoire((q) => { q.encours.g1.vus = ['pieu_1', 'pieu_2', 'pieu_3', 'pieu_4', 'pieu_5']; q.encours.g1.compte = [1, 1, 5, 5]; });
    const mur = o.s.map.constructions.find((p) => p.type === 'palissade'); o.la(mur.x * 0.1, mur.z * 0.1); o.passe(1); assert.equal(o.vu.chantiers, 0);
    const d = Math.hypot(mur.x, mur.z) * 0.9 - 2.5; o.passe(d / 6.5, [mur.x * (1 - 2.5 / 13.4), mur.z * (1 - 2.5 / 13.4)]);
    assert.ok(o.debout.some((p) => p.type === 'palissade' && p.x === mur.x), 'il est monté pendant qu’on courait');
  });
  test('loin du camp, le chantier attend ; il se joue au retour', () => {
    const o = scene(['f1', 'f2']); o.la(19, 44); o.regarde = () => true; o.fait('f3'); o.passe(60); assert.ok(!o.debout.some((p) => p.type === 'etal'));
    o.passe(6, [10, 12]); assert.ok(o.debout.some((p) => p.type === 'etal')); assert.equal(o.dits, 'cuisine'); o.la(-2, 6).passe(4); o.aJour();
    const p = scene(['f1', 'f2']); p.la(-1, 9).passe(1); p.fait('f3'); p.regarde = (x) => x < 0; p.passe(1); assert.ok(p.debout.some((q) => q.type === 'marmite')); assert.equal(p.vu.mots.length, 0, 'une marmite n’est pas une cuisine : on le dira devant l’étal');
    p.regarde = () => true; p.passe(1); assert.equal(p.dits, 'cuisine');
  });
  test('une petite chose ne se voit pas d’aussi loin qu’une tour', () => {
    const o = scene(['f1'], {}, SUD); o.regarde = () => true; o.la(-5, 28); o.fait('f2'); o.passe(2); assert.equal(o.vu.chantiers, 0, 'des peaux à 34 m');
    const t = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3'], { g4: { compte: [4, 0, 0], vus: [] } }, { grade: 3 }); t.regarde = () => true; t.la(1.6, 24);
    t.histoire((q) => { q.encours.g4.vus = ['chantier_tour']; q.encours.g4.compte = [4, 1, 0]; }); t.passe(1); assert.ok(t.debout.some((p) => p.type === 'tour_guet'), 'une tour à 40 m');
  });
  test('chacun son coin : la forge et les tentes ne montent que là où l’on regarde, un chantier après l’autre', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3', 'g4', 'f5'], { g5: { compte: [4, 5], vus: ['mur_1', 'mur_2', 'mur_3', 'mur_4', 'mur_5'] } }, { grade: 4 }); o.la(0, 0); o.fait('g5');
    const portes = () => o.debout.filter((p) => p.type === 'porte_rempart').length;
    assert.equal(o.s.map.constructions.filter((p) => p.type === 'porte_rempart').length, 5);
    o.regarde = (x, z) => z > 12 && Math.abs(x) < 10; o.passe(1); assert.equal(portes(), 1); assert.equal(o.dits, 'grand_camp,bannieres');
    o.regarde = (x, z) => z < -8; o.vue.occupe = true; o.passe(2); assert.equal(portes(), 1, 'le premier n’est pas fini'); o.vue.occupe = false; o.passe(1); assert.equal(portes(), 3); assert.equal(o.vu.mots.length, 2, 'ce qui est dit est dit');
    // cinq portes se valent : la première que l'on voit, quelle qu'elle soit, le dit
    const p = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3', 'g4', 'f5'], { g5: { compte: [4, 5], vus: ['mur_1', 'mur_2', 'mur_3', 'mur_4', 'mur_5'] } }, { grade: 4 }); p.la(0, 0); p.fait('g5');
    p.regarde = (x, z) => z < -8; p.passe(1); assert.equal(p.dits, 'grand_camp,bannieres'); p.regarde = () => true; p.passe(4); assert.equal(p.vu.mots.length, 2); p.aJour();
    o.regarde = () => true; o.passe(1); o.aJour();
  });
  test('plusieurs attendent : le plus ancien d’abord, et au plus deux lignes', () => {
    const o = scene(DEBUT.slice(0, 1), {}, { ouverts: ZONES.foret.territoires.map((t) => t.id) }); o.la(60, 0); for (const id of ['f2', 'f3', 'f6', 'f7']) o.fait(id); o.passe(2); assert.equal(o.vu.chantiers, 0);
    o.regarde = () => true; o.la(0, 0); for (let i = 0; i < 6; i++) o.passe(0.7);
    assert.ok(o.vu.chantiers >= 4); o.aJour(); const m = o.vu.mots.filter((e) => e.type === 'construit' && e.texte).map((e) => e.id); assert.deepEqual(m, ['peaux', 'cuisine']);
    o.passe(REGIE.rafale); o.fait('f10'); o.passe(1); assert.equal(o.vu.mots.at(-1).id, 'saucisses'); assert.ok(o.vu.mots.at(-1).texte, 'plus tard, on parle de nouveau');
  });
  test('ce qui change encore pendant l’attente : on ne bâtit jamais ce qui n’est plus vrai', () => {
    const o = scene([...DEBUT], { g1: { compte: [1, 1, 5, 0], vus: [] } }); assert.equal(o.debout.filter((p) => p.type === 'piquet').length, 5);
    o.la(60, 0); o.histoire((q) => { q.encours.g1.vus = ['pieu_1']; q.encours.g1.compte = [1, 1, 5, 1]; }); o.fait('g1'); o.histoire((q, s) => { s.quetes.faites = s.quetes.faites.filter((id) => id !== 'g1'); q.encours.g1 = { compte: [1, 1, 5, 0], vus: [] }; });
    assert.ok(!o.regie.attend, 'tout s’est annulé'); o.regarde = () => true; o.la(0, 0).passe(3); assert.equal(o.debout.filter((p) => p.type === 'palissade').length, 0); o.aJour();
  });
  test('le rempart de chêne devient de pierre côté par côté, à mesure qu’on le voit', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3', 'g4', 'f5', 'g5'], {}, { grade: 4 }), n = (t) => o.debout.filter((p) => p.type === t).length, tous = n('rempart'); o.la(0, 0);
    o.histoire((q, s) => { s.camp.rempart = 'pierre'; }); assert.equal(n('rempart'), tous);
    o.regarde = (x, z) => z > 5; o.passe(1); assert.ok(n('rempart') > 0 && n('rempart_pierre') > 0); assert.equal(n('rempart') + n('rempart_pierre'), tous, 'jamais de trou, jamais deux murs l’un dans l’autre');
    o.regarde = () => true; o.passe(1); assert.equal(n('rempart_pierre'), tous); o.aJour();
  });
  test('ce qui change sans spectacle (la cage de Mahaut) n’attend pas', () => {
    const o = scene([...DEBUT, 'g1', 'f4'], { g2: { compte: [0, 0, 0], vus: [] } }, { grade: 1 }); assert.ok(o.debout.some((p) => p.type === 'cage'));
    o.vue.calme = false; o.histoire((q) => { q.encours.g2.compte = [1, 1, 0]; }); assert.ok(o.debout.some((p) => p.type === 'cage_ouverte') && !o.debout.some((p) => p.type === 'cage'));
  });
  test('un feu qui reprend s’attend comme le reste', () => {
    const o = scene([], { f1: { compte: [4], vus: [] } }); o.la(0, 0); o.fait('f1'); assert.equal(o.s.map.feuxAllumes.length, 1); assert.equal(o.regie.carte.feuxAllumes.length, 0);
    o.regarde = () => true; o.passe(1); o.aJour(); assert.equal(o.dits, 'feu,banniere');
  });
});

describe('la Blême', () => {
  test('elle recule quand son bord est dans l’image, et « Un passage s’ouvre » part au même instant', () => {
    const o = scene(['f1']); o.la(0, 0); o.prend('f2'); assert.ok(o.s.map.brume.dist(6, 34) < 0); assert.ok(o.regie.carte.brume.dist(6, 34) > 0);
    o.passe(4); assert.equal(o.vu.reculs, 0); o.regarde = (x, z) => z > 15; o.passe(REGIE.coup + 0.1); assert.equal(o.vu.reculs, 1); assert.equal(o.dits, 'sous_bois'); assert.equal(o.vu.mots[0].type, 'territoire'); o.aJour();
  });
  test('ou quand on marche vers elle ; jamais dans le dos, sauf si on est presque dedans', () => {
    const o = scene(['f1']); o.la(0, 0); o.prend('f2'); o.vue.cap = Math.PI; o.passe(1, [0, 12]); assert.equal(o.vu.reculs, 0, 'on lui tourne le dos');
    o.vue.cap = 0; o.passe(0.1); assert.equal(o.vu.reculs, 1);
    const p = scene(['f1']); p.la(0, 12); p.prend('f2'); p.vue.cap = Math.PI; p.passe(1); assert.equal(p.vu.reculs, 0); p.passe(0.5, [0, 18]); assert.equal(p.vu.reculs, 1);
  });
  test('quatre chemins à la fois : chacun s’ouvre quand on le voit, et celui du bout attend celui par où l’on passe', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2'], {}, { grade: 2, ouverts: ['clairiere', 'sous_bois', 'coupes', 'reserve', 'bivouac'] }); o.la(0, 0); o.fait('g3'); const chemins = () => o.vu.mots.filter((e) => e.type === 'territoire').map((e) => e.id);
    o.regarde = (x, z) => x < -15 && Math.abs(z) < 20; o.passe(1); assert.deepEqual(chemins(), ['ouest']); assert.ok(o.regie.carte.brume.dist(-30, 25) < 0 && o.regie.carte.brume.dist(-70, 22) > 0, 'la cabane attend');
    o.vue.cap = -Math.PI / 2; o.passe(8, [-50, 8]); assert.deepEqual(chemins(), ['ouest', 'cabane']);
    o.regarde = (x, z) => z < -20; o.la(0, 0).passe(1); assert.deepEqual(chemins(), ['ouest', 'cabane', 'butte']);
    o.regarde = () => false; o.vue.cap = 0; o.la(-6, 40).passe(1); assert.deepEqual(chemins(), ['ouest', 'cabane', 'butte', 'mare']); assert.equal(o.regie.carte.brume, o.s.map.brume);
  });
  test('relevé dans un coin que l’image croit encore noyé : il s’ouvre tout de suite, avec ceux par où l’on y vient', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2'], {}, { grade: 2, ouverts: ['clairiere', 'sous_bois', 'coupes', 'reserve', 'bivouac'] }); o.fait('g3'); o.passe(1); assert.equal(o.vu.reculs, 0);
    o.la(-70, 22).passe(1); assert.ok(o.regie.carte.brume.dist(-70, 22) < 0 && o.regie.carte.brume.dist(-30, 25) < 0);
  });
  test('quand elle se lève partout, le ciel n’attend pas longtemps ; une seule annonce', () => {
    const o = scene([...DEBUT, 'g1', 'f4', 'g2', 'g3', 'g4', 'f5', 'g5', 'f8'], {}, { grade: 4 }); o.la(0, 0); o.vue.calme = false; o.fait('f9'); assert.equal(o.s.map.brume, null); o.passe(9); assert.ok(o.regie.carte.brume);
    o.vue.calme = true; o.passe(2); assert.ok(o.regie.carte.brume); o.passe(REGIE.leve); assert.equal(o.regie.carte.brume, null); assert.deepEqual(o.vu.mots.filter((e) => e.type !== 'construit').map((e) => e.type), ['brume_levee']);
  });
  test('un coin qui attendait encore quand elle se lève partout ne se dit plus', () => {
    const o = scene(['f1']); o.prend('f2'); o.fait('f2', 'f3', 'g1', 'f4', 'g2', 'g3', 'g4', 'f5', 'g5', 'f8', 'f9'); o.regarde = () => true; o.passe(1);
    assert.deepEqual(o.vu.mots.filter((e) => e.type !== 'construit').map((e) => e.type), ['brume_levee']);
  });
});

test('l’image utile : ni sous les bandeaux du haut, ni sous les boutons', () => {
  for (const d of [true, false]) { assert.ok(utile(0.5, 0.45, d)); assert.ok(!utile(0.5, 0.05, d)); assert.ok(!utile(0.5, 0.9, d)); assert.ok(!utile(0.92, 0.6, d)); assert.ok(!utile(1.2, 0.4, d)); }
  assert.ok(utile(0.1, 0.6, true) && !utile(0.1, 0.65, false));
  assert.ok(utile(0.5, 0.25, true) && !utile(0.5, 0.25, true, true) && utile(0.5, 0.35, true, true) && utile(0.5, 0.25, false, true));
});
