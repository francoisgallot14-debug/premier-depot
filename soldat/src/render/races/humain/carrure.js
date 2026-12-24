// La carrure : une seule déformation douce de l'espace autour du corps au repos. Elle s'applique telle quelle au corps, à tout ce
// qu'il porte et à la place des os : deux couches posées l'une sur l'autre le restent. La sculpture est celle de « moyenne ».
// La tête, les mains et les pieds ne changent presque pas : visages, casques et prises servent à toutes les carrures.
import { MESURES } from './squelette.js';

const RAC = Math.SQRT1_2, doux = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Du haut vers le bas : [largeur, vers l'avant, vers l'arrière, jambe vers l'extérieur], en part ajoutée (0,1 = 10 % de plus).
// bras : épaule, milieu du bras, coude, avant-bras, poignet.
export const CARRURES = {
  moyenne: null,
  fine: {
    homme: { cou: [-0.09, -0.06, -0.06], epaules: [-0.1, -0.07, -0.09], buste: [-0.1, -0.08, -0.09], taille: [-0.07, -0.08, -0.07], bassin: [-0.06, -0.05, -0.06, -0.06], cuisses: [-0.04, -0.12, -0.11, -0.14], genoux: [-0.03, -0.07, -0.06, -0.09], mollets: [-0.03, -0.07, -0.14, -0.1], chevilles: [-0.02, 0, 0, -0.03], bras: [-0.12, -0.18, -0.11, -0.15, -0.03] },
    femme: { cou: [-0.05, -0.04, -0.04], epaules: [-0.07, -0.05, -0.07], buste: [-0.075, -0.05, -0.07], taille: [-0.065, -0.07, -0.05], bassin: [-0.075, -0.05, -0.07, -0.07], cuisses: [-0.05, -0.12, -0.11, -0.14], genoux: [-0.03, -0.07, -0.05, -0.09], mollets: [-0.03, -0.06, -0.13, -0.1], chevilles: [-0.02, 0, 0, -0.03], bras: [-0.09, -0.13, -0.08, -0.11, -0.02] },
  },
  large: {
    homme: { cou: [0.2, 0.08, 0.2], epaules: [0.17, 0.12, 0.22], buste: [0.17, 0.14, 0.2], taille: [0.085, 0.09, 0.08], bassin: [0.07, 0.07, 0.09, 0.03], cuisses: [0.06, 0.18, 0.18, 0.24], genoux: [0.05, 0.1, 0.1, 0.13], mollets: [0.05, 0.1, 0.24, 0.2], chevilles: [0.04, 0, 0, 0.05], bras: [0.26, 0.36, 0.2, 0.28, 0.06] },
    femme: { cou: [0.14, 0.06, 0.12], epaules: [0.16, 0.08, 0.18], buste: [0.145, 0.08, 0.16], taille: [0.085, 0.09, 0.08], bassin: [0.075, 0.08, 0.12, 0.03], cuisses: [0.06, 0.18, 0.18, 0.24], genoux: [0.05, 0.1, 0.1, 0.13], mollets: [0.05, 0.1, 0.22, 0.2], chevilles: [0.04, 0, 0, 0.05], bras: [0.26, 0.34, 0.2, 0.26, 0.06] },
  },
};

const faites = new Map();
/** (genre, carrure) → fonction (x, y, z, sortie) → sortie, ou null quand il n'y a rien à changer. */
export function deformation(genre, carrure) {
  const c = CARRURES[carrure] && CARRURES[carrure][genre]; if (!c) return null;
  const cle = `${genre} ${carrure}`; if (faites.has(cle)) return faites.get(cle);
  const M = MESURES[genre], [ex, ey, ez] = M.epaule, nul = [0, 0, 0, 0], menton = M.yeux - 0.14 * M.tete, hx = M.hanche[0] + 0.01;
  const cles = [[menton, nul], [M.neck[1], c.cou], [ey - 0.02, c.epaules], [M.chest + 0.05, c.buste], [M.spine + 0.03, c.taille], [M.hanche[1] + 0.01, c.bassin], [M.hanche[1] - 0.17, c.cuisses], [M.genou[1], c.genoux], [M.genou[1] - 0.13, c.mollets], [M.cheville[1] + 0.03, c.chevilles]];
  const L = M.bras + M.avant, bras = [[-0.12, 0], [0.02, c.bras[0]], [M.bras * 0.55, c.bras[1]], [M.bras, c.bras[2]], [M.bras + M.avant * 0.35, c.bras[3]], [L - 0.03, c.bras[4]], [L + 0.02, 0]];
  const f = [0, 0, 0, 0];
  /** Parts ajoutées à la hauteur y, en passant doucement d'une clé à l'autre. */
  const lit = (y) => {
    let i = 0; while (i < cles.length - 1 && y < cles[i + 1][0]) i++;
    const [y0, a] = cles[i], [y1, b] = cles[i + 1] || cles[i], t = y0 === y1 ? 0 : doux(y, y0, y1);
    for (let k = 0; k < 4; k++) { const v = a[k] || 0; f[k] = v + ((b[k] || 0) - v) * t; }
    return f;
  };
  const gros = (t) => { let i = 0; while (i < bras.length - 1 && t > bras[i + 1][0]) i++; const a = bras[i], b = bras[i + 1]; return b ? a[1] + (b[1] - a[1]) * doux(t, a[0], b[0]) : a[1]; };
  const dx = ex * lit(ey)[0], dz = ez * f[2];   // chemin fait par l'épaule : tout le bras le suit
  const D = (x, y, z, out) => {
    lit(y);
    const ax = Math.abs(x), s = x < 0 ? -1 : 1, d = ax - hx, dehors = (d < -0.04 ? 0 : d > 0.04 ? Math.min(d, 0.06 + (d - 0.06) * 0.15) : (d + 0.04) ** 2 / 0.16) * (1 - doux(-z, 0.11, 0.17));   // la jambe grossit vers l'extérieur : les cuisses ne se touchent pas ; la cape ne s'évase pas
    let X = x * (1 + f[0]) + s * dehors * f[3], Y = y, Z = z * (1 + (z > 0 ? f[1] : f[2]) * doux(Math.abs(z), 0, 0.05));
    // 0 sur le tronc, 1 sur le bras ; jamais la tête ni les cheveux, au-dessus et entre les épaules
    const w = doux((ax + 0.35 * Math.min(y - ey + 0.115, 0.115) - ex + 0.008) * 0.944, -0.03, 0.075) * (1 - doux(y, menton - 0.01, menton + 0.05) * (1 - doux(ax, 0.13, 0.2)));
    if (w > 0) {
      const t = ((ax - ex) - (y - ey)) * RAC, u = ((ax - ex) + (y - ey)) * RAC, g = gros(t);
      X += (s * (ax + dx + u * RAC * g) - X) * w; Y += (y + u * RAC * g - Y) * w; Z += (ez + dz + (z - ez) * (1 + g) - Z) * w;
    }
    out[0] = X; out[1] = Y; out[2] = Z;
    return out;
  };
  faites.set(cle, D);
  return D;
}

const _a = [0, 0, 0], _b = [0, 0, 0], _c = [0, 0, 0];
/** Copie déformée d'une pièce : positions, normales et trait. */
export function deformer(p, D) {
  if (!D) return p;
  const pos = new Float32Array(p.pos.length), nor = new Float32Array(p.nor.length), lis = new Float32Array(p.lis.length), H = 0.004;
  for (let i = 0; i < pos.length; i += 3) {
    const x = p.pos[i], y = p.pos[i + 1], z = p.pos[i + 2];
    D(x, y, z, _a); pos[i] = _a[0]; pos[i + 1] = _a[1]; pos[i + 2] = _a[2];
    let ax = 0, ay = 0, az = 0;
    for (const [A, B] of [[p.nor, nor], [p.lis, lis]]) {
      const nx = A[i], ny = A[i + 1], nz = A[i + 2], l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (!l) continue;
      if (B === lis && Math.abs(nx - p.nor[i] * l) + Math.abs(ny - p.nor[i + 1] * l) + Math.abs(nz - p.nor[i + 2] * l) < 1e-3) { lis[i] = nor[i] * l; lis[i + 1] = nor[i + 1] * l; lis[i + 2] = nor[i + 2] * l; continue; }
      // deux petits pas sur la surface, déformés, donnent la nouvelle normale
      if (Math.abs(nx) < Math.abs(ny)) { ax = 0; ay = nz; az = -ny; } else { ax = -nz; ay = 0; az = nx; }
      const q = H / Math.sqrt(ax * ax + ay * ay + az * az), bx = (ny * az - nz * ay) / l, by = (nz * ax - nx * az) / l, bz = (nx * ay - ny * ax) / l;
      D(x + ax * q, y + ay * q, z + az * q, _b); D(x + bx * q, y + by * q, z + bz * q, _c);
      const ux = _b[0] - _a[0], uy = _b[1] - _a[1], uz = _b[2] - _a[2], vx = _c[0] - _a[0], vy = _c[1] - _a[1], vz = _c[2] - _a[2];
      const X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, m = l / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
      B[i] = X * m; B[i + 1] = Y * m; B[i + 2] = Z * m;
    }
  }
  return { ...p, pos, nor, lis };
}
