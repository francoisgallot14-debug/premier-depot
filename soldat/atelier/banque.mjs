// Range les pièces d'une race dans une banque très compacte (Node seulement). La lecture est dans src/render/races/lecture.js,
// où la façon d'écrire est expliquée. Après rangement, tout est relu et comparé : une pièce mal rendue arrête l'atelier.
import { deflateRawSync } from 'node:zlib';
import { FLUX, FINESSE, Front, osMiroir, repere, normalesDe, attendue, DIRECTION, deplie, ouvre } from '../src/render/races/lecture.js';

const zig = (v) => (v << 1) ^ (v >> 31), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), scal = (a, i, b, j) => a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2];
const R = new Float64Array(6);
/** Direction → écart (a, b) autour de la direction attendue. */
function plie(x, y, z) {
  const E = DIRECTION; repere(E[0], E[1], E[2], R);
  let u = x * R[0] + y * R[1] + z * R[2], v = x * R[3] + y * R[4] + z * R[5]; const w = x * E[0] + y * E[1] + z * E[2], s = Math.abs(u) + Math.abs(v) + Math.abs(w) || 1; u /= s; v /= s;
  if (w < 0) { const t = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); }
  return [Math.round(u * FINESSE.normale), Math.round(v * FINESSE.normale)];
}

/** Pièce lue → nombres entiers, sommets confondus réunis, moitié gauche seulement si elle est symétrique. */
function prepare(id, p, F) {
  const nv = p.pos.length / 3, x = Int32Array.from(p.pos, (v) => Math.round(v * 1e4)), pas = F.pas(id);
  const e = Uint8Array.from({ length: nv }, (_, i) => Math.round(Math.hypot(p.lis[i * 3], p.lis[i * 3 + 1], p.lis[i * 3 + 2]) * FINESSE.trait));
  // poids sur 64, os rangés par numéro (le premier se déduit des autres : c'est le plus fort, pour ne jamais le perdre)
  const poids = [];
  for (let i = 0; i < nv; i++) {
    let l = []; for (let k = 0; k < 4; k++) { const w = Math.round(p.sw[i * 4 + k] * FINESSE.poids); if (w > 0) l.push([F.os.indexOf(p.os[p.si[i * 4 + k]]), w]); }
    l.sort((a, b) => b[1] - a[1]); l[0][1] = FINESSE.poids - l.slice(1).reduce((s, q) => s + q[1], 0); poids.push(l);
  }
  // sommets confondus : même place, même trait, mêmes os, même direction du trait
  const deV = new Int32Array(nv), rep = [], par = new Map();
  for (let i = 0; i < nv; i++) {
    const cle = `${x[i * 3]},${x[i * 3 + 1]},${x[i * 3 + 2]},${e[i]},${poids[i].join()}`, l = par.get(cle) || []; if (!l.length) par.set(cle, l);
    let w = l.find((w) => !e[i] || scal(p.lis, i * 3, p.lis, rep[w] * 3) > 0.985 * (e[i] / FINESSE.trait) ** 2);
    if (w === undefined) { w = rep.length; rep.push(i); l.push(w); }
    deV[i] = w;
  }
  let T = []; for (let t = 0; t < p.tri.length / 3; t++) { const [a, b, c] = [0, 1, 2].map((k) => deV[p.tri[t * 3 + k]]); if (a !== b && b !== c && a !== c) T.push(t); }
  const zones = [...new Set(p.zone)].sort((a, b) => a - b), sym = symetrie(p, x, T, poids, e, F);
  return { id, p, pas, x, e, poids, deV, rep, T: sym ? sym.map((s) => s[0]) : T, T2: sym ? sym.map((s) => s[1]) : null, sym: !!sym, zones, cle: `${p.tri.join()}|${p.zone.join()}|${sym ? 1 : 0}` };
}
/** Paires de triangles en miroir (gauche, droite), ou null si la pièce n'est pas symétrique. */
function symetrie(p, x, T, poids, e, F) {
  const nv = p.pos.length / 3, cases = new Map(), cle = (a, b, c, z) => `${Math.round(a / 2)},${Math.round(b / 2)},${Math.round(c / 2)},${z}`;
  for (let i = 0; i < nv; i++) { const k = cle(x[i * 3], x[i * 3 + 1], x[i * 3 + 2], p.zone[i]); if (!cases.has(k)) cases.set(k, []); cases.get(k).push(i); }
  const mir = new Int32Array(nv).fill(-1); let ecarts = 0;
  for (let i = 0; i < nv; i++) {
    let best = -1, bd = 0.94;
    for (let a = -2; a <= 2; a += 2) for (let b = -2; b <= 2; b += 2) for (let c = -2; c <= 2; c += 2) for (const j of cases.get(cle(-x[i * 3] + a, x[i * 3 + 1] + b, x[i * 3 + 2] + c, p.zone[i])) || []) {
      if (Math.abs(x[i * 3] + x[j * 3]) > 1 || Math.abs(x[i * 3 + 1] - x[j * 3 + 1]) > 1 || Math.abs(x[i * 3 + 2] - x[j * 3 + 2]) > 1) continue;
      const d = -p.nor[i * 3] * p.nor[j * 3] + p.nor[i * 3 + 1] * p.nor[j * 3 + 1] + p.nor[i * 3 + 2] * p.nor[j * 3 + 2]; if (d > bd) { bd = d; best = j; }
    }
    if (best < 0) return null;
    mir[i] = best;
    const autre = (n) => F.os.indexOf(osMiroir(F.os[n])); let de = 0; for (const [o, w] of poids[i]) { const q = poids[best].find((r) => r[0] === autre(o)); de = Math.max(de, Math.abs(w - (q ? q[1] : 0))); }
    let dc = 0; for (let k = 0; k < 3; k++) dc = Math.max(dc, Math.abs(srgb(p.col[i * 3 + k]) - srgb(p.col[best * 3 + k])));
    if (de > 6 || dc > 0.05 || Math.abs(e[i] - e[best]) > 3) ecarts++;
  }
  if (ecarts > nv * 0.01) return null;
  const tour = (a, b, c) => (a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`), ou = new Map(T.map((t) => [tour(p.tri[t * 3], p.tri[t * 3 + 1], p.tri[t * 3 + 2]), t])), r = [];
  for (const t of T) {
    const [a, b, c] = [p.tri[t * 3], p.tri[t * 3 + 1], p.tri[t * 3 + 2]], g = x[a * 3] + x[b * 3] + x[c * 3]; if (g < 0) continue; if (g === 0) return null;
    const m = ou.get(tour(mir[a], mir[c], mir[b])); if (m === undefined) return null; r.push([t, m]);
  }
  return r.length * 2 === T.length ? r : null;
}

/** Écrit une pièce dans les flux ; model : une pièce déjà écrite, taillée pareil. */
function ecrit(q, M, F) {
  const flux = FLUX.map(() => []), { p, x, e, poids, deV, rep, T } = q, nt = T.length, kp = 1e4 * q.pas;
  const met = (k, v) => { if (v < 255) flux[k].push(v); else flux[k].push(255, v & 255, v >> 8); };
  let S; // structure : ordre des sommets et des triangles
  if (M) S = M.S; else {
    const coin = (t, k) => deV[p.tri[t * 3 + k]], cote = new Map(), N = rep.length;
    T.forEach((t) => { for (let k = 0; k < 3; k++) { const c = coin(t, k) * N + coin(t, (k + 1) % 3), l = cote.get(c); if (l) l.push(t * 4 + k); else cote.set(c, [t * 4 + k]); } });
    const num = new Int32Array(N).fill(-1), fait = new Set(), nw = new Set(T.flatMap((t) => [coin(t, 0), coin(t, 1), coin(t, 2)])).size, Fr = new Front(nw, nt);
    S = { nw, triW: [], parents: [], ordreW: [], ordreT: [], ordreC: [], zoneT: [], tri: [], ordreV: [], deW: [], voisins: [], sym: q.sym ? 1 : 0 };
    let n = 0, graine = 0; const neuf = (w, a, b, o) => { num[w] = n++; S.ordreW.push(w); S.parents.push(a, b, o); return num[w]; };
    while (S.ordreT.length < nt) {
      const ed = Fr.suivante(); let t, k, a, b, c, z0 = 0;
      if (ed < 0) {
        while (fait.has(T[graine])) graine++; t = T[graine]; k = 0; let pr = n - 1;
        [a, b, c] = [0, 1, 2].map((i) => { const w = coin(t, i); if (num[w] >= 0) { met(1, n - num[w]); return (pr = num[w]); } met(1, 0); return (pr = neuf(w, pr, -1, -1)); });
      } else {
        a = Fr.b[ed]; b = Fr.a[ed];
        const r = (cote.get(S.ordreW[a] * N + S.ordreW[b]) || []).find((r) => !fait.has(r >> 2));
        if (r === undefined) { flux[0].push(0); continue; }
        t = r >> 2; k = r & 3; z0 = S.zoneT[Fr.t[ed]];
        const w = coin(t, (k + 2) % 3), g = Fr.part(a), d = Fr.arrive(b);
        if (num[w] < 0) { flux[0].push(1); c = neuf(w, b, a, Fr.o[ed]); } else { c = num[w]; if (g >= 0 && Fr.b[g] === c) flux[0].push(2); else if (d >= 0 && Fr.a[d] === c) flux[0].push(3); else { flux[0].push(4); met(1, n - c); } }
      }
      const z = q.zones.indexOf(p.zone[p.tri[t * 3]]), i = S.ordreT.length;
      flux[5].push(z === z0 ? 0 : z + 1); S.zoneT.push(z); S.triW.push(a, b, c); S.ordreT.push(t); S.ordreC.push(k); fait.add(t);
      if (ed < 0) Fr.ouvre(a, b, c, i); Fr.ouvre(b, c, a, i); Fr.ouvre(c, a, b, i);
    }
    // sommets dédoublés
    const vus = new Map(), dernier = [], zone = [], derniere = []; const essai = [];
    for (let i = 0; i < nt * 3; i++) {
      const w = S.triW[i], t = (i / 3) | 0, z = S.zoneT[t], v0 = p.tri[S.ordreT[t] * 3 + ((S.ordreC[t] + (i % 3)) % 3)], l = vus.get(w) || []; if (!l.length) vus.set(w, l);
      const memes = l.filter((u) => zone[u] === z); let v = memes.find((u) => S.ordreV[u] === v0);
      // deux sommets d'origine aux normales et aux couleurs presque égales n'en font qu'un
      if (v === undefined) v = memes.find((u) => scal(p.nor, S.ordreV[u] * 3, p.nor, v0 * 3) > 0.9995 && [0, 1, 2].every((k) => Math.abs(p.col[S.ordreV[u] * 3 + k] - p.col[v0 * 3 + k]) < 0.004));
      if (memes.length) { const d = dernier[w], s = v === undefined ? 1 : v === (zone[d] === z ? d : memes[0]) ? 0 : 2 + memes.indexOf(v); essai.push(s); }
      if (v === undefined) { v = S.ordreV.length; S.ordreV.push(v0); S.deW.push(w); zone.push(z); l.unshift(v); const j = i % 3, a = j > 0 ? S.tri[i - 1] : -1, b = j > 1 ? S.tri[i - 2] : -1; S.voisins.push(a < 0 ? derniere[z] ?? -1 : a, b); derniere[z] = v; }
      dernier[w] = v; S.tri.push(v);
    }
    if (essai.some((s) => s)) { S.sym |= 2; flux[6].push(...essai); }
  }
  const { nw, ordreW, ordreV, parents } = S, nv = ordreV.length, orig = (w) => rep[ordreW[w]], oW = M ? Int32Array.from(ordreW, (w) => M.q.rep[w]) : Int32Array.from({ length: nw }, (_, w) => orig(w));
  // positions
  const pos = new Int32Array(nw * 3), droite = M ? [] : 0, d = new Int32Array(nw * 3);
  for (let w = 0; w < nw; w++) for (let k = 0; k < 3; k++) pos[w * 3 + k] = Math.round(x[oW[w] * 3 + k] / kp);
  if (M) for (let k = 0; k < 3; k++) {   // droite qui passe au mieux d'une pièce à l'autre
    let sx = 0, sy = 0, xx = 0, xy = 0; for (let w = 0; w < nw; w++) { const a = M.pos[w * 3 + k], b = pos[w * 3 + k]; sx += a; sy += b; xx += a * a; xy += a * b; }
    let a = (nw * xy - sx * sy) / (nw * xx - sx * sx || 1), b = (sy - a * sx) / nw; if (k === 0 && S.sym & 1) { a = xy / (xx || 1); b = 0; } droite.push(+a.toPrecision(7), +b.toFixed(2));
  }
  for (let w = 0; w < nw; w++) { const [a, b, o] = parents.slice(w * 3, w * 3 + 3); for (let k = 0; k < 3; k++) {
    if (M) { const r = pos[w * 3 + k] - Math.round(M.pos[w * 3 + k] * droite[k * 2] + droite[k * 2 + 1]), v = a < 0 ? 0 : b < 0 ? d[a * 3 + k] : Math.round((d[a * 3 + k] + d[b * 3 + k]) / 2); d[w * 3 + k] = r; met(2 + k, zig(r - v)); } else met(2 + k, zig(pos[w * 3 + k] - (a < 0 ? 0 : b < 0 ? pos[a * 3 + k] : pos[a * 3 + k] + pos[b * 3 + k] - pos[o * 3 + k])));
  } }
  // normales et trait
  const G = normalesDe(pos, S.triW, nt, nw, S.sym & 1), Sn = new Float32Array(nw * 3), trait = new Uint8Array(nw), premierV = new Int32Array(nw).fill(-1); S.deW.forEach((w, v) => { if (premierV[w] < 0) premierV[w] = v; });
  const oV = Int32Array.from(ordreV);
  for (let w = 0; w < nw; w++) {
    const o = oW[w], A = e[o] ? p.lis : p.nor, i = (e[o] ? o : oV[premierV[w]]) * 3, l = Math.hypot(A[i], A[i + 1], A[i + 2]) || 1;
    attendue(G, w * 3, M && M.Sn, M && M.G, DIRECTION); const [u, v] = plie(A[i] / l, A[i + 1] / l, A[i + 2] / l); met(7, zig(u)); met(8, zig(v)); deplie(u, v, Sn, w * 3);
    const a = parents[w * 3]; trait[w] = e[o]; met(9, zig(trait[w] - (M ? M.trait[w] : a < 0 ? FINESSE.trait : trait[a])));
  }
  const P = new Int32Array(nv * 3); for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) P[v * 3 + k] = pos[S.deW[v] * 3 + k];
  const GV = normalesDe(P, S.tri, nt, nv, S.sym & 1), nor = new Float32Array(nv * 3), sorte = new Uint8Array(nv), col = new Uint8Array(nv * 3);
  for (let v = 0; v < nv; v++) {
    const o = oV[v] * 3, w = S.deW[v] * 3; sorte[v] = scal(p.nor, o, Sn, w) > 0.9994 ? 0 : 1; flux[10].push(sorte[v]);
    if (sorte[v]) { attendue(GV, v * 3, M && M.sorte[v] ? M.nor : null, M && M.GV, DIRECTION); const [a, b] = plie(p.nor[o], p.nor[o + 1], p.nor[o + 2]); met(11, zig(a)); met(12, zig(b)); deplie(a, b, nor, v * 3); } else for (let k = 0; k < 3; k++) nor[v * 3 + k] = Sn[w + k];
    const a = S.voisins[v * 2], b = S.voisins[v * 2 + 1], c = [0, 1, 2].map((k) => { col[v * 3 + k] = Math.round(srgb(p.col[o + k]) * FINESSE.couleur); return col[v * 3 + k] - (M ? M.col[v * 3 + k] : a < 0 ? 0 : b < 0 ? col[a * 3 + k] : (col[a * 3 + k] + col[b * 3 + k]) >> 1); });
    flux[15].push(zig(c[1])); flux[16].push(zig(c[0] - c[1])); flux[17].push(zig(c[2] - c[1]));
  }
  // os et poids
  const jeux = M ? M.jeux.map((l) => [...l]) : [], jeu = [], sw = [], trouve = (l, b) => { const q = l.find((r) => r[0] === b); return q ? q[1] : 0; };
  for (let w = 0; w < nw; w++) {
    const L = poids[oW[w]], a = parents[w * 3], b = parents[w * 3 + 1], bons = (j) => j !== undefined && jeux[j].length === L.length && L.every(([o]) => jeux[j].includes(o));
    let j;
    if (M ? bons(M.jeu[w]) : a >= 0 && bons(jeu[a])) { flux[13].push(0); j = M ? M.jeu[w] : jeu[a]; } else if (b >= 0 && bons(jeu[b])) { flux[13].push(1); j = jeu[b]; } else {
      j = jeux.findIndex((_, i) => bons(i) && i < 250); if (j >= 0) flux[13].push(j + 3); else { j = jeux.length; const l = L.map((r) => r[0]); jeux.push(l); flux[13].push(2, l.length, ...l); }
    }
    jeu.push(j); const W = jeux[j].map((o) => [o, trouve(L, o)]); sw.push(W);
    for (let k = 1; k < W.length; k++) { const o = W[k][0]; flux[14].push(zig(W[k][1] - (M ? (M.jeu[w] === j ? M.sw[w][k][1] : 0) : a < 0 ? 0 : b < 0 ? trouve(sw[a], o) : (trouve(sw[a], o) + trouve(sw[b], o)) >> 1))); }
  }
  // triangles cachés par l'équipement
  const noms = Object.keys(p.masques || {}).filter((n) => p.masques[n].some((v) => v)).sort(), T2 = q.T2 && new Map(q.T.map((t, i) => [t, q.T2[i]])), caches = {};
  for (const n of noms) {
    const m = p.masques[n], l1 = S.ordreT.map((t) => m[t]), l2 = T2 ? S.ordreT.map((t) => m[T2.get(t)]) : null, av = M && M.caches[n]; caches[n] = l1;
    const bits = (f) => { for (let i = 0; i < nt; i += 8) { let b = 0; for (let k = 0; k < 8 && i + k < nt; k++) if (f(i + k)) b |= 1 << k; flux[18].push(b); } };
    bits((t) => l1[t] ^ (av ? av[t] : 0)); if (l2) bits((t) => l1[t] ^ l2[t]);
  }
  return { q, S, pos, G, Sn, GV, nor, sorte, trait, col, jeux, jeu, sw, caches, flux, noms, droite, nt, nv, nw };
}

/** [[id, pièce lue]…] et la fiche de la race → { texte, bilan }. */
export async function ranger(liste, FICHE) {
  const os = FICHE.os(), zones = [], F = { os, pas: FICHE.pas || (() => 2.5e-4) }, ecrites = [], modeles = new Map(), noms = [], detail = [];
  for (const [id0, p0] of liste) {
    const [id, p1] = FICHE.range ? FICHE.range(id0, p0) : [id0, p0], p = { ...p1 };
    p.zone = Uint8Array.from(p.zone, (z) => { const n = p.zones[z]; let i = zones.indexOf(n); if (i < 0) i = zones.push(n) - 1; return i; });
    const q = prepare(id, p, F), M = modeles.get(q.cle), r = ecrit(q, M || null, F); r.modele = M ? ecrites.indexOf(M) : -1;
    if (!M) modeles.set(q.cle, r);
    for (const n of r.noms) if (!noms.includes(n)) noms.push(n);
    ecrites.push(r); delete q.cle;
  }
  const flux = FLUX.map((_, k) => ecrites.map((r) => r.flux[k]).flat());
  const tete = { os, zones, masques: noms, flux: flux.map((f) => f.length), pieces: ecrites.map((r) => [r.q.id, r.S.sym, r.modele, r.nw, r.nt, r.nv, r.q.pas, r.q.zones, r.noms.map((n) => noms.indexOf(n)), r.droite, r.flux.map((f) => f.length)]) };
  const t = new TextEncoder().encode(JSON.stringify(tete)), o = new Uint8Array(4 + t.length + tete.flux.reduce((s, n) => s + n, 0)); o.set([t.length & 255, (t.length >> 8) & 255, t.length >> 16, 1]); o.set(t, 4);
  let c = 4 + t.length; for (const f of flux) { o.set(f, c); c += f.length; }
  const serre = (b) => deflateRawSync(b, { level: 9, memLevel: 9 }), z = serre(o), texte = z.toString('base64');
  // relecture de contrôle
  const B = ouvre(o, os); let pire = 0, triangles = 0;
  for (const r of ecrites) { const e = compare(r.q, B.piece(r.q.id), F); triangles += B.piece(r.q.id).nt; pire = Math.max(pire, e.pos); if (e.mal) throw new Error(`banque : « ${r.q.id} » est mal relue : ${e.mal}`); detail.push([r.q.id, serre(Uint8Array.from(r.flux.flat())).length, r.S.sym & 1 ? 'sym' : '', r.modele >= 0 ? `comme ${ecrites[r.modele].q.id}` : '', `${B.piece(r.q.id).nt} tri`, e.dit]); }
  detail.sort((a, b) => b[1] - a[1]);
  return { texte, octets: o, bilan: { triangles, detail: detail.map((d) => `${String(d[1]).padStart(6)} o  ${d[0].padEnd(28)} ${d[4].padEnd(9)} ${d[2].padEnd(4)}${d[3].padEnd(34)} ${d[5]}`).join('\n') + '\n' + FLUX.map((n, k) => `${n} ${flux[k].length}→${serre(Uint8Array.from(flux[k])).length}`).join('  ') + `  entête ${t.length}→${serre(t).length}`, resume: `${ecrites.filter((r) => r.S.sym & 1).length} symétriques, ${ecrites.filter((r) => r.modele >= 0).length} écrites par différence, écart de position ≤ ${(pire * 1000).toFixed(2)} mm` } };
}

/** Compare la pièce relue à l'originale : mêmes triangles, mêmes attributs à la précision voulue. */
function compare(q, r, F) {
  const { p, x } = q, ent = (v) => Math.round((v * 1e4) / 6), cases = new Map(), n = r.nv;
  for (let i = 0; i < n; i++) { const k = `${ent(r.pos[i * 3])},${ent(r.pos[i * 3 + 1])},${ent(r.pos[i * 3 + 2])}`; if (!cases.has(k)) cases.set(k, []); cases.get(k).push(i); }
  let pos = 0, ang = 0, col = 0, pds = 0, perdus = 0, angM = 0, nb = 0; const utile = new Set([...q.T, ...(q.T2 || [])].flatMap((t) => [p.tri[t * 3], p.tri[t * 3 + 1], p.tri[t * 3 + 2]])), am = [], cm = [];
  for (const i of utile) {
    const c = [0, 1, 2].map((k) => ent(p.pos[i * 3 + k])); let best = null, bs = 1e9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (const j of cases.get(`${c[0] + a},${c[1] + b},${c[2] + d}`) || []) {
      if (r.zone[j] !== p.zone[i]) continue;
      const dp = Math.max(...[0, 1, 2].map((k) => Math.abs(p.pos[i * 3 + k] - r.pos[j * 3 + k]))), da = Math.acos(Math.min(1, scal(p.nor, i * 3, r.nor, j * 3))), dc = Math.max(...[0, 1, 2].map((k) => Math.abs(srgb(p.col[i * 3 + k]) - srgb(r.col[j * 3 + k]))));
      const s = dp * 1000 + da * 3 + dc * 3; if (s < bs) { bs = s; best = [dp, da, dc, j]; }
    }
    if (!best) { perdus++; continue; }
    pos = Math.max(pos, best[0]); am.push(best[1]); cm.push(best[2]);
    for (const [o, w] of q.poids[i]) { let s = 0; for (let k = 0; k < 4; k++) if (r.si[best[3] * 4 + k] === o) s += r.sw[best[3] * 4 + k]; pds = Math.max(pds, Math.abs(w / FINESSE.poids - s)); }
  }
  am.sort((a, b) => a - b); cm.sort((a, b) => a - b); ang = am[Math.floor(am.length * 0.99)] * 57.3; col = cm[Math.floor(cm.length * 0.99)] * 255;
  const mal = perdus ? `${perdus} sommets perdus` : r.nt !== q.T.length * (q.sym ? 2 : 1) ? 'nombre de triangles' : pos > q.pas * 0.5 + 1.2e-4 ? `position ${pos}` : ang > 6 ? `normales ${ang.toFixed(1)}°` : col > 12 ? `couleurs ${col.toFixed(0)}` : pds > 0.12 ? `poids ${pds.toFixed(2)}` : '';
  return { pos, mal, dit: `pos ${(pos * 1000).toFixed(2)} mm, normale ${ang.toFixed(1)}°, couleur ${col.toFixed(0)}/255, poids ${pds.toFixed(2)}` };
}
