// Lecture de la banque des bêtes (écrite par atelier/betes/atelier.mjs) : un texte base64, compressé d'un bloc, sans réseau.
// Octets : [taille de la tête sur 4] [tête en JSON] [flux 0] [flux 1]… Les nombres de même nature sont rangés ensemble et
// écrits en différences avec le précédent (« zigzag » : 0, −1, 1, −2, 2…), octets bas et hauts séparés : c'est ce qui se compresse bien.
// Une espèce n'est dépliée que quand on la demande, une seule fois.

export const FLUX = ['posBas', 'posHaut', 'normale', 'couleur', 'lueur', 'trait', 'os', 'poids', 'idxBas', 'idxHaut', 'genre', 'cleBas', 'cleHaut'];
export const PAS_ROT = 8191, PAS_POS = 4000, PAS_ECH = 4096;   // finesse des clés : rotations, positions (0,25 mm), échelles

const zag = (v) => (v >>> 1) ^ -(v & 1);

/** Texte de la banque → octets. */
export async function decompresse(texte) {
  const s = atob(texte), o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

/** Octet → couleur linéaire (0 à 1). */
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

/**
 * Ouvre la banque. → { especes: [noms], a(nom), espece(nom) }
 * espece → { nom, nv, nt, hauteur, os: [{ nom, parent, x, y, z }], numero: {nom: rang}, clips: { nom: { duree, n, boucle, vitesse, …, rot: Float32Array(os·n·4), pos: [Float32Array|null], ech } },
 *            position, normale, lisse, couleur (4 : r v b lueur), osRangs, osPoids, idx }
 */
export function ouvre(octets) {
  const lt = octets[0] | (octets[1] << 8) | (octets[2] << 16) | (octets[3] << 24), tete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + lt)));
  const debut = []; let c = 4 + lt; for (const n of tete.flux) { debut.push(c); c += n; }
  const lues = new Map(), clipsLus = new Map(), fiches = tete.especes;

  function clips(nom) { // les animations peuvent être partagées par deux espèces du même corps
    if (clipsLus.has(nom)) return clipsLus.get(nom);
    const f = fiches[nom], nb = f.nbOs ?? f.os.length, O = f.ou.map((v, i) => v + debut[i]); let g = O[10], b = O[11], h = O[12]; const r = {};
    const lit = () => zag(octets[b++] | (octets[h++] << 8));
    for (const [cn, duree, n, boucle, vitesse, marques] of f.clips) {
      const rot = new Float32Array(nb * n * 4), pos = [], ech = [];
      for (let o = 0; o < nb; o++) {
        const gen = octets[g++], nr = gen & 1 ? n : 1, q = [0, 0, 0];
        for (let k = 0; k < nr; k++) {
          for (let a = 0; a < 3; a++) q[a] += lit();
          const x = q[0] / PAS_ROT, y = q[1] / PAS_ROT, z = q[2] / PAS_ROT, w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)), i = (o * n + k) * 4;
          rot[i] = x; rot[i + 1] = y; rot[i + 2] = z; rot[i + 3] = w;
        }
        for (let k = nr; k < n; k++) rot.copyWithin((o * n + k) * 4, o * n * 4, o * n * 4 + 4);
        const suite = (dim, bit, pas, base) => { if (!(gen & bit)) return null; const t = new Float32Array(n * dim), p = new Array(dim).fill(0); for (let k = 0; k < n; k++) for (let a = 0; a < dim; a++) { p[a] += lit(); t[k * dim + a] = base + p[a] / pas; } return t; };
        pos.push(suite(3, 2, PAS_POS, 0)); ech.push(suite(1, 4, PAS_ECH, 1));
      }
      r[cn] = { nom: cn, duree, n, boucle: !!boucle, vitesse, ...marques, rot, pos, ech };
    }
    clipsLus.set(nom, r);
    return r;
  }

  function espece(nom) {
    if (lues.has(nom)) return lues.get(nom);
    const f = fiches[nom]; if (!f) return null;
    const { nv, nt } = f, O = f.ou.map((v, i) => v + debut[i]);
    const position = new Float32Array(nv * 3), normale = new Float32Array(nv * 3), lisse = new Float32Array(nv * 3), couleur = new Float32Array(nv * 4), osRangs = new Uint8Array(nv * 4), osPoids = new Uint8Array(nv * 4), idx = new Uint16Array(nt * 3);
    const p = [0, 0, 0], q = [0, 0], t = [0, 0, 0], memes = new Map(), groupe = new Uint16Array(nv);
    for (let v = 0; v < nv; v++) {
      for (let k = 0; k < 3; k++) { const i = v * 3 + k; p[k] += zag(octets[O[0] + i] | (octets[O[1] + i] << 8)); position[i] = f.min[k] + p[k] * f.pas; t[k] = (t[k] + octets[O[3] + i]) & 255; couleur[v * 4 + k] = LIN[t[k]]; }
      for (let k = 0; k < 2; k++) q[k] = (q[k] + octets[O[2] + v * 2 + k]) & 255;
      let x = (q[0] - 127) / 127, y = (q[1] - 127) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); }
      const l = Math.hypot(x, y, z); normale[v * 3] = x / l; normale[v * 3 + 1] = y / l; normale[v * 3 + 2] = z / l;
      couleur[v * 4 + 3] = (octets[O[4] + v] - 127) / 127;
      const c = `${p}`; if (!memes.has(c)) memes.set(c, v); groupe[v] = memes.get(c);
      let r = 255; for (let k = 0; k < 4; k++) { osRangs[v * 4 + k] = octets[O[6] + v * 4 + k]; if (k) { const w = octets[O[7] + v * 3 + k - 1]; osPoids[v * 4 + k] = w; r -= w; } } osPoids[v * 4] = r;
    }
    // direction du trait : normales réunies des sommets confondus, puis longueur propre à chaque sommet
    for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) lisse[groupe[v] * 3 + k] += normale[v * 3 + k];
    for (let v = nv - 1; v >= 0; v--) { const g = groupe[v] * 3, l = Math.hypot(lisse[g], lisse[g + 1], lisse[g + 2]) || 1, e = octets[O[5] + v] / 100; if (groupe[v] !== v) for (let k = 0; k < 3; k++) lisse[v * 3 + k] = lisse[g + k] / l * e; }
    for (let v = 0; v < nv; v++) if (groupe[v] === v) { const l = Math.hypot(lisse[v * 3], lisse[v * 3 + 1], lisse[v * 3 + 2]) || 1, e = octets[O[5] + v] / 100; for (let k = 0; k < 3; k++) lisse[v * 3 + k] *= e / l; }
    let haut = 0; for (let i = 0; i < nt * 3; i++) { const d = octets[O[8] + i] | (octets[O[9] + i] << 8), v = haut - d; idx[i] = v; if (v === haut) haut++; }
    const os = f.os.map(([n, parent, x, y, z]) => ({ nom: n, parent, x, y, z }));
    const r = { nom, nv, nt, hauteur: f.hauteur, os, numero: Object.fromEntries(os.map((o, i) => [o.nom, i])), clips: clips(f.clipsDe || nom), nbAnimes: fiches[f.clipsDe || nom].nbOs ?? fiches[f.clipsDe || nom].os.length, position, normale, lisse, couleur, osRangs, osPoids, idx };
    lues.set(nom, r);
    return r;
  }
  return { especes: Object.keys(fiches), a: (n) => n in fiches, espece };
}
