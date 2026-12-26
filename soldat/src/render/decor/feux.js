// Tout ce qui éclaire : flammes, halos, et la lumière chaude posée sur ce qui entoure les trois feux les plus proches.
import * as THREE from 'three';
import { shared } from '../materials.js';
import { AIR, BLEME, BORD_GLSL, NB_FEUX, poserFeu } from '../scene.js';
import { sin, exp, min } from './outils.js';

/**
 * Les sortes de lumières. flamme : [largeur, hauteur] en mètres (absente : pas de flamme). halo : taille de la lueur.
 * eclat : force du halo (1 = normale) ; c : couleur ; rayon : jusqu'où elle éclaire ; force : 0 à 1 ; vacille : tremblement.
 * plat : la lueur est couchée par terre, sans cœur vif (une flaque de lumière, pas une boule).
 */
export const GENRES = {
  feu: { flamme: [1.15, 1.45], halo: 4.6, c: [1.0, 0.52, 0.18], rayon: 9.5, force: 1.0, vacille: 0.16, h: 0.5, eclat: 0.72 },
  lanterne: { halo: 1.9, c: [1.0, 0.66, 0.30], rayon: 6.5, force: 0.8, vacille: 0.05 },
  fenetre: { halo: 1.7, c: [1.0, 0.60, 0.26], rayon: 5, force: 0.6, vacille: 0.03 },
  veilleur: { flamme: [0.34, 0.46], halo: 1.5, c: [1.0, 0.62, 0.26], rayon: 5, force: 0.6, vacille: 0.12, h: 0.12 },
  glace: { halo: 2.6, c: [0.42, 0.74, 1.0], rayon: 4.5, force: 0.42, vacille: 0.02 },
  forge: { flamme: [0.7, 0.62], halo: 3.0, c: [1.0, 0.42, 0.12], rayon: 6.5, force: 0.8, vacille: 0.14, h: 0.2, eclat: 0.8 },
  guet: { flamme: [0.9, 1.15], halo: 4.4, c: [1.0, 0.56, 0.20], rayon: 11, force: 0.7, vacille: 0.14, h: 0.4, eclat: 0.85 },        // en haut de la tour : on la voit de loin
  relais: { halo: 1.7, c: [1.0, 0.58, 0.20], rayon: 7.5, force: 0.6, vacille: 0.05, eclat: 0.42, h: 0.35 },                          // discrète : on doit voir la lanterne, pas une boule de feu
  flaque: { halo: 6.4, c: [1.0, 0.62, 0.24], rayon: 1, force: 0, vacille: 0.05, eclat: 1.05, plat: true },                           // la lueur qu'une lanterne de relais laisse par terre
  chandelle: { halo: 1.5, c: [1.0, 0.62, 0.24], rayon: 3.6, force: 0.4, vacille: 0.10, eclat: 0.55 },
  bouteilles: { halo: 1.9, c: [0.50, 0.82, 1.0], rayon: 3.5, force: 0.4, vacille: 0.03, eclat: 0.7 },
  spores: { halo: 3.4, c: [0.32, 0.95, 0.80], rayon: 5.5, force: 0.55, vacille: 0.04 },
  coffre: { halo: 1.8, c: [1.0, 0.78, 0.34], rayon: 2.8, force: 0.3, vacille: 0.06, eclat: 0.55 },
  coffre_rare: { halo: 2.6, c: [0.62, 0.70, 1.0], rayon: 4, force: 0.6, vacille: 0.05, pres: 15, eclat: 0.8 },   // on ne la voit qu'à moins de 15 m
  objet: { halo: 1.3, c: [1.0, 0.86, 0.46], rayon: 2.0, force: 0.22, vacille: 0.12, eclat: 0.6 },
  passage: { halo: 7, c: [0.95, 0.90, 0.75], rayon: 8, force: 0.35, vacille: 0.02 },
  veilleuse: { flamme: [7.2, 10.6], halo: 30, c: [1.0, 0.62, 0.30], rayon: 44, force: 0.32, vacille: 0.07, h: 3 },
};

/** Images tournées vers la caméra, une seule fois dessinées. `extra` : colonnes de plus pour chaque image. */
export function panneaux(nom, cap, attrs, vertexShader, fragmentShader, options) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = {};
  for (const [n, k] of Object.entries(attrs)) { a[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a[n]); }
  g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uTime: shared.uTime, uEye: shared.uEye, uHero: shared.uHero, uAir: { value: AIR }, ...BLEME }, vertexShader: `${BORD_GLSL}${vertexShader}`, fragmentShader, ...options });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.name = nom;
  return { mesh, a, g };
}

export function creerFeux(cap) {
  const liste = [];                                       // { genre, x, y, z, taille, force (voulue), k (actuelle) }
  const flammes = panneaux('flammes', cap, { aP: 4, aT: 4 }, `attribute vec4 aP, aT; uniform float uTime; uniform vec3 uEye; varying vec2 vP; varying float vT, vK;
    void main() {
      vec3 w = aP.xyz; vec3 c = normalize(vec3(uEye.z - w.z, 0.0, w.x - uEye.x));
      w += c * position.x * aT.x * 0.5 * (0.55 + 0.45 * aT.z) + vec3(0.0, position.y * aT.y * aT.z, 0.0);
      vP = position.xy; vT = uTime * (1.15 - 0.05 * min(aT.y, 8.0)) + aP.w * 31.0; vK = aT.z;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (aT.z < 0.01 || horsBleme(aP.xz) < 0.4) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, `varying vec2 vP; varying float vT, vK;
    // une langue de feu : 1 au cœur, 0 au bord
    float langue(vec2 p, float cx, float l, float h, float v) {
      float y = p.y / h; if (y > 1.0) return 0.0;
      float x = p.x - cx * (1.0 - 0.5 * y) + (sin(y * 5.0 - vT * 7.0 * v + cx * 9.0) * 0.16 + sin(y * 11.0 - vT * 11.0 * v) * 0.06) * y;
      float w = l * smoothstep(-0.12, 0.30, y) * pow(max(1.0 - y, 0.0), 0.72);
      return 1.0 - abs(x) / max(w, 0.001);
    }
    void main() {
      float d = max(langue(vP, 0.0, 0.52, 0.80 + 0.10 * sin(vT * 5.3), 1.0), max(langue(vP, -0.40, 0.34, 0.52 + 0.10 * sin(vT * 6.7 + 1.0), 1.25), langue(vP, 0.42, 0.34, 0.56 + 0.10 * sin(vT * 6.1 + 2.0), 1.15)));
      float bas = 1.0 - vP.y;
      float bord = smoothstep(0.0, 0.10, d), moyen = smoothstep(0.26, 0.40, d * (0.5 + 0.7 * bas)), coeur = smoothstep(0.48, 0.62, d * (0.25 + bas));
      vec3 c = mix(vec3(0.93, 0.27, 0.07), vec3(1.0, 0.58, 0.13), moyen); c = mix(c, vec3(1.0, 0.92, 0.58), coeur);
      float a = bord * smoothstep(0.0, 0.05, vP.y);
      // étincelles qui montent
      for (int i = 0; i < 5; i++) {
        float f = float(i), t = fract(vT * (0.23 + 0.05 * f) + f * 0.37); vec2 q = vec2(sin(f * 4.1 + t * 5.0) * (0.15 + 0.5 * t), 0.25 + t * 0.75);
        float e = smoothstep(0.045, 0.0, length((vP - q) * vec2(1.0, 1.35))) * (1.0 - t); c = mix(c, vec3(1.0, 0.75, 0.3), e); a = max(a, e);
      }
      gl_FragColor = vec4(c * a, a * 0.96);
    }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  flammes.mesh.renderOrder = 6.2;
  const halos = panneaux('halos', cap, { aP: 4, aC: 4, aB: 2 }, `attribute vec4 aP, aC; attribute vec2 aB; uniform float uTime; uniform vec3 uEye, uHero; varying vec2 vP; varying vec3 vC; varying float vCoeur;
    void main() {
      vec3 w = aP.xyz, v = normalize(uEye - w), c = normalize(vec3(v.z, 0.0, -v.x)), h = cross(v, c); float d = distance(w, uEye);
      vec2 e = vec2(position.x, position.y * 2.0 - 1.0); vP = e; vCoeur = step(0.0, aB.y);
      if (aB.y < 0.0) { w += vec3(e.x, 0.0, -e.y) * aP.w * 0.5; w += normalize(uEye - w) * 0.7; }      // couchée : chaque coin avance vers l'œil, l'image ne bouge pas et les bosses du sol ne la coupent plus
      else w += (c * e.x + h * e.y) * aP.w * 0.5 + v * min(aP.w * 0.25, d * 0.4);       // un peu devant l'objet, pour ne pas être coupé
      float t = 1.0 + abs(aB.y) * (sin(uTime * 9.0 + aP.x) + 0.6 * sin(uTime * 15.7 + aP.z * 2.0));
      float pres = aB.x > 0.0 ? smoothstep(aB.x, aB.x * 0.6, distance(aP.xz, uHero.xz)) : 1.0;
      vC = aC.rgb * aC.a * t * pres * horsBleme(aP.xz) * smoothstep(1.5, 6.5, d) * mix(1.0, 1.0 - smoothstep(38.0, 72.0, d), step(aP.w, 20.0));
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (aC.a < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, `varying vec2 vP; varying vec3 vC; varying float vCoeur;
    void main() { float d = length(vP), k = max(0.0, 1.0 - d); gl_FragColor = vec4(vC * (k * k * 0.55 + 0.45 * vCoeur * exp(-d * d * 26.0) * step(d, 1.0)), 1.0); }`, { blending: THREE.AdditiveBlending });
  halos.mesh.renderOrder = 6.4;

  const { aP: fP, aT: fT } = flammes.a, { aP: hP, aC: hC, aB: hB } = halos.a;
  let sale = true;
  const slots = Array.from({ length: NB_FEUX }, () => ({ i: -1, k: 0 })), voulu = new Int16Array(NB_FEUX), score = new Float32Array(NB_FEUX);

  function ecrire() {
    sale = false;
    let nf = 0, nh = 0;
    for (let i = 0; i < liste.length; i++) {
      const o = liste[i], G = GENRES[o.genre], t = o.taille, c = o.c || G.c;
      if (o.k < 0.01) continue;
      if (G.flamme) { fP.setXYZW(nf, o.x, o.y, o.z, (o.x * 0.37 + o.z * 0.71) % 1); fT.setXYZW(nf, G.flamme[0] * t, G.flamme[1] * t, o.k, 0); nf++; }
      hP.setXYZW(nh, o.x, o.y + (G.h || 0) * t, o.z, G.halo * t); hC.setXYZW(nh, c[0], c[1], c[2], min(1.6, o.k) * 0.62 * (G.eclat || 1)); hB.setXY(nh, G.pres || 0, G.plat ? -G.vacille : G.vacille); nh++;
    }
    flammes.g.instanceCount = nf; flammes.mesh.visible = nf > 0; fP.needsUpdate = fT.needsUpdate = true;
    halos.g.instanceCount = nh; halos.mesh.visible = nh > 0; hP.needsUpdate = hC.needsUpdate = hB.needsUpdate = true;
  }

  return {
    meshes: [flammes.mesh, halos.mesh], liste,
    /** Ajoute une lumière. Rend l'objet : changer `force` (0 ou 1) l'allume ou l'éteint en douceur. */
    ajouter(genre, x, y, z, taille = 1, force = 1) { const o = { genre, x, y, z, taille, force, k: force }; if (liste.length < cap) liste.push(o); sale = true; return o; },
    /** Allume (1) ou éteint (0) une lumière ; sans `anime`, d'un coup. */
    regler(o, force, anime = true) { o.force = force; if (!anime) { o.k = force; sale = true; } },
    /** Un feu plus petit ou plus grand. */
    tailler(o, taille) { o.taille = taille; sale = true; },
    retirer(o) { const i = liste.indexOf(o); if (i < 0) return; liste.splice(i, 1); for (const s of slots) if (s.i === i) { s.i = -1; s.k = 0; } else if (s.i > i) s.i--; sale = true; },      // les autres gardent leur lumière, sans clignoter
    update(dt, hx, hz) {
      for (let i = 0; i < liste.length; i++) {
        const o = liste[i];
        if (o.k === o.force) continue;
        const d = o.force - o.k, pas = dt / (o.genre === 'veilleuse' ? 3.2 : 0.7);
        o.k = Math.abs(d) <= pas ? o.force : o.k + Math.sign(d) * pas; sale = true;
      }
      if (sale) ecrire();
      // les lumières qui comptent le plus ici
      voulu.fill(-1); score.fill(1e9);
      for (let i = 0; i < liste.length; i++) {
        const o = liste[i], G = GENRES[o.genre];
        if (o.k < 0.05 || !G.force) continue;
        const s = Math.sqrt((o.x - hx) * (o.x - hx) + (o.z - hz) * (o.z - hz)) / (G.rayon + 5) / G.force;
        if (s > 6) continue;
        let q = NB_FEUX - 1;
        if (s >= score[q]) continue;
        while (q > 0 && score[q - 1] > s) { score[q] = score[q - 1]; voulu[q] = voulu[q - 1]; q--; }
        score[q] = s; voulu[q] = i;
      }
      const t = shared.uTime.value;
      for (let q = 0; q < NB_FEUX; q++) {
        const s = slots[q];
        let garde = false;
        for (let v = 0; v < NB_FEUX; v++) if (s.i >= 0 && voulu[v] === s.i) { garde = true; voulu[v] = -2; }
        s.k += ((garde ? 1 : 0) - s.k) * (1 - exp(-dt * 5));
        s.libre = !garde && s.k < 0.03;
      }
      for (let q = 0; q < NB_FEUX; q++) {
        const s = slots[q];
        if (s.libre) for (let v = 0; v < NB_FEUX; v++) if (voulu[v] >= 0) { s.i = voulu[v]; voulu[v] = -2; break; }
        const o = liste[s.i];
        if (!o) { poserFeu(q, 0, 0, 0, 1, GENRES.feu.c, 0); continue; }
        const G = GENRES[o.genre], v = 1 + G.vacille * (sin(t * 9 + q) + 0.6 * sin(t * 15.7 + q * 2));
        poserFeu(q, o.x, o.y + (G.h || 0) * o.taille, o.z, G.rayon * (0.6 + 0.4 * o.taille), o.c || G.c, G.force * s.k * o.k * v);
      }
    },
    /** Tout de suite, sans fondu (premier affichage). */
    cale() { for (const o of liste) o.k = o.force; for (const s of slots) { s.i = -1; s.k = 0; } sale = true; },
    dispose() { for (const p of [flammes, halos]) { p.g.dispose(); p.mesh.material.dispose(); } for (let q = 0; q < NB_FEUX; q++) poserFeu(q, 0, 0, 0, 1, GENRES.feu.c, 0); },
  };
}
