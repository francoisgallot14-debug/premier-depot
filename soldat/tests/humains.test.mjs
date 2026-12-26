// Vérifie la banque des humains : poids, triangles, chaque objet habillé, chaque option du visage visible, changement de tenue rapide.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OBJETS, ENSEMBLES } from '../src/core/objets.js';
import { RACES, personnageParDefaut, valide } from '../src/core/perso.js';

/** Le temps de calcul, en ms : le plus petit de l'horloge et du processeur. Une machine chargée fait mentir la première. */
const chrono = () => { const t = performance.now(), u = process.cpuUsage(); return () => { const d = process.cpuUsage(u); return Math.min(performance.now() - t, (d.user + d.system) / 1000); }; };

globalThis.createImageBitmap = undefined;   // pas d'images sous Node : seules les formes sont lues
console.warn = () => {};
const { chargeHumains, createHumain, pieceDe, pose, laBanque } = await import('../src/render/humains/index.js');
const { tenue } = await import('../src/render/humains/garde-robe.js');
const objets = Object.values(OBJETS), GENRES = ['homme', 'femme'], options = RACES.humain.options;
/** Un ensemble porté d'un coup. */
const ensemble = (nom, famille, rarete = 'commun') => { const e = {}; for (const o of objets) if (o.ensemble === nom && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 9, rarete }; return e; };
const TENUES = [['depart', 'epee'], ['cuir', 'epee'], ['mailles', 'epee'], ['plaques', 'epee'], ['affut', 'arc'], ['nuit', 'arc'], ['laine', 'baton'], ['encre', 'baton'], ['givrelune', 'baton']];

/** Tout ce que l'œil peut distinguer : places, couleurs, marques du visage. */
function empreinte(c) {
  let h = 7; const mange = (A, k) => { for (let i = 0; i < A.length; i++) h = Math.imul(h ^ Math.round(A[i] * k), 16777619) >>> 0; };
  mange(c.mesh.geometry.attributes.position.array, 1e4); mange(c.materiaux.palette, 1e3); mange(c.materiaux.marques.toArray(), 1e2); mange(c.materiaux.eclats, 1e2); return h;
}

describe('humains', () => {
  before(() => chargeHumains());

  test('la banque tient en 2,5 Mo', () => { const ko = readFileSync(new URL('../src/render/humains/banque.js', import.meta.url)).length / 1e6; assert.ok(ko <= 2.5, `${ko.toFixed(2)} Mo`); });

  test('chaque objet du jeu a sa tenue, sa vignette, et change l’image', () => {
    for (const genre of GENRES) {
      const perso = valide({ ...personnageParDefaut(), genre, cheveux: 'courts' }), c = createHumain({ perso }), nu = empreinte(c);
      for (const o of objets) {
        assert.ok(tenue(o.id), `${o.id} : pas de tenue`);
        c.habille({ equipement: { [o.emplacement]: { base: o.id, score: 5, rarete: 'commun' } } }); assert.notEqual(empreinte(c), nu, `${genre} ${o.id} : rien ne change`);
        for (const v of c.mesh.geometry.attributes.position.array) if (!Number.isFinite(v)) assert.fail(`${o.id} : place invalide`);
        const p = pieceDe({ base: o.id, rarete: 'rare' }, { genre }); assert.ok(p && p.triangles > 10, `${o.id} : pas de vignette`); p.dispose();
      }
      c.dispose();
    }
  });

  test('deux objets du même emplacement ne se ressemblent pas', () => {
    const c = createHumain({ perso: personnageParDefaut() }), vus = {};
    for (const o of objets) { c.habille({ equipement: { [o.emplacement]: { base: o.id, score: 5, rarete: 'commun' } } }); const e = `${o.emplacement} ${empreinte(c)}`; assert.ok(!vus[e], `${o.id} = ${vus[e]}`); vus[e] = o.id; }
  });

  test('les raretés se voient', () => {
    const c = createHumain({ perso: personnageParDefaut() }), vus = new Set(); for (const r of ['commun', 'soigne', 'rare', 'legendaire']) { c.habille({ equipement: ensemble('cuir', 'epee', r) }); vus.add(empreinte(c)); } assert.equal(vus.size, 4);
  });

  test('l’ombre d’un humain : une silhouette deux fois plus légère, de la même taille, et le dessin retrouve tous ses triangles', () => {
    for (const genre of GENRES) for (const [n, f] of TENUES) for (const niveauDetail of ['heros', 'figurant']) {
      const c = createHumain({ perso: valide({ genre }), equipement: ensemble(n, f), niveauDetail }), g = c.mesh.geometry, P = g.attributes.position.array, I = g.index.array, nom = `${genre} ${n} ${niveauDetail}`;
      const boite = (de, nb) => { const b = [9, 9, 9, -9, -9, -9]; for (let i = de; i < de + nb; i++) for (let k = 0; k < 3; k++) { const v = P[I[i] * 3 + k]; b[k] = Math.min(b[k], v); b[k + 3] = Math.max(b[k + 3], v); } return b; };
      assert.deepEqual([g.drawRange.start, g.drawRange.count], [0, c.triangles * 3], nom); const plein = boite(0, c.triangles * 3);
      c.mesh.onBeforeShadow(); const { start, count } = g.drawRange; assert.equal(start, c.triangles * 3); assert.equal(count, c.trianglesOmbre * 3); assert.equal(start + count, I.length);
      assert.ok(c.trianglesOmbre < c.triangles * 0.6 && c.trianglesOmbre > 250, `${nom} : ${c.trianglesOmbre} sur ${c.triangles}`);
      boite(start, count).forEach((v, k) => assert.ok(Math.abs(v - plein[k]) < 0.065, `${nom} : la silhouette perd ${Math.abs(v - plein[k]).toFixed(3)} m`));
      c.mesh.onAfterShadow(); assert.deepEqual([g.drawRange.start, g.drawRange.count], [0, c.triangles * 3], nom); c.dispose();
    }
  });

  test('16 000 triangles pour le héros, 5 000 pour un figurant, 2 appels de dessin', () => {
    let pire = [0, 0];
    for (const genre of GENRES) for (const cheveux of ['longs', 'boucles', 'tresse', 'ebouriffes', 'macarons']) for (const [n, f] of TENUES) ['heros', 'figurant'].forEach((niveauDetail, k) => {
      const c = createHumain({ perso: valide({ genre, cheveux, barbe: genre === 'homme' ? 'longue' : 'aucune' }), equipement: ensemble(n, f), niveauDetail }); pire[k] = Math.max(pire[k], c.triangles);
      assert.ok(c.triangles <= [16000, 5000][k], `${genre} ${cheveux} ${n} ${niveauDetail} : ${c.triangles}`); let dessins = 0; c.group.traverse((o) => { if (o.isMesh) dessins++; }); assert.equal(dessins, 2); c.dispose();
    });
    // le pire mélange de pièces, tous emplacements confondus
    const lourd = {}; for (const o of objets) { const p = pieceDe(o.id); const e = o.famille === 'arc' || o.famille === 'baton' ? 'autre' : o.emplacement; if (!lourd[e] || p.triangles > lourd[e][1]) lourd[e] = [o.id, p.triangles]; p.dispose(); }
    delete lourd.autre; const c = createHumain({ perso: valide({ genre: 'homme', cheveux: 'boucles', barbe: 'longue' }), equipement: Object.fromEntries(Object.entries(lourd).map(([e, [base]]) => [e, { base, score: 9, rarete: 'commun' }])) });
    console.log(`  pire ensemble : ${pire.join(' et ')} ; pire mélange du héros : ${c.triangles}`); assert.ok(c.triangles <= 17500);
  });

  test('chaque choix de la création de personnage se voit', () => {
    const c = createHumain({ perso: personnageParDefaut() });
    for (const genre of GENRES) for (const r in options) {
      if (r === 'genre') continue; const vus = {}, base = { genre, cheveux: 'courts', barbe: genre === 'homme' ? 'courte' : 'aucune' };
      for (const o of options[r]) { const p = valide({ ...base, [r]: o.id }); if (p[r] !== o.id) continue; c.habille({ perso: p }); const e = empreinte(c); assert.ok(!vus[e], `${genre} ${r} : ${o.id} = ${vus[e]}`); vus[e] = o.id; }
    }
  });

  test('on change de tenue sans refaire les os, et vite', () => {
    const c = createHumain({ perso: personnageParDefaut(), equipement: ensemble('cuir', 'epee') }), os = c.os.hand_r, T = [];
    for (let i = 0; i < 36; i++) { const [n, f] = TENUES[i % 9], fin = chrono(); c.habille({ equipement: ensemble(n, f) }); T.push(fin()); }
    assert.equal(c.os.hand_r, os); T.sort((a, b) => a - b); console.log(`  changement de tenue : ${T[18].toFixed(1)} ms (le pire ${T[35].toFixed(1)})`); assert.ok(T[18] < 25, `${T[18].toFixed(1)} ms`);
  });

  test('le visage bouge, et les effets passent', () => {
    const c = createHumain({ perso: personnageParDefaut() }), q = () => ['paupiere_l', 'sourcil_l', 'sourcil_r', 'bouche_l', 'oeil_l'].flatMap((n) => [...c.os[n].quaternion.toArray(), ...c.os[n].position.toArray()]).map((v) => v.toFixed(5)).join();
    const calme = q(); for (const h of ['cligne', 'content', 'fache', 'inquiet', 'effort', 'surpris', 'triste']) { c.exprime(h, 1); assert.notEqual(q(), calme, h); c.exprime(h, 0); assert.equal(q(), calme, `${h} ne s'efface pas`); }
    c.regarde(0.3, 0.1); assert.notEqual(q(), calme); c.regarde(0, 0); assert.equal(q(), calme);
    c.setFlash(0.5); c.setDissolve(1); assert.equal(c.contour.visible, false); c.setDissolve(0); assert.equal(c.contour.visible, true); pose(c, 'garde'); assert.ok(laBanque()); c.dispose();
  });

  test('un ensemble de tenue par ensemble du catalogue', () => { for (const id of Object.keys(ENSEMBLES)) assert.ok(objets.some((o) => o.ensemble === id), id); });
});
