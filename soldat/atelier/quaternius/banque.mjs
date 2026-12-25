// Étape 3 : fabrique la banque du jeu (src/render/humains/banque.js) à partir de sources/ (modèles allégés et textures) et des pièces faites par code.
//   node atelier/quaternius/banque.mjs            tout refaire (il faut Python avec numpy et Pillow pour les images)
//   node atelier/quaternius/banque.mjs --formes   garder les images déjà faites, refaire seulement les formes
// Rien n'est téléchargé. Pour repartir des fichiers d'origine : voir LICENCE.txt, puis allege.mjs et textures.py.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gunzipSync, deflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer';
import { simplifie, garde } from './outils.mjs';
import { couture } from './couture.mjs';
import { cheveux } from './cheveux.mjs';
import { ARMES, FICHES } from './armes.mjs';
import { courbe, doux } from './forme.mjs';
await MeshoptEncoder.ready;
const ICI = fileURLToPath(new URL('.', import.meta.url)), SORTIE = fileURLToPath(new URL('../../src/render/humains/', import.meta.url)), TMP = process.env.ATELIER_TMP || join(tmpdir(), 'petit-soldat-atelier'), { abs, atan2, hypot, max, min, round, floor, sin } = Math;
mkdirSync(TMP, { recursive: true }); mkdirSync(SORTIE, { recursive: true });

// ───────── Lecture des modèles allégés ─────────
const J = JSON.parse(readFileSync(`${ICI}sources/modeles.json`, 'utf8')), S = { homme: {}, femme: {} };
{
  const b = gunzipSync(readFileSync(`${ICI}sources/modeles.bin.gz`)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); let o = 0; const r = (T, n) => { const a = new T(buf, o, n); o += Math.ceil(n * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
  for (const p of J.pieces) S[p.genre][p.nom] = { image: p.image, pos: r(Float32Array, p.nv * 3).slice(), nor: Float32Array.from(r(Int16Array, p.nv * 3), (v) => v / 32767), uv: r(Float32Array, p.nv * 2).slice(), si: r(Uint8Array, p.nv * 4).slice(), sw: Float32Array.from(r(Uint8Array, p.nv * 4), (v) => v / 255), tri: Uint32Array.from(r(Uint16Array, p.nt * 3)), tri2: Uint32Array.from(r(Uint16Array, p.nt2 * 3)) };
}

// ───────── Le squelette : les 65 os d'origine, puis ceux du visage, de la cape et des objets ─────────
const OS = J.os.map((o) => [o.nom, o.parent]);
const AJOUTS = []; for (const s of ['l', 'r']) AJOUTS.push([`oeil_${s}`, 'Head'], [`paupiere_${s}`, 'Head'], [`sourcil_${s}`, 'Head'], [`bouche_${s}`, 'Head']);
for (let i = 0; i < 3; i++) for (let j = 1; j < 5; j++) AJOUTS.push([`cape${i}${j}`, j > 1 ? `cape${i}${j - 1}` : 'spine_03']);
AJOUTS.push(['arme', 'hand_r'], ['bouclier', 'hand_l'], ['corde', 'bouclier'], ['arc_haut', 'bouclier'], ['arc_bas', 'bouclier'], ['fleche', 'bouclier']);
OS.push(...AJOUTS); const NOMS = OS.map((o) => o[0]), numero = (n) => { const i = NOMS.indexOf(n); if (i < 0) throw new Error(`os inconnu : ${n}`); return i; }, nomOs = (i) => NOMS[i];

// ───────── L'atlas : 2048 × 2048 ─────────
const N = 2048, VIS = 512, PEAUX = {
  peau_homme: [['visage', .005, .004, .368, .348], ['oreilles', .236, .281, .483, .517], ['crane', .703, .008, .992, .278], [0, .093, .596, .188, .713], [0, .001, .523, .274, .645], [0, .007, .728, .28, .864], [0, .711, .28, .997, .379], [0, .715, .891, .997, .978]],
  peau_main: [[0, .364, .001, .703, .315], [0, .799, .529, .976, .659], [0, .768, .633, .987, .773], [0, .779, .414, .998, .545]],
  peau_femme: [['visage', .007, .004, .36, .342], ['oreilles', .253, .266, .461, .486], ['crane', .703, .124, .996, .233], [0, .782, .249, .997, .355], [0, .093, .581, .202, .663], [0, .029, .563, .265, .6], [0, .031, .686, .264, .75], [0, .795, .91, .992, .992], [0, .339, .004, .711, .299], [0, .843, .574, .98, .658], [0, .824, .509, .992, .582], [0, .824, .65, .982, .733]],
};
const FAITS = { cape: [1024, 1536, 384, 512], robe: [1408, 1536, 256, 384], plaque: [1664, 1536, 256, 256], cuir: [1664, 1792, 256, 256], fourrure: [1920, 1536, 128, 256], bois: [1920, 1792, 64, 256], fer: [1984, 1792, 64, 256], aplats: [1408, 1920, 64, 128], plumes: [1472, 1920, 64, 128] }, OEIL = [1536, 1920, 128], CHEVEUX = { cheveux1: [1024, 1024, 512], cheveux2: [1536, 1024, 512] }, TENUES = { rodeur: [0, 0, 1024], paysan: [1024, 0, 1024] };
{ // les visages en haut (512²), les autres morceaux de peau rangés dessous, tous à la même échelle
  const L = []; for (const [im, R] of Object.entries(PEAUX)) for (const r of R) { const [cle, a, b, c, d] = r, e = 0.004; r.boite = [a - e, b - e, c + e, d + e]; if (cle === 'visage') r.place = [im === 'peau_homme' ? 0 : 512, 1024, VIS, VIS]; else L.push(r); }
  L.sort((p, q) => (q.boite[3] - q.boite[1]) - (p.boite[3] - p.boite[1]));
  const range = (k) => { let x = 0, y = 0, h = 0; for (const r of L) { const [a, b, c, d] = r.boite, l = Math.ceil((c - a) * k), H = Math.ceil((d - b) * k); if (x + l > 1024) { x = 0; y += h; h = 0; } h = max(h, H); r.place = [x, 1536 + y, l, H]; x += l; } return y + h; };
  let k = 1200; while (range(k) > 512) k -= 5; console.log(`peau : ${k} points pour une largeur d'image`);
}
const RECTS = Object.fromEntries(Object.entries(FAITS).map(([n, r]) => [n, r.map((v) => v / N)]));
/** Ramène les coordonnées d'image d'une pièce d'origine dans l'atlas. */
function versAtlas(m) {
  const n = m.uv.length / 2, uv = new Float32Array(n * 2), im = m.image, carre = TENUES[im] || CHEVEUX[im] || (im === 'oeil' && OEIL);
  if (carre) { const [x, y, t] = carre, e = 0.75 / t; for (let i = 0; i < n * 2; i++) uv[i] = ((i % 2 ? y : x) + min(1 - e, max(e, m.uv[i])) * t) / N; m.uv = uv; return; }
  const pere = Array.from({ length: n }, (_, i) => i), f = (i) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, B = new Map(); for (let i = 0; i < m.tri.length; i += 3) { pere[f(m.tri[i])] = f(m.tri[i + 1]); pere[f(m.tri[i + 1])] = f(m.tri[i + 2]); }
  for (let i = 0; i < n; i++) { const b = B.get(f(i)) || B.set(f(i), [9, 9, -9, -9]).get(f(i)), u = m.uv[i * 2], v = m.uv[i * 2 + 1]; b[0] = min(b[0], u); b[1] = min(b[1], v); b[2] = max(b[2], u); b[3] = max(b[3], v); }
  for (const b of B.values()) { b.r = PEAUX[im].find((r) => b[0] >= r.boite[0] && b[1] >= r.boite[1] && b[2] <= r.boite[2] && b[3] <= r.boite[3]); if (!b.r) throw new Error(`${im} : morceau sans place ${b}`); }
  for (let i = 0; i < n; i++) { const r = B.get(f(i)).r, [a, b, c, d] = r.boite, [x, y, l, h] = r.place; uv[i * 2] = (x + (m.uv[i * 2] - a) / (c - a) * l) / N; uv[i * 2 + 1] = (y + (m.uv[i * 2 + 1] - b) / (d - b) * h) / N; }
  m.uv = uv;
}
for (const g in S) for (const n in S[g]) versAtlas(S[g][n]);

// ───────── Les repères du visage ─────────
const VISAGE = { homme: { oeil: 1.699 }, femme: { oeil: 1.6565 } };
for (const g in S) {   // centre et rayon de l'œil gauche : la sphère qui passe au mieux par ses points
  const m = S[g].yeux, A = Array.from({ length: 4 }, () => new Float64Array(5)); for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i] > 0) { const p = [m.pos[i], m.pos[i + 1], m.pos[i + 2]], l = [...p, 1], b = p[0] ** 2 + p[1] ** 2 + p[2] ** 2; for (let a = 0; a < 4; a++) { for (let c = 0; c < 4; c++) A[a][c] += l[a] * l[c]; A[a][4] += l[a] * b; } }
  for (let a = 0; a < 4; a++) { let p = a; for (let k = a; k < 4; k++) if (abs(A[k][a]) > abs(A[p][a])) p = k; [A[a], A[p]] = [A[p], A[a]]; for (let k = 0; k < 4; k++) if (k !== a) { const q = A[k][a] / A[a][a]; for (let c = a; c < 5; c++) A[k][c] -= q * A[a][c]; } }
  const s = A.map((r, a) => r[4] / r[a]), c = [s[0] / 2, s[1] / 2, s[2] / 2], r = Math.sqrt(s[3] + c[0] ** 2 + c[1] ** 2 + c[2] ** 2); Object.assign(VISAGE[g], { centre: c, rayon: r }); console.log(g, 'œil', c.map((v) => v.toFixed(4)).join(), 'rayon', r.toFixed(4));
}
for (const g in S) {   // la base du cou rentre un peu : elle ne perce pas les cols
  const m = S[g].tete, c = J.corps[g].monde[J.os.findIndex((o) => o.nom === 'neck_01')].slice(12, 15); for (let i = 0; i < m.pos.length; i += 3) { const k = 1 - 0.07 * doux(c[1] + 0.03 - m.pos[i + 1], 0, 0.05); m.pos[i] *= k; m.pos[i + 2] = c[2] + 0.004 + (m.pos[i + 2] - c[2] - 0.004) * k - (g === 'homme' ? 0.034 * doux(1.475 - m.pos[i + 1], 0, 0.025) : 0); }   // le bas de la gorge passe derrière la fente de la tunique
}
/** Ajoute un os à un sommet de la tête : il prend la part w, les autres se partagent le reste. */
function tire(m, i, os, w) { let k = 3; for (let c = 0; c < 4; c++) { m.sw[i * 4 + c] *= 1 - w; if (m.sw[i * 4 + c] < m.sw[i * 4 + k]) k = c; } m.si[i * 4 + k] = numero(os); m.sw[i * 4 + k] = w; let s = 0; for (let c = 0; c < 4; c++) s += m.sw[i * 4 + c]; for (let c = 0; c < 4; c++) m.sw[i * 4 + c] /= s; }
const EXTRA = {};   // position des os ajoutés
for (const g in S) {
  const c = VISAGE[g].centre, R = VISAGE[g].rayon, E = EXTRA[g] = {}, h = g === 'homme';
  const coin = h ? [0.0265, 1.6235, 0.096] : [0.0255, 1.588, 0.092], sourcil = [0.034, c[1] + (h ? 0.019 : 0.021), c[2] + 0.03];
  for (const s of ['l', 'r']) { const k = s === 'l' ? 1 : -1, m = (p) => [p[0] * k, p[1], p[2]]; E[`oeil_${s}`] = m(c); E[`paupiere_${s}`] = m(c); E[`sourcil_${s}`] = m(sourcil); E[`bouche_${s}`] = m(coin); }
  for (const nom of ['tete', 'cils', 'yeux', 'sourcils']) {
    const m = S[g][nom]; for (let i = 0; i < m.pos.length / 3; i++) {
      const [x, y, z] = m.pos.subarray(i * 3), s = x > 0 ? 'l' : 'r', a = abs(x), dx = a - c[0], dy = y - c[1], dz = z - c[2], d = hypot(dx, dy, dz);
      if (nom === 'yeux') { for (let q = 0; q < 3; q++) { const k = (q ? 1 : s === 'l' ? 1 : -1) * c[q]; m.pos[i * 3 + q] = k + (m.pos[i * 3 + q] - k) * 0.975; } tire(m, i, `oeil_${s}`, 1); continue; }   // un rien plus petit : il ne perce pas la paupière if (nom === 'sourcils') { tire(m, i, `sourcil_${s}`, 1); continue; }
      // paupière du haut : ce qui touche l'œil au-dessus du milieu, puis de moins en moins jusqu'au pli
      const lat = 1 - doux(abs(dx), R * 0.7, R * 1.25), p = nom === 'cils' ? (dy > -0.001 ? lat : 0) : dz > 0 ? doux(dy, -0.0005, 0.002) * (1 - doux(d, R * 1.12, R * 1.42)) * lat : 0;
      if (p > 0.02) tire(m, i, `paupiere_${s}`, min(1, p)); else if (nom === 'tete') {
        const b = 1 - doux(hypot(a - coin[0], (y - coin[1]) * 1.15, (z - coin[2]) * 0.7), 0.002, 0.03); if (b > 0.02) tire(m, i, `bouche_${s}`, b * 0.85);
        const q = 0.5 * (1 - doux(hypot((a - sourcil[0]) * 0.8, y - sourcil[1], (z - sourcil[2]) * 0.5), 0.006, 0.022)); if (q > 0.02) tire(m, i, `sourcil_${s}`, q);
      }
    }
  }
}

// ───────── Zones peintes sur la tête : selon l'angle a (0 : devant) et la hauteur h en cm au-dessus des yeux ─────────
const CRANE = { homme: [[0, 8.1], [.55, 7.9], [.78, 6.8], [.95, 4.3], [1.1, 2.4], [1.17, -1.4], [1.34, -1.4], [1.4, 1.9], [1.85, 1.9], [1.98, -3.4], [3.15, -4]], femme: [[0, 8.6], [.5, 8.1], [.9, 6.2], [1.1, 4.2], [1.3, 1.5], [1.38, -.3], [1.42, 2], [1.95, 2], [2.1, -3.8], [3.15, -4.5]] };
const JOUE = [[0, -5.2], [.24, -5.35], [.36, -6.1], [.5, -7], [.72, -6.6], [.95, -4.4], [1.12, -1.6], [1.34, -1.2], [1.4, -5], [1.6, -7]], MACHOIRE = [[0, -12.6], [.8, -11.8], [1.2, -9.4], [1.4, -5.4], [1.5, -5]];
const seg = (x, y, a, b, c, d) => { const u = c - a, v = d - b, t = min(1, max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v))); return [hypot(x - a - u * t, y - b - v * t), t]; };
/** Trait qui s'affine aux deux bouts. L : points (cm), e : demi-épaisseur. */
const trait = (x, y, L, e, flou = 0.09) => { let r = 0; for (let i = 1; i < L.length; i++) { const [d, t] = seg(x, y, ...L[i - 1], ...L[i]), q = (i - 1 + t) / (L.length - 1), w = e * (0.25 + 0.75 * Math.sin(Math.min(1, Math.max(0, q)) * Math.PI) ** 0.6); r = max(r, 1 - doux(d, w - flou, w + flou)); } return r; };
let graine = 11; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const TACHES = Array.from({ length: 95 }, () => { const s = alea() < 0.5 ? -1 : 1, k = alea(); return k < 0.25 ? [(alea() - 0.5) * 2.4, -1.4 - alea() * 2.4, 0.07 + 0.06 * alea()] : [s * (1.7 + 4.6 * alea()), -2 - 2.8 * alea(), 0.065 + 0.085 * alea()]; });
function zones(g, p) {   // [rides, crâne, barbe]
  const a = abs(atan2(p[0], p[2] + 0.012)), h = (p[1] - VISAGE[g].oeil) * 100, x = a * 8.6, crane = doux(h - courbe(CRANE[g], a), -0.4, 0.45) * (h > 1 || a > 1.9 || a < 1.4 ? 1 : 0);
  const levres = 1 - doux(hypot(a / 0.37, (h + 7.45) / 1.15), 0.86, 1.1), barbe = doux(courbe(JOUE, a) - h, -0.35, 0.5) * doux(h - courbe(MACHOIRE, a), -0.8, 1) * (1 - levres) * (a < 1.5 ? 1 : 0);
  let r = 0; for (const [q, l] of [[3.9, 3.4], [5, 4.3], [6.1, 3.8]]) r = max(r, trait(x, h, [[0, q - 0.12], [l * 0.55, q + 0.16], [l, q - 0.25]].map((t, i) => [t[0] - (i ? 0 : 0.6 * l), t[1]]), 0.13) * (x < l ? 1 : 0));
  for (const L of [[[5.7, 0.5], [6.7, 1.1], [7.5, 1.35]], [[5.9, 0], [7, 0.1], [7.9, 0]], [[5.7, -0.5], [6.6, -1], [7.3, -1.45]]]) r = max(r, trait(x, h, L, 0.1));
  r = max(r, trait(x, h, [[2.05, -3.9], [3, -5.4], [3.55, -7.2], [3.45, -8.4]], 0.17), 0.8 * trait(x, h, [[2, -1.9], [3.2, -2.35], [4.6, -1.9]], 0.11), trait(x, h, [[0.45, 1.1], [0.55, 2], [0.42, 2.8]], 0.11));
  return [r, crane, barbe];
}
function marques(g, p) {   // [taches de rousseur, cicatrices, peinture]
  if (p[2] < 0) return [0, 0, 0]; const A = atan2(p[0], p[2] + 0.012), x = A * 8.6, h = (p[1] - VISAGE[g].oeil) * 100, X = abs(x); let t = 0; for (const [a, b, r] of TACHES) t = max(t, (1 - doux(hypot(x - a, h - b), r * 0.6, r * 1.6)));
  // joue gauche (x > 0) ; œil droit (x < 0) : le trait saute l'œil
  const c = max(trait(x, h, [[7.4, -1.9], [5.2, -3.7], [3.6, -6]], 0.2), trait(x, h, [[5.9, -2.2], [6.3, -3.5]], 0.11), trait(x, h, [[4.2, -4.1], [4.7, -5.6]], 0.11), x < 0 ? max(trait(x, h, [[-3.2, 5.2], [-3.55, 3], [-3.75, 1.25]], 0.2), trait(x, h, [[-3.85, -1.2], [-4, -2.8], [-4.35, -4.3]], 0.2)) : 0);
  const bord = 0.05 * sin(x * 7) + 0.03 * sin(x * 17 + 1), bande = (y0, y1, x0, x1) => doux(h, y0 - 0.12 + bord, y0 + 0.12 + bord) * (1 - doux(h, y1 - 0.12 - bord, y1 + 0.12 - bord)) * doux(X, x0 - 0.1, x0 + 0.15) * (1 - doux(X, x1 - 0.9, x1));
  return [t, c, max(bande(-2.55 - 0.12 * X, -1.5 - 0.1 * X, -1, 8), bande(-3.75 - 0.14 * X, -3.05 - 0.12 * X, 2.6, 7.4), (1 - doux(X, 0.32, 0.5)) * doux(-h, 8.9, 9.1) * (1 - doux(-h, 11.6, 12.4)))];
}
/** Remplit un rectangle de l'atlas : chaque point de la peau y reçoit f(place dans l'espace). */
function peint(m, [X, Y, L, H], f) {
  const A = new Uint8Array(L * H * 3), vu = new Uint8Array(L * H);
  for (let t = 0; t < m.tri.length; t += 3) {
    const T = [0, 1, 2].map((k) => { const i = m.tri[t + k]; return [m.uv[i * 2] * N - X, m.uv[i * 2 + 1] * N - Y, m.pos.subarray(i * 3, i * 3 + 3)]; }), [a, b, c] = T, D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (abs(D) < 1e-9) continue; const bx = [min(a[0], b[0], c[0]), max(a[0], b[0], c[0])], by = [min(a[1], b[1], c[1]), max(a[1], b[1], c[1])]; if (bx[1] < 0 || by[1] < 0 || bx[0] > L || by[0] > H) continue;
    for (let y = max(0, floor(by[0]) - 1); y <= min(H - 1, by[1] + 1); y++) for (let x = max(0, floor(bx[0]) - 1); x <= min(L - 1, bx[1] + 1); x++) { const u = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / D, v = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / D, dedans = u >= -0.001 && v >= -0.001 && u + v <= 1.001, i = y * L + x; if (vu[i] === 2 || (!dedans && (vu[i] || u < -0.4 || v < -0.4 || u + v > 1.4))) continue; vu[i] = dedans ? 2 : 1; const p = [0, 1, 2].map((k) => a[2][k] * (1 - u - v) + b[2][k] * u + c[2][k] * v), q = f(p); for (let k = 0; k < 3; k++) A[i * 3 + k] = round(255 * min(1, max(0, q[k]))); }
  }
  for (let k = 0; k < 6; k++) { const av = vu.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const i = y * L + x; if (av[i]) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X2 = x + dx, Y2 = y + dy; if (X2 >= 0 && Y2 >= 0 && X2 < L && Y2 < H && av[Y2 * L + X2]) { const j = Y2 * L + X2; A.set(A.subarray(j * 3, j * 3 + 3), i * 3); vu[i] = 1; break; } } } }
  return A;
}
if (!process.argv.includes('--formes') || !existsSync(`${TMP}/detail.webp`)) {
  const plan = { taille: N, force: 2.5, tenues: TENUES, peaux: {}, zones: {}, cheveux: CHEVEUX, marques: {}, oeil: OEIL, faits: FAITS, sortie: TMP, qualite: [90, 88, 86] };
  for (const [im, L] of Object.entries(PEAUX)) plan.peaux[im] = L.map((r) => { const g = im === 'peau_femme' ? 'femme' : 'homme', cle = r[0] ? `${g}_${r[0]}` : null; if (cle) { plan.zones[cle] = `${TMP}/${cle}.rgb`; writeFileSync(plan.zones[cle], peint(S[g].tete, r.place, (p) => zones(g, p))); } return [...r.boite, ...r.place, cle]; });
  for (const [k, g] of [['cheveux1', 'homme'], ['cheveux2', 'femme']]) { plan.marques[k] = `${TMP}/${k}.rgb`; writeFileSync(plan.marques[k], peint(S[g].tete, PEAUX[`peau_${g}`][0].place, (p) => marques(g, p))); }
  writeFileSync(`${TMP}/plan.json`, JSON.stringify(plan)); console.log(execFileSync('python3', ['-I', `${ICI}atlas.py`, `${TMP}/plan.json`], { encoding: 'utf8' }).trim());
}

// ───────── Pièces cousues et armes ─────────
for (const g in S) {
  const monde = J.corps[g].monde, R = couture(g, S[g], (n) => monde[J.os.findIndex((o) => o.nom === n)].slice(12, 15), nomOs);
  for (const [n, p] of R.osCape) EXTRA[g][n] = p; delete R.osCape;
  for (const n in R) S[g][`cousu/${n}`] = R[n].maillage(numero, RECTS);
}
{ // coiffures par code ; les deux boules des macarons sont détachées : le reste sert de base à la queue, à la tresse et au chignon
  const A = cheveux('homme', S.homme, nomOs), B = cheveux('femme', S.femme, nomOs); for (const n of ['ebouriffes', 'boucles']) S.homme[`cheveux/${n}`] = A[n].maillage(numero, RECTS, 60); for (const n of ['queue', 'tresse']) S.femme[`cheveux/${n}`] = B[n].maillage(numero, RECTS, 60);
  const m = S.femme['cheveux/macarons'], n = m.pos.length / 3, pere = Array.from({ length: n }, (_, i) => i), f = (i) => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, vus = new Map(), dedans = new Map();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => round(m.pos[i * 3 + c] * 2e3)).join(); if (vus.has(k)) pere[f(i)] = f(vus.get(k)); else vus.set(k, i); } for (let i = 0; i < m.tri.length; i += 3) { pere[f(m.tri[i])] = f(m.tri[i + 1]); pere[f(m.tri[i + 1])] = f(m.tri[i + 2]); }
  for (let i = 0; i < n; i++) dedans.set(f(i), min(dedans.get(f(i)) ?? 9, abs(m.pos[i * 3]))); const boule = (t, c) => dedans.get(f(c[0])) > 0.04;
  S.femme['cheveux/boules'] = garde(m, boule); S.femme['cheveux/tire'] = garde(m, (t, c) => !boule(t, c)); delete S.femme['cheveux/macarons'];
}
S.objets = {}; for (const n in ARMES) S.objets[n] = ARMES[n].maillage(numero, RECTS, 35);

// Budget de triangles : [héros, figurant]. Un héros en armure complète tient sous 16 000, un figurant sous 5 000.
const BUDGET = {
  tete: [2400, 700], yeux: [200, 64], sourcils: [160, 60], cils: [136, 40], 'torse/rodeur': [1400, 380], 'torse/paysan': [1200, 340], 'manches/rodeur': [460, 170], 'manches/paysan': [380, 130], mains: [1040, 240], mitaines: [720, 140], doigts: [520, 140], poignets: [150, 100], brassards: [820, 330], 'pieds/rodeur': [1800, 400], 'pieds/paysan': [1060, 300], 'jambes/rodeur': [759, 210], 'jambes/paysan': [799, 210], capuche: [720, 200],
  'cheveux/ras': [600, 160], 'cheveux/raie': [950, 300], 'cheveux/longs': [1360, 340], 'cheveux/tire': [900, 280], 'cheveux/boules': [420, 110], 'cheveux/barbe': [520, 140], 'cheveux/ebouriffes': [1500, 440], 'cheveux/boucles': [1420, 520],
  'cousu/heaume': [840, 260], 'cousu/casque': [680, 220], 'cousu/chapeau': [700, 230], 'cousu/fourrure': [900, 330], 'cousu/plumes': [860, 330], 'cousu/echarpe': [540, 180], 'cousu/spalieres': [680, 200], 'cousu/gorgerin': [370, 130], 'cousu/cuissots': [560, 190], 'cousu/ceinture/large': [420, 140], 'cousu/revers': [320, 100], 'cousu/tabard': [420, 140], 'cousu/cuirasse': [640, 200], 'cousu/manches/larges': [620, 190], 'cousu/jupe': [940, 240], 'cousu/ceinture/corde': [620, 200], 'cousu/cape/longue': [760, 220], 'cousu/cape/dechiree': [780, 250], 'cousu/cape/courte': [640, 210], 'cousu/cimier': [580, 190], 'cousu/gantelets': [520, 170], 'baton/coudrier': [940, 330], 'bouclier/bois': [840, 330],
};
/** Version légère : sans les morceaux plus petits que « part » de la surface, coutures de l'image respectées tant que c'est possible. */
function leger(m, but, part) {
  const T = m.tri, cle = (i) => `${round(m.pos[i * 3] * 2e4)},${round(m.pos[i * 3 + 1] * 2e4)},${round(m.pos[i * 3 + 2] * 2e4)}`, pere = new Map(), chef = (a) => { while (pere.get(a) !== a) a = pere.get(a); return a; }, K = Array.from({ length: m.pos.length / 3 }, (_, i) => cle(i)); for (const k of K) pere.set(k, k);
  for (let i = 0; i < T.length; i += 3) for (const q of [1, 2]) pere.set(chef(K[T[i]]), chef(K[T[i + q]]));
  const aire = new Map(); let total = 0; const A = (i) => { const p = (k) => m.pos.subarray(T[i + k] * 3, T[i + k] * 3 + 3), [a, b, c] = [p(0), p(1), p(2)], u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
  for (let i = 0; i < T.length; i += 3) { const k = chef(K[T[i]]), a = A(i); aire.set(k, (aire.get(k) || 0) + a); total += a; }
  const tri = []; for (let i = 0; i < T.length; i += 3) if (aire.get(chef(K[T[i]])) >= part * total) tri.push(T[i], T[i + 1], T[i + 2]);
  const q = { ...m, tri: Uint32Array.from(tri) }, propre = simplifie(q, but, { bords: 0, uv: 1, normale: 0.35 }); return propre.length / 3 <= but * 1.12 ? propre : simplifie(q, but, { bords: null, uv: 1.6, normale: 0.3 });
}
for (const g in S) for (const n in S[g]) {
  const m = S[g][n], nt = m.tri.length / 3, [grand, petit] = BUDGET[n] || (g === 'objets' ? [840, 230] : [nt, nt > 200 ? nt * 0.34 : nt]), o = /^(cousu|cheveux\/(eb|bo|qu|tr))/.test(n) || g === 'objets' ? { bords: null, uv: 0.25, normale: 0.3 } : { bords: true };
  // le figurant perd d'abord les boucles et les lacets de ces pièces-là : mieux vaut peu de choses bien faites
  if (n === 'cousu/jupe') { const part = (cote, but) => { const tri = []; for (let i = 0; i < m.tri.length; i += 3) { const a = m.tri[i]; if ((m.nor[a * 3] * m.pos[a * 3] + m.nor[a * 3 + 2] * (m.pos[a * 3 + 2] + 0.035) > 0) === cote) tri.push(a, m.tri[i + 1], m.tri[i + 2]); } return simplifie({ ...m, tri: Uint32Array.from(tri) }, but, o); }; m.tri2 = Uint32Array.from([...part(true, petit * 0.7), ...part(false, petit * 0.3)]); }   // l'endroit et la doublure à part
  const t2 = m.tri2 && m.tri2.length / 3 <= petit * 1.05 ? m.tri2 : leger(m, petit, { brassards: 0.03, 'torse/rodeur': 0.012 }[n] || 0); m.tri = simplifie(m, grand, o); m.tri2 = t2;
}

// Pièces en paire : une seule moitié est gardée (la droite), l'autre est son reflet, fait à la lecture.
const PAIRES = /^(mains|doigts|mitaines|poignets|brassards|manches\/|pieds\/|gants|cheveux\/boules|cousu\/(spalieres|epaules|gantelets|cuissots|revers|manches))/;
function moitie(m) { const droite = (T) => { const r = []; for (let i = 0; i < T.length; i += 3) if (m.pos[T[i] * 3] + m.pos[T[i + 1] * 3] + m.pos[T[i + 2] * 3] < 0) r.push(T[i], T[i + 1], T[i + 2]); return Uint32Array.from(r); }, seule = m.tri2 === m.tri; m.tri = droite(m.tri); m.tri2 = seule ? m.tri : droite(m.tri2); m.sym = 1; }
for (const g of ['homme', 'femme']) for (const n in S[g]) if (PAIRES.test(n)) moitie(S[g][n]);

// ───────── Écriture : nombres entiers, différences, octets rangés par nature, puis compression ─────────
const PAS = 7e-5, flux = { pos: [], nor: [], uv: [], si: [], sw: [], zone: [], tri: [], tri2: [] }, pieces = [], zig = (d, b) => { const m = 2 ** b, s = ((d + m / 2) % m + m) % m - m / 2; return s >= 0 ? s * 2 : -s * 2 - 1; };
const delta = (A, k, b) => { const r = []; for (let c = 0; c < k; c++) { let p = 0; for (let i = c; i < A.length; i += k) { r.push(zig(A[i] - p, b)); p = A[i]; } } return r; };
const octa = (x, y, z) => { const s = abs(x) + abs(y) + abs(z) || 1; let u = x / s, v = y / s; if (z < 0) [u, v] = [(1 - abs(v)) * (u >= 0 ? 1 : -1), (1 - abs(u)) * (v >= 0 ? 1 : -1)]; return [round(u * 127), round(v * 127)]; };
/** Indices : 0 = le prochain sommet neuf, sinon combien de sommets en arrière. */
const recule = (T) => { let n = 0; return Array.from(T, (i) => { const c = n - i; if (i === n) n++; return zig(c, 16); }); };
for (const g in S) for (const n in S[g]) {
  const m = S[g][n], tri = new Uint32Array(m.tri.length + m.tri2.length); tri.set(m.tri); tri.set(m.tri2, m.tri.length); const un = Uint32Array.from(m.tri), nt = un.length / 3;
  const [ordre, nv] = MeshoptEncoder.reorderMesh(un, true, true);   // sommets dans l'ordre où les triangles les prennent : mieux compressé, et mieux dessiné
  // ceux que seule la version légère utilise viennent à la fin
  let suite = nv; for (const i of m.tri2) if (ordre[i] === 0xffffffff) ordre[i] = suite++; const V = new Uint32Array(suite); ordre.forEach((j, i) => { if (j !== 0xffffffff) V[j] = i; });
  // version légère : chaque triangle commence par son plus petit sommet, et les triangles se suivent (petites différences)
  const T2 = []; for (let i = 0; i < m.tri2.length; i += 3) { const t = [0, 1, 2].map((k) => ordre[m.tri2[i + k]]); while (t[0] > t[1] || t[0] > t[2]) t.push(t.shift()); T2.push(t); } T2.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const t2 = T2.flatMap(([a, b, c], i) => [zig(a - (i ? T2[i - 1][0] : 0), 16), zig(b - a, 16), zig(c - a, 16)]);
  const P = [], O = [], U = [], I = [], W = [], Z = [];
  for (const i of V) {
    P.push(...[0, 1, 2].map((k) => round(m.pos[i * 3 + k] / PAS))); O.push(...octa(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2])); U.push(round(m.uv[i * 2] * 16383), round(m.uv[i * 2 + 1] * 16383));
    const q = [0, 1, 2, 3].map((k) => [m.sw[i * 4 + k], m.si[i * 4 + k]]).sort((a, b) => b[0] - a[0] || a[1] - b[1]), t = q.reduce((s, a) => s + a[0], 0) || 1, w = q.map((a) => round(a[0] / t * 63)); w[0] += 63 - w[0] - w[1] - w[2] - w[3]; q.forEach((a, k) => { I.push(w[k] ? a[1] : 0); if (k) W.push(w[k]); }); Z.push(m.zone ? m.zone[i] : 0);
  }
  if (P.some((v) => abs(v) > 32767)) throw new Error(`${n} : trop grand`);
  flux.pos.push(...delta(P, 3, 16)); flux.nor.push(...delta(O, 2, 8)); flux.uv.push(...delta(U, 2, 16)); flux.si.push(...delta(I, 4, 8)); flux.sw.push(...delta(W, 3, 8)); if (m.zone) flux.zone.push(...delta(Z, 1, 8)); flux.tri.push(...recule(un)); if (m.tri2 !== m.tri) flux.tri2.push(...[0, 1, 2].flatMap((k) => t2.filter((_, i) => i % 3 === k)));
  pieces.push([g, n, V.length, nt, m.tri2 === m.tri ? 0 : t2.length / 3, (m.zone ? 1 : 0) + (m.sym ? 2 : 0)]);
}
const bouts = [], long = (A) => { const b = Buffer.alloc(A.length * 2); A.forEach((v, i) => { b[i] = v & 255; b[A.length + i] = v >> 8; }); return b; }, tailles = {};
for (const k in flux) { const b = ['pos', 'uv', 'tri', 'tri2'].includes(k) ? long(flux[k]) : Buffer.from(flux[k]); bouts.push(b); tailles[k] = deflateRawSync(b, { level: 9 }).length; }
const corps = {}; for (const g of ['homme', 'femme']) { const e = (v) => round(v * 1e5) / 1e5; corps[g] = { monde: J.corps[g].monde.map((m) => [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map((i) => e(m[i]))), ajouts: AJOUTS.map(([n]) => (EXTRA[g][n] || [0, 0, 0]).map(e)), oeil: { centre: VISAGE[g].centre.map(e), rayon: e(VISAGE[g].rayon), niveau: VISAGE[g].oeil } }; }
const meta = { pas: PAS, force: 2.5, os: OS, corps, pieces, fiches: FICHES, visages: { homme: [0, 0.5, 0.25, 0.25], femme: [0.25, 0.5, 0.25, 0.25] }, marques: { homme: [0.5, 0], femme: [0.5, 0] }, tailles: Object.values(flux).map((f) => f.length) };
const z = deflateRawSync(Buffer.concat([Buffer.from(JSON.stringify(meta)), Buffer.from([0]), ...bouts]), { level: 9 }), b64 = (b) => b.toString('base64'), images = ['detail', 'masque', 'normale'].map((n) => readFileSync(`${TMP}/${n}.webp`));
writeFileSync(`${SORTIE}banque.js`, `// Fabriqué par atelier/quaternius/banque.mjs : ne pas modifier à la main.\n// Personnages de Quaternius (quaternius.com), domaine public (CC0), et pièces faites pour le jeu.\nexport const FORMES = '${b64(z)}';\nexport const IMAGES = {\n${['detail', 'masque', 'normale'].map((n, i) => `  ${n}: 'data:image/webp;base64,${b64(images[i])}',\n`).join('')}};\n`);
const total = (z.length + images.reduce((s, b) => s + b.length, 0)) * 4 / 3; console.log('formes', round(z.length / 1024), 'Ko', Object.entries(tailles).map(([k, v]) => `${k} ${round(v / 1024)}`).join(', '), '| images', images.map((b) => round(b.length / 1024)).join(' + '), 'Ko | en base64 :', (total / 1e6).toFixed(2), 'Mo');
if (process.argv.includes('--liste')) for (const [g, n, v, t, t2] of pieces) console.log(g, n, v, t, t2);
