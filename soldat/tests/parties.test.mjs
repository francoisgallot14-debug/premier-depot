// Les parties gardées dans le téléphone, sans navigateur : un faux localStorage qu'on partage entre « onglets », qu'on remplit ou qu'on casse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VERSION_SAUVEGARDE, sauvePartie } from '../src/core/index.js';
import { partie } from './smoke/parties.mjs';

/** Un téléphone : place en caractères, et la panne du moment (null, 'plein', 'interdit'). */
function telephone(place = Infinity) {
  const m = new Map(), t = { m, panne: null, ecritures: 0, place };
  const poids = () => [...m].reduce((n, [k, v]) => n + k.length + v.length, 0);
  t.stockage = {
    getItem(k) { if (t.panne === 'interdit') throw new Error('SecurityError'); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) {
      if (t.panne) throw new Error(t.panne);
      if (poids() - (m.get(k)?.length ?? -k.length) + v.length > t.place) throw new Error('QuotaExceededError');
      t.ecritures++; m.set(k, String(v));
    },
    removeItem(k) { if (t.panne === 'interdit') throw new Error('SecurityError'); m.delete(k); },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { if (t.panne === 'interdit') throw new Error('SecurityError'); return t.stockage; } });
  return t;
}
let onglets = 0;
/** Un onglet neuf : le module repart de zéro, comme une page qu'on ouvre. */
const onglet = () => import(`../src/jeu/parties.js?onglet=${++onglets}`);
const cle = (k) => `petit-soldat.partie.${k}`, avant = (k) => `petit-soldat.avant.${k}`;
const niveau = (t) => JSON.parse(t).niveau, nomDe = (t) => JSON.parse(t).perso.nom;
/** Le joueur gagne des niveaux. */
const monte = (s, n) => { s.hero.niveau = n; return s; };

test('une partie se garde, se relit, et la copie d’avant reste', async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ niveau: 3 }));
  const s = p.ouvre('p0');
  assert.equal(p.garde('p0', monte(s, 4)), 'ok');
  assert.equal(niveau(t.m.get(cle(0))), 4); assert.equal(niveau(t.m.get(avant(0))), 3);
  assert.equal(p.liste()[0].niveau, 4); assert.equal(p.liste()[0].secours, false);
  assert.equal((await onglet()).ouvre('p0').hero.niveau, 4, 'un autre jour');
});

test('un vieil onglet n’écrase pas une partie plus avancée', async () => {
  const t = telephone(), vieux = await onglet(), neuf = await onglet();
  t.m.set(cle(0), partie({ niveau: 3 }));
  const sVieux = vieux.ouvre('p0'), sNeuf = neuf.ouvre('p0');
  assert.equal(vieux.garde('p0', sVieux), 'ok');
  // le second onglet a lu avant : c'est lui, maintenant, qui est en retard ; il relit, puis avance
  assert.equal(neuf.garde('p0', monte(sNeuf, 9)), 'ailleurs');
  assert.equal(neuf.garde('p0', monte(neuf.ouvre('p0'), 9)), 'ok');
  // retour au vieil onglet, qu'on quitte sans rien faire
  assert.equal(vieux.aJour('p0'), false);
  assert.equal(vieux.garde('p0', sVieux, { siJoue: true }), 'ailleurs');
  assert.equal(niveau(t.m.get(cle(0))), 9, 'rien n’est perdu');
  const v = vieux.deuxVersions('p0', sVieux);
  assert.deepEqual([v.la.niveau, v.ici.niveau, v.autre, v.perdrait], [9, 3, false, false]);
  assert.ok(vieux.plusLoin(v.la, v.ici) > 0);
  // « Reprendre la plus récente »
  assert.equal(vieux.ouvre('p0').hero.niveau, 9);
  assert.equal(vieux.aJour('p0'), true); assert.equal(neuf.aJour('p0'), true, 'lire ne dérange personne');
});

test('le joueur peut préférer la partie de cet onglet : l’autre reste de côté', async () => {
  const t = telephone(), a = await onglet(), b = await onglet();
  t.m.set(cle(1), partie({ niveau: 3 }));
  const sa = a.ouvre('p1'); b.garde('p1', b.ouvre('p1'));
  monte(sa, 7);
  assert.equal(a.garde('p1', sa), 'ailleurs'); assert.equal(a.deuxVersions('p1', sa).perdrait, true);
  assert.equal(a.impose('p1', sa), 'ok');
  assert.equal(niveau(t.m.get(cle(1))), 7); assert.equal(a.effacee().niveau, 3);
  assert.equal(b.aJour('p1'), false, 'l’autre onglet est prévenu à son tour');
});

test('effacé ailleurs : on continue de garder ; un autre personnage à cette place : on n’y touche pas', async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ niveau: 3 }));
  const s = p.ouvre('p0');
  t.m.delete(cle(0));
  assert.equal(p.garde('p0', s), 'ok');
  t.m.set(cle(0), partie({ classe: 'mage', nom: 'Mahaut', niveau: 2 }));
  assert.equal(p.garde('p0', s), 'ailleurs'); assert.equal(p.deuxVersions('p0', s).autre, true);
  // une création juste après qu'un autre onglet a pris la place
  t.m.set(cle(2), partie({ nom: 'Bertrand' }));
  assert.equal(p.garde('p2', s), 'ailleurs'); assert.equal(nomDe(t.m.get(cle(2))), 'Bertrand');
});

test('rien n’a changé : quitter la page n’écrit rien', async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ niveau: 3 }));
  const s = p.ouvre('p0');
  p.garde('p0', s);
  const n = t.ecritures;
  assert.equal(p.garde('p0', s, { siJoue: true }), 'ok'); assert.equal(t.ecritures, n);
  s.hero.x += 3;
  assert.equal(p.garde('p0', s, { siJoue: true }), 'ok'); assert.ok(t.ecritures > n);
});

for (const panne of ['plein', 'interdit']) test(`stockage ${panne} : on joue quand même, on le dit, et on réessaie`, async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ niveau: 3 }));
  const s = monte(p.ouvre('p0'), 7);
  t.panne = panne;
  assert.equal(p.tient(), false);
  assert.equal(p.garde('p0', s), 'refus');
  assert.equal(p.liste()[0].niveau, 7, 'gardée en mémoire'); assert.equal(niveau(p.texteDe('p0')), 7, 'et on peut la copier');
  t.panne = null;
  assert.equal(niveau(t.m.get(cle(0))), 3, 'le téléphone a encore l’ancienne');
  assert.equal(p.tient(), true);
  assert.equal(p.garde('p0', s, { siJoue: true }), 'ok', 'même sans avoir joué depuis');
  assert.equal(niveau(t.m.get(cle(0))), 7);
});

test('stockage absent : quatre places vides, une création, une partie en mémoire', async () => {
  const t = telephone(); t.panne = 'interdit';
  const p = await onglet();
  assert.deepEqual(p.liste(), [null, null, null, null]); assert.equal(p.derniere(), null); assert.equal(p.effacee(), null);
  assert.equal(p.litOptions().qualite, 'auto');
  assert.ok(p.colle(0, partie({ niveau: 5 })));
  assert.equal(p.ouvre('p0').hero.niveau, 5);
  p.efface('p0'); assert.equal(p.liste()[0], null); assert.equal(p.rends(), 'p0'); assert.equal(p.liste()[0].niveau, 5);
});

test('presque plein : les copies cèdent la place à la partie', async () => {
  const t = telephone(), p = await onglet(), texte = partie({ niveau: 12 });
  t.m.set(cle(0), texte); t.m.set(avant(0), texte); t.m.set('petit-soldat.effacee', JSON.stringify({ place: 1, date: 1, texte }));
  const s = p.ouvre('p0');
  t.place = [...t.m].reduce((n, [k, v]) => n + k.length + v.length, 0) + 5;        // plus que cinq signes de libres
  for (let i = 0; i < 30; i++) s.sac.push({ uid: 900 + i, base: 'epee_guet', score: 9, rarete: 'commun' });
  assert.equal(p.garde('p0', s), 'ok'); assert.ok(JSON.parse(t.m.get(cle(0))).sac.length >= 30);
  assert.equal(t.m.has('petit-soldat.effacee'), false);
  // vraiment plein : rien n'est perdu de ce qui était là
  t.m.set(avant(0), texte); t.place = 10;
  s.hero.niveau = 13;
  assert.equal(p.garde('p0', s), 'refus'); assert.equal(niveau(t.m.get(cle(0))), 12);
});

test('dernière copie illisible : on reprend celle d’avant, et on le sait', async () => {
  for (const abime of ['', '{"jeu":"petit-soldat","version":2,"perso":{"nom":"Aub', 'n’importe quoi', 'null', '[]', '{"perso":3}']) {
    const t = telephone(), p = await onglet();
    t.m.set(cle(0), abime); t.m.set(avant(0), partie({ niveau: 6 }));
    if (!abime) { assert.equal(p.liste()[0], null, 'une place vidée reste vide'); continue; }
    assert.deepEqual([p.liste()[0].niveau, p.liste()[0].secours], [6, true], abime);
    const s = p.ouvre('p0'); assert.equal(s.hero.niveau, 6);
    assert.equal(p.garde('p0', monte(s, 7)), 'ok'); assert.equal(p.liste()[0].secours, false);
    assert.equal(niveau(t.m.get(avant(0))), 6, 'le texte abîmé ne remplace pas la bonne copie');
  }
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), 'abc'); t.m.set(avant(0), 'def');
  assert.equal(p.liste()[0], null); assert.equal(p.ouvre('p0'), null); assert.equal(p.libre(0), 0);
});

test('effacer se rattrape', async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ nom: 'Aubert', niveau: 8 })); t.m.set(cle(1), partie({ nom: 'Mahaut', classe: 'mage' }));
  p.garde('p0', p.ouvre('p0'));
  p.efface('p0');
  assert.equal(p.liste()[0], null); assert.equal(t.m.has(avant(0)), false); assert.equal(p.effacee().perso.nom, 'Aubert');
  assert.equal((await onglet()).effacee().niveau, 8, 'même après avoir rechargé la page');
  assert.equal(p.rends(), 'p0'); assert.equal(p.liste()[0].niveau, 8); assert.equal(p.effacee(), null); assert.equal(p.rends(), null);
  // la place a été reprise entre-temps : il va dans la première libre ; tout est plein : il attend
  p.efface('p0'); t.m.set(cle(0), partie({ nom: 'Oriel' }));
  assert.equal(p.rends(), 'p2'); p.efface('p2');
  t.m.set(cle(2), partie({ nom: 'Un' })); t.m.set(cle(3), partie({ nom: 'Deux' }));
  assert.equal(p.rends(), null); assert.equal(p.effacee().perso.nom, 'Aubert'); assert.equal(nomDe(t.m.get(cle(0))), 'Oriel');
});

test('une ancienne partie (première version) reste jouable', async () => {
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), JSON.stringify({ version: 1, perso: { nom: 'Vieux' }, equipement: {}, sac: [] }));
  const s = p.ouvre('p0');
  assert.deepEqual([s.hero.niveau, s.hero.classe, s.zone], [1, 'soldat', 'foret']);
  assert.equal(p.garde('p0', monte(s, 2)), 'ok'); assert.equal(JSON.parse(t.m.get(cle(0))).version, 2);
  assert.equal(JSON.parse(t.m.get(avant(0))).version, 1);
});

test('« Coller une partie » comprend un texte passé par une messagerie', async () => {
  telephone();
  const p = await onglet(), bon = partie({ niveau: 7, nom: 'Aubert', habille: true }), milieu = Math.floor(bon.length / 2);
  const jolis = (t) => { let k = 0; return t.replace(/"/g, () => (k++ % 2 ? '”' : '“')); }, francais = (t) => { let k = 0; return t.replace(/"/g, () => (k++ % 2 ? '\u00a0»' : '«\u00a0')); };
  const cas = {
    intact: bon, bords: `\n  ${bon} \n`, mots: `Voici ma partie : ${bon}\nBon jeu !`, retour: `${bon.slice(0, milieu)}\n${bon.slice(milieu)}`,
    'plusieurs retours': bon.replace(/(.{70})/g, '$1\r\n'), cites: bon.replace(/(.{70})/g, '$1\n> '), guillemets: jolis(bon), francais: francais(bon), invisibles: bon.replace(/,/g, ',\u200b'), echappe: bon.replace(/"/g, '\\"'), html: bon.replace(/"/g, '&quot;'),
    'tout à la fois': `Tiens : ${jolis(bon).replace(/(.{90})/g, '$1\n')} 👍`,
  };
  for (const [nom, t] of Object.entries(cas)) {
    p.efface('p0');
    assert.ok(p.colle(0, t), nom);
    const l = p.liste()[0];
    assert.deepEqual([l.perso.nom, l.niveau, Object.keys(l.equipement).length], ['Aubert', 7, Object.keys(JSON.parse(bon).equipement).length], nom);
  }
  for (const t of ['', null, undefined, 'bonjour', '{}', '{ bonjour }', bon.slice(0, -40), bon.slice(30), `{"perso":{},"x":"${'a'.repeat(500000)}"}`]) assert.equal(p.colle(1, t), false, String(t).slice(0, 30));
  assert.equal(p.liste()[1], null);
});

test('les réglages abîmés ou refusés ne bloquent rien', async () => {
  const t = telephone(), p = await onglet();
  t.m.set('petit-soldat.options.v1', '{{{'); assert.equal(p.litOptions().qualite, 'auto');
  t.panne = 'plein'; assert.equal(p.gardeOptions({ ...p.litOptions(), qualite: 'belle' }), false); assert.equal(p.litOptions().qualite, 'belle');
});

test('le chemin de braises : montré au départ, et le choix se garde', async () => {
  const t = telephone(), p = await onglet();
  assert.equal(p.litOptions().braises, true);
  t.m.set('petit-soldat.options.v1', '{"qualite":"belle"}'); assert.equal(p.litOptions().braises, true, 'des réglages d’avant cette option');
  p.gardeOptions({ ...p.litOptions(), braises: false });
  const o = (await onglet()).litOptions(); assert.equal(o.braises, false, 'un autre jour'); assert.equal(o.qualite, 'belle');
});

test('l’écran titre connaît le grade ; une partie d’avant les grades n’en a pas', async () => {
  const t = telephone(), p = await onglet(), texte = JSON.parse(partie({ niveau: 4 }));
  t.m.set(cle(0), JSON.stringify({ ...texte, camp: { ...texte.camp, grade: 2 } }));
  const { camp, ...vieille } = texte; t.m.set(cle(1), JSON.stringify(vieille));
  assert.equal(p.liste()[0].grade, 2); assert.equal(p.ouvre('p0').camp.grade, 2);
  assert.equal(p.liste()[1].grade, null); assert.ok(camp && p.ouvre('p1').camp, 'elle se joue quand même');
});

/** Ce que fait une page d'avant le camp en gardant une partie : elle oublie ce qu'elle ne connaît pas. */
const vieillePage = (texte) => { const { camp, ...lu } = JSON.parse(texte), g = (id) => /^g\d/.test(id); lu.quetes.faites = lu.quetes.faites.filter((id) => !g(id)); for (const id in lu.quetes.encours) if (g(id)) delete lu.quetes.encours[id]; return JSON.stringify(lu); };

test('une page d’avant le camp a réécrit la partie : le camp et ses quêtes reviennent', async () => {
  const t = telephone(), p = await onglet(), faites = ['f1', 'f2', 'f3', 'g1', 'f4', 'g2'];
  t.m.set(cle(0), partie({ niveau: 4, nom: 'Sidonie', faites, camp: { grade: 2, contrats: 3, couleur: 'vert', relais: { relais_coupes: 'lanterne' } } }));
  const s = p.ouvre('p0'); s.quetes.encours.g3 = { compte: [1, 0, 0], vus: [], pris: [] };
  assert.equal(p.garde('p0', s), 'ok');
  // l'ancienne page joue, et garde deux fois : la copie d'avant perd son camp aussi
  const appauvri = JSON.parse(vieillePage(t.m.get(cle(0)))); appauvri.niveau = 5; appauvri.quetes.faites.push('f6');
  t.m.set(avant(0), vieillePage(t.m.get(cle(0)))); t.m.set(cle(0), JSON.stringify(appauvri));
  const q = await onglet(), r = q.ouvre('p0');
  assert.equal(q.liste()[0].grade, 2, 'le titre le sait aussi');
  assert.deepEqual([r.camp.grade, r.camp.contrats, r.camp.couleur, r.camp.relais], [2, 3, 'vert', { relais_coupes: 'lanterne' }]);
  assert.deepEqual([...r.quetes.faites].sort(), [...faites, 'f6'].sort()); assert.deepEqual(r.quetes.encours.g3.compte, [1, 0, 0]);
  assert.equal(r.hero.niveau, 5, 'et rien de ce qu’elle a joué là-bas n’est perdu');
  assert.ok(!r.monde.rattrape, 'ce n’est pas une vieille partie');
});

test('le camp gardé à part ne va jamais à quelqu’un d’autre', async () => {
  const camp = { grade: 2 }, faites = ['f1', 'f2', 'f3', 'g1', 'f4', 'g2'], vieux = (o) => vieillePage(partie({ niveau: 4, nom: 'Sidonie', ...o }));
  for (const [cas, autre] of Object.entries({ nom: vieux({ nom: 'Raoul', faites }), classe: vieux({ classe: 'mage', faites }), 'le même nom, mais il recommence': vieux({ faites: ['f1'] }) })) {
    const t = telephone(), p = await onglet();
    t.m.set(cle(0), partie({ niveau: 4, nom: 'Sidonie', faites, camp })); p.garde('p0', p.ouvre('p0'));
    t.m.set(cle(0), autre);
    assert.equal((await onglet()).liste()[0].grade, null, cas);
  }
  const t = telephone(), p = await onglet();
  t.m.set(cle(0), partie({ niveau: 4, faites, camp })); p.garde('p0', p.ouvre('p0')); p.efface('p0');
  assert.equal(t.m.has('petit-soldat.camp.0'), false, 'effacé avec sa partie');
});

test('un texte venu d’une version plus récente, ou abîmé, est mis de côté avant qu’on écrive dessus ; jamais écrasé', async () => {
  const cote = 'petit-soldat.cote.0', futur = JSON.stringify({ ...JSON.parse(partie({ niveau: 9 })), version: VERSION_SAUVEGARDE + 1, zone: 'ville', secret: 7 });
  for (const [origine, id] of [[futur, 'p0'], ['{"jeu":"petit-soldat","perso":{"nom":"Aub', null]]) {
    const t = telephone(), p = await onglet();
    t.m.set(cle(0), origine);
    assert.equal(p.abimee(0), !id); assert.equal(p.abimee(1), false, 'une place vide n’est pas abîmée');
    const s = p.ouvre('p0') || (await onglet()).ouvre('p1') || (t.m.set(cle(1), partie({ niveau: 2 })), p.ouvre('p1'));
    assert.equal(t.m.has(cote), false, 'lire ne range rien');
    assert.equal(p.garde('p0', monte(s, 10)), 'ok'); assert.equal(t.m.get(cote), origine);
    assert.equal(p.garde('p0', monte(s, 11)), 'ok');
    t.m.set(cle(0), 'autre chose d’abîmé'); p.garde('p0', monte(s, 12)); assert.equal(t.m.get(cote), origine, 'le premier reste');
    p.efface('p0'); assert.equal(t.m.get(cote), origine);
  }
  // une partie de cette version ne se met jamais de côté
  const t = telephone(), p = await onglet(); t.m.set(cle(0), partie({ niveau: 3 }));
  p.garde('p0', monte(p.ouvre('p0'), 4)); assert.equal(t.m.has(cote), false);
});

test('prévenu par un autre onglet', async () => {
  telephone();
  const p = await onglet(), vus = [], f = {};
  globalThis.addEventListener = (n, g) => { f[n] = g; };
  p.ecoute((id) => vus.push(id));
  f.storage({ key: cle(2) }); f.storage({ key: 'autre-chose' }); f.storage({ key: null }); f.storage({ key: avant(1) });
  delete globalThis.addEventListener;
  assert.deepEqual(vus, ['p2', null]);
  assert.equal(typeof sauvePartie, 'function');
});
