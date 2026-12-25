// Les vêtements et armures faits par code, taillés sur chaque corps : on tend la pièce à quelques millimètres au-dessus de la tenue,
// et elle prend les os de ce qu'elle couvre. Une seule recette donne donc la version homme et la version femme.
import { Forme, Surface, V, doux, mele, courbe, melePoids, lisse } from './forme.mjs';
const { sin, cos, PI, hypot, max, min, abs, atan2, round } = Math;

export function couture(genre, S, H, nomOs) {
  const homme = genre === 'homme', R = {}, surf = (...n) => new Surface(n.map((q) => S[q]), nomOs), P = (n) => H(n);
  const yCou = P('neck_01')[1], yEpaule = P('upperarm_l')[1], xEpaule = P('upperarm_l')[0], yHanche = P('thigh_l')[1], yGenou = P('calf_l')[1], xMain = P('hand_l')[0], xCoude = P('lowerarm_l')[0], xJambe = P('thigh_l')[0], zBras = P('upperarm_l')[2];
  const yOeil = homme ? 1.699 : 1.6565, kTete = homme ? 1 : 0.97, crane = [0, yOeil + 0.012, homme ? -0.012 : -0.008];
  const buste = surf('torse/paysan', 'gorge/paysan', 'manches/paysan'), tout = surf('torse/paysan', 'torse/rodeur', 'manches/rodeur', 'manches/paysan', 'gorge/paysan', 'gorge/rodeur');
  const tete = surf('tete', 'cheveux/ras'), jambes = surf('jambes/paysan', 'jambes/rodeur'), bras = surf('manches/rodeur', 'manches/paysan', 'poignets'), jambe = new Surface(['jambes/paysan', 'jambes/rodeur'].map((n) => S[n]), nomOs, (q) => q[0][0] > 0.004 && q[1][0] > 0.004 && q[2][0] > 0.004), botte = new Surface(['pieds/paysan', 'pieds/rodeur', 'jambes/paysan', 'jambes/rodeur'].map((n) => S[n]), nomOs, (q) => q[0][0] > 0.004 && q[1][0] > 0.004 && q[2][0] > 0.004), brassard = surf('manches/rodeur', 'manches/paysan', 'poignets', 'brassards'), main = surf('mains', 'mitaines');
  const seul = (os) => ({ [os]: 1 });

  /**
   * Tend une grille autour d'un axe. origine(u, v) → point, vers(u, v) → direction. Chaque point : le plus loin touché + marge, puis lissé.
   * Rend f(u, v) pour Forme.grille. poids : remplace ceux du corps ; plus(u, v) : relief ajouté.
   */
  function tendu(sur, nu, nv, origine, vers, { marge = 0.007, tours = 3, boucle = false, plus = () => 0, poids = null, raide = 0, dedans = 0 } = {}) {
    const O = [], D = [], L = [], W = [], vide = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, o = origine(u, v), d = V.uni(vers(u, v)), t = sur.lance(o, d); O.push(o); D.push(d); L.push(t ? t.l : NaN); W.push(t ? t.poids : null); if (!t) vide.push(L.length - 1); }
    for (let k = 0; vide.length && k < 40; k++) for (const c of [...vide]) {   // un trou prend la valeur de ses voisins
      const i = c % (nu + 1), j = (c - i) / (nu + 1), v = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && a <= nu && b >= 0 && b <= nv).map(([a, b]) => b * (nu + 1) + a).filter((q) => W[q]);
      if (v.length) { L[c] = v.reduce((s, q) => s + L[q], 0) / v.length; W[c] = W[v[0]]; vide.splice(vide.indexOf(c), 1); }
    }
    const sol = L.slice(); lisse(L, nu, nv, tours, boucle, sol); lisse(W, nu, nv, 3 + raide * 6, boucle);
    const f = (u, v) => { const c = round(v * nv) * (nu + 1) + round(u * nu); return [V.plus(O[c], D[c], L[c] + marge + plus(u, v) - dedans), poids ? poids(u, v, W[c]) : W[c]]; };
    f.dehors = (u, v) => D[round(v * nv) * (nu + 1) + round(u * nu)]; return f;
  }
  /** Hauteur du corps sous un point (vu d'en haut), avec ses os. */
  const dessus = (sur, x, z) => sur.lance([x, 1.0, z], [0, 1, 0]);
  /**
   * Étoffe posée sur les épaules : part d'un anneau autour du cou et descend par petits pas en glissant sur le corps.
   * angles [a0, a1] (0 : devant), longueur(u) à parcourir, n pas. → f(u, v)
   */
  function drape(sur, nu, n, { a0 = -PI, a1 = PI, rho = 0.075, longueur, marge = 0.01, monte = 0.0, centre = [0, yCou - 0.005, -0.045], boucle = true, sx = 1, vague = 0, ouvre = 0.15 }) {
    const Y = [], X = [], W = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, a = mele(a0, a1, u), hx = sin(a) * sx, hz = cos(a), ds = longueur(u) / n; let r = rho, h = dessus(sur, centre[0] + hx * r, centre[2] + hz * r), y = max(h ? h.p[1] : 0, yCou - 0.012 - 0.034 * max(0, hz)) + marge * (h ? 0.55 : 0.2) + monte, w = h ? h.poids : seul('spine_03');
      const c = [[r, y, w]];
      for (let k = 0; k < n; k++) {
        let pris = null;
        for (let q = 0; q <= 30; q++) {   // de la chute droite (−90°) vers le haut, jusqu'à ne plus entrer dans le corps
          const f = -PI / 2 + ouvre + q / 30 * (PI * 0.95), nr = r + cos(f) * ds, ny = y + sin(f) * ds; let ok = true, hh = null;
          for (const m of [0, marge * 1.2]) { const t = dessus(sur, centre[0] + hx * (nr - m), centre[2] + hz * (nr - m)); if (t && t.p[1] > ny - marge) { ok = false; break; } if (!hh) hh = t; }
          if (ok) { pris = [nr, ny, hh]; break; }
        }
        if (!pris) pris = [r + ds, y, null];
        [r, y] = pris; if (pris[2] && pris[2].p[1] > y - 0.06) w = pris[2].poids; c.push([r, y, w]);
      }
      c.forEach(([q, yy, ww], k) => { X[k * (nu + 1) + i] = q; Y[k * (nu + 1) + i] = yy; W[k * (nu + 1) + i] = ww; });
    }
    const x0 = X.slice(), y0 = Y.slice(); lisse(X, nu, n, 3, boucle, x0); lisse(Y, nu, n, 3, boucle, y0); lisse(W, nu, n, 4, boucle);
    const f = (u, v) => { const i = round(u * nu), j = round(v * n), c = j * (nu + 1) + i, a = mele(a0, a1, u), o = vague * sin(a * 9) * v; return [[centre[0] + sin(a) * sx * (X[c] + o), Y[c], centre[2] + cos(a) * (X[c] + o)], W[c]]; };
    f.dehors = (u) => { const a = mele(a0, a1, u); return [sin(a), 1, cos(a)]; }; return f;
  }
  const neuf = (nom, f) => { const F = new Forme(); f(F); R[nom] = F; };
  const carre = (n, m = 1) => (u, v) => [u * n % 1.0001, v * m];

  // ═════════ Tête ═════════
  /** Coque autour du crâne : du bord bas(az) au sommet. az : 0 devant, ±π derrière. */
  const calotte = (nu, nv, bas, marge, o = {}) => { const dir = (u, v) => { const az = (u - 0.5) * 2 * PI, e = mele(bas(az), PI / 2, v ** 0.9); return [sin(az) * cos(e), sin(e), cos(az) * cos(e)]; }; return tendu(tete, nu, nv, () => crane, dir, { marge, tours: 5, boucle: true, poids: () => seul('Head'), ...o }); };
  /** Angle (depuis le centre du crâne) d'une hauteur donnée, à cette distance. */
  const vers = (dy, r = 0.1) => atan2(dy * kTete, r);
  const bordCasque = (az) => { const a = abs(az); return courbe([[0, vers(0.036, 0.1)], [0.5, vers(0.034, 0.1)], [0.95, vers(0.012)], [1.35, vers(-0.012)], [2.1, vers(-0.05)], [PI, vers(-0.062)]], a); };
  /** Bande de métal posée sur la coque : suit f(u, v) le long d'une ligne, avec une largeur. */
  const cercle = (F, bas, haut, marge, image, groupe = 1, seg = 28) => { const f = tendu(tete, seg, 2, () => crane, (u, v) => { const az = (u - 0.5) * 2 * PI, e = bas(az) + (haut) * v; return [sin(az) * cos(e), sin(e), cos(az) * cos(e)]; }, { marge, tours: 6, boucle: true, poids: () => seul('Head') }); F.grille(seg, 2, f, { image, uv: carre(4), boucle: true, envers: 'bord', ep: 0.007, groupe }); };
  const arete = (F, n, plan, marge, largeur, image) => {   // une bande par-dessus le crâne : plan(t, k) → direction
    const f = tendu(tete, n, 2, () => crane, (u, v) => plan(u, (v - 0.5) * largeur), { marge, tours: 4, poids: () => seul('Head') }); F.grille(n, 2, f, { image, uv: (u, v) => [u, v], envers: 'bord', ep: 0.006, groupe: 2 });
  };
  neuf('casque', (F) => {
    F.grille(24, 7, calotte(24, 7, bordCasque, 0.012 * kTete, { plus: (u, v) => 0.004 * v }), { image: 'cuir', uv: (u, v) => [abs(u * 2 - 1), 0.06 + 0.88 * (1 - v)], boucle: true, envers: 'bord', ep: 0.012 });
    cercle(F, (a) => bordCasque(a) - 0.05, 0.24, 0.0175 * kTete, 'aplats:3');
    arete(F, 14, (t, k) => { const e = mele(0.45, PI - 0.1, t); return [k, sin(e), cos(e)]; }, 0.018, 0.2, 'aplats:3');
    // joues de cuir
    const f = tendu(tete, 5, 4, () => [0, yOeil - 0.03, 0.0], (u, v) => { const az = mele(0.98, 1.95, u) - 0.25 * v * (u - 0.5) * 2 - 0.12 * v; return [sin(az), mele(0.32, -0.72 + 0.3 * abs(u - 0.4), v), cos(az)]; }, { marge: 0.007, tours: 4, poids: () => seul('Head') });
    const J = new Forme(); J.grille(5, 4, f, { image: 'cuir', envers: 'bord', ep: 0.006, uv: (u, v) => [0.02 + u * 0.5, v] }); F.ajoute(J.miroir());
  });
  neuf('heaume', (F) => {
    const bas = (az) => { const a = abs(az); return courbe([[0, vers(0.04)], [0.6, vers(0.03)], [0.9, vers(-0.005)], [1.15, vers(-0.05)], [2.2, vers(-0.075)], [PI, vers(-0.085)]], a); };
    F.grille(28, 8, calotte(28, 8, bas, 0.0135 * kTete, { plus: (u, v) => 0.012 * v * v + 0.004 * max(0, cos((u - 0.5) * 2 * PI * 2)) * v }), { image: 'plaque', uv: (u, v) => [0.1 + 0.8 * abs(u * 2 - 1), 0.1 + 0.8 * (1 - v)], boucle: true, envers: 'bord', ep: 0.014 });
    cercle(F, (a) => bas(a) - 0.03, 0.2, 0.0185 * kTete, 'aplats:1', 1, 28);
    arete(F, 16, (t, k) => { const e = mele(0.4, PI + 0.35, t); return [k, sin(e), cos(e)]; }, 0.021, 0.13, 'aplats:1');
    // protège-nez
    const n = tendu(tete, 2, 5, (u, v) => [mele(-0.5, 0.5, u) * mele(0.026, 0.017, v), yOeil + mele(0.048, -0.037, v) * kTete, 0], () => [0, 0, 1], { marge: 0.009, tours: 0, poids: () => seul('Head'), plus: (u) => 0.006 * (1 - abs(u * 2 - 1)) });
    F.grille(2, 5, n, { image: 'aplats:1', envers: 'bord', ep: 0.006, retourne: true });
    // joues et couvre-nuque
    const f = tendu(tete, 6, 5, () => [0, yOeil - 0.03, 0.0], (u, v) => { const az = mele(0.66 + 0.1 * v, 1.75, u); return [sin(az), mele(0.42, -0.78 + 0.35 * u, v), cos(az)]; }, { marge: 0.01, tours: 5, poids: () => seul('Head') });
    const J = new Forme(); J.grille(6, 5, f, { image: 'plaque', envers: 'bord', ep: 0.008, uv: (u, v) => [u, v] }); F.ajoute(J.miroir());
    for (let k = 0; k < 2; k++) { const g = tendu(tete, 12, 2, () => [0, yOeil - 0.02 - 0.025 * k, -0.01], (u, v) => { const az = mele(1.85, 2 * PI - 1.85, u); return [sin(az), -0.5 - 0.17 * k - 0.32 * v, cos(az)]; }, { marge: 0.016 + 0.006 * k, tours: 4, poids: () => (k ? { Head: 0.6, neck_01: 0.4 } : seul('Head')), plus: (u, v) => 0.012 * v }); F.grille(12, 2, g, { image: 'plaque', uv: (u, v) => [u, 0.7 + 0.3 * v], envers: 'bord', ep: 0.006 }); }
  });
  // panache : des mèches rangées le long de l'arête du heaume
  neuf('cimier', (F) => {
    for (let i = 0; i < 13; i++) for (const k of [-1, 1]) {
      const t = i / 12, e = mele(0.75, PI + 0.25, t), d = [0, sin(e), cos(e)], o = tete.lance(crane, d), b = V.plus(crane, d, (o ? o.l : 0.12) + 0.024), L = 0.075 + 0.05 * sin(t * PI) + 0.02 * ((i * 7) % 3) / 2, arr = [0, -0.15 - 0.55 * t, -1];
      const C = [0, 0.33, 0.7, 1].map((s) => V.plus(V.plus(b, d, L * (s - 0.35 * s * s)), arr, L * 0.75 * s * s)); C.forEach((c, j) => (c[0] = k * (0.006 + 0.008 * sin(j))));
      F.tube(C, 4, { rayon: (s) => [0.011 * (1 - s * 0.85) + 0.001, 0.017 * (1 - s * 0.9) + 0.001], image: 'fourrure:2~', uv: (u, v) => [((i * 0.13 + u * 0.2) % 0.9), v], poids: seul('Head'), haut: [1, 0, 0], groupe: i });
    }
  });
  neuf('bonnet', (F) => {
    const bas = (az) => { const a = abs(az); return courbe([[0, vers(0.05)], [1.2, vers(0.012)], [PI, vers(-0.035)]], a); }, f = calotte(22, 7, bas, 0.012 * kTete, { plus: (u, v) => 0.05 * v ** 3 });
    F.grille(22, 7, Object.assign((u, v) => { const q = f(u, v); return [[q[0][0], q[0][1] - 0.012 * v * v, q[0][2] - 0.05 * v ** 2.5], q[1]]; }, { dehors: f.dehors }), { image: 'fourrure', uv: (u, v) => [(u * 3) % 1.001 * 0.98, 1 - v], boucle: true });
    const g = tendu(tete, 22, 3, () => crane, (u, v) => { const az = (u - 0.5) * 2 * PI, e = bas(az) - 0.09 + 0.34 * v; return [sin(az) * cos(e), sin(e), cos(az) * cos(e)]; }, { marge: 0.016, tours: 5, boucle: true, plus: (u, v) => 0.007 * sin(v * PI), poids: () => seul('Head') });
    F.grille(22, 3, g, { image: 'cuir', uv: (u, v) => [(u * 4) % 1.0001, 0.3 + 0.4 * v], boucle: true, envers: 'bord', ep: 0.01, groupe: 1 });
  });
  neuf('chapeau', (F) => {
    const c = V.plus(crane, [0, 0.05 * kTete, -0.012]), tilt = -0.13, place = (p) => { const y = p[1], z = p[2]; return V.plus(c, [p[0], y * cos(tilt) + z * sin(tilt), z * cos(tilt) - y * sin(tilt)]); }, k = kTete;
    const N = 26, prof = [[0.017, 0.27], [0.034, 0.24], [0.052, 0.185], [0.071, 0.125], [0.092, 0.065], [0.108, 0.014], [0.114, 0]].map(([r, y]) => [r * k, y * k]), penche = (p) => { const h = max(0, p[1] - 0.06) / 0.2; return place([p[0] + 0.012 * h * h, p[1] - 0.045 * h * h, p[2] - 0.085 * h ** 1.8]); };
    F.tour([[0, 0.275 * k], ...prof], N, { image: 'robe', uv: (u, v) => [u, 0.05 + 0.75 * v], poids: seul('Head'), place: penche });
    const bord = (r, a) => 0.018 * k * sin(a * 2 + 0.6) * r + 0.014 * k * sin(a * 3) * r - 0.034 * k * r * r + 0.03 * r;
    F.grille(N, 3, (u, v) => { const a = u * 2 * PI, r = mele(0.106, 0.205 + 0.012 * sin(a * 2 + 1), v) * k; return [place([sin(a) * r * 0.96, bord(v, a), cos(a) * r * 1.05]), seul('Head')]; }, { image: 'robe', uv: (u, v) => [u, 0.72 + 0.28 * v], boucle: true, envers: 'double', ep: -0.007 });
    F.grille(N, 1, (u, v) => { const a = u * 2 * PI, r = mele(0.1125, 0.105, v) * k + 0.004; return [place([sin(a) * r, mele(0.006, 0.036, v) * k, cos(a) * r]), seul('Head')]; }, { image: 'aplats:1', uv: carre(3), boucle: true, envers: 'bord', ep: 0.004, groupe: 3, retourne: false });
    const B = new Forme(); B.boite(0.034 * k, 0.034 * k, 0.008, { image: 'aplats:3', poids: seul('Head'), biseau: 0.003, place: (p) => place([p[0], p[1] + 0.021 * k, p[2] + 0.118 * k]) }); F.ajoute(B);
  });
  const ligneCouronne = (az) => vers(mele(0.046, 0.018, doux(abs(az), 0.3, 2.4)));
  neuf('couronne', (F) => {
    const f = tendu(tete, 30, 1, () => crane, (u, v) => { const az = (u - 0.5) * 2 * PI, e = ligneCouronne(az) - 0.05 + (0.14 + 0.13 * max(0, 1 - abs(az) / 0.4)) * v; return [sin(az) * cos(e), sin(e), cos(az) * cos(e)]; }, { marge: 0.015, tours: 5, boucle: true, poids: () => seul('Head') });
    F.grille(30, 1, f, { image: 'aplats:3', uv: carre(4), boucle: true, envers: 'bord', ep: 0.005 });
    const o = tete.lance(crane, [0, sin(0.44), cos(0.44)]), c = V.plus(crane, [0, sin(0.44), cos(0.44)], o.l + 0.022); F.gemme(0.0105, 0.019, { image: 'aplats:2', poids: seul('Head'), place: (p) => V.plus(c, [p[0], p[1], p[2] * 0.7]), groupe: 5 });
  });
  neuf('couronne/cristaux', (F) => {
    for (const [az, h, r, inc] of [[0.42, 0.05, 0.0085, 0.18], [0.78, 0.07, 0.01, 0.3], [1.15, 0.055, 0.009, 0.42], [1.5, 0.036, 0.0075, 0.5]]) for (const s of [-1, 1]) {
      const e = ligneCouronne(az) + 0.02, d = [s * sin(az) * cos(e), sin(e), cos(az) * cos(e)], o = tete.lance(crane, d), b = V.plus(crane, d, o.l + 0.016), axe = V.uni([d[0] * inc, 1, d[2] * inc - 0.25]), x = V.uni(V.croix(axe, [0, 0, 1])), z = V.croix(x, axe);
      F.tour([[0, h], [r * 0.8, h * 0.66], [r, 0], [0, -r]], 5, { image: 'aplats:2', poids: seul('Head'), place: (p) => V.plus(V.plus(V.plus(b, x, p[0]), axe, p[1]), z, p[2]), groupe: 6 });
    }
  });

  // ═════════ Cou ═════════
  const centreCou = [0, yCou - 0.005, homme ? -0.045 : -0.044], rCou = homme ? 0.078 : 0.066, radial = (u) => { const a = mele(-PI, PI, u); return [sin(a), 0, cos(a)]; };
  neuf('gorgerin', (F) => {
    const f = drape(tout, 26, 4, { rho: rCou + 0.012, longueur: () => 0.085, marge: 0.013, centre: centreCou, monte: 0.012 });
    F.grille(26, 4, f, { image: 'plaque', uv: (u, v) => [(u * 2) % 1.0001, 0.4 + 0.6 * v], boucle: true, envers: 'bord', ep: 0.008, retourne: true });
    F.grille(26, 2, Object.assign((u, v) => { const a = mele(-PI, PI, u), b = f(u, 0)[0], y = mele(b[1], yCou + 0.052 - 0.028 * max(0, cos(a)), v); return [[sin(a) * (rCou + 0.013 + 0.004 * v), y, centreCou[2] + cos(a) * (rCou + 0.014 + 0.004 * v) + 0.012 * v], { neck_01: 0.35 + 0.3 * v, spine_03: 0.65 - 0.3 * v }]; }, { dehors: radial }), { image: 'plaque', uv: (u, v) => [(u * 2) % 1.0001, 0.4 - 0.4 * v], boucle: true, envers: 'bord', ep: 0.006, groupe: 1 });
  });
  neuf('col', (F) => {
    F.grille(24, 3, Object.assign((u, v) => { const a = mele(-PI, PI, u), ouvre = max(0, cos(a)) ** 6, r = rCou + 0.012 + 0.018 * (1 - v) ** 2 + 0.006 * v, y = yCou + mele(-0.026 - 0.03 * max(0, cos(a)), 0.05 - 0.05 * ouvre, v); return [[sin(a) * r, y, centreCou[2] + cos(a) * r * 1.02 + 0.014 * v], { neck_01: 0.3 + 0.3 * v, spine_03: 0.7 - 0.3 * v }]; }, { dehors: radial }), { image: 'cuir', uv: (u, v) => [(u * 2) % 1.0001, 1 - v], boucle: true, envers: 'bord', ep: 0.008 });
    const B = new Forme(); B.boite(0.026, 0.03, 0.009, { image: 'aplats:3', poids: { neck_01: 0.3, spine_03: 0.7 }, biseau: 0.003, place: (p) => [p[0], p[1] + yCou - 0.028, p[2] + centreCou[2] + rCou + 0.03] }); F.ajoute(B);
  });
  /** Tour de cou en étoffe : un boudin froissé. */
  const boudin = (F, gros, image, dy = 0) => F.grille(28, 9, Object.assign((u, v) => { const a = mele(-PI, PI, u), b = v * 2 * PI, pli = 0.12 * sin(a * 5 + b) + 0.1 * sin(a * 3 - b * 2 + 1), r = gros * (1 + pli), R0 = rCou + gros * 0.72, y = yCou + 0.012 + dy - 0.034 * max(0, cos(a)) + 0.014 * max(0, -cos(a)); return [[sin(a) * (R0 + cos(b) * r * 0.85), y + sin(b) * r * 1.25, centreCou[2] + 0.006 + cos(a) * (R0 + cos(b) * r * 0.85)], { neck_01: 0.45, spine_03: 0.55 }]; }, { dehors: (u, v) => { const [x, , z] = radial(u), b = v * 2 * PI; return [x * cos(b), sin(b), z * cos(b)]; } }), { image, uv: (u, v) => [(u * 2) % 1.0001, abs(v * 2 - 1) * 0.6], boucle: true });
  neuf('foulard', (F) => {
    boudin(F, homme ? 0.031 : 0.027, 'robe', 0.008);
    // la pointe qui tombe sur la poitrine
    const f = tendu(tout, 6, 5, (u, v) => [mele(-0.075, 0.075, u) * (1 - v * 0.85), yCou - 0.035 - v * 0.135, 0], () => [0, 0, 1], { marge: 0.038, tours: 3, plus: (u) => 0.004 * sin(u * 9) });
    F.grille(6, 5, f, { image: 'robe', uv: (u, v) => [u, 0.4 + v * 0.6], envers: 'bord', ep: 0.006, retourne: true, groupe: 1 });
  });
  neuf('echarpe', (F) => {
    boudin(F, homme ? 0.035 : 0.03, 'fourrure', 0.026);
    for (const [x, L] of [[0.032, 0.36], [-0.03, 0.25]]) { const f = tendu(tout, 3, 9, (u, v) => [x + mele(-0.036, 0.036, u) + x * 0.5 * v, yCou - 0.045 - v * L, 0], () => [0, 0, 1], { marge: 0.036 + (x > 0 ? 0.007 : 0), tours: 5, plus: (u) => 0.005 * sin(u * PI) }); F.grille(3, 9, f, { image: 'robe', uv: (u, v) => [u * 0.3, 0.2 + 0.8 * v], envers: 'bord', ep: 0.008, retourne: true, groupe: 1 }); }
  });
  /** Touffes couchées en rangs : fourrure ou plumes. */
  const touffes = (F, f, nu, rangs, L, l, image, dehors = 0.35) => {
    for (let j = 0; j < rangs; j++) for (let i = 0; i < nu; i++) {
      const u = ((i + (j % 2) * 0.5) / nu) % 1, v = (j + 0.2) / (rangs + 0.3), [p, w] = f(u, v), q = f(u, min(1, v + 0.18))[0], c = V.uni([p[0], 0, p[2] - centreCou[2]]), bas = V.uni(V.plus(V.moins(q, p), [0, -1e-4, 0])), n = V.uni(V.plus(c, [0, 0.8, 0])), x = V.uni(V.croix(bas, n)), k = 0.85 + 0.3 * (((i * 37 + j * 17) % 10) / 10);
      const A = [0, 0.4, 0.78, 1].map((s) => V.plus(V.plus(p, bas, L * k * s), n, L * dehors * (s - 0.75 * s * s) + 0.004)), G = A.map((a, s) => [V.plus(a, x, -l * [0.7, 1, 0.62, 0][s] * k), V.plus(a, n, l * [0.35, 0.42, 0.24, 0][s]), V.plus(a, x, l * [0.7, 1, 0.62, 0][s] * k)]);
      const id = G.map((g, s) => (s < 3 ? g.map((a) => F.point(a, w)) : [F.point(g[1], w)])), s0 = (i * 0.37 + j * 0.2) % 0.7, T = (a, s) => (image.startsWith('plumes') ? [a / 2, s / 3] : [s0 + a * 0.15, s / 3]);
      const m = F.faces.length; for (let s = 0; s < 2; s++) for (let a = 0; a < 2; a++) F.quad(id[s][a], id[s + 1][a], id[s + 1][a + 1], id[s][a + 1], image, T(a, s), T(a, s + 1), T(a + 1, s + 1), T(a + 1, s), i + j * 50);
      for (let a = 0; a < 2; a++) F.tri(id[2][a], id[3][0], id[2][a + 1], image, T(a, 2), T(1, 3), T(a + 1, 2), i + j * 50); F.versDehors(m, n);
    }
  };
  neuf('fourrure', (F) => { const f = drape(tout, 26, 6, { rho: rCou + 0.012, longueur: (u) => 0.13 + 0.03 * cos((u - 0.5) * 2 * PI), marge: 0.03, centre: centreCou, monte: 0.01 }); boudin(F, homme ? 0.026 : 0.022, 'fourrure'); touffes(F, f, 20, 3, 0.085, 0.021, 'fourrure~', 0.5); });
  neuf('plumes', (F) => { const f = drape(tout, 26, 6, { rho: rCou + 0.012, longueur: (u) => 0.15 + 0.03 * cos((u - 0.5) * 2 * PI), marge: 0.018, centre: centreCou, monte: 0.01 }); boudin(F, homme ? 0.022 : 0.018, 'robe'); touffes(F, f, 18, 3, 0.095, 0.02, 'plumes~', 0.42); });
  neuf('amulette', (F) => {
    const bas = yCou - (homme ? 0.15 : 0.125), N = 12, C = [];
    for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, y = mele(bas + 0.022, yCou + 0.004, abs(t) ** 1.35), x = t * (rCou - 0.004), h = tout.lance([x, y, -0.02], V.uni([x * 0.35, 0, 1])); C.push(V.plus(h.p, [0, 0, 0.006])); }
    F.tube(C, 5, { rayon: () => 0.0036, image: 'aplats:2', poids: seul('spine_03'), haut: [0, 0, 1], bouts: false });
    const o = tout.lance([0, bas, 0], [0, 0, 1]).p, z = o[2] + 0.012, A = Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * PI; return [cos(a) * 0.0205, bas + sin(a) * 0.0205, z]; });
    F.tube(A, 6, { rayon: () => 0.0046, image: 'aplats:3', poids: seul('spine_03'), haut: [0, 0, 1], boucle: true, bouts: false, groupe: 1 }); F.gemme(0.0125, 0.0155, { image: 'aplats:1', poids: seul('spine_03'), place: (p) => [p[0], bas + p[1], z + p[2] * 0.6], groupe: 2 });
  });

  // ═════════ Épaules ═════════
  /** Lame d'épaule : arc par-dessus le bras, de l'avant vers l'arrière, entre deux distances. */
  const lame = (F, x0, x1, marge, poids, { a = 1.75, evase = 0.012, image = 'plaque', nu = 10, nv = 3, creux = 0.0, groupe = 0 }) => {
    const c = [0, yEpaule - 0.012, zBras], f = tendu(tout, nu, nv, (u, v) => [mele(x0, x1, v) + creux * (abs(u * 2 - 1) ** 2), c[1], c[2]], (u) => { const q = mele(-a, a, u); return [0, cos(q), sin(q)]; }, { marge, tours: 5, plus: (u, v) => evase * v * v, poids: () => poids });
    F.grille(nu, nv, f, { image, uv: (u, v) => [u, v], envers: 'bord', ep: 0.007, groupe });
  };
  neuf('spalieres', (F) => {
    lame(F, xEpaule + 0.075, xEpaule + 0.15, 0.012, { upperarm_l: 1 }, { a: 1.35, evase: 0.01, groupe: 1 });
    lame(F, xEpaule + 0.028, xEpaule + 0.1, 0.021, { upperarm_l: 0.86, clavicle_l: 0.14 }, { a: 1.5, evase: 0.014, groupe: 2 });
    lame(F, xEpaule - 0.052, xEpaule + 0.058, 0.032, { upperarm_l: 0.6, clavicle_l: 0.4 }, { a: 1.62, evase: 0.018, nv: 4, nu: 12, groupe: 3 });
    // le rebord qui protège le cou : il prolonge la grande lame, un peu relevé
    const c = [0, yEpaule - 0.012, zBras], g = tendu(tout, 10, 1, () => [xEpaule - 0.05, c[1], c[2]], (u) => { const q = mele(-1.05, 1.05, u); return [0, cos(q), sin(q)]; }, { marge: 0.03, tours: 5, poids: () => ({ upperarm_l: 0.5, clavicle_l: 0.5 }) });
    F.grille(10, 1, Object.assign((u, v) => { const [p, w] = g(u, 0), k = 1 - (u * 2 - 1) ** 2; return [[p[0] - 0.012 * v, p[1] + 0.02 * k * v + 0.003, p[2]], w]; }, { dehors: () => [-1, 0.3, 0] }), { image: 'aplats:1', uv: (u, v) => [u, v], envers: 'double', ep: 0.006, groupe: 4 });
    F.miroir();
  });
  neuf('mantelet', (F) => { const f = drape(tout, 34, 7, { rho: rCou + 0.012, longueur: (u) => { const a = abs(u - 0.5) * 2; return 0.225 + 0.055 * sin(a * PI) ** 2; }, marge: 0.026, centre: centreCou, vague: 0.0035, sx: 1.12, ouvre: 0.3 });
    F.grille(34, 7, f, { image: 'robe', uv: (u, v) => [(u * 2) % 1.0001, 0.3 + 0.7 * v], boucle: true, envers: 'bord', ep: 0.008, retourne: true });
    // l'encolure rentre jusqu'au cou : jamais de vide dessous
    F.grille(34, 1, Object.assign((u, v) => { const a = mele(-PI, PI, u), [p, w] = f(u, 0), r = rCou - 0.024; return v ? [p, w] : [[sin(a) * r, p[1] + 0.004, centreCou[2] + 0.006 + cos(a) * r], w]; }, { dehors: () => [0, 1, 0] }), { image: 'robe:0', uv: (u, v) => [(u * 2) % 1.0001, 0.1 + 0.2 * v], boucle: true });
  });
  neuf('epaules/cristaux', (F) => {
    for (const [dx, a, h, r, inc] of [[-0.02, -0.35, 0.115, 0.017, -0.3], [0.012, 0.25, 0.15, 0.02, 0.05], [0.045, -0.15, 0.1, 0.016, 0.35], [0.03, 0.75, 0.08, 0.013, 0.2], [-0.012, -0.95, 0.075, 0.012, 0.0]]) {
      const d = [0, cos(a), sin(a)], o = bras.lance([xEpaule + dx, yEpaule - 0.012, zBras], d), b = V.plus([xEpaule + dx, yEpaule - 0.012, zBras], d, (o ? o.l : 0.07) + 0.03), axe = V.uni([inc, d[1], d[2] * 0.7]), x = V.uni(V.croix(axe, [0, 0, 1])), z = V.croix(x, axe);
      F.tour([[0, h], [r * 0.75, h * 0.7], [r, h * 0.1], [r * 0.7, -0.02]], 5, { image: 'aplats:2', poids: { upperarm_l: 0.6, clavicle_l: 0.4 }, place: (p) => V.plus(V.plus(V.plus(b, x, p[0]), axe, p[1]), z, p[2]), groupe: 6 });
    }
    F.miroir();
  });

  // ═════════ Torse ═════════
  const yBas = yHanche + (homme ? 0.1 : 0.115), zTronc = (y) => courbe([[1.0, -0.03], [1.2, -0.01], [1.35, -0.02], [1.5, -0.045]], y);
  const poitrine = (F, signe, o = {}) => {
    const A = 1.62, haut = (a) => mele(signe > 0 ? yCou - (homme ? 0.062 : 0.068) : yCou - 0.02, yEpaule - 0.085, doux(a, 0.75, 1.5)), bas = (a) => yBas - (signe > 0 ? 0.028 * max(0, 1 - a * 1.4) : 0);
    const f = tendu(buste, 14, 10, (u, v) => { const a = abs(u * 2 - 1) * A, y = mele(haut(a), bas(a), v); return [0, y, zTronc(y)]; }, (u) => { const a = (u * 2 - 1) * A; return [sin(a), 0, cos(a) * signe]; }, { marge: 0.011 + (signe < 0 ? 0 : 0.0015), tours: 7, raide: 1, plus: (u, v) => { const a = (u * 2 - 1) * A; return (signe > 0 ? 0.013 * Math.exp(-((a / 0.3) ** 2)) * sin(PI * min(1, v * 0.8 + 0.1)) : 0.004 * Math.exp(-((a / 0.2) ** 2))) + 0.012 * doux(v, 0.86, 1); } });
    F.grille(14, 10, f, { image: 'plaque', envers: 'bord', ep: 0.012, retourne: signe > 0, groupe: signe, ...o });
  };
  neuf('cuirasse', (F) => {
    poitrine(F, 1); poitrine(F, -1);
    // bretelles et sangles des côtés
    for (const k of [-1, 1]) {
      const C = Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = k * mele(homme ? 0.112 : 0.098, 0.09, t), z = mele(homme ? 0.075 : 0.07, -0.125, t), h = dessus(tout, x, z); return [x, (h ? h.p[1] : yCou) + 0.012, z]; });
      for (let i = 1; i < 9; i++) C[i][1] = max(C[i][1], i < 5 ? C[i - 1][1] : 0);
      F.tube(C, 4, { rayon: () => [0.019, 0.0045], image: 'aplats:2', poids: (t) => ({ spine_03: 0.7, [k > 0 ? 'clavicle_l' : 'clavicle_r']: 0.3 + 0 * t }), haut: [0, 1, 0], groupe: 3 });
      const o = C[0]; F.boite(0.045, 0.026, 0.01, { image: 'aplats:1', poids: seul('spine_03'), biseau: 0.003, place: (p) => [o[0] + p[0], o[1] - 0.012 + p[1], o[2] + 0.012 + p[2]], groupe: 4 });
    }
  });
  neuf('manches/larges', (F) => {
    const c = (x) => [x, yEpaule, courbe([[xCoude, zBras - 0.005], [xMain, zBras + 0.002]], x)], x0 = xCoude - 0.075, x1 = xMain + 0.012;
    F.grille(18, 6, (u, v) => { const x = mele(x0, x1, v), a = u * 2 * PI, o = c(x), h = bras.lance(o, [0, cos(a), sin(a)]), e = doux(v, 0.15, 1), r = max(h ? h.l + 0.008 : 0, mele(homme ? 0.066 : 0.053, 0.082, e)) + 0.004 * sin(a * 5) * e, bas = max(0, -cos(a)) * 0.135 * e ** 1.5; return [[x - 0.0 * bas, o[1] + cos(a) * r * (1 - 0.35 * e) - bas, o[2] + sin(a) * r * 0.85], x < xCoude ? { upperarm_l: 1 - doux(x, x0 + 0.02, xCoude), lowerarm_l: doux(x, x0 + 0.02, xCoude) } : seul('lowerarm_l')]; }, { image: 'robe', uv: (u, v) => [u, 0.1 + 0.9 * v], boucle: true, envers: 'double', ep: 0.006 });
    F.miroir();
  });
  neuf('jupe', (F) => {
    const y0 = yHanche + 0.045, y1 = 0.13, nu = 26, nv = 9, c = [0, 0, -0.035], a0 = 0.2;
    const f = tendu(surf('jambes/paysan', 'jambes/rodeur', 'torse/paysan', 'torse/rodeur'), nu, 2, (u, v) => [0, y0 - v * 0.1, c[2]], (u) => { const a = mele(a0, 2 * PI - a0, u); return [sin(a), 0, cos(a)]; }, { marge: 0.013, tours: 6 });
    const etoffe = (dedans) => (u, v) => {
      const a = mele(a0, 2 * PI - a0, u), y = mele(y0, y1, v), t = f(u, min(1, (y0 - y) / 0.1 > 1 ? 1 : round((y0 - y) / 0.1 * 2) / 2))[0], r = hypot(t[0], t[2] - c[2]) + max(0, y0 - 0.1 - y) * (0.17 + 0.05 * abs(cos(a))), w = r + 0.011 * sin(a * 9) * doux(v, 0.15, 0.8) - dedans, x = sin(a) * w, z = c[2] + cos(a) * w;
      // sous le genou elle pend : c'est le mouvement du genou qu'elle suit, pas celui du pied. Le reste (jambe qui pousse le tissu) se fait à l'affichage, voir humains/tissus.js
      const g = doux(x, -0.085, 0.085), b = 0.9 * doux(y0 - y, 0.04, 0.24) * min(1, (yHanche - yGenou) / max(0.01, yHanche - y));
      return [[x, y, z], { pelvis: 1 - b, thigh_l: b * g, thigh_r: b * (1 - g) }];
    }, bout = 3 / nv, image = 'robe';
    // l'endroit, puis la doublure (à partir des hanches) sur les mêmes points : elle ne peut pas passer au travers
    F.grille(nu, nv, etoffe(0), { image, uv: (u, v) => [u * 0.98, v], envers: 'bord', ep: 0.007, retourne: true });
    F.grille(nu, nv - 3, (u, v) => etoffe(0.007)(u, mele(bout, 1, v)), { image, uv: (u, v) => [u * 0.98, mele(bout, 1, v)], groupe: 7 });
  });
  neuf('tabard', (F) => {
    for (const s of [1, -1]) {
      const L = s > 0 ? 0.44 : 0.4, f = tendu(surf('jambes/paysan', 'jambes/rodeur', 'torse/paysan', 'torse/rodeur'), 6, 8, (u, v) => [mele(-1, 1, u) * (homme ? 0.088 : 0.08), yBas + 0.012 - v * L, -0.03], () => [0, 0, s], { marge: 0.012, tours: 7, poids: (u, v) => { const g = doux(mele(-1, 1, u), -0.8, 0.8), b = doux(v, 0.2, 0.75) * 0.62; return { pelvis: 1 - b, thigh_l: b * g, thigh_r: b * (1 - g) }; } });
      const z = []; for (let i = 0; i <= 6; i++) { let m = -9; for (let j = 0; j <= 8; j++) { const q = f(i / 6, j / 8)[0]; m = max(m, q[2] * s); if (j > 2) m = max(m, 0); z[j * 7 + i] = j < 2 ? q[2] * s : max(m - 0.004 * (j - 2), q[2] * s); } }
      F.grille(6, 8, (u, v) => { const q = f(u, v), i = round(u * 6), j = round(v * 8), pointe = j === 8 ? 0.045 * (1 - abs(u * 2 - 1)) : 0; return [[q[0][0], q[0][1] - pointe, s * (z[j * 7 + i] + 0.004 * sin(u * 7) * v)], q[1]]; }, { image: 'cape', uv: (u, v) => [mele(0.16, 0.84, s > 0 ? u : 1 - u) * (v > 0.92 ? 1 : 1), 0.18 + 0.5 * v], envers: 'double', ep: s * -0.007 * -1, retourne: s > 0, groupe: s });
    }
  });

  // ═════════ Mains ═════════
  neuf('gantelets', (F) => {
    const c = (x) => [x, yEpaule - 0.008, zBras + 0.004], f = tendu(brassard, 16, 4, (u, v) => c(mele(xMain - 0.03, xCoude + 0.055, v)), (u) => { const a = (u - 0.5) * 2 * PI; return [0, cos(a), sin(a)]; }, { marge: 0.009, tours: 4, boucle: true, plus: (u, v) => 0.022 * doux(v, 0.5, 1), poids: (u, v) => (v < 0.2 ? { lowerarm_l: 0.7, hand_l: 0.3 } : seul('lowerarm_l')) });
    F.grille(16, 4, f, { image: 'plaque', uv: (u, v) => [abs(u * 2 - 1), v], boucle: true, envers: 'bord', ep: 0.007, retourne: true });
    // plaque du dos de la main, en deux lames
    const zM = P('middle_01_l')[2], xM = P('middle_01_l')[0];
    for (const [x0, x1, m, g] of [[xMain - 0.022, mele(xMain, xM, 0.62), 0.007, 2], [mele(xMain, xM, 0.5), xM + 0.012, 0.0045, 1]]) {
      const q = tendu(main, 6, 3, (u, v) => [mele(x0, x1, v), yEpaule - 0.03, zM + mele(-1, 1, u) * mele(0.036, 0.046, v) * (homme ? 1 : 0.86) - 0.004], (u) => [0, 1, (u * 2 - 1) * 0.25], { marge: m, tours: 3, poids: () => seul('hand_l') }); F.grille(6, 3, q, { image: g === 2 ? 'plaque' : 'aplats:1', envers: 'bord', ep: 0.005, retourne: true, groupe: g });
    }
    F.miroir();
  });

  // ═════════ Taille ═════════
  const yTaille = yHanche + (homme ? 0.115 : 0.135), tronc = surf('torse/paysan', 'torse/rodeur', 'ceinture/haute', 'ceinture/basse'), autour = (F, y, h, marge, image, o = {}) => { const f = tendu(tronc, 30, 2, (u, v) => [0, y + mele(h / 2, -h / 2, v), -0.012], (u) => { const a = (u - 0.5) * 2 * PI; return [sin(a), 0, cos(a)]; }, { marge, tours: 7, boucle: true, plus: (u, v) => 0.003 * sin(v * PI) }); F.grille(30, 2, f, { image, uv: o.uv || carre(5), boucle: true, envers: 'bord', ep: 0.007, retourne: true, ...o }); return f; };
  neuf('ceinture/corde', (F) => {
    const f = tendu(tronc, 36, 1, (u, v) => [0, yTaille - 0.01 * v, -0.012], (u) => { const a = (u - 0.5) * 2 * PI; return [sin(a), 0, cos(a)]; }, { marge: 0.008, tours: 7, boucle: true });
    for (const d of [0.009, -0.009]) { const C = Array.from({ length: 37 }, (_, i) => V.plus(f(i / 36, 0)[0], [0, d + 0.002 * sin(i), 0.0])); F.tube(C, 6, { rayon: (t) => 0.0085 * (1 + 0.12 * sin(t * 36 * PI)), image: 'fourrure', uv: (u, v) => [(v * 12) % 0.98, u * 0.5], poids: (t, i) => f((i ?? 0) / 36, 0)[1], haut: [0, 1, 0], boucle: true, bouts: false }); }
    const o = f(0.5, 0)[0]; F.tour([[0, 0.02], [0.016, 0.012], [0.019, 0], [0.014, -0.014], [0, -0.02]], 8, { image: 'fourrure', poids: seul('pelvis'), place: (p) => [o[0] + p[0], o[1] + p[1], o[2] + 0.004 + p[2] * 0.6], groupe: 2 });
    for (const [x, L] of [[0.014, 0.17], [-0.012, 0.12]]) F.tube([0, 0.35, 0.7, 1].map((t) => [o[0] + x * (1 + t), o[1] - 0.008 - L * t, o[2] + 0.004 + 0.01 * t]), 6, { rayon: (t) => 0.0078 + 0.004 * doux(t, 0.75, 1), image: 'fourrure', uv: (u, v) => [u * 0.4, v], poids: (t) => ({ pelvis: 1 - 0.35 * t, thigh_l: x > 0 ? 0.35 * t : 0, thigh_r: x > 0 ? 0 : 0.35 * t }), haut: [0, 0, 1], groupe: 3 });
  });
  neuf('ceinture/large', (F) => {
    const f = autour(F, yTaille, 0.062, 0.012, 'cuir', { uv: (u, v) => [(u * 3) % 1.0001, 0.02 + 0.3 * v] });
    const o = f(0.5, 0.5)[0]; F.tour([[0, 0.013], [0.022, 0.011], [0.03, 0.004], [0.036, 0.004], [0.038, -0.004]], 14, { image: 'aplats:3', poids: seul('pelvis'), place: (p) => [o[0] + p[0], o[1] - p[2], o[2] + 0.004 + p[1]], groupe: 5 });
    F.gemme(0.0135, 0.0135, { image: 'aplats:1', poids: seul('pelvis'), place: (p) => [o[0] + p[0], o[1] - p[2], o[2] + 0.015 + p[1] * 0.6], groupe: 6 });
    for (let k = 1; k < 5; k++) for (const s of [-1, 1]) { const u = 0.5 + s * k * 0.075, [q, w] = f(round(u * 30) / 30, 0.5), n = V.uni([q[0], 0, q[2] + 0.012]); F.tour([[0, 0.006], [0.006, 0.004], [0.008, -0.002]], 6, { image: 'aplats:3', poids: w, place: (p) => V.plus(V.plus(q, [-n[2] * p[0], p[2], n[0] * p[0]]), n, p[1] + 0.001), groupe: 7 }); }
  });
  /** Une sacoche posée sur la hanche, tournée vers l'extérieur. */
  const poche = (F, angle, l, h, p, dy, cotePlat = 'cuir') => {
    const d = [sin(angle), 0, cos(angle)], o = tronc.lance([0, yTaille + dy, -0.012], d), c = V.plus(o.p, d, p / 2 + 0.012), x = [cos(angle), 0, -sin(angle)], w = { pelvis: 0.8, [sin(angle) > 0 ? 'thigh_l' : 'thigh_r']: 0.2 }, place = (q) => V.plus(V.plus(V.plus(c, x, q[0]), [0, 1, 0], q[1]), d, q[2]);
    F.boite(l, h, p, { image: cotePlat, poids: w, biseau: 0.007, place, bombe: 0.003, groupe: 10 }); F.boite(l * 1.06, h * 0.46, p + 0.008, { image: 'aplats:1', poids: w, biseau: 0.005, place: (q) => place([q[0], q[1] + h * 0.3, q[2]]), groupe: 12 });
    F.boite(0.014, 0.018, p + 0.018, { image: 'aplats:3', poids: w, biseau: 0.003, place: (q) => place([q[0], q[1] + h * 0.08, q[2]]), groupe: 14 });
  };
  neuf('sacoches', (F) => { poche(F, 1.15, 0.078, 0.082, 0.036, -0.055); poche(F, -1.35, 0.092, 0.094, 0.042, -0.062); poche(F, -2.2, 0.06, 0.07, 0.032, -0.05); });
  neuf('grimoire', (F) => {
    const a = 1.28, d = [sin(a), 0, cos(a)], o = tronc.lance([0, yTaille - 0.07, -0.012], d), c = V.plus(o.p, d, 0.036), x = [cos(a), 0, -sin(a)], w = { pelvis: 0.72, thigh_l: 0.28 }, t = -0.14, place = (q) => { const X = q[0] * cos(t) - q[1] * sin(t), Y = q[0] * sin(t) + q[1] * cos(t); return V.plus(V.plus(V.plus(c, x, X), [0, 1, 0], Y - 0.02), d, q[2]); };
    F.boite(0.108, 0.142, 0.03, { image: 'fourrure:2', uv: (q) => [0.1 + q[0], 0.5 + q[1]], poids: w, place, groupe: 1 }); for (const s of [-1, 1]) F.boite(0.12, 0.154, 0.007, { image: 'cuir', poids: w, biseau: 0.003, place: (q) => place([q[0], q[1], q[2] + s * 0.0175]), groupe: 2 + s });
    F.boite(0.009, 0.154, 0.042, { image: 'aplats:0', poids: w, biseau: 0.002, place: (q) => place([q[0] - 0.058, q[1], q[2]]), groupe: 5 }); F.gemme(0.017, 0.022, { image: 'aplats:1', poids: w, place: (q) => place([q[0], q[1], q[2] * 0.4 + 0.022]), groupe: 6 });
    for (const [m, n] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) F.boite(0.022, 0.022, 0.046, { image: 'aplats:3', poids: w, biseau: 0.003, place: (q) => place([q[0] + m * 0.05, q[1] + n * 0.067, q[2]]), groupe: 7 });
    F.tube([[-0.02, 0.075, 0], [-0.028, 0.11, -0.012]].map(place), 4, { rayon: () => [0.011, 0.003], image: 'aplats:2', poids: w, haut: d }); F.tube([[0.03, 0.075, 0], [0.036, 0.11, -0.012]].map(place), 4, { rayon: () => [0.011, 0.003], image: 'aplats:2', poids: w, haut: d });
  });

  // ═════════ Jambes et pieds ═════════
  neuf('cuissots', (F) => {
    const c = (y) => [xJambe + courbe([[yGenou, 0.004], [yHanche, homme ? 0.012 : 0]], y), y, courbe([[yGenou, -0.035], [yHanche, -0.035]], y)], pl = (y0, y1, m, A, poids, image, ev, g, nv = 4) => { const f = tendu(jambe, 10, nv, (u, v) => c(mele(y0, y1, v)), (u) => { const a = mele(-A, A, u) + 0.12; return [sin(a), 0, cos(a)]; }, { marge: m, tours: 5, plus: (u, v) => ev * v * v, poids: () => poids }); F.grille(10, nv, f, { image, envers: 'bord', ep: 0.006, retourne: true, groupe: g }); };
    pl(yHanche - 0.1, yGenou + 0.075, 0.009, 1.5, seul('thigh_l'), 'plaque', 0.006, 1, 5);
    pl(yGenou + 0.095, yGenou + 0.045, 0.017, 1.3, { thigh_l: 0.85, calf_l: 0.15 }, 'aplats:1', 0.004, 2, 1);
    const f = tendu(botte, 8, 5, () => [xJambe + 0.004, yGenou, -0.03], (u, v) => { const a = mele(-1.15, 1.15, u), e = mele(0.75, -0.75, v); return [sin(a) * cos(e), sin(e), cos(a) * cos(e)]; }, { marge: 0.012, tours: 5, plus: (u, v) => 0.014 * sin(v * PI) * sin(u * PI), poids: () => ({ thigh_l: 0.45, calf_l: 0.55 }) });
    F.grille(8, 5, f, { image: 'plaque', envers: 'bord', ep: 0.008, retourne: true, groupe: 3 }); F.miroir();
  });
  neuf('revers', (F) => {
    const y = homme ? 0.385 : 0.39, f = tendu(botte, 16, 4, (u, v) => [xJambe + 0.002, y + 0.04 - v * 0.085 - (v > 0.9 ? 0.018 * (round(u * 16) % 2) : 0), -0.055], (u) => { const a = (u - 0.5) * 2 * PI; return [sin(a), 0, cos(a)]; }, { marge: 0.011, tours: 4, boucle: true, plus: (u, v) => 0.021 * sin(min(1, v * 1.15) * PI) + 0.005 * (round(u * 16 + v * 4) % 2), poids: () => seul('calf_l') });
    F.grille(16, 4, f, { image: 'fourrure:3', uv: (u, v) => [(u * 3) % 1.0001, v], boucle: true, envers: 'bord', ep: 0.014 });
    F.miroir();
  });

  // ═════════ Dos ═════════
  // La cape : une seule forme de repos pour toutes les longueurs. u : −1 (droite) à 1 (gauche), y : hauteur. Elle est tenue par 3 × 4 os.
  const yHaut = yEpaule + 0.035, rangs = [0.27, 0.55, 0.83, 1.12].map((d) => yHaut - d), armure = new Surface(['cuirasse', 'gorgerin', 'spalieres'].map((n) => R[n].surface()), nomOs, (q) => q.every((p) => abs(p[0]) < 0.2)), arriere = lisse(Array.from({ length: 21 * 11 }, (_, c) => { const u = (c % 11) / 5 - 1, y = yHaut - floor20(c) * 0.06, o = [u * 0.15, y, 0], t = [tout, jambes, armure].map((s) => s.lance(o, [0, 0, -1])).filter(Boolean); return t.length ? max(...t.map((q) => -q.p[2])) : 0; }), 10, 20, 4);
  function floor20(c) { return Math.floor(c / 11); }
  for (let c = 11; c < arriere.length; c++) arriere[c] = max(arriere[c], arriere[c - 11] + 0.004);   // jamais vers l'avant en descendant
  const fond = (u, y) => { const j = min(19.99, max(0, (yHaut - y) / 0.06)), i = min(9.99, max(0, (u + 1) * 5)), a = Math.floor(i), b = Math.floor(j), q = (m, n) => arriere[n * 11 + m]; return mele(mele(q(a, b), q(a + 1, b), i - a), mele(q(a, b + 1), q(a + 1, b + 1), i - a), j - b); };
  const pointCape = (u, y, pli = 1) => { const d = max(0, yHaut - y), l = (0.122 + 0.045 * doux(d, 0, 0.24) + 0.1 * doux(d, 0.1, 1.15)) * (homme ? 1 : 0.94), x = u * l, bord = u * u; return [x, y, -fond(u * 0.9, y) - 0.03 - 0.05 * d + bord * (0.035 + 0.05 * doux(d, 0, 0.35)) + pli * 0.014 * doux(d, 0.08, 0.7) * sin(u * 8.2 + 0.5)]; };
  const osCape = (i, j) => (j < 0 ? 'spine_03' : `cape${i}${j + 1}`), poidsCape = (u, y) => { const a = min(1.999, max(0, 1 - u)), i = Math.floor(a), fa = a - i; let j = -1; while (j < 3 && y <= rangs[j + 1]) j++; const h = j < 0 ? yHaut : rangs[j], b = j < 3 ? rangs[j + 1] : rangs[3] - 1, fb = j < 3 ? min(1, max(0, (h - y) / (h - b))) : 0, w = {}; for (const [m, wm] of [[i, 1 - fa], [i + 1, fa]]) for (const [n, wn] of [[j, 1 - fb], [min(3, j + 1), fb]]) if (wm * wn > 0) w[osCape(m, n)] = (w[osCape(m, n)] || 0) + wm * wn; return w; };
  R.osCape = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) R.osCape.push([`cape${i}${j + 1}`, pointCape(1 - i, rangs[j], 0)]);
  const cape = (F, L, ourlet, nu = 16, nv = 13, uv = (s, v) => [s, v]) => {
    // le haut glisse par-dessus les épaules jusqu'au cou, puis tout tombe
    F.grille(nu, nv, (s, v) => {
      const u = 1 - s * 2, l = L + ourlet(s), d = v * (l + 0.12);
      if (d < 0.12) {   // l'encolure passe derrière le col de la tenue, puis glisse sur les épaules
        const t = d / 0.12, a = PI - u * 1.35, r = rCou + 0.034, n = [sin(a) * r, yCou + 0.012 + 0.012 * (1 - u * u), centreCou[2] + cos(a) * r], b = pointCape(u, yHaut - 0.012), x = mele(n[0], b[0], t), z = mele(n[2], b[2], t), h = tout.lance([x, 1.0, z], [0, 1, 0]), h2 = armure.lance([x, 1.0, z], [0, 1, 0]); if (h && h2 && h2.p[1] > h.p[1]) h.p = h2.p;
        return [[x, max(mele(n[1], b[1], t), h ? min(h.p[1], n[1]) + 0.012 * (1 - t) + 0.016 * t : 0), z], melePoids(h ? h.poids : seul('spine_03'), seul('spine_03'), 0.4 + 0.6 * t)];
      }
      const y = yHaut - 0.012 - (d - 0.12); return [pointCape(u, y), poidsCape(u, y)];
    }, { image: 'cape', uv, envers: 'double', ep: 0.008 });
    // le col roulé et l'agrafe, devant
    F.grille(22, 6, Object.assign((s, v) => { const a = mele(-2.62, 2.62, s) + PI, b = v * 2 * PI, r = 0.0165 * (0.7 + 0.45 * cos((s - 0.5) * PI)); const R0 = rCou + 0.02, av = max(0, -cos(a - PI)) * 0; void av; const y = yCou + 0.018 - 0.055 * max(0, cos(a)); return [[sin(a) * (R0 + cos(b) * r), y + sin(b) * r, centreCou[2] + cos(a) * (R0 + cos(b) * r) + 0.004], { spine_03: 0.75, neck_01: 0.25 }]; }, { dehors: (s, v) => { const a = mele(-2.62, 2.62, s) + PI, b = v * 2 * PI; return [sin(a) * cos(b), sin(b), cos(a) * cos(b)]; } }), { image: 'aplats:0', uv: carre(3), groupe: 2 });
    for (const k of [-1, 1]) { const x = k * (rCou + 0.02) * 0.52, y = yCou - 0.052, h = tout.lance([x, y, -0.02], [0, 0, 1]), z = max(h ? h.p[2] : 0, centreCou[2] + rCou * 0.8) + 0.007; F.tour([[0, 0.009], [0.011, 0.007], [0.0165, 0.001], [0.0165, -0.006]], 10, { image: 'aplats:2', poids: seul('spine_03'), place: (p) => [x + p[0], y - p[2], z + p[1]], groupe: 3 }); }
    const y = yCou - 0.056, C = Array.from({ length: 7 }, (_, i) => { const x = mele(-1, 1, i / 6) * (rCou + 0.02) * 0.5, h = tout.lance([x, y - 0.012 * (1 - (i / 3 - 1) ** 2), -0.02], [0, 0, 1]); return [x, y - 0.012 * (1 - (i / 3 - 1) ** 2), (h ? h.p[2] : 0.05) + 0.007]; }); F.tube(C, 5, { rayon: () => 0.0042, image: 'aplats:2', poids: seul('spine_03'), haut: [0, 1, 0], bouts: false, groupe: 4 });
  };
  neuf('cape/courte', (F) => cape(F, 0.6, (s) => 0.05 * sin(s * PI), 14, 9));
  neuf('cape/longue', (F) => cape(F, yHaut - 0.2, () => 0, 16, 14));
  neuf('cape/dechiree', (F) => cape(F, yHaut - 0.33, (s) => { const k = round(s * 18); return 0.09 * ((k * 7 % 5) / 4) - 0.12 * (k % 3 === 1) + 0.05 * (k % 4 === 2) + 0.08 * sin(s * PI); }, 18, 11, (s, v) => [s, min(0.92, v * 0.92)]));

  // ═════════ Carquois ═════════
  neuf('carquois', (F) => {
    const haut = [-0.115, yEpaule + 0.045, -(fond(-0.6, yEpaule - 0.05)) - 0.062], bas = [0.1, yEpaule - 0.36, -(fond(0.5, yEpaule - 0.34)) - 0.06], axe = V.uni(V.moins(haut, bas)), x = V.uni(V.croix(axe, [0, 0, 1])), z = V.croix(x, axe), L = V.long(V.moins(haut, bas)), w = seul('spine_03'), pl = (p) => V.plus(V.plus(V.plus(bas, x, p[0]), axe, p[1]), z, p[2]);
    F.tour([[0, 0.02], [0.034, 0.03], [0.046, L - 0.015], [0.046, L], [0.038, L], [0.03, L * 0.3]].reverse(), 12, { image: 'cuir', uv: (u, v) => [abs(u * 2 - 1), v], poids: w, place: pl, sz: 0.72 });
    for (const [h, r] of [[L - 0.022, 0.0485], [L * 0.45, 0.0425], [0.035, 0.0385]]) F.tour([[r - 0.004, h + 0.012], [r, h + 0.01], [r, h - 0.01], [r - 0.004, h - 0.012]], 12, { image: 'aplats:3', poids: w, place: pl, sz: 0.75, groupe: 2 });
    // les flèches qui dépassent
    for (const [a, b, h, t] of [[-0.018, 0.004, 0.1, 0.2], [0.006, 0.012, 0.125, 1.2], [0.022, -0.004, 0.095, 2.1], [-0.004, -0.014, 0.112, 0.7]]) {
      F.tube([[a, L - 0.06, b], [a * 1.5, L + h, b * 1.4]].map(pl), 4, { rayon: () => 0.0032, image: 'bois:1', poids: w, groupe: 3 });
      for (let k = 0; k < 3; k++) { const q = t + k * 2.094, c = cos(q), s = sin(q), id = [[0, 0.004], [0.017, 0.018], [0.017, 0.05], [0, 0.062]].map(([r, y]) => F.point(pl([a * 1.5 + c * r, L + h - 0.066 + y, b * 1.4 + s * r]), w)), T = [[0.5, 1], [1, 0.8], [1, 0.2], [0.5, 0]]; F.quad(...id, 'plumes:1', ...T, 4 + k); F.quad(...id.slice().reverse(), 'plumes:1', ...T.slice().reverse(), 9 + k); }
    }
    // la sangle en travers du torse
    const N = 16, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = mele(-2.75, 2.35, t), y = courbe([[0, yEpaule + 0.015], [0.18, yCou - 0.005], [0.3, yCou - 0.04], [0.62, yEpaule - 0.21], [1, yEpaule - 0.33]], t); return tout.lance([0, y, -0.03], [sin(a), 0, cos(a)]); }), C = pts.map((h) => V.plus(h.p, V.uni([h.p[0], 0, h.p[2] + 0.03]), 0.007)); C[0] = pl([0, L - 0.03, 0]); C[N] = pl([0, L * 0.12, 0]);
    F.tube(C, 4, { rayon: () => [0.0035, 0.0135], image: 'aplats:2', poids: (t, i) => (pts[i ?? 0] ? pts[i ?? 0].poids : w), haut: [0, 1, 0], groupe: 20 });
  });
  return R;
}
