// Ce qui se répète : chaque sorte d'objet est un seul appel de dessin ; on ne recopie dans les tampons que ce que la caméra voit.
import * as THREE from 'three';
import { min, max, hypot, floor } from './outils.js';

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

/**
 * Un modèle répété : objets = [{x, y, z, sx, sy, rot, tilt?, col?}], niveaux = [{geo, mat, jusque}] (du plus près au plus loin).
 */
export class Lot {
  constructor(groupe, nom, objets, niveaux, { haut, rayon, ordre = 1, portee = Infinity, arbre = false }) {
    const n = objets.length;
    Object.assign(this, { n, nb: 0, haut, rayon, portee, niveaux, arbre });
    this.pos = new Float32Array(n * 4); this.mats = new Float32Array(n * 16); this.cols = new Float32Array(n * 3);
    objets.forEach((o, k) => {
      this.pos.set([o.x, o.y, o.z, o.sx], k * 4);
      _m4.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.tilt || 0, o.rot, o.tilt2 || 0)), _s.set(o.sx, o.sy ?? o.sx, o.sx)).toArray(this.mats, k * 16);
      this.cols.set(o.col || [1, 1, 1], k * 3);
    });
    this.maille = niveaux.map((l, q) => {
      const im = new THREE.InstancedMesh(l.geo, l.mat, max(1, n));
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, n) * 3), 3);
      im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true;
      im.renderOrder = ordre + q * 0.1; im.name = `${nom}-${q}`; im.matrixAutoUpdate = false;
      groupe.add(im);
      return { im, t: new Tampon(im.instanceMatrix), tc: new Tampon(im.instanceColor), n: 0 };
    });
    this.ordre = new Uint16Array(n); this.dist = new Float32Array(n);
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
  }

  /** Remplit les tampons. `demi` raccourcit toutes les distances, `plafond` celle du modèle détaillé. */
  remplir(demi, plafond) {
    const { ordre, dist, maille, nb } = this;
    for (const l of maille) l.n = 0;
    for (let j = 0; j < nb; j++) {
      const k = ordre[j];
      let q = 0;
      while (q < maille.length - 1 && dist[j] > (q ? this.niveaux[q].jusque * demi : min(this.niveaux[0].jusque * demi, plafond))) q++;
      const l = maille[q], i = l.n++, M = l.im.instanceMatrix.array, T = l.im.instanceColor.array;
      for (let a = 0; a < 16; a++) M[i * 16 + a] = this.mats[k * 16 + a];
      for (let a = 0; a < 3; a++) T[i * 3 + a] = this.cols[k * 3 + a];
    }
    for (const l of maille) {
      l.im.count = l.n; l.im.visible = l.n > 0;
      if (l.n) { l.t.envoyer(l.n); l.tc.envoyer(l.n); }
    }
  }
}

export const CASE = 4, N_CASES = 50, BORD = (CASE * N_CASES) / 2;

/** Une sorte de plante : toutes ses positions rangées par case de 4 m, dans l'ordre où elles disparaissent au loin. */
export class Semis {
  constructor(groupe, nom, geo, matiere, liste, capacite, { source = null, de = -Infinity, a = Infinity } = {}) {
    this.de = de; this.a = a;                       // distances (m) entre lesquelles ce modèle sert
    if (source) { this.debut = source.debut; this.data = source.data; } else this.ranger(liste);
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

  ranger(liste) {
    const cases = Array.from({ length: N_CASES * N_CASES }, () => []);
    for (const o of liste) {
      const i = floor((o.x + BORD) / CASE), j = floor((o.z + BORD) / CASE);
      if (i >= 0 && j >= 0 && i < N_CASES && j < N_CASES) cases[j * N_CASES + i].push(o);
    }
    this.debut = new Uint32Array(cases.length + 1);
    this.data = new Float32Array(liste.length * 7);
    let q = 0;
    cases.forEach((l, k) => {
      this.debut[k] = q;
      l.forEach((o, r) => { this.data.set([o.x, o.y, o.z, o.s, o.rot, (r + 0.5) / l.length, o.v], q * 7); q++; });
    });
    this.debut[cases.length] = q;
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
