// Lecture de la banque d'une race : un texte base64 fabriqué par l'atelier (atelier/banque.mjs écrit, ce fichier lit).
// Toutes les pièces sont rangées par flux de même nature (positions ensemble, couleurs ensemble…), puis compressées d'un bloc.
// Une pièce n'est déchiffrée que quand on la demande, et une seule fois.
//
// Comment une pièce est écrite :
// - les triangles se suivent de voisin en voisin : un chiffre dit où est le troisième coin (nouveau, à gauche, à droite…) ;
// - tout le reste est une différence avec ce qu'on devine : position (parallélogramme), normale (celle des faces), couleur et os (voisins) ;
// - une pièce symétrique n'a que sa moitié gauche ; une pièce taillée comme une autre (homme et femme) n'écrit que ses différences.

export const FLUX = ['voisins', 'renvois', 'x', 'y', 'z', 'zones', 'coins', 'nu', 'nv', 'trait', 'sorte', 'nu2', 'nv2', 'osn', 'poids', 'vert', 'rouge', 'bleu', 'caches'];
export const FINESSE = { normale: 64, trait: 15, poids: 64, couleur: 63 };
const zag = (v) => (v >>> 1) ^ -(v & 1);

/** Nom de l'os d'en face : armL ↔ armR, capeL0 ↔ capeR0. */
export const osMiroir = (n) => n.replace(/^(.*[a-z0-9])([LR])(\d*)$/, (_, a, c, d) => a + (c === 'L' ? 'R' : 'L') + d);

/** Repère posé sur une direction (gx, gy, gz) : écrit deux directions de côté dans R. */
export function repere(gx, gy, gz, R) {
  // sans racine ni cas particulier gênant : fonctionne pour toutes les directions
  const s = gz >= 0 ? 1 : -1, a = -1 / (s + gz), b = gx * gy * a;
  R[0] = 1 + s * gx * gx * a; R[1] = s * b; R[2] = -s * gx;
  R[3] = b; R[4] = s + gy * gy * a; R[5] = -gy;
}
/** Normales des faces, ajoutées par sommet (grande face = plus de poids). */
export function normalesDe(pos, tri, nt, n, sym) {
  const G = new Float64Array(n * 3);
  for (let t = 0; t < nt * 3; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    G[a] += x; G[a + 1] += y; G[a + 2] += z; G[b] += x; G[b + 1] += y; G[b + 2] += z; G[c] += x; G[c + 1] += y; G[c + 2] += z;
  }
  for (let i = 0; i < n * 3; i += 3) {
    if (sym && pos[i] === 0) G[i] = 0;   // sur l'axe, l'autre moitié équilibre
    const l = Math.sqrt(G[i] * G[i] + G[i + 1] * G[i + 1] + G[i + 2] * G[i + 2]);
    if (l > 0) { G[i] /= l; G[i + 1] /= l; G[i + 2] /= l; } else G[i + 2] = 1;
  }
  return G;
}
/** Direction attendue : celle des faces, corrigée comme sur la pièce modèle. */
export function attendue(G, i, S0, G0, out) {
  let x = G[i], y = G[i + 1], z = G[i + 2];
  if (S0) { x += S0[i] - G0[i]; y += S0[i + 1] - G0[i + 1]; z += S0[i + 2] - G0[i + 2]; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; }
  out[0] = x; out[1] = y; out[2] = z;
}

const E = new Float64Array(3), R = new Float64Array(6);
/** Écart (a, b) lu autour de la direction E → normale, écrite dans out en i. */
export function deplie(a, b, out, i) {
  let u = a / FINESSE.normale, v = b / FINESSE.normale; const w = 1 - Math.abs(u) - Math.abs(v);
  if (w < 0) { const t = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); }
  repere(E[0], E[1], E[2], R);
  const x = u * R[0] + v * R[3] + w * E[0], y = u * R[1] + v * R[4] + w * E[1], z = u * R[2] + v * R[5] + w * E[2], l = Math.sqrt(x * x + y * y + z * z) || 1;
  out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
}
export { E as DIRECTION };

/**
 * Le front : arêtes ouvertes entre les triangles déjà posés et le reste. L'atelier et la page le font avancer exactement pareil.
 * a → b est le sens de l'arête dans le triangle déjà posé ; o : son troisième coin.
 */
export class Front {
  constructor(nw, nt) { const n = nt * 3 + 3; this.a = new Int32Array(n); this.b = new Int32Array(n); this.o = new Int32Array(n); this.t = new Int32Array(n); this.vive = new Uint8Array(n); this.sd = new Int32Array(n); this.sa = new Int32Array(n); this.dep = new Int32Array(nw).fill(-1); this.arr = new Int32Array(nw).fill(-1); this.pile = new Int32Array(n); this.h = 0; this.n = 0; }
  /** Arête vive qui part de v (vers w s'il est donné). */
  part(v, w = -1) { for (let e = this.dep[v]; e >= 0; e = this.sd[e]) if (this.vive[e] && (w < 0 || this.b[e] === w)) return e; return -1; }
  arrive(v) { for (let e = this.arr[v]; e >= 0; e = this.sa[e]) if (this.vive[e]) return e; return -1; }
  ouvre(a, b, o, t) {
    const face = this.part(b, a);
    if (face >= 0) { this.vive[face] = 0; return; }   // les deux côtés se rejoignent
    const e = this.n++; this.a[e] = a; this.b[e] = b; this.o[e] = o; this.t[e] = t; this.vive[e] = 1;
    this.sd[e] = this.dep[a]; this.dep[a] = e; this.sa[e] = this.arr[b]; this.arr[b] = e; this.pile[this.h++] = e;
  }
  /** Prochaine arête à prolonger, −1 s'il n'y en a plus. */
  suivante() { while (this.h) { const e = this.pile[--this.h]; if (this.vive[e]) { this.vive[e] = 0; return e; } } return -1; }
}

/** Texte de la banque → octets décompressés. */
export async function decompresse(texte) {
  const s = atob(texte), o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}

/**
 * Ouvre une banque décompressée. nomsOs : les os du squelette, dans l'ordre (les numéros d'os des pièces y renvoient).
 * → { noms, zones, a(id), piece(id) → { id, nv, nt, pos, nor, lis, col, zone, si, sw, tri, masques } }. Ne pas modifier les pièces rendues.
 */
export function ouvre(octets, nomsOs) {
  const lt = octets[0] | (octets[1] << 8) | (octets[2] << 16), tete = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + lt)));
  const debut = []; let c = 4 + lt; for (const n of tete.flux) { debut.push(c); c += n; }
  const cur = debut.slice(), fiches = new Map(), lues = new Map(), moities = new Map(), numeros = new Map(nomsOs.map((n, i) => [n, i]));
  const os = tete.os.map((n) => { if (!numeros.has(n)) throw new Error(`banque : os « ${n} » absent du squelette`); return numeros.get(n); });
  const miroir = nomsOs.map((n) => numeros.get(osMiroir(n)) ?? numeros.get(n));
  const lin = Float32Array.from({ length: 64 }, (_, i) => { const v = i / FINESSE.couleur; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  tete.pieces.forEach((p, i) => { const [id, sym, modele, nw, nt, nv, pas, zones, masques, droite, tailles] = p; fiches.set(id, { id, i, sym, modele: modele < 0 ? null : tete.pieces[modele][0], nw, nt, nv, pas, zones, masques: masques.map((k) => tete.masques[k]), droite, ou: cur.slice() }); for (let k = 0; k < FLUX.length; k++) cur[k] += tailles[k]; });

  /** Pièce telle qu'elle est écrite : sa moitié gauche si elle est symétrique. */
  function moitie(id) {
    if (moities.has(id)) return moities.get(id);
    const f = fiches.get(id), { nw, nt, nv } = f, M = f.modele ? moitie(f.modele) : null, ou = f.ou.slice();
    const lit = (k) => { const v = octets[ou[k]++]; if (v < 255) return v; const r = octets[ou[k]] | (octets[ou[k] + 1] << 8); ou[k] += 2; return r; };
    const pos = new Int32Array(nw * 3), d = M ? new Int32Array(nw * 3) : null;
    let triW, parents, zoneT, tri, deW, voisins, zone;
    if (M) {
      ({ triW, parents, zoneT, tri, deW, voisins, zone } = M);
      for (let w = 0; w < nw; w++) { const a = parents[w * 3], b = parents[w * 3 + 1]; for (let k = 0; k < 3; k++) { const e = a < 0 ? 0 : b < 0 ? d[a * 3 + k] : Math.round((d[a * 3 + k] + d[b * 3 + k]) / 2), r = e + zag(lit(2 + k)); d[w * 3 + k] = r; pos[w * 3 + k] = Math.round(M.pos[w * 3 + k] * f.droite[k * 2] + f.droite[k * 2 + 1]) + r; } }
    } else {
      triW = new Uint16Array(nt * 3); parents = new Int32Array(nw * 3).fill(-1); zoneT = new Uint8Array(nt);
      const F = new Front(nw, nt); let n = 0, t = 0;
      const neuf = (a, b, o) => {
        const w = n++; parents[w * 3] = a; parents[w * 3 + 1] = b; parents[w * 3 + 2] = o;
        for (let k = 0; k < 3; k++) pos[w * 3 + k] = (a < 0 ? 0 : b < 0 ? pos[a * 3 + k] : pos[a * 3 + k] + pos[b * 3 + k] - pos[o * 3 + k]) + zag(lit(2 + k));
        return w;
      };
      while (t < nt) {
        const e = F.suivante(); let a, b, c, z = 0;
        if (e < 0) { let p = n - 1; const coin = () => { const r = lit(1); return (p = r ? n - r : neuf(p, -1, -1)); }; a = coin(); b = coin(); c = coin(); } else {
          const s = octets[ou[0]++]; if (!s) continue;
          a = F.b[e]; b = F.a[e]; z = zoneT[F.t[e]];
          c = s === 1 ? neuf(b, a, F.o[e]) : s === 2 ? F.b[F.part(a)] : s === 3 ? F.a[F.arrive(b)] : n - lit(1);
        }
        const q = octets[ou[5]++]; zoneT[t] = q ? q - 1 : z;
        triW[t * 3] = a; triW[t * 3 + 1] = b; triW[t * 3 + 2] = c;
        if (e < 0) F.ouvre(a, b, c, t); F.ouvre(b, c, a, t); F.ouvre(c, a, b, t); t++;
      }
      // sommets dédoublés : un par couleur, et un de chaque côté d'une arête franche
      tri = new Uint16Array(nt * 3); deW = new Uint16Array(nv); voisins = new Int32Array(nv * 2).fill(-1); zone = new Uint8Array(nv);
      const premier = new Int32Array(nw).fill(-1), suite = new Int32Array(nv).fill(-1), dernier = new Int32Array(nw).fill(-1), derniere = new Int32Array(64).fill(-1); let v = 0;
      for (let i = 0; i < nt * 3; i++) {
        const w = triW[i], z = zoneT[(i / 3) | 0]; let q = -1, meme = 0;
        for (let u = premier[w]; u >= 0; u = suite[u]) if (zone[u] === z && !meme++) q = u;
        if (meme && f.sym & 2) { const s = octets[ou[6]++]; if (s === 0) { if (zone[dernier[w]] === z) q = dernier[w]; } else if (s === 1) q = -1; else { let r = s - 2; for (let u = premier[w]; u >= 0; u = suite[u]) if (zone[u] === z && r-- === 0) q = u; } }
        if (q < 0) {
          q = v++; deW[q] = w; zone[q] = z; suite[q] = premier[w]; premier[w] = q;
          const j = i % 3, a = j > 0 ? tri[i - 1] : -1, b = j > 1 ? tri[i - 2] : -1; voisins[q * 2] = a < 0 ? derniere[z] : a; voisins[q * 2 + 1] = b; derniere[z] = q;
        }
        dernier[w] = q; tri[i] = q;
      }
    }
    // normales, trait
    const G = normalesDe(pos, triW, nt, nw, f.sym & 1), S = new Float32Array(nw * 3), trait = new Uint8Array(nw);
    for (let w = 0; w < nw; w++) { attendue(G, w * 3, M && M.S, M && M.G, E); deplie(zag(lit(7)), zag(lit(8)), S, w * 3); const a = parents[w * 3]; trait[w] = (M ? M.trait[w] : a < 0 ? FINESSE.trait : trait[a]) + zag(lit(9)); }
    const nor = new Float32Array(nv * 3), col = new Uint8Array(nv * 3), P = new Int32Array(nv * 3), sorte = new Uint8Array(nv);
    for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) P[v * 3 + k] = pos[deW[v] * 3 + k];
    const GV = normalesDe(P, tri, nt, nv, f.sym & 1);
    for (let v = 0; v < nv; v++) {
      const w = deW[v] * 3; sorte[v] = octets[ou[10]++];
      if (sorte[v]) { attendue(GV, v * 3, M && M.sorte[v] ? M.nor : null, M && M.GV, E); deplie(zag(lit(11)), zag(lit(12)), nor, v * 3); } else for (let k = 0; k < 3; k++) nor[v * 3 + k] = S[w + k];
      const a = voisins[v * 2], b = voisins[v * 2 + 1], q = M ? M.col : col, dv = zag(octets[ou[15]++]), dr = zag(octets[ou[16]++]) + dv, db = zag(octets[ou[17]++]) + dv, i = v * 3;
      for (let k = 0; k < 3; k++) col[i + k] = (M ? q[i + k] : a < 0 ? 0 : b < 0 ? q[a * 3 + k] : (q[a * 3 + k] + q[b * 3 + k]) >> 1) + (k === 0 ? dr : k === 1 ? dv : db);
    }
    // os : la même liste qu'un voisin, ou une nouvelle ; puis les poids, comparés à ceux des voisins
    const jeu = new Uint16Array(nw), jeux = [], si = new Uint8Array(nw * 4), sw = new Uint8Array(nw * 4), O = f.ou[13]; let co = O;
    const poidsDe = (w, b) => { for (let k = 0; k < 4; k++) if (sw[w * 4 + k] && si[w * 4 + k] === b) return sw[w * 4 + k]; return 0; };
    if (M) jeux.push(...M.jeux);
    for (let w = 0; w < nw; w++) {
      const a = parents[w * 3], b = parents[w * 3 + 1], s = octets[co++];
      let j;
      if (s === 0) j = M ? M.jeu[w] : jeu[a]; else if (s === 1) j = jeu[b]; else if (s === 2) { const n = octets[co++], l = []; for (let k = 0; k < n; k++) l.push(octets[co++]); j = jeux.length; jeux.push(l); } else j = s - 3;
      jeu[w] = j; const l = jeux[j]; let r = FINESSE.poids;
      for (let k = 1; k < l.length; k++) { const q = l[k], av = M ? (M.jeu[w] === j ? M.sw[w * 4 + k] : 0) : a < 0 ? 0 : b < 0 ? poidsDe(a, q) : (poidsDe(a, q) + poidsDe(b, q)) >> 1, p = av + zag(octets[ou[14]++]); si[w * 4 + k] = q; sw[w * 4 + k] = p; r -= p; }
      si[w * 4] = l[0]; sw[w * 4] = r;
    }
    const masques = {}, oct = (nt + 7) >> 3;
    for (const n of f.masques) { const av = M && M.masques[n], a = new Uint8Array(f.sym & 1 ? nt * 2 : nt); for (let q = 0; q < a.length; q += nt) for (let i = 0; i < oct; i++) { let b = octets[ou[18]++]; for (let k = 0; k < 8 && i * 8 + k < nt; k++) { const t = q + i * 8 + k; a[t] = ((b >> k) & 1) ^ (q ? a[t - nt] : av ? av[t] : 0); } } masques[n] = a; }
    const r = { nw, nt, nv, pos, triW, parents, zoneT, tri, deW, voisins, zone, G, S, GV, nor, sorte, trait, col, jeu, jeux, si, sw, masques };
    moities.set(id, r);
    return r;
  }

  function piece(id) {
    if (lues.has(id)) return lues.get(id);
    const f = fiches.get(id); if (!f) return null;
    const m = moitie(id), { nt, nv, deW } = m, sym = f.sym & 1, autre = new Int32Array(nv);
    let n = nv; if (sym) for (let v = 0; v < nv; v++) autre[v] = m.pos[deW[v] * 3] === 0 ? v : n++;
    const p = { id, nv: n, nt: sym ? nt * 2 : nt, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), lis: new Float32Array(n * 3), col: new Float32Array(n * 3), zone: new Uint8Array(n), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), tri: new Uint16Array(nt * (sym ? 6 : 3)), masques: m.masques };
    const pose = (v, i, s) => {
      const w = deW[v], e = m.trait[w] / FINESSE.trait;
      for (let k = 0; k < 3; k++) { const c = k ? 1 : s; p.pos[i * 3 + k] = m.pos[w * 3 + k] * f.pas * c; p.nor[i * 3 + k] = m.nor[v * 3 + k] * c; p.lis[i * 3 + k] = m.S[w * 3 + k] * e * c; p.col[i * 3 + k] = lin[m.col[v * 3 + k]]; }
      p.zone[i] = f.zones[m.zone[v]];
      for (let k = 0; k < 4; k++) { const q = m.sw[w * 4 + k]; if (!q) continue; const b = os[m.si[w * 4 + k]]; p.si[i * 4 + k] = s < 0 ? miroir[b] : b; p.sw[i * 4 + k] = q / FINESSE.poids; }
    };
    for (let v = 0; v < nv; v++) { pose(v, v, 1); if (sym && autre[v] !== v) pose(v, autre[v], -1); }
    p.tri.set(m.tri); if (sym) for (let t = 0; t < nt * 3; t += 3) { p.tri[nt * 3 + t] = autre[m.tri[t]]; p.tri[nt * 3 + t + 1] = autre[m.tri[t + 2]]; p.tri[nt * 3 + t + 2] = autre[m.tri[t + 1]]; }
    lues.set(id, p);
    if (!f.modele && !tete.pieces.some((q) => q[2] === f.i)) moities.delete(id);   // ne sert de modèle à personne
    return p;
  }
  return { noms: [...fiches.keys()], zones: tete.zones, a: (id) => fiches.has(id), piece };
}
