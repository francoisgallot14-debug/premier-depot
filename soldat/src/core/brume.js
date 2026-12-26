// La Blême ferme une partie d'une zone. On décrit ce qui est ouvert (des ronds et des bandes) ; tout le reste est noyé.
// Une grille garde la distance au bord : négative là où l'on marche, positive dans la brume. Les règles, l'image et la carte lisent la même.
const MAILLE = 2, DEMI = 110, COTE = 111;

/** Une forme ouverte : [x, z, r] un rond ; [x0, z0, x1, z1, r] une bande aux bouts ronds. Distance d'un point à son bord. */
export function distForme(f, x, z) {
  if (f.length === 3) return Math.hypot(x - f[0], z - f[1]) - f[2];
  const dx = f[2] - f[0], dz = f[3] - f[1], t = Math.max(0, Math.min(1, ((x - f[0]) * dx + (z - f[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - f[0] - dx * t, z - f[1] - dz * t) - f[4];
}
/** Distance au bord de ce qui est ouvert (négative : dedans). */
export const distFormes = (formes, x, z) => { let d = Infinity; for (const f of formes) { const k = distForme(f, x, z); if (k < d) d = k; } return d; };

/** Creuse une forme ouverte dans la grille. (La même chose que distForme, sans détour : une ouverture ne doit pas arrêter l'image.) */
function creuse(g, f) {
  const rond = f.length === 3, x0 = f[0], z0 = f[1], r = f[f.length - 1], dx = rond ? 0 : f[2] - x0, dz = rond ? 0 : f[3] - z0, l2 = dx * dx + dz * dz || 1;
  for (let j = 0, q = 0; j < COTE; j++) for (let i = 0; i < COTE; i++, q++) {
    let x = i * MAILLE - DEMI - x0, z = j * MAILLE - DEMI - z0, t = (x * dx + z * dz) / l2;
    if (t > 0) { if (t > 1) t = 1; x -= dx * t; z -= dz * t; }
    const d = Math.sqrt(x * x + z * z) - r;
    if (d < g[q]) g[q] = d;
  }
}

/**
 * @param {number[][]} formes ce qui est ouvert. `cle` : de quoi reconnaître cette brume (elle change quand quelque chose s'ouvre).
 * `avant` : la brume qu'on avait ; si tout ce qu'elle laissait ouvert l'est encore, on ne creuse que le nouveau.
 */
export function creeBrume(formes, cle = '', avant = null) {
  const suite = avant && avant.formes.every((f) => formes.includes(f)), g = suite ? avant.grille.slice() : new Float32Array(COTE * COTE).fill(Infinity);
  for (const f of formes) if (!suite || !avant.formes.includes(f)) creuse(g, f);
  const borne = (v) => (v < 0 ? 0 : v > COTE - 1.001 ? COTE - 1.001 : v);
  const dist = (x, z) => {
    const u = borne((x + DEMI) / MAILLE), v = borne((z + DEMI) / MAILLE), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * COTE + i;
    return (g[q] * (1 - a) + g[q + 1] * a) * (1 - b) + (g[q + COTE] * (1 - a) + g[q + COTE + 1] * a) * b;
  };
  return {
    cle, formes, grille: g, cote: COTE, maille: MAILLE, demi: DEMI, dist,
    /** Ramène un rond (rayon r) du côté ouvert. Rend true s'il touchait la brume. Modifie p. */
    retient(p, r) {
      let d = dist(p.x, p.z);
      if (d <= -r) return false;
      for (let k = 0; k < 4 && d > -r; k++) {
        const gx = dist(p.x + 1, p.z) - dist(p.x - 1, p.z), gz = dist(p.x, p.z + 1) - dist(p.x, p.z - 1), l = Math.hypot(gx, gz) || 1;
        p.x -= (gx / l) * (d + r); p.z -= (gz / l) * (d + r);
        d = dist(p.x, p.z);
      }
      return true;
    },
  };
}
