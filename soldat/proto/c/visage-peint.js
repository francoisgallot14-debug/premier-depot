// Le dessin du visage : une petite image (face vue de devant) posée sur la peau par la matière. Sourcils poil à poil, cils, lèvres,
// joues, barbe naissante, rides, cicatrice. Tout suit les mêmes réglages que la sculpture (tete.js), donc tout tombe juste.
import * as THREE from 'three';
import { versRgb, mele, doux, bruit } from '../../src/render/sculpt.js';
import { reglages, paupieres, ligneBouche } from './tete.js';
import { ligneCheveux } from './cheveux.js';

const X0 = -0.1, Y0 = -0.02, LX = 0.2, LY = 0.28;   // cadre de l'image, dans le repère de la tête (voir matiere.js)
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** @param o { genre, visage, peau (couleur), poil (couleur des sourcils et de la barbe), barbe, detail } */
export function dessinVisage({ genre, visage, peau, poil, barbe = 'aucune', detail = 'aucun', chauve = false, W = 512, H = 716 }) {
  const v = reglages(genre, visage), h = genre === 'homme', O = v.oeil, B = v.bouche, P = versRgb(peau), buf = new Float32Array(W * H * 4);
  const lum = 0.3 * P[0] + 0.6 * P[1] + 0.1 * P[2], clair = doux(lum, 0.08, 0.5);
  const sang = [P[0] * 0.9 + 0.02, P[1] * 0.5, P[2] * 0.42], brun = P.map((c, i) => c * [0.5, 0.36, 0.32][i]), poilC = versRgb(poil);
  const pose = (i, c, a) => { if (a <= 0) return; a = Math.min(a, 1); const o = i * 4, b = buf[o + 3], t = a + b * (1 - a); for (let k = 0; k < 3; k++) buf[o + k] = (c[k] * a + buf[o + k] * b * (1 - a)) / t; buf[o + 3] = t; };
  // 1. grandes taches douces
  const levre = mele(mele(P, [P[0] * 0.8, P[1] * 0.42, P[2] * 0.42], 0.6 + (h ? 0 : 0.22)), [0.3, 0.07, 0.07], 0.06 + 0.08 * clair);
  const rouge = 0.26 + 0.2 * clair + (h ? 0 : 0.06), barbeIci = (x, y) => {   // zone de la barbe
    const ax = Math.abs(x), haut = 0.074 - 0.02 * Math.exp(-((ax / 0.03) ** 2)) + 0.5 * Math.max(0, ax - 0.034) + 1.1 * Math.max(0, ax - 0.06), mous = doux(Math.abs(y - (B.y + 0.0145)) - 0.0062, 0.003, -0.002) * doux(ax, 0.031, 0.024) * (1 - 0.6 * Math.exp(-((ax / 0.003) ** 2)));
    const pleine = barbe === 'courte' || barbe === 'longue', bas = doux(y, haut + (pleine ? 0.012 : 0.007), haut - (pleine ? 0.004 : 0.007)), pres = Math.hypot(ax / (B.l + 0.0045), (y - B.y + 0.001) / 0.0125);
    return Math.max(mous, bas * doux(pres, 0.9, 1.15));
  };
  const chaume = h ? { aucune: 0.2 + 0.12 * v.age, naissante: 0.75, courte: 0.95, longue: 0.95, moustache: 0.4, bouc: 0.45 }[barbe] ?? 0.2 : 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + ((i + 0.5) / W) * LX, y = Y0 + ((j + 0.5) / H) * LY, ax = Math.abs(x), k = j * W + i, n = bruit(x * 260, y * 260, 3), n2 = bruit(x * 90, y * 90, 9);
    // joues, nez, paupières
    const g = (cx, cy, rx, ry) => Math.exp(-(((ax - cx) / rx) ** 2) - (((y - cy) / ry) ** 2));
    pose(k, sang, rouge * (0.85 * g(0.045, 0.094, 0.017, 0.015) + 0.75 * g(0, v.nez.bas + 0.006, 0.013, 0.01) + 0.25 * g(0, 0.014, 0.015, 0.01)) * (1 + 0.35 * n2));
    pose(k, brun, (0.2 + 0.18 * v.age) * g(O.x - 0.002, O.y - 0.0095, 0.0165, 0.0055) + (0.26 + (h ? 0 : 0.1)) * g(O.x + 0.001, O.y + 0.0088, 0.018, 0.0052));
    pose(k, P.map((c) => Math.min(c * 1.18 + 0.012, 1)), 0.22 * g(0, 0.176, 0.036, 0.02) + 0.2 * g(0, 0.108, 0.0042, 0.02));   // front et arête du nez plus clairs
    if (chaume) { const b = barbeIci(x, y); if (b > 0) pose(k, mele(brun, poilC, 0.62), b * chaume * (barbe === 'courte' || barbe === 'longue' ? 0.8 + 0.1 * n : 0.52 + 0.3 * n + 0.16 * n2)); }   // sous une vraie barbe, un fondu plein : on ne voit pas où la peau commence
    if (!chauve && y > 0.12) {   // naissance des cheveux : petits poils clairsemés, pas un bord net
      const zz = Math.sqrt(Math.max(0, 1 - (ax / 0.078) ** 2)) * 0.098 - 0.012, e = y - ligneCheveux(ax, zz) + 0.0028 * n2 + 0.001 * n; pose(k, mele(brun, poilC, 0.7), 0.5 * doux(e, -0.005, 0.004) * (0.85 + 0.25 * n));
    }
    if (v.creux > 0.4) pose(k, brun, 0.3 * (v.creux - 0.3) * Math.exp(-(((ax - 0.05 - 0.35 * (y - 0.066)) / 0.0095) ** 2) - (((y - 0.066) / 0.021) ** 2)));   // joue creuse
    if (v.age > 0.6) pose(k, brun, 0.12 * v.age * Math.max(0, n2) * g(0.05, 0.11, 0.05, 0.05));
    if (detail === 'taches') { const q = bruit(x * 520 + 7, y * 520, 21); pose(k, brun, doux(q, 0.36, 0.6) * 0.42 * (g(0.036, 0.1, 0.024, 0.012) + 0.8 * g(0, 0.104, 0.02, 0.01))); }
    // lèvres
    const lx = ax / (B.l * 1.02);
    if (lx < 1 && y > 0.02 && y < 0.08) {
      const m = ligneBouche(v, x), c = Math.sqrt(1 - lx * lx), haut = B.haut * 1.85 * c ** 0.85 * (1 - 0.2 * Math.exp(-((ax / 0.0032) ** 2))), bas = B.bas * 1.8 * c ** 1.1, q = y - m;
      const dedans = q > 0 ? doux(q, haut + 0.0006, haut - 0.0012) : doux(-q, bas + 0.0009, bas - 0.0016);
      const pli = 0.5 + 0.5 * bruit(x * 900, y * 60, 5);
      pose(k, q > 0 ? levre.map((t) => t * 0.8) : levre.map((t, s) => t * (0.93 + 0.12 * pli) + (s ? 0.012 : 0.02) * clair * Math.exp(-(((q + bas * 0.45) / (bas * 0.3)) ** 2))), dedans * (h ? 0.62 : 0.74));
      pose(k, [levre[0] * 0.2, levre[1] * 0.12, levre[2] * 0.12], doux(Math.abs(q), 0.00135 * (0.5 + 0.5 * c), 0.0003) * doux(lx, 1, 0.9) * 0.92);
    }
  }
  // 2. traits : une ligne qui s'effile, adoucie sur un pixel
  const px = LX / W;
  const trait = (a, b, wa, wb, c, al) => {
    const m = Math.max(wa, wb) + px * 1.5, i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - m - X0) / LX * W)), i1 = Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + m - X0) / LX * W)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - m - Y0) / LY * H)), j1 = Math.min(H - 1, Math.ceil((Math.max(a[1], b[1]) + m - Y0) / LY * H));
    const ux = b[0] - a[0], uy = b[1] - a[1], l2 = ux * ux + uy * uy || 1e-12;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = X0 + ((i + 0.5) / W) * LX, y = Y0 + ((j + 0.5) / H) * LY, t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / l2)), d = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t) - (wa + (wb - wa) * t);
      if (d < px) pose(j * W + i, c, al * Math.min(1, (px - d) / (px * 1.4)));
    }
  };
  let g = 11; const rnd = () => ((g = (g * 16807) % 2147483647) / 2147483647);
  const noirCil = mele(poilC, [0.012, 0.009, 0.009], 0.75);
  for (const c of [-1, 1]) {
    // sourcils : une ombre puis des poils couchés vers la tempe
    const dur = v.arcade, ya = O.y + (h ? 0.0175 : 0.0205) - 0.002 * O.lourd, arc = (u) => [O.x - 0.0195 + u * 0.043, ya + (h ? 0.0042 : 0.0056) * Math.sin(Math.min(1, u * 1.28) * 2.05) - (h ? 0.0008 + 0.002 * dur : 0.0006 * dur - 0.0012) * (1 - u) ** 2 - 0.0085 * Math.max(0, u - 0.66) ** 1.35 * 1.5];
    const ep = (u) => (h ? 0.0041 : 0.0029) * (0.78 + 0.35 * dur) * doux(u, -0.08, 0.16) * (1 - 0.82 * doux(u, 0.42, 1.03));
    for (let n = 0; n < 26; n++) { const u = n / 25, p = arc(u); trait([c * p[0], p[1]], [c * (p[0] + 0.0016), p[1]], ep(u) * 0.78, ep(u) * 0.76, poilC, 0.2); }
    for (let n = 0; n < (h ? 185 : 150); n++) {
      const u = rnd() ** 0.92, p = arc(u), e = ep(u), q = (rnd() * 2 - 1) * e, l = 0.0036 + 0.0026 * rnd(), an = (1.25 - 1.15 * doux(u, 0, 0.3)) - 0.42 * doux(u, 0.45, 1) - q / e * 0.42;
      trait([c * p[0], p[1] + q], [c * (p[0] + Math.cos(an) * l), p[1] + q + Math.sin(an) * l * 0.8], 0.00032, 0.0001, mele(poilC, [0.01, 0.008, 0.008], 0.3 * rnd()), 0.6);
    }
    // ligne des cils, plus épaisse vers la tempe ; puis quelques cils
    let prec = null;
    for (let n = 0; n <= 34; n++) {
      const u = -0.99 + (1.98 * n) / 34, x = O.x + u * O.l, q = paupieres(v, x), p = [c * x, q[0] + 0.00045];
      const ex = 0.0007 + (h ? 0.0005 : 0.0009) * doux(u, -0.9, 0.7);
      if (prec) { trait(prec, p, ex, ex, noirCil, 0.92); }
      if (n % 3 === 0 && u > -0.5) { const l = (h ? 0.0012 : 0.0026) * (0.6 + 0.6 * doux(u, -0.3, 0.9)); trait(p, [p[0] + c * l * (0.25 + 0.7 * Math.max(0, u)), p[1] + l * 0.75], 0.00036, 0.0001, noirCil, 0.8); }
      const b = [c * x, q[1] - 0.0003];
      if (u > -0.6) pose(Math.floor((b[1] - Y0) / LY * H) * W + Math.floor((b[0] - X0) / LX * W), mele(noirCil, brun, 0.4), 0.45);
      prec = p;
    }
    trait([c * (O.x + O.l * 0.97), paupieres(v, O.x + O.l * 0.97)[0]], [c * (O.x + O.l * 1.12), O.y + Math.tan(O.tilt * 0.0175) * O.l - 0.0004], 0.00065, 0.0002, noirCil, 0.7);
    // bord de la paupière du bas, rosé
    for (let n = 0; n < 22; n++) { const x = O.x + (-0.92 + (1.84 * n) / 21) * O.l, q = paupieres(v, x); trait([c * x, q[1] - 0.0004], [c * (x + 0.0012), q[1] - 0.0004], 0.0006, 0.0006, mele(sang, brun, 0.45), 0.4); }
    if (v.age > 0.5) for (const [dy, l, a] of [[0.0014, 0.0085, 0.24], [-0.0022, 0.0095, -0.08], [-0.006, 0.0075, -0.4]]) { const x = O.x + O.l + 0.0045; trait([c * x, O.y + dy], [c * (x + l * Math.cos(a)), O.y + dy + l * Math.sin(a)], 0.0004, 0.0001, brun, 0.4 * v.age); }
  }
  if (detail === 'cicatrice') {
    const t = [[-0.0125, 0.046], [-0.0155, 0.038], [-0.0165, 0.03]], q = [[-0.05, 0.106], [-0.043, 0.0965], [-0.036, 0.0885]], c = mele(P, [0.62, 0.36, 0.3], 0.55);
    for (const l of [t, q]) for (let i = 0; i < 2; i++) { trait(l[i], l[i + 1], 0.0014, 0.0011, c, 0.75); trait([l[i][0] + 0.0011, l[i][1]], [l[i + 1][0] + 0.0011, l[i + 1][1]], 0.0004, 0.0004, brun, 0.5); }
  }
  for (let j = 0; j < H; j++) { const y = Y0 + ((j + 0.5) / H) * LY, f = doux(y, -0.016, 0.012); if (f < 1) for (let i = 0; i < W; i++) buf[(j * W + i) * 4 + 3] *= f; }
  const px8 = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) px8[i * 4 + k] = Math.round(255 * srgb(Math.min(1, Math.max(0, buf[i * 4 + k])))); px8[i * 4 + 3] = Math.round(255 * buf[i * 4 + 3]); }
  // les pixels vides prennent la couleur de la peau, sinon le lissage de l'image fait un liseré noir
  for (let i = 0; i < W * H; i++) if (!px8[i * 4 + 3]) for (let k = 0; k < 3; k++) px8[i * 4 + k] = Math.round(255 * srgb(P[k]));
  const t = new THREE.DataTexture(px8, W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
