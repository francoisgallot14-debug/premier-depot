// Atelier de sculpture : volumes, maillage, simplification, habits, poids d'os, peinture, forme compacte.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as S from '../src/render/sculpt.js';

const { ellipsoide, capsule, boule, boite, cylindre, tore, tube, plan, plaque, revolution, champ, union, fondre, creuser, garder, miroir, habit, plisTombants, meche, mailleMeche,
  mailler, simplifier, tracer, couper, refleter, controler, fabriquer, heriter, poidsAuto, poidsUnique, creerPersonnage, assembler, serialiser, lire, porter, recolorer } = S;

let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + (b - a) * hasard();
const proche = (a, b, tol, quoi) => assert.ok(Math.abs(a - b) <= tol, `${quoi} : ${a} au lieu de ${b} (± ${tol})`);

/** Humain simple de 1,8 m : une trentaine de volumes. */
const CORPS = fondre(0.04,
  ellipsoide([0, 1.22, 0], [0.17, 0.19, 0.11]), ellipsoide([0, 1.0, 0], [0.145, 0.16, 0.1]), ellipsoide([0, 0.92, -0.01], [0.16, 0.12, 0.11]),
  capsule([0, 1.38, 0], [0, 1.5, 0.01], 0.06, 0.05), ellipsoide([0, 1.65, 0.01], [0.09, 0.14, 0.11]), boule([0, 1.62, 0.12], 0.02),
  miroir(fondre(0.03, capsule([0.18, 1.34, 0], [0.42, 1.12, 0], 0.06, 0.045), capsule([0.42, 1.12, 0], [0.62, 0.92, 0.03], 0.045, 0.032), ellipsoide([0.67, 0.87, 0.04], [0.05, 0.05, 0.025], [0, 0, -45]),
    ...[0, 1, 2, 3].map((i) => capsule([0.68 + i * 0.008, 0.87 - i * 0.01, 0.05 - i * 0.01], [0.74 + i * 0.004, 0.81 - i * 0.012, 0.05 - i * 0.01], 0.012, 0.01)))),
  miroir(fondre(0.03, capsule([0.09, 0.9, 0], [0.12, 0.5, 0], 0.09, 0.055), capsule([0.12, 0.5, 0], [0.13, 0.09, -0.01], 0.055, 0.038), ellipsoide([0.135, 0.04, 0.05], [0.05, 0.04, 0.12]))));
const OS = [
  { name: 'root', pos: [0, 0, 0], poids: false }, { name: 'hips', parent: 'root', pos: [0, 0.93, 0] }, { name: 'spine', parent: 'hips', pos: [0, 0.12, 0] },
  { name: 'chest', parent: 'spine', pos: [0, 0.15, 0] }, { name: 'neck', parent: 'chest', pos: [0, 0.2, 0] }, { name: 'head', parent: 'neck', pos: [0, 0.08, 0.01], bout: [0, 0.22, 0] },
];
for (const [c, k] of [['L', 1], ['R', -1]]) {
  OS.push({ name: `arm${c}`, parent: 'chest', pos: [0.18 * k, 0.14, 0] }, { name: `fore${c}`, parent: `arm${c}`, pos: [0.24 * k, -0.22, 0] }, { name: `hand${c}`, parent: `fore${c}`, pos: [0.2 * k, -0.2, 0.03], bout: [0.06 * k, -0.06, 0] },
    { name: `thigh${c}`, parent: 'hips', pos: [0.09 * k, -0.03, 0] }, { name: `shin${c}`, parent: `thigh${c}`, pos: [0.03 * k, -0.4, 0] }, { name: `foot${c}`, parent: `shin${c}`, pos: [0.01 * k, -0.41, -0.01], bout: [0, -0.05, 0.13] });
}
const memo = {};
const fin = () => (memo.fin ||= mailler(CORPS, { maille: 0.008 }));
const reference = () => (memo.ref ||= fabriquer({ nom: 'ref', champ: CORPS, maille: 0.01, triangles: 5000, poids: { os: OS } }));
const etanche = (m, quoi) => { const c = controler(m); assert.equal(c.bords, 0, `${quoi} : bords ouverts`); assert.equal(c.douteuses, 0, `${quoi} : arêtes à plus de 2 faces`); return c; };

test('volumes : distances exactes', () => {
  const e = ellipsoide([0.1, 0.2, 0], [0.1, 0.05, 0.02]), pts = [];
  for (let i = 0; i < 200; i++) for (let j = 0; j <= 100; j++) { const a = (i / 200) * 2 * Math.PI, b = (j / 100) * Math.PI; pts.push([0.1 + 0.1 * Math.sin(b) * Math.cos(a), 0.2 + 0.05 * Math.cos(b), 0.02 * Math.sin(b) * Math.sin(a)]); }
  for (let i = 0; i < 40; i++) {
    const p = [entre(-0.1, 0.3), entre(0.05, 0.35), entre(-0.1, 0.1)], d = Math.min(...pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])));
    proche(Math.abs(e.d(...p)), d, 0.0012, 'ellipsoïde');
  }
  proche(capsule([0, 0, 0], [0, 1, 0], 0.1, 0.05).d(0.3, 0, 0), 0.2, 0.002, 'capsule');
  proche(boite([0, 0, 0], [0.1, 0.2, 0.3], 0.02).d(0.1 + 0.03, 0.2 + 0.04, 0), Math.hypot(0.05, 0.06) - 0.02, 1e-9, 'boîte');
  proche(tore([0, 0, 0], 0.2, 0.05, { axe: 'z' }).d(0, 0.3, 0), 0.05, 1e-9, 'tore debout');
  proche(tube([[0, 0, 0], [0.1, 0, 0], [0.2, 0, 0]], 0.02).d(0.1, 0.05, 0), 0.03, 1e-6, 'tube');
  proche(tube([[0, 0, 0], [0.1, 0, 0], [0.2, 0, 0]], 0.02, { aplat: 0.5, haut: [0, 1, 0] }).d(0.1, 0.05, 0), 0.04, 1e-6, 'tube aplati, épaisseur');
  assert.ok(plaque([[0, 0], [1, 0], [0, 1]], 0.1).d(0.2, 0.2, 0) < 0 && plaque([[0, 0], [1, 0], [0, 1]], 0.1).d(0.8, 0.8, 0) > 0, 'plaque');
  assert.ok(revolution([[0, 0], [0.1, 0], [0, 0.2]]).d(0.05, 0.05, 0) < 0);
});

test('volumes : la version allégée donne la même distance dans sa boule', () => {
  const h = habit(CORPS, { region: garder(0, plan([0, -1, 0], -0.8), plan([0, 1, 0], 1.4)), epaisseur: 0.012, plis: plisTombants({ haut: 1.1, bas: 0.8 }), creux: 0.05 });
  const v = [CORPS, h, creuser(0.02, CORPS, boule([0, 1.2, 0.1], 0.05)).tourne(10, 40, 5).echelle(1.2), meche([[0, 1, 0], [0.1, 1.1, 0], [0.2, 1, 0.1], [0.3, 0.9, 0]], { large: 0.03 }).etire(1, 1.3, 0.8)];
  for (const c of v) for (let i = 0; i < 250; i++) {
    const p = [entre(-0.6, 0.6), entre(0, 1.8), entre(-0.2, 0.2)], R = entre(0.01, 0.1), e = c.elague(...p, R);
    for (let j = 0; j < 4; j++) { const u = [entre(-1, 1), entre(-1, 1), entre(-1, 1)], l = Math.hypot(...u) || 1, q = p.map((x, k) => x + (u[k] / l) * R * hasard()); proche(e.d(...q), c.d(...q), 1e-9, 'distance allégée'); }
  }
});

test('volumes : miroir, rotation sur place, couleurs portées', () => {
  const v = miroir(capsule([0.1, 0, 0], [0.4, 0.1, 0], 0.05, 0.03));
  for (let i = 0; i < 50; i++) { const p = [entre(-0.5, 0.5), entre(-0.2, 0.3), entre(-0.1, 0.1)]; proche(v.d(...p), v.d(-p[0], p[1], p[2]), 1e-12, 'symétrie'); }
  const b = boite([1, 2, 3], [0.3, 0.1, 0.1]).tourne(0, 0, 90);
  assert.ok(b.d(1, 2.25, 3) < 0 && b.d(1.25, 2, 3) > 0, 'une boîte tourne autour de son centre');
  const c = union(boule([0, 0, 0], 0.1).teinte(0xff0000), boule([0.3, 0, 0], 0.1).teinte(0x0000ff));
  assert.deepEqual(c.couleurEn(0.05, 0, 0, null), [1, 0, 0]);
  assert.deepEqual(c.couleurEn(0.28, 0, 0, null), [0, 0, 1]);
});

test('maillage : étanche, normales vers l’extérieur, bon volume', () => {
  const m = mailler(boule([0.013, 0.2, 0], 0.1), { maille: 0.006 }), c = etanche(m, 'boule');
  assert.equal(c.retournes, 0);
  proche(c.volume, (4 / 3) * Math.PI * 0.001, 2e-5, 'volume de la boule');
  for (let v = 0; v < m.pos.length; v += 3) {
    const p = [m.pos[v] - 0.013, m.pos[v + 1] - 0.2, m.pos[v + 2]], l = Math.hypot(...p);
    proche(l, 0.1, 1e-5, 'sommet sur la surface');
    assert.ok((p[0] * m.nor[v] + p[1] * m.nor[v + 1] + p[2] * m.nor[v + 2]) / l > 0.9999, 'normale');
  }
  // formes fines, trous, îlots, volumes qui se touchent : toujours étanche
  for (const [nom, v, maille] of [['tore', tore([0, 0, 0], 0.1, 0.02), 0.006], ['doigts', union(...[0, 1, 2, 3].map((i) => capsule([i * 0.022, 0, 0], [i * 0.024, 0.08, 0], 0.011, 0.009))), 0.005],
    ['creux', creuser(0.01, boite([0, 0, 0], [0.1, 0.1, 0.1], 0.02), tube([[-0.2, 0, 0], [0, 0.03, 0], [0.2, 0, 0]], 0.04), cylindre([0, -0.2, 0], [0, 0.2, 0], 0.03)), 0.008], ['coque', garder(0.003, boule([0, 0, 0], 0.1).coque(0.02), plan([0, 1, 0], 0.03)), 0.006]]) assert.equal(etanche(mailler(v, { maille }), nom).retournes < 4, true, nom);
});

test('maillage : un corps de 1,8 m à 8 mm en moins de 2 s', () => {
  const t = performance.now(), m = mailler(CORPS, { maille: 0.008 }), ms = performance.now() - t, c = etanche(m, 'corps');
  memo.fin = m;
  assert.ok(ms < 2000, `${ms.toFixed(0)} ms`);
  assert.ok(c.triangles > 50000 && c.retournes === 0);
});

test('maillage : arêtes franches', () => {
  const m = mailler(boite([0, 0.25, 0], [0.09, 0.07, 0.05]).tourne(20, 30, 0), { maille: 0.01, aretes: true });
  proche(etanche(m, 'boîte').volume, 8 * 0.09 * 0.07 * 0.05, 1.5e-5, 'volume');
  const p = fabriquer({ champ: boite([0, 0, 0], [0.09, 0.07, 0.05]).tourne(20, 30, 0), maille: 0.01, triangles: 60, aretes: true, ao: false, couleur: 0xffffff });
  proche(etanche(p, 'boîte simplifiée').volume, 8 * 0.09 * 0.07 * 0.05, 3e-5, 'volume simplifié');
  let nets = 0;   // chaque face garde sa propre normale
  for (let t = 0; t < p.tri.length; t += 3) { const N = [0, 1, 2].map((c) => [...p.nor.subarray(p.tri[t + c] * 3, p.tri[t + c] * 3 + 3)]); if (N[0].reduce((s, v, k) => s + v * N[1][k], 0) > 0.99 && N[0].reduce((s, v, k) => s + v * N[2][k], 0) > 0.99) nets++; }
  assert.ok(nets / (p.tri.length / 3) > 0.9, 'faces plates');
  // de travers : aucune facette retournée le long des arêtes, et le volume tient quand on simplifie
  const cube = mailler(boite([0, 0, 0], [0.1, 0.1, 0.1]).tourne(20, 30, 10), { maille: 0.01, aretes: true });
  assert.equal(controler(cube).retournes, 0);
  const petit = controler(simplifier(cube, { triangles: 100 }));
  assert.equal(petit.retournes, 0);
  assert.ok(Math.abs(petit.volume - 0.008) < 0.00004, `volume ${petit.volume}`);
});

test('simplification : respecte la cible, reste propre et fidèle', () => {
  const m = fin(), v0 = controler(m).volume;
  for (const n of [12000, 5000, 1500]) {
    const s = simplifier(m, { triangles: n }), c = etanche(s, `${n} triangles`);
    assert.ok(c.triangles <= n && c.triangles >= n - 2, `${c.triangles} pour ${n}`);
    assert.ok(c.retournes <= n * 0.002, `${c.retournes} triangles retournés`);
    proche(c.volume, v0, v0 * (n > 4000 ? 0.012 : 0.035), 'volume');
    let pire = 0;
    for (let i = 0; i < s.pos.length; i += 3) pire = Math.max(pire, Math.abs(CORPS.d(s.pos[i], s.pos[i + 1], s.pos[i + 2])));
    assert.ok(pire < (n > 4000 ? 0.006 : 0.02), `écart de ${(pire * 1000).toFixed(1)} mm`);
  }
  // plus de détail où ça courbe : la main est plus dense que la cuisse
  const s = simplifier(m, { triangles: 5000 }), densite = (f) => { let a = 0, n = 0; for (let t = 0; t < s.tri.length; t += 3) { const p = [0, 1, 2].map((c) => new THREE.Vector3().fromArray(s.pos, s.tri[t + c] * 3)); if (!f(p[0])) continue; n++; a += p[1].sub(p[0]).cross(p[2].sub(p[0])).length() / 2; } return n / a; };
  const main = densite((p) => p.x > 0.68), cuisse = densite((p) => p.y > 0.55 && p.y < 0.85 && p.x > 0 && p.x < 0.25);
  assert.ok(main > 2 * cuisse, `densité : main ${main}, cuisse ${cuisse}`);
});

test('simplification : les traits de couleur et les bords gardent leur dessin', () => {
  const f = champ((x, y) => Math.hypot(x - 0.02, y) - 0.05), m = tracer(mailler(ellipsoide([0, 0, 0], [0.12, 0.12, 0.08]), { maille: 0.006 }), f, 1);
  etanche(m, 'tracé');
  const s = simplifier(m, { triangles: 500 });
  etanche(s, 'tracé simplifié');
  const vus = new Map();
  for (let t = 0; t < s.tri.length; t++) { const v = s.tri[t]; if (!vus.has(v)) vus.set(v, new Set()); vus.get(v).add(s.zone[(t / 3) | 0]); }
  const ligne = [...vus].filter(([, z]) => z.size === 2).map(([v]) => Math.abs(f.d(s.pos[v * 3], s.pos[v * 3 + 1], s.pos[v * 3 + 2])));
  assert.ok(ligne.length > 12 && Math.max(...ligne) < 0.0025, `trait déplacé de ${(Math.max(...ligne) * 1000).toFixed(2)} mm`);
  // moitié + reflet : parfaitement symétrique et étanche
  const d = refleter(simplifier(mailler(CORPS, { maille: 0.009, demi: true }), { triangles: 2500 }));
  const t = etanche(d, 'reflet').triangles;
  assert.ok(t <= 5000 && t >= 4990, `${t} triangles`);
  const cle = (x, y, z) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`, tous = new Set();
  for (let v = 0; v < d.pos.length; v += 3) tous.add(cle(d.pos[v], d.pos[v + 1], d.pos[v + 2]));
  for (let v = 0; v < d.pos.length; v += 3) assert.ok(tous.has(cle(-d.pos[v], d.pos[v + 1], d.pos[v + 2]).replace(/^-0,/, '0,')), 'sommet sans jumeau');
  const c = couper(fin(), plan([0, 1, 0], 1.2));
  for (let v = 1; v < c.pos.length; v += 3) assert.ok(c.pos[v] <= 1.2 + 1e-5, 'coupe');
});

test('habit : le corps ne passe pas au travers, les triangles cachés partent', () => {
  const region = garder(0, plan([0, 1, 0], 1.36), plan([0, -1, 0], -0.78), champ((x) => Math.abs(x) - 0.45));
  const tunique = habit(CORPS, { region, epaisseur: 0.012, evase: [1, 0.78, 0.04], plis: plisTombants({ haut: 1.05, bas: 0.8, force: 0.006 }), ourlet: { large: 0.02, epais: 0.005 }, creux: 0.06 });
  const m = fin();
  let dedans = 0;
  for (let v = 0; v < m.pos.length; v += 3) { const p = [m.pos[v], m.pos[v + 1], m.pos[v + 2]]; if (region.d(...p) < -0.08) { dedans++; assert.ok(tunique.d(...p) < -0.002, `le corps dépasse en ${p}`); } }
  assert.ok(dedans > 3000);
  const h = mailler(tunique, { maille: 0.008 });
  etanche(h, 'tunique');
  const reste = S.retirerCaches(m, tunique), n0 = m.tri.length, n1 = reste.tri.length;
  assert.ok(n1 < n0 * 0.75 && n1 > n0 * 0.3, `${n1 / 3} triangles sur ${n0 / 3}`);
  for (let v = 0; v < reste.pos.length; v += 3) assert.ok(region.d(reste.pos[v], reste.pos[v + 1], reste.pos[v + 2]) > -0.11, 'un triangle caché est resté');
  // masque gardé à part : même résultat au moment de porter l'habit
  const p = fabriquer({ nom: 'corps', champ: CORPS, maille: 0.01, triangles: 4000, masques: { tunique }, ao: false, poids: { de: reference() } });
  const nu = porter(p, []), vetu = porter(p, ['tunique', 'inconnu']);
  assert.equal(nu, p);
  assert.ok(vetu.tri.length < p.tri.length * 0.8 && vetu.sw.length === (vetu.pos.length / 3) * 4 && vetu.zone.length === vetu.pos.length / 3);
});

test('os : poids lisses, 4 au plus, somme 1, bon os au bon endroit', () => {
  const p = reference(), nv = p.pos.length / 3, poids = (v) => { const o = {}; for (let k = 0; k < 4; k++) if (p.sw[v * 4 + k]) o[p.os[p.si[v * 4 + k]]] = (o[p.os[p.si[v * 4 + k]]] || 0) + p.sw[v * 4 + k]; return o; };
  assert.ok(!p.os.includes('root'), '« poids: false » est respecté');
  let croise = 0;
  for (let v = 0; v < nv; v++) {
    const o = poids(v), [x, y] = [p.pos[v * 3], p.pos[v * 3 + 1]];
    proche(Object.values(o).reduce((a, b) => a + b, 0), 1, 1e-5, 'somme');
    if (y > 1.72) assert.ok(o.head > 0.9, 'crâne');
    if (x > 0.28 && x < 0.34) assert.ok((o.armL || 0) > 0.85, `milieu du bras gauche : ${JSON.stringify(o)}`);
    if (y < 0.36 && y > 0.25 && x < 0) assert.ok((o.shinR || 0) > 0.9, 'tibia droit');
    if (x > 0.05 && Object.keys(o).some((n) => n.endsWith('R') && o[n] > 0.2 && y < 0.8)) croise++;
  }
  assert.equal(croise, 0, 'une jambe suit l’autre');
  for (let t = 0; t < p.tri.length; t += 3) {   // pas de saut brutal d'un sommet à son voisin
    const a = p.tri[t], b = p.tri[t + 1], oa = poids(a), ob = poids(b), l = Math.hypot(...[0, 1, 2].map((k) => p.pos[a * 3 + k] - p.pos[b * 3 + k]));
    if (l < 0.012) for (const n in oa) assert.ok(Math.abs(oa[n] - (ob[n] || 0)) < 0.6, `saut de poids sur ${n}`);
  }
});

test('os : limiter, forcer, hériter', () => {
  const m = mailler(CORPS, { maille: 0.014 });
  const t = poidsAuto({ ...m }, OS, { volume: CORPS, parmi: ['neck', 'head'] });
  assert.deepEqual(t.os, ['neck', 'head']);
  const f = poidsAuto({ ...m }, OS, { volume: CORPS, regions: [{ volume: plan([0, -1, 0], -1.52), os: 'head', fondu: 0.03 }] }), k = f.os.indexOf('head');
  for (let v = 0; v < m.pos.length / 3; v++) if (m.pos[v * 3 + 1] > 1.53) assert.ok(f.si[v * 4] === k && f.sw[v * 4] > 0.999, 'tête forcée');
  assert.deepEqual(poidsUnique({ ...m }, 'head').os, ['head']);
  assert.throws(() => poidsAuto({ ...m }, OS, { parmi: [] }));
  // un habit posé sur le corps suit les mêmes os que lui
  const h = heriter(mailler(CORPS.gonfle(0.01), { maille: 0.012 }), reference(), { lisse: 0 }), r = reference(), dense = (p, v, o) => { let s = 0; for (let q = 0; q < 4; q++) if (p.os[p.si[v * 4 + q]] === o) s += p.sw[v * 4 + q]; return s; };
  for (let v = 0; v < h.pos.length / 3; v += 37) {
    let d = Infinity, i = 0;
    for (let w = 0; w < r.pos.length / 3; w++) { const e = Math.hypot(h.pos[v * 3] - r.pos[w * 3], h.pos[v * 3 + 1] - r.pos[w * 3 + 1], h.pos[v * 3 + 2] - r.pos[w * 3 + 2]); if (e < d) { d = e; i = w; } }
    if (d < 0.013) for (const o of ['armL', 'foreL', 'thighR', 'chest', 'head']) proche(dense(h, v, o), dense(r, i, o), 0.3, `héritage de ${o}`);
  }
});

test('os : coude et genou plient sans se retourner ni s’écraser', () => {
  const p = reference(), rig = creerPersonnage(OS, p, { outline: false }), P = rig.piece, v = new THREE.Vector3();
  const pose = () => { rig.group.updateMatrixWorld(true); rig.mesh.skeleton.update(); const pos = new Float32Array(P.pos.length); for (let i = 0; i < pos.length / 3; i++) { rig.mesh.applyBoneTransform(i, v.fromArray(P.pos, i * 3)); v.toArray(pos, i * 3); } return pos; };
  const repos = pose();
  for (let i = 0; i < repos.length; i++) proche(repos[i], P.pos[i], 1e-5, 'pose de repos');
  const V0 = controler({ ...P, pos: repos }).volume;
  rig.bones.foreL.rotation.set(0, -1.4, 0.6); rig.bones.shinR.rotation.x = 1.5; rig.bones.thighR.rotation.x = -1.2;
  proche(controler({ ...P, pos: pose() }).volume, V0, V0 * 0.06, 'volume une fois plié');
});

test('peinture : creux plus sombres, trait net, contour', () => {
  const v = fondre(0.01, boule([-0.06, 0, 0], 0.07), boule([0.06, 0, 0], 0.07)), m = mailler(v, { maille: 0.006 }), ao = S.occlusion(m, v);
  let creux = [], bosse = [];
  for (let i = 0; i < ao.length; i++) { const x = Math.abs(m.pos[i * 3]); assert.ok(ao[i] >= 0 && ao[i] <= 1); if (x < 0.004) creux.push(ao[i]); if (x > 0.12) bosse.push(ao[i]); }
  const moy = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  assert.ok(moy(creux) < 0.75 && moy(bosse) > 0.98, `creux ${moy(creux)}, bosse ${moy(bosse)}`);
  const p = fabriquer({ champ: v, maille: 0.006, triangles: 800, ao: false, nomZone: 'rouge', couleur: 0xff0000, zones: [{ nom: 'bleu', champ: plan([1, 0, 0], 0.031), couleur: () => 0x0000ff }] });
  assert.deepEqual(p.zones, ['rouge', 'bleu']);
  for (let i = 0; i < p.zone.length; i++) assert.deepEqual([...p.col.subarray(i * 3, i * 3 + 3)], p.zone[i] ? [0, 0, 1] : [1, 0, 0]);
  etanche(p, 'pièce peinte');   // les doubles sont au même endroit : aucune fente
  recolorer(p, 'bleu', 0x0000ff, 0x000080);
  assert.ok([...p.zone].every((z, i) => (z ? p.col[i * 3 + 2] < 0.3 : p.col[i * 3] === 1)));
  assert.ok(fabriquer({ champ: v, maille: 0.01, contour: false }).lis.every((x) => x === 0));
});

test('mèches : épaisses, effilées, collées au crâne, en volume ou en maillage direct', () => {
  const crane = boule([0, 0, 0], 0.1), m = meche([[0, 0.1, 0], [0.08, 0.08, 0.02], [0.11, 0, 0.03], [0.08, -0.08, 0.02]], { large: 0.03, crane, colle: 0.008 });
  assert.ok(m.d(...S.poser(crane, [0.05, 0.1, 0.01], 0.008)) < 0, 'la mèche suit le crâne');
  const direct = mailleMeche(m, { cotes: 6, anneaux: 8 }), c = etanche(direct, 'mèche directe');
  assert.ok(c.triangles <= 110 && c.retournes === 0 && c.volume > 0);
  const masse = fondre(0.008, habit(crane, { region: plan([0, -1, 0], -0.02), epaisseur: 0.012 }), m, m.reflet());
  assert.ok(etanche(mailler(masse, { maille: 0.005 }), 'masse').retournes < 4);
});

test('forme compacte : aller-retour', async () => {
  const p = fabriquer({ nom: 'corps', champ: CORPS, maille: 0.01, triangles: 4000, poids: { de: reference() }, couleur: 0xf2b98f, nomZone: 'peau', zones: [{ nom: 'bas', champ: plan([0, 1, 0], 0.5), couleur: 0x334455 }], masques: { bottes: plan([0, 1, 0], 0.3) } });
  const o = serialiser(p), q = lire(o), z = await S.compresser(o);
  assert.deepEqual([q.nom, q.zones, q.os, q.tri.length, q.pos.length], [p.nom, p.zones, p.os, p.tri.length, p.pos.length]);
  assert.ok(o.length < (p.pos.length / 3) * 30 + p.tri.length * 2 + 800, `${o.length} octets`);
  assert.ok(z.length < o.length * 0.6, `compressé : ${z.length} sur ${o.length}`);
  assert.deepEqual(await S.decompresser(z), o);
  assert.deepEqual(S.depuisTexte(S.enTexte(o)), o);
  etanche(q, 'pièce relue');
  // les sommets sont rangés autrement : on compare par position
  const cle = (P, i) => [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 1000)).join(), ou = new Map();
  for (let i = 0; i < p.pos.length / 3; i++) { const k = cle(p.pos, i); if (!ou.has(k)) ou.set(k, []); ou.get(k).push(i); }
  let vus = 0;
  for (let i = 0; i < q.pos.length / 3; i++) {
    const s = q.sw[i * 4] + q.sw[i * 4 + 1] + q.sw[i * 4 + 2] + q.sw[i * 4 + 3];
    proche(s, 1, 1e-6, 'somme des poids relus');
    const j = (ou.get(cle(q.pos, i)) || []).find((w) => p.zone[w] === q.zone[i] && Math.hypot(...[0, 1, 2].map((k) => p.pos[w * 3 + k] - q.pos[i * 3 + k])) < 1.5e-4);
    if (j === undefined) continue;
    vus++;
    for (const n of ['nor', 'lis']) assert.ok([0, 1, 2].reduce((a, k) => a + p[n][j * 3 + k] * q[n][i * 3 + k], 0) >= 0.998 * Math.hypot(...p[n].subarray(j * 3, j * 3 + 3)) ** 2 - 0.02, n);
    for (let k = 0; k < 3; k++) proche(q.col[i * 3 + k], p.col[j * 3 + k], 0.006, 'couleur');
  }
  assert.ok(vus > (q.pos.length / 3) * 0.8, 'sommets retrouvés');
  assert.equal(q.masques.bottes.reduce((a, b) => a + b, 0), p.masques.bottes.reduce((a, b) => a + b, 0));
  assert.throws(() => lire(new Uint8Array(20)));
});

test('personnage : mêmes champs que buildRig, attributs attendus par les matières', async () => {
  const { buildRig } = await import('../src/render/rig.js');
  const a = fabriquer({ nom: 'a', champ: boule([0, 1.65, 0], 0.1), maille: 0.012, poids: { seul: 'head' }, couleur: 0xffffff }), rig = creerPersonnage(OS, [a, lire(serialiser(reference()))], { outline: 0.01 });
  const vieux = buildRig(OS, [{ geo: new THREE.BoxGeometry(1, 1, 1), bone: 'head', color: 0xffffff }]);
  for (const k of Object.keys(vieux)) assert.equal(typeof rig[k], typeof vieux[k], k);
  for (const n of ['position', 'normal', 'aSmooth', 'color', 'skinIndex', 'skinWeight']) assert.equal(rig.mesh.geometry.attributes[n].itemSize, vieux.mesh.geometry.attributes[n].itemSize, n);
  assert.equal(rig.outline.geometry, rig.mesh.geometry);
  assert.equal(rig.mesh.skeleton.bones[rig.mesh.geometry.attributes.skinIndex.getX(0)].name, 'head', 'numéros d’os du squelette');
  assert.throws(() => creerPersonnage([{ name: 'autre', pos: [0, 0, 0] }], a), /absent/);
  assert.throws(() => assembler([mailler(boule([0, 0, 0], 0.1), { maille: 0.02 })]), /poids/);
  rig.dispose(); vieux.dispose();
});

test('démo : un buste habillé complet tient dans le budget', async () => {
  const { pieces } = await import('../demo/sculpt.js'), n = pieces.reduce((s, p) => s + p.tri.length / 3, 0);
  assert.ok(n > 8000 && n < 16000, `${n} triangles`);
  for (const p of pieces) { const c = controler(p); assert.ok(c.douteuses <= 4 && c.retournes <= 8, `${p.nom} : ${JSON.stringify(c)}`); }
});
