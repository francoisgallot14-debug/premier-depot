// Vérifie que tout va avec tout : genre × carrure × tenues × armes, dans les poses clés.
// Mesuré sur la peau vraiment déformée par les os : la main sur la poignée, la lame loin du corps et du sol, le bouclier devant le bras, aucun trou.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';

globalThis.createImageBitmap = undefined; console.warn = () => {};
const { chargeHumains, createHumain, pose, laBanque } = await import('../src/render/humains/index.js');
const { RANGEES } = await import('../src/render/humains/matiere.js');
const objets = Object.values(OBJETS), par = (f) => objets.filter((o) => o.famille === f).map((o) => o.id);
const porte = (nom, armes) => { const e = {}; for (const o of objets) if (o.ensemble === nom && !o.famille && !e[o.emplacement]) e[o.emplacement] = { base: o.id, score: 9, rarete: 'commun' }; for (const [k, base] of Object.entries(armes)) e[k] = { base, score: 9, rarete: 'commun' }; return e; };
const CORPS = ['homme', 'femme'].flatMap((genre) => ['fine', 'moyenne', 'large'].map((carrure) => ({ genre, carrure })));
const nomme = (q) => `${q.genre} ${q.carrure}`;

/** Les sommets après les os, dans le monde. */
function peau(c) {
  c.group.updateMatrixWorld(true); c.skeleton.update(); const G = c.mesh.geometry, P = G.attributes.position.array, I = G.attributes.skinIndex.array, W = G.attributes.skinWeight.array, B = c.skeleton.boneMatrices, S = new Float32Array(P.length);
  for (let i = 0; i < P.length / 3; i++) { let x = 0, y = 0, z = 0; const a = P[i * 3], b = P[i * 3 + 1], d = P[i * 3 + 2]; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k] / 255; if (!w) continue; const o = I[i * 4 + k] * 16; x += w * (B[o] * a + B[o + 4] * b + B[o + 8] * d + B[o + 12]); y += w * (B[o + 1] * a + B[o + 5] * b + B[o + 9] * d + B[o + 13]); z += w * (B[o + 2] * a + B[o + 6] * b + B[o + 10] * d + B[o + 14]); } S[i * 3] = x; S[i * 3 + 1] = y; S[i * 3 + 2] = z; }
  return S;
}
/** Pour chaque sommet : sa rangée et l'os qui le porte le plus. */
const osDe = (c, i) => laBanque().os[c.mesh.geometry.attributes.skinIndex.array[i * 4]][0], rangeeDe = (c, i) => c.mesh.geometry.attributes.aRangee.array[i * 4];
const MAIN = /^(hand|index|middle|ring|pinky|thumb)_/;

/** La main sur une poignée (centre et axe dans le repère de l'os tenu) : { vide : jeu entre la peau et la poignée, enfonce, tour : quarts de tour couverts }. */
function prise(c, S, os, cote, epaisseur) {
  const inv = c.os[os].matrixWorld.clone().invert(), v = new THREE.Vector3(), r = epaisseur / 2, quarts = new Set(); let vide = 9, enfonce = 0;
  for (let i = 0; i < S.length / 3; i++) {
    const n = osDe(c, i), g = rangeeDe(c, i); if (!MAIN.test(n) || !n.includes(`_${cote}`) || (g !== RANGEES.mains && g !== RANGEES.peau)) continue;
    v.set(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]).applyMatrix4(inv); if (Math.abs(v.y) > 0.045) continue; const d = Math.hypot(v.x, v.z) - r; vide = Math.min(vide, Math.abs(d)); if (d < 0) enfonce = Math.max(enfonce, -d); if (d < 0.02) quarts.add(Math.floor((Math.atan2(v.z, v.x) / Math.PI + 1) * 2) % 4);
  }
  return { vide, enfonce, tour: quarts.size };
}

/** Un regard qui part de loin et va jusqu'au point p : voit-il une face de devant avant d'arriver ? (Sinon il y a un trou.) Une fente de moins de 4 mm ne compte pas : le contour la couvre. */
const couvert = (S, T, p, d) => { const n = Math.hypot(d[0], d[2]), c = [d[2] / n * 0.004, 0, -d[0] / n * 0.004]; return rayon(S, T, p, d) || rayon(S, T, [p[0] + c[0], p[1], p[2] + c[2]], d) || rayon(S, T, [p[0] - c[0], p[1], p[2] - c[2]], d) || rayon(S, T, [p[0], p[1] + 0.004, p[2]], d); };
function rayon(S, T, p, d) {
  const L = 1.2, ox = p[0] + d[0] * L, oy = p[1] + d[1] * L, oz = p[2] + d[2] * L, dx = -d[0], dy = -d[1], dz = -d[2];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ax = S[a], ay = S[a + 1], az = S[a + 2], ux = S[b] - ax, uy = S[b + 1] - ay, uz = S[b + 2] - az, vx = S[c] - ax, vy = S[c + 1] - ay, vz = S[c + 2] - az;
    const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det < 1e-12) continue;   // seulement les faces tournées vers l'œil
    const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
    const l = (vx * qx + vy * qy + vz * qz) / det; if (l > 0 && l < L + 0.03) return true;
  }
  return false;
}
const DIRS = []; for (let k = 0; k < 12; k++) for (const h of [-0.25, 0.15, 0.5]) { const a = k / 6 * Math.PI, n = Math.hypot(1, h); DIRS.push([Math.sin(a) / n, h / n, Math.cos(a) / n]); }

describe('ajustement', () => {
  before(() => chargeHumains());

  test('la main tient vraiment chaque arme et chaque bouclier', () => {
    let pire = [0, 0], n = 0;
    for (const q of CORPS) for (const pas of ['repos', 'garde']) for (const f of ['epee', 'arc', 'baton']) for (const id of par(f)) for (const tenue of ['depart', 'plaques']) {
      const c = createHumain({ perso: valide({ ...q, cheveux: 'courts' }), equipement: porte(tenue, f === 'epee' ? { arme: id, bouclier: par('bouclier')[n % 5] } : { arme: id }) }); pose(c, pas); const S = peau(c), L = [[c.arme.os, c.arme.main, c.arme.epaisseur, id]]; if (c.bouclier) L.push([c.bouclier.os, 'l', c.bouclier.poignee.epaisseur, 'bouclier']);
      for (const [os, cote, ep, nom] of L) { const r = prise(c, S, os, cote, ep), qui = `${nomme(q)} ${pas} ${tenue} ${nom}`; pire = [Math.max(pire[0], r.vide), Math.max(pire[1], r.enfonce)]; assert.ok(r.vide < 0.015, `${qui} : la main est à ${(r.vide * 100).toFixed(1)} cm`); assert.ok(r.enfonce < 0.011, `${qui} : la main entre de ${(r.enfonce * 1000).toFixed(0)} mm`); assert.ok(r.tour >= 3, `${qui} : doigts ouverts`); }
      n++; c.dispose();
    }
    console.log(`  ${n} prises ; jeu au pire ${(pire[0] * 1000).toFixed(1)} mm, enfoncement au pire ${(pire[1] * 1000).toFixed(1)} mm`);
  });

  test('la lame, l’arc et le bâton ne traversent ni le sol ni le corps', () => {
    const v = new THREE.Vector3(); let sol = 9, corps = 9;
    for (const q of CORPS) for (const pas of ['repos', 'garde']) for (const id of [...par('epee'), ...par('arc'), ...par('baton')]) for (const tenue of ['plaques', 'encre']) {
      const c = createHumain({ perso: valide({ ...q, cheveux: 'courts' }), equipement: porte(tenue, { arme: id }) }); pose(c, pas); const S = peau(c), a = c.arme, M = c.os[a.os].matrixWorld, bouts = a.famille === 'arc' ? [...a.pointes] : [a.base, a.pointe];
      for (let k = 0; k <= 14; k++) {
        const t = k / 14; v.set(...bouts[0]).lerp(new THREE.Vector3(...bouts[1]), t); const h = Math.abs(v.y); v.applyMatrix4(M); sol = Math.min(sol, v.y); assert.ok(v.y > 0.01, `${nomme(q)} ${pas} ${id} : ${(v.y * 100).toFixed(0)} cm du sol`); if (h < 0.14) continue;
        for (let i = 0; i < S.length / 3; i += 2) { const r = rangeeDe(c, i); if (r === RANGEES.arme || r === RANGEES.bouclier || r === RANGEES.dos || (r === RANGEES.torse && tenue === 'encre' && a.famille !== 'epee') || MAIN.test(osDe(c, i)) || /^lowerarm/.test(osDe(c, i))) continue; const d = Math.hypot(S[i * 3] - v.x, S[i * 3 + 1] - v.y, S[i * 3 + 2] - v.z); if (d < corps) corps = d; if (d < 0.012) assert.fail(`${nomme(q)} ${pas} ${tenue} ${id} : touche ${osDe(c, i)} à t = ${t.toFixed(2)}`); }
      }
      c.dispose();
    }
    console.log(`  au plus près : sol ${(sol * 100).toFixed(1)} cm, corps ${(corps * 100).toFixed(1)} cm`);
  });

  test('le bouclier passe devant la main et l’avant-bras', () => {
    const v = new THREE.Vector3(); let marge = 9;
    for (const q of CORPS) for (const pas of ['repos', 'garde']) for (const id of par('bouclier')) for (const tenue of ['depart', 'cuir', 'plaques']) {
      const c = createHumain({ perso: valide({ ...q, cheveux: 'courts' }), equipement: porte(tenue, { arme: 'epee_guet', bouclier: id }) }); pose(c, pas); const S = peau(c), b = c.bouclier, inv = c.os.bouclier.matrixWorld.clone().invert(); let dehors = 0;
      for (let i = 0; i < S.length / 3; i++) { const r = rangeeDe(c, i); if (r === RANGEES.bouclier || r === RANGEES.arme) continue; v.set(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]).applyMatrix4(inv); if (Math.hypot(v.x - b.milieu[0], v.y) < b.rayon * 0.7) { marge = Math.min(marge, b.milieu[2] - v.z); if (v.z > b.milieu[2] + 0.012) dehors++; } }
      assert.equal(dehors, 0, `${nomme(q)} ${pas} ${tenue} ${id} : ${dehors} points devant le plateau`); c.dispose();
    }
    console.log(`  marge derrière le plateau : ${(marge * 1000).toFixed(0)} mm`);
  });

  test('aucun trou : cou, bras, taille, jambes', () => {
    const TENUES = [null, 'depart', 'cuir', 'mailles', 'plaques', 'affut', 'nuit', 'laine', 'encre', 'givrelune'], MILIEUX = [['neck_01', 'Head', 0.25], ['neck_01', 'Head', 0.7], ['upperarm_l', 'lowerarm_l', 0.5], ['lowerarm_l', 'hand_l', 0.5], ['lowerarm_l', 'hand_l', 0.93], ['lowerarm_r', 'hand_r', 0.93], ['spine_01', 'spine_02', 0], ['spine_02', 'spine_03', 0.5], ['thigh_l', 'calf_l', 0.55], ['calf_l', 'foot_l', 0.15], ['calf_l', 'foot_l', 0.8], ['calf_r', 'foot_r', 0.4]], a = new THREE.Vector3(), b = new THREE.Vector3(); let n = 0; const trous = [];
    for (const q of CORPS) for (const tenue of TENUES) {
      const c = createHumain({ perso: valide({ ...q, cheveux: 'rase' }), equipement: tenue && porte(tenue, {}) }); pose(c, n % 2 ? 'garde' : 'repos'); const S = peau(c), T = c.mesh.geometry.index.array;
      for (const [d, f, t] of MILIEUX) { a.setFromMatrixPosition(c.os[d].matrixWorld).lerp(b.setFromMatrixPosition(c.os[f].matrixWorld), t); const p = a.toArray(); let vus = 0; for (const dir of DIRS) if (couvert(S, T, p, dir)) vus++; n++; if (vus < DIRS.length) trous.push(`${nomme(q)} ${tenue} ${d} ${t} : ${DIRS.length - vus}`); }
      c.dispose();
    }
    assert.equal(trous.length, 0, `\n${trous.join('\n')}`); console.log(`  ${n * DIRS.length} regards, aucun trou`);
  });

  test('l’habit suit la carrure, et l’arme garde sa taille', () => {
    const L = {}; for (const q of CORPS) { const c = createHumain({ perso: valide(q), equipement: porte('cuir', { arme: 'epee_guet' }) }), P = c.mesh.geometry.attributes.position.array, R = c.mesh.geometry.attributes.aRangee.array; let l = 0; const e = [9, -9]; for (let i = 0; i < P.length / 3; i++) { if (R[i * 4] === RANGEES.torse && P[i * 3 + 1] < 1.2 && P[i * 3 + 1] > 1.05 && Math.abs(P[i * 3]) < 0.3) l = Math.max(l, P[i * 3]); if (R[i * 4] === RANGEES.arme) { e[0] = Math.min(e[0], P[i * 3 + 2]); e[1] = Math.max(e[1], P[i * 3 + 2]); } } L[nomme(q)] = [l, e[1] - e[0]]; c.dispose(); }
    for (const g of ['homme', 'femme']) { assert.ok(L[`${g} fine`][0] < L[`${g} moyenne`][0] && L[`${g} moyenne`][0] < L[`${g} large`][0], g); for (const k of ['fine', 'large']) assert.ok(Math.abs(L[`${g} ${k}`][1] - L[`${g} moyenne`][1]) < 0.02, `${g} ${k} : l’épée change de taille`); }
  });
});
