// Le chemin à suivre : une ligne de braises au sol, du personnage vers ce qu'il a à faire (l'image la dessine, voir render/braises.js).
// On part du but et on remonte vers le personnage, case par case, en préférant les sentiers. Le calcul s'arrête dès qu'on l'a rejoint,
// et reprend où il en était quand le personnage s'éloigne : rien à refaire tant que le but et la carte ne changent pas.
import { histoireAttend, prochainPas } from './quetes.js';

const M = 2, DEMI = 110, N = 111;                 // cases de 2 m
const PORTEE = 9;                                 // cases montrées devant soi
const PAS = 1.3;                                  // m entre deux braises
export const BRAISES = 14;                        // au plus

const versQui = (quoi, pas) => ({ quoi, id: pas.pnj, x: pas.x, z: pas.z, r: 2, nom: pas.nom, ici: pas.ici });
/**
 * Vers quoi aller : { quoi: 'promotion' | 'quete' | 'pas', id, x, z, r, nom, ici }, ou null. La même chose que la première ligne de l'écran (relisSuivi, ui.js) :
 * ce que le joueur a mis en tête ; un grade qui nous attend ici ; la suite de l'histoire, si elle attend qu'on aille voir quelqu'un ; la première quête du suivi ; n'importe qui d'autre à voir.
 */
export function cap(state) {
  const pas = prochainPas(state), s = state.monde.suivi.find((q) => Number.isFinite(q.ou.x));     // une quête qui ne mène nulle part en ce moment laisse sa place
  const choisie = !!s && state.quetes.epingles.includes(s.id);
  if (pas?.promotion && pas.ici && !choisie) return versQui('promotion', pas);
  if (s && (choisie || !(pas?.histoire && histoireAttend(state)))) return { quoi: 'quete', id: s.id, x: s.ou.x, z: s.ou.z, r: s.ou.r, nom: s.ou.nom, ici: s.ou.ici };
  return pas ? versQui('pas', pas) : null;
}

const caseDe = (x, z) => Math.max(0, Math.min(N - 1, Math.round((z + DEMI) / M))) * N + Math.max(0, Math.min(N - 1, Math.round((x + DEMI) / M)));
const xDe = (q) => (q % N) * M - DEMI, zDe = (q) => ((q / N) | 0) * M - DEMI;
const VOISINS = [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, 1.41], [N - 1, 1.41], [1 - N, 1.41], [-N - 1, 1.41]];

const LARGE = 0.45;                                // m : ce qu'il lui faut de place de chaque côté
const RIEN = () => false;
const EFFORT = 600;                               // cases explorées au plus à chaque image : un nouveau but se calcule en quelques images, sans à-coup

/** Va-t-on tout droit d'un point à l'autre sans rien toucher, ni couper par la Blême ? `sauf(o)` : les obstacles qui ne comptent pas. */
function droit(map, x0, z0, x1, z1, marge, sauf) {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1;
  let oui = !(map.brume && map.brume.dist((x0 + x1) / 2, (z0 + z1) / 2) > -marge);
  if (oui) map.forNear((x0 + x1) / 2, (z0 + z1) / 2, Math.sqrt(l2) / 2 + marge + 1.2, (o) => {
    if (!oui || sauf(o)) return;
    const t = Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.z - z0) * dz) / l2));
    if (Math.hypot(o.x - x0 - dx * t, o.z - z0 - dz * t) < o.r + marge) oui = false;
  });
  return oui;
}

/** Un champ de distances autour d'un but, calculé au fur et à mesure. `entre(x, z)` : la case par où l'on y entre d'ici, ou −1 ; `cherche` : dans ce cas, vrai si le calcul n'est pas fini (rappeler à l'image suivante). `suivant` : d'une case à la prochaine. */
function creeChamp(map, bx, bz) {
  const cout = new Float32Array(N * N).fill(Infinity), suivant = new Int32Array(N * N).fill(-1), prix = new Float32Array(N * N), fini = new Uint8Array(N * N), serre = new Uint8Array(N * N);
  const colle = (o) => Math.hypot(o.x - bx, o.z - bz) < o.r + LARGE;          // le but est posé contre celui-là (un tonneau, une cage) : il ne barre pas la route
  // une file où l'on prend toujours le plus proche (tas binaire)
  const tas = [], cle = [];
  const pousse = (q, k) => { let i = tas.length; tas.push(q); cle.push(k); while (i) { const p = (i - 1) >> 1; if (cle[p] <= k) break; tas[i] = tas[p]; cle[i] = cle[p]; i = p; } tas[i] = q; cle[i] = k; };
  const tire = () => {
    const haut = tas[0], q = tas.pop(), k = cle.pop(), n = tas.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && cle[c + 1] < cle[c]) c++; if (cle[c] >= k) break; tas[i] = tas[c]; cle[i] = cle[c]; i = c; } tas[i] = q; cle[i] = k; }
    return haut;
  };
  const combien = (q) => {
    if (prix[q]) return prix[q];
    const x = xDe(q), z = zDe(q);
    let p = 1 + Math.min(5, Math.max(0, map.sentier(x, z) - 1.2)) * 0.45 + Math.min(2, Math.max(0, map.profondeur(x, z)) * 4);
    if (!map.ouvert(x, z) || Math.hypot(x, z) > map.radius || (map.brume && map.brume.dist(x, z) > -LARGE)) p = Infinity;
    else map.forNear(x, z, 1.4, (o) => { if (colle(o)) return; const d = Math.hypot(o.x - x, o.z - z) - o.r; if (d < 1.42) serre[q] = 1; if (d < LARGE) p = Infinity; else if (d < 0.9) p += 0.8; });
    return (prix[q] = p);
  };
  const passe = (q, v) => (!serre[q] && !serre[v]) || droit(map, xDe(q), zDe(q), xDe(v), zDe(v), LARGE - 0.05, colle);   // un tronc, une palissade peuvent tenir entre deux cases
  /** Appelle f(case, distance) pour les cases d'où l'on va tout droit à ce point (en frôlant ce qui est à côté, s'il le faut). */
  const autour = (x, z, f) => {
    const c = caseDe(x, z);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const q = c + j * N + i;
      if (q >= 0 && q < N * N && combien(q) < Infinity && droit(map, x, z, xDe(q), zDe(q), 0.05, colle)) f(q, Math.hypot(xDe(q) - x, zDe(q) - z));
    }
  };
  autour(bx, bz, (q, d) => { cout[q] = d / M; pousse(q, cout[q]); });
  if (!tas.length) { const q = caseDe(bx, bz); prix[q] = 1; cout[q] = 0; pousse(q, 0); }
  let credit = 0;
  /** Étend le calcul jusqu'à cette case. Faux si l'on ne peut pas y venir à pied, ou si l'on a déjà assez travaillé pour cette image. */
  const rejoint = (but) => {
    while (!fini[but] && tas.length && credit > 0) {
      credit--;
      const q = tire();
      if (fini[q]) continue;
      fini[q] = 1;
      const i = q % N;
      for (const [d, l] of VOISINS) {
        const v = q + d;
        if (v < 0 || v >= N * N || Math.abs((v % N) - i) > 1 || fini[v]) continue;
        const k = cout[q] + l * combien(v);
        if (k < cout[v] && passe(q, v)) { cout[v] = k; suivant[v] = q; pousse(v, k); }
      }
    }
    return !!fini[but];
  };
  return {
    suivant,
    entre(x, z) {
      let best = -1, bd = Infinity;
      credit = EFFORT;
      autour(x, z, (q, d) => { if (d < bd && rejoint(q)) { bd = d; best = q; } });
      return best;
    },
    get cherche() { return credit <= 0 && tas.length > 0; },
  };
}

/**
 * Les braises à dessiner : { n, x: [], z: [], cap } (toujours le même objet, `n` points utiles, du plus proche au plus loin), ou null s'il n'y a rien à montrer :
 * pas de but, déjà arrivé, on se bat, ou le chemin d'un nouveau but n'est pas encore trouvé (quelques images). `cap` : ce vers quoi elles mènent.
 * Peut être appelé à chaque image : ne recalcule que cinq fois par seconde.
 */
export function guide(state) {
  const g = (state.guide ||= { t: -1, n: 0, x: new Float32Array(BRAISES), z: new Float32Array(BRAISES), cap: null, champ: null, cle: '', map: null });
  if (state.time >= g.t && state.time - g.t < 0.2 && g.map === state.map) return g.n ? g : null;
  g.t = state.time; g.map = state.map; g.n = 0;
  const h = state.hero, c = (g.cap = cap(state));
  if (!c || !h.alive || h.inCombat) return null;
  const d = Math.hypot(c.x - h.x, c.z - h.z);
  if (d < Math.max(3.2, c.r > 6 ? c.r : 0)) return null;                       // on y est : dans un grand rond, c'est à lui de chercher
  const cle = `${state.zone}|${state.map.version}|${caseDe(c.x, c.z)}`;
  if (g.cle !== cle) { g.cle = cle; g.champ = creeChamp(state.map, c.x, c.z); }
  let q = g.champ.entre(h.x, h.z);
  if (q < 0) { if (g.champ.cherche) g.t = -1; return null; }                    // pas encore trouvé : la suite à la prochaine image
  const pts = [[h.x, h.z], [xDe(q), zDe(q)]];
  for (let k = 0; k < PORTEE && g.champ.suivant[q] >= 0; k++) { q = g.champ.suivant[q]; pts.push([xDe(q), zDe(q)]); }
  if (g.champ.suivant[q] < 0) pts.push([c.x, c.z]);
  for (let k = 0; k < 3 && pts.length > 2 && droit(state.map, h.x, h.z, ...pts[2], LARGE, RIEN); k++) pts.splice(1, 1);       // d'où il est, il coupe au plus court
  // on arrondit les angles, puis on sème à pas réguliers
  let l = pts;
  for (let k = 0; k < 2; k++) l = l.flatMap((p, i) => (i === l.length - 1 ? [p] : i === 0 ? [p, [p[0] * 0.25 + l[1][0] * 0.75, p[1] * 0.25 + l[1][1] * 0.75]] : [[p[0] * 0.75 + l[i + 1][0] * 0.25, p[1] * 0.75 + l[i + 1][1] * 0.25], [p[0] * 0.25 + l[i + 1][0] * 0.75, p[1] * 0.25 + l[i + 1][1] * 0.75]]));
  let reste = 1.6;
  for (let i = 1; i < l.length && g.n < BRAISES; i++) {
    const [x0, z0] = l[i - 1], [x1, z1] = l[i], s = Math.hypot(x1 - x0, z1 - z0);
    for (; reste <= s && g.n < BRAISES; reste += PAS) {
      const k = reste / (s || 1), x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k;
      if (Math.hypot(c.x - x, c.z - z) < 1.6) return g.n ? g : null;
      g.x[g.n] = x; g.z[g.n] = z; g.n++;
    }
    reste -= s;
  }
  return g.n ? g : null;
}
