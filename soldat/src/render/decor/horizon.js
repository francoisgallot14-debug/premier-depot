// L'horizon de chaque monde, peint une fois sur une toile qui fait trois fois le tour du ciel.
// Rouge = silhouettes sombres dans la brume, vert = lumière (neige des sommets, nuages du soir).
import * as THREE from 'three';
import { souvenir } from './memoire.js';

const { PI, sin, cos } = Math;

/** Hasard toujours pareil. */
function hasard(a) { return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

const DESSINS = {
  /** Troncs et feuillages, trois rangs de plus en plus proches. */
  bois: { w: 1024, h: 128, peint(g, w, h, rnd, tour) {
    for (let rang = 0; rang < 3; rang++) {
      g.fillStyle = `rgb(${[46, 84, 130][rang]},0,0)`;
      for (let i = 0; i < [60, 44, 26][rang]; i++) {
        const x = rnd() * w, l = (1.6 + rang * 1.3) * (0.6 + rnd()), lean = (rnd() - 0.5) * 8;
        tour(x, 40, (X) => { g.beginPath(); g.moveTo(X - l, h); g.lineTo(X + l, h); g.lineTo(X + lean + l * 0.5, 0); g.lineTo(X + lean - l * 0.5, 0); g.fill(); });
      }
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w, y = h * (0.05 + 0.33 * rnd() - rang * 0.05), r = 9 + rnd() * 15;
        tour(x, 40, (X) => { g.beginPath(); g.ellipse(X, y, r * 1.3, r * 0.8, 0, 0, 7); g.fill(); });
      }
    }
  } },

  /** Longs nuages éclairés par-dessous, arbres morts et saules au loin. */
  marais: { w: 1536, h: 192, peint(g, w, h, rnd, tour) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = h * (0.12 + 0.46 * rnd()), L = 60 + rnd() * 190, e = 2 + rnd() * 5;
      tour(x, 260, (X) => {
        for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(0,${40 + k * 10},0,0.5)`; g.beginPath(); g.ellipse(X + (k - 2) * L * 0.16, y + sin(k * 2 + i) * e, L * (0.6 - k * 0.08), e * (1.4 - k * 0.2), 0, 0, 7); g.fill(); }
      });
    }
    g.globalCompositeOperation = 'source-over';
    const branche = (x, y, a, l, e, n) => {
      const X = x + cos(a) * l, Y = y - sin(a) * l;
      g.lineWidth = e; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke();
      if (n) for (const d of [-0.5, 0.42]) branche(X, Y, a + d + (rnd() - 0.5) * 0.5, l * 0.72, e * 0.62, n - 1);
    };
    for (let rang = 0; rang < 3; rang++) {
      const v = [70, 118, 176][rang];
      g.fillStyle = g.strokeStyle = `rgb(${v},0,0)`; g.lineCap = 'round';
      const sol = h * [0.80, 0.82, 0.85][rang];
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, sol + sin((x / w) * 2 * PI * (5 + rang * 4) + rang) * 3 + sin((x / w) * 2 * PI * (17 + rang)) * 1.6);
      g.lineTo(w, h); g.fill();
      for (let i = 0; i < [26, 18, 11][rang]; i++) {
        const x = rnd() * w, l = [13, 18, 26][rang] * (0.7 + rnd() * 0.7), etat = 1 + Math.floor(rnd() * 2147483646);
        if (rnd() < 0.62) {     // le même hasard des deux côtés du raccord
          tour(x, 130, (X) => { const garde = rnd; rnd = hasard(etat); branche(X, sol + 6, PI / 2 + (rnd() - 0.5) * 0.3, l, l * 0.17, 4); rnd = garde; });
        } else {
          tour(x, 90, (X) => {   // saule : un parasol déchiqueté d'où pendent des lanières
            const r = hasard(etat), L = l * 1.5, y0 = sol - l * 1.9;
            g.lineWidth = l * 0.16; g.beginPath(); g.moveTo(X + l * 0.1, sol + 6); g.quadraticCurveTo(X - l * 0.12, sol - l, X, y0); g.stroke();
            for (let k = -6; k <= 6; k++) {
              const u = k / 6, px = X + u * L, py = y0 - l * 0.42 * (1 - u * u) + r() * l * 0.12, e = L * 0.12, long = l * (0.55 + 0.75 * r()) * (1 - 0.25 * Math.abs(u));
              g.beginPath(); g.ellipse(px, py, e * 1.5, e * 0.8, 0, 0, 7); g.fill();
              g.beginPath(); g.moveTo(px - e * 0.8, py); g.lineTo(px + e * 0.8, py); g.lineTo(px + e * 0.1 * u, py + long); g.fill();
            }
          });
        }
      }
    }
  } },

  /** Trois chaînes de sommets enneigés : flanc au soleil clair, flanc à l'ombre bleu. */
  montagnes: { w: 2048, h: 256, peint(g, w, h, rnd, tour) {
    for (let rang = 0; rang < 3; rang++) {
      const n = [10, 9, 12][rang], base = h * 0.9, H = [0.62, 0.46, 0.24][rang] * h, ombre = [66, 116, 150][rang], neige = [210, 235, 190][rang];
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.2 + rnd() * 0.6) / n) * w, haut = H * (0.62 + rnd() * 0.38), l = haut * (1.0 + rnd() * 0.5), graine = 1 + Math.floor(rnd() * 2147483646);
        tour(x, l * 1.3, (X) => {
          const r = hasard(graine), y0 = base - haut, N = 9;
          const cote = (s) => Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return [X + s * l * (t + (r() - 0.5) * 0.10 * sin(t * PI)), y0 + haut * (t ** 0.86) + (k && k < N ? (r() - 0.5) * haut * 0.09 : 0)]; });
          const gau = cote(-1), dro = cote(1), arete = Array.from({ length: N + 1 }, (_, k) => { const t = k / N; return [X + (sin(k * 2.1 + graine % 7) * 0.13 * t + (r() - 0.5) * 0.09) * l, y0 + haut * t]; });
          const poly = (a, b, c) => { g.fillStyle = c; g.beginPath(); a.forEach((q, k) => (k ? g.lineTo(...q) : g.moveTo(...q))); [...b].reverse().forEach((q) => g.lineTo(...q)); g.fill(); };
          poly(gau, arete, `rgb(${ombre},${Math.floor(neige * 0.18)},0)`);
          poly(arete, dro, `rgb(${Math.floor(ombre * 0.25)},${Math.floor(neige * 0.72)},0)`);
          // coulées de neige dans l'ombre et rochers nus au soleil
          for (let k = 0; k < 7; k++) {
            const t = 0.12 + r() * 0.62, y = y0 + haut * t, q = r() * 0.8 * t, cx = X + (k % 2 ? 1 : -1) * l * q, s = haut * (0.05 + r() * 0.10);
            g.fillStyle = k % 2 ? `rgb(${Math.floor(ombre * 0.8)},${Math.floor(neige * 0.3)},0)` : `rgb(${Math.floor(ombre * 0.55)},${Math.floor(neige * 0.5)},0)`;
            g.beginPath(); g.moveTo(cx, y - s); g.lineTo(cx + s * 0.55, y + s * 0.9); g.lineTo(cx - s * 0.1, y + s * 0.4); g.lineTo(cx - s * 0.6, y + s * 1.1); g.fill();
          }
        });
      }
      const f = g.createLinearGradient(0, base - H * 0.6, 0, base);      // le pied se perd dans la brume
      f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, `rgba(${ombre * 0.2},${neige * 0.12},0,0.9)`);
      g.fillStyle = f; g.fillRect(0, base - H * 0.6, w, h);
    }
  } },
};

/** La texture de l'horizon : 'bois', 'marais' ou 'montagnes'. */
export const peindreHorizon = (nom) => souvenir('horizon', nom, () => peinsHorizon(nom));
function peinsHorizon(nom) {
  const { w, h, peint } = DESSINS[nom] || DESSINS.bois, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  peint(g, w, h, hasard(9), (x, r, f) => { f(x); if (x < r) f(x + w); if (x > w - r) f(x - w); });
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;      // les versions floues servent aux reflets dans l'eau
  return t;
}
