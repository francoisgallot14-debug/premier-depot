// Ce qui se répète : chaque sorte d'objet est un seul appel de dessin ; on ne recopie dans les tampons que ce que la caméra voit.
import * as THREE from 'three';
import { min, max, hypot, floor } from './outils.js';
import { ecartCime } from './cime.js';

const FONDU = 0.3;       // secondes pour qu'une cime s'efface ou revienne

/** On voit jusque-là en « belle » (mètres) : sert à raccourcir les portées en « économie ». */
const VUE_BELLE = 62;

// ───────────────────────── Lots d'objets fixes, triés et découpés selon la vue ─────────────────────────

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Tampon d'instances réécrit sans créer d'objet ; n'envoie que la partie utile. */
export class Tampon {
  constructor(attr) { this.a = attr; this.plage = { start: 0, count: 0 }; attr.setUsage(THREE.DynamicDrawUsage); }

  envoyer(count) {
    this.plage.start = 0; this.plage.count = count * this.a.itemSize;
    this.a.updateRanges.length = 0;
    this.a.updateRanges.push(this.plage);
    this.a.needsUpdate = true;
  }
}

/** Le pied d'un arbre sans sa cime : les mêmes sommets, moins de triangles. haut : on ne garde que ce qui est plus bas (m, à l'échelle 1). */
export function sansCime(geo, haut) {
  const g = new THREE.BufferGeometry(), { array } = geo.index, y = geo.attributes.position, k = geo.attributes.aUvk, garde = [];
  for (let i = 0; i < array.length; i += 3) if ([0, 1, 2].every((j) => k.getZ(array[i + j]) > 0.5) && [0, 1, 2].some((j) => y.getY(array[i + j]) < haut)) garde.push(array[i], array[i + 1], array[i + 2]);
  for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
  g.setIndex(garde);
  return g;
}

/**
 * Un modèle répété : objets = [{x, y, z, sx, sy, rot, tilt?, col?}], niveaux = [{geo, mat, jusque}] (du plus près au plus loin).
 * nu : { geo, mat } pour les arbres dont la cime est effacée (voir cime.js) : on ne dessine que leur pied.
 */
export class Lot {
  constructor(groupe, nom, objets, niveaux, { haut, rayon, ordre = 1, portee = Infinity, arbre = false, nu = null }) {
    const n = objets.length;
    Object.assign(this, { nom, n, nb: 0, haut, rayon, portee, niveaux, arbre, fins: niveaux.length });
    this.pos = new Float32Array(n * 4); this.mats = new Float32Array(n * 16); this.cols = new Float32Array(n * 3);
    objets.forEach((o, k) => {
      this.pos.set([o.x, o.y, o.z, o.sx], k * 4);
      _m4.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.tilt || 0, o.rot, o.tilt2 || 0)), _s.set(o.sx, o.sy ?? o.sx, o.sx)).toArray(this.mats, k * 16);
      this.cols.set(o.col || [1, 1, 1], k * 3);
    });
    this.maille = (nu ? [...niveaux, nu] : niveaux).map((l, q) => {
      const im = new THREE.InstancedMesh(l.geo, l.mat, max(1, n)), cime = nu && new THREE.InstancedBufferAttribute(new Float32Array(max(1, n)), 1);
      if (cime) l.geo.setAttribute('aCime', cime);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, n) * 3), 3);
      im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true;
      im.renderOrder = ordre + q * 0.1; im.name = `${nom}-${q}`; im.matrixAutoUpdate = false;
      groupe.add(im);
      return { im, t: new Tampon(im.instanceMatrix), tc: new Tampon(im.instanceColor), tk: cime && new Tampon(cime), n: 0 };
    });
    this.ordre = new Uint16Array(n); this.dist = new Float32Array(n); 
    this.nus = nu && new Uint8Array(n); this.cimes = nu && new Float32Array(n).fill(-1);      // nus : 1 = sa cime doit s'effacer ; cimes : où elle en est (1 = effacée, -1 = hors de vue)
    this.vus = nu && new Uint8Array(n);
  }

  /** Efface les objets à moins de r mètres de (x, z) : on a bâti là. */
  raser(x, z, r) {
    const { pos, mats, n } = this;
    for (let k = 0, i = 0; k < n; k++, i += 4) {
      const dx = pos[i] - x, dz = pos[i + 2] - z, R = r + pos[i + 3] * 0.4;
      if (dx * dx + dz * dz < R * R) mats.fill(0, i * 4, i * 4 + 11);
    }
  }

  /** Garde ce que la caméra voit, du plus proche au plus loin. */
  trier(vue, ex, ez, loin) {
    const { pos, ordre, dist } = this;
    const lim = min(this.portee * (loin / VUE_BELLE), loin);
    let nb = 0;
    for (let k = 0; k < this.n; k++) {
      const x = pos[k * 4], y = pos[k * 4 + 1], z = pos[k * 4 + 2], s = pos[k * 4 + 3];
      const d = Math.sqrt((x - ex) * (x - ex) + (z - ez) * (z - ez));   // hypot crée des nombres jetables
      if (d > lim + 2 || !vue(x, y + this.haut * s, z, this.rayon * s)) continue;
      let j = nb++;                                        // tri par insertion : peu d'objets
      while (j > 0 && dist[j - 1] > d) { dist[j] = dist[j - 1]; ordre[j] = ordre[j - 1]; j--; }
      dist[j] = d; ordre[j] = k;
    }
    this.nb = nb;
    if (!this.nus) return;
    this.vus.fill(0);
    for (let j = 0; j < nb; j++) this.vus[ordre[j]] = 1;
    for (let k = 0; k < this.n; k++) if (!this.vus[k]) this.cimes[k] = -1;
  }

  /** Chaque cime en vue s'efface ou revient, en douceur ; celle qui entre dans l'image y entre déjà comme il faut. Rend vrai si quelque chose a changé. */
  cimer(dt, ex, ey, ez) {
    const { pos, ordre, nus, cimes, nb } = this, pas = dt / FONDU; let change = false;
    for (let j = 0; j < nb; j++) {
      const k = ordre[j], i = k * 4, e = ecartCime(pos[i], pos[i + 1], pos[i + 2], pos[i + 3], ex, ey, ez), c = cimes[k];
      const but = nus[k] = e < (nus[k] && c >= 0 ? 0.8 : 0) ? 1 : 0;      // un peu de marge pour revenir : pas d'aller-retour sur le bord
      if (c === but) continue;
      cimes[k] = c < 0 ? but : but > c ? min(1, c + pas) : max(0, c - pas);
      change = true;
    }
    return change;
  }

  /** Remplit les tampons. `demi` raccourcit toutes les distances, `plafond` celle du modèle détaillé, `recul` les allonge toutes (l'œil est monté). */
  remplir(demi, plafond, recul = 0) {
    const { ordre, dist, maille, nb, fins, cimes } = this;
    for (const l of maille) l.n = 0;
    for (let j = 0; j < nb; j++) {
      const k = ordre[j];
      let q = 0;
      if (cimes && cimes[k] >= 1) q = fins;
      else while (q < fins - 1 && dist[j] > (q ? this.niveaux[q].jusque * demi + recul : min(this.niveaux[0].jusque * demi + recul, plafond))) q++;
      const l = maille[q], i = l.n++, M = l.im.instanceMatrix.array, T = l.im.instanceColor.array;
      for (let a = 0; a < 16; a++) M[i * 16 + a] = this.mats[k * 16 + a];
      for (let a = 0; a < 3; a++) T[i * 3 + a] = this.cols[k * 3 + a];
      if (cimes) l.tk.a.array[i] = max(0, cimes[k]);
    }
    for (const l of maille) {
      l.im.count = l.n; l.im.visible = l.n > 0;
      if (l.n) { l.t.envoyer(l.n); l.tc.envoyer(l.n); l.tk?.envoyer(l.n); }
    }
  }
}

export const CASE = 4, N_CASES = 50, BORD = (CASE * N_CASES) / 2;

/** Une sorte de plante : toutes ses positions rangées par case de 4 m, dans l'ordre où elles disparaissent au loin. */
export class Semis {
  constructor(groupe, nom, geo, matiere, liste, capacite, { source = null, de = -Infinity, a = Infinity } = {}) {
    this.de = de; this.a = a;                       // distances (m) entre lesquelles ce modèle sert
    let r = source || liste.range;
    if (!r) { r = liste.range = Semis.ranger(liste); liste.length = 0; }       // rangé une fois pour toutes, bien plus léger que la liste : il resservira à la prochaine visite
    this.debut = r.debut; this.data = source ? r.data : r.data.slice();                    // à nous : raser() écrit dedans
    this.cap = min(capacite, max(1, this.data.length / 7));
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index;
    for (const n of ['position', 'normal', 'color', 'aK']) g.setAttribute(n, geo.attributes[n]);
    this.tampon = new THREE.InstancedInterleavedBuffer(new Float32Array(this.cap * 7), 7, 1);
    this.tampon.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPose', new THREE.InterleavedBufferAttribute(this.tampon, 4, 0));
    g.setAttribute('aVar', new THREE.InterleavedBufferAttribute(this.tampon, 3, 4));
    g.instanceCount = 0;
    this.geo = g; this.n = 0; this.plage = { start: 0, count: 0 };
    this.mesh = new THREE.Mesh(g, matiere);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    this.mesh.name = nom;
    groupe.add(this.mesh);
  }

  /** Range une liste de plantes par case → { debut, data }. */
  static ranger(liste) {
    const cases = Array.from({ length: N_CASES * N_CASES }, () => []);
    for (const o of liste) {
      const i = floor((o.x + BORD) / CASE), j = floor((o.z + BORD) / CASE);
      if (i >= 0 && j >= 0 && i < N_CASES && j < N_CASES) cases[j * N_CASES + i].push(o);
    }
    const debut = new Uint32Array(cases.length + 1), data = new Float32Array(liste.length * 7);
    let q = 0;
    cases.forEach((l, k) => {
      debut[k] = q;
      l.forEach((o, r) => { data.set([o.x, o.y, o.z, o.s, o.rot, (r + 0.5) / l.length, o.v], q * 7); q++; });
    });
    debut[cases.length] = q;
    return { debut, data };
  }

  /** Coupe tout ce qui pousse à moins de r mètres de (x, z). */
  raser(x, z, r) {
    const c = (v) => max(0, min(N_CASES - 1, floor((v + BORD) / CASE))), d = this.data;
    for (let j = c(z - r); j <= c(z + r); j++) for (let i = c(x - r); i <= c(x + r); i++) {
      const k = j * N_CASES + i;
      for (let q = this.debut[k] * 7; q < this.debut[k + 1] * 7; q += 7) if ((d[q] - x) * (d[q] - x) + (d[q + 2] - z) * (d[q + 2] - z) < r * r) d[q + 3] = 0;
    }
  }

  /** Ajoute les plantes d'une case dont le bord le plus proche est à `d` mètres (portée R). */
  case(k, d, R, densite) {
    const a = this.debut[k], n = this.debut[k + 1] - a;
    if (!n || d < this.de || d >= this.a) return;
    const garde = min(1, (1 - max(0, d) / R) / 0.6) * densite;
    const nb = min(Math.ceil(n * garde), this.cap - this.n);
    if (nb <= 0) return;
    const src = this.data, dst = this.tampon.array;
    for (let i = a * 7, j = this.n * 7, e = i + nb * 7; i < e; i++, j++) dst[j] = src[i];
    this.n += nb;
  }

  finir() {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.plage.start = 0; this.plage.count = this.n * 7;
    this.tampon.updateRanges.length = 0; this.tampon.updateRanges.push(this.plage);
    this.tampon.needsUpdate = true;
  }
}
