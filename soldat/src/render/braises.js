// Le chemin de braises, du personnage vers ce qu'il a à faire (voir docs/CAMP.md, « L'image »).
//   const braises = createBraises(scene) ; braises.update(dt, state, actif) à chaque image
// guide(state) (core/chemin.js) donne cinq fois par seconde jusqu'à 14 points, comptés depuis le personnage : ils avancent avec lui. Une braise, elle, reste où
// elle est tombée : on garde celles qui sont encore sur le chemin, on éteint celles qu'on a dépassées, on en sème de nouvelles au bout. Rien ne saute.
// Une étincelle court le long du chemin, toujours vers le but : chaque braise s'avive quand elle passe, puis refroidit. Un seul appel de dessin.
import * as THREE from 'three';
import { guide } from '../core/chemin.js';
import { blendOpts, creeHasard, lotInstances } from './fx/commun.js';
import { BLEME, BORD_GLSL } from './scene.js';

const { min, max, abs, exp, hypot, floor, round } = Math;
const PAS = 1.3;                  // m entre deux braises : celui de guide()
const PLACES = 32;                // celles du chemin, plus celles qui s'éteignent
const SUR = 0.8;                  // m : plus loin du chemin que ça, une braise n'en fait plus partie
const ECART = 0.15;               // m : elles sont tombées là un peu au hasard, pas au cordeau
const COURSE = 8, ENTRE = 15;     // l'étincelle : m/s, et m entre deux passages
const NAIT = 0.4, MEURT = 0.5;    // s

const VERT = /* glsl */`attribute vec3 aCoin; attribute vec4 aP, aE, aN; varying vec2 vQ; varying vec4 vE; varying float vG, vHaut;
  ${BORD_GLSL}
  void main() {
    vG = aP.w; vE = aE; float libre = horsBleme(aP.xz); vE.xz *= libre; vHaut = aCoin.z; vQ = aCoin.xy; vec4 v;      // le chemin s'arrête où la Blême est encore
    if (aCoin.z < 0.5) {                        // la braise, à plat sur la pente
      float s = sin(aP.w * 6.28318), c = cos(aP.w * 6.28318), d = distance(cameraPosition, aP.xyz);
      vec2 q = mat2(c, s, -s, c) * aCoin.xy * aE.w * clamp(d * 0.075, 1.0, 1.5);          // vue du ciel, elle garde une taille lisible
      vec3 o = aP.xyz - cameraPosition; float ras = 1.0 - smoothstep(0.35, 0.8, -o.y / d);  // vue de près et de bas, elle se redresse un peu : jamais réduite à un trait
      float dresse = ras * 0.42 * (dot(q, normalize(o.xz + 1e-4)) + 0.45 * aE.w);
      v = viewMatrix * vec4(aP.x + q.x, aP.y + aN.x * q.x + aN.y * q.y + dresse, aP.z + q.y, 1.0);
      v.xyz *= 1.0 - 0.22 / max(1.0, length(v.xyz));                                      // un peu vers l'œil : le sol ne la mange pas
    } else {                                    // l'escarbille qui s'en détache quand l'étincelle passe
      v = viewMatrix * vec4(aP.x + 0.1 * sin(aP.w * 40.0 + aN.z * 5.0), aP.y + 0.06 + aN.z * 0.6, aP.z + 0.1 * cos(aP.w * 31.0 + aN.z * 4.0), 1.0);
      v.xy += aCoin.xy * 0.034 * (1.0 - 0.6 * aN.z);
    }
    gl_Position = projectionMatrix * v;
  }`;
// vE : x là ou pas (0 à 1), y chaleur (0 à 1), z l'escarbille (0 à 1)
const FRAG = /* glsl */`varying vec2 vQ; varying vec4 vE; varying float vG, vHaut;
  /** Un petit charbon ardent : fort au milieu, rien au-delà de r. */
  float ardent(vec2 q, float r) { return max(0.0, 1.0 - dot(q, q) / (r * r)); }
  void main() {
    float r = length(vQ);
    if (vHaut > 0.5) { float a = vE.z * smoothstep(1.0, 0.35, r); if (a < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.74, 0.32) * a, a * 0.6); return; }
    float chaud = vE.y, g = vG * 6.28318, px = fwidth(r) + 1e-4;
    // un tison cabossé, fendu, et trois miettes autour : jamais deux fois pareils
    float a = atan(vQ.y, vQ.x) + g, bosse = 1.0 + 0.16 * sin(a * 2.0 + g * 3.0) + 0.10 * sin(a * 3.0 - g * 5.0) + 0.07 * sin(a * 7.0 + g * 11.0);
    float f = ardent(vQ, 0.25 * bosse), fente = abs(sin(vQ.x * 21.0 + 2.2 * sin(vQ.y * 13.0 + g * 4.0) + g * 2.0));
    f *= 1.0 - 0.6 * smoothstep(0.34, 0.0, fente) * smoothstep(0.0, 0.5, f);
    for (int i = 0; i < 3; i++) { float k = float(i), an = g * (1.7 + k) + k * 2.3; f = max(f, 0.8 * ardent(vQ - (0.33 + 0.11 * sin(g * 5.0 + k * 2.0)) * vec2(sin(an), cos(an)), 0.055 + 0.02 * sin(g * 8.0 + k))); }
    // la terre un peu noircie, la lueur par-dessus : elle brille même en plein soleil, sur le sable clair
    float suie = 0.5 * smoothstep(0.62, 0.05, r), halo = pow(max(0.0, 1.0 - r), 1.8) * (0.16 + 0.62 * chaud);
    float bord = clamp(f / max(0.12, px * 5.0), 0.0, 1.0), vif = f * (0.55 + 0.75 * chaud);
    vec3 c = mix(vec3(0.72, 0.13, 0.03), vec3(1.0, 0.44, 0.08), smoothstep(0.05, 0.42, vif)); c = mix(c, vec3(1.0, 0.86, 0.46), smoothstep(0.42, 0.95, vif));
    vec4 o = vec4(vec3(0.15, 0.06, 0.03) * suie, suie);
    o = o * (1.0 - halo * 0.35) + vec4(vec3(1.0, 0.47, 0.13) * halo, halo * 0.35);
    o = o * (1.0 - bord) + vec4(c, 1.0) * bord;
    o *= vE.x; if (o.a < 0.004) discard;
    gl_FragColor = o;
  }`;

export function createBraises(scene) {
  const geo = new THREE.InstancedBufferGeometry(), coins = [], bas = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 2; k++) for (const [x, y] of bas) coins.push(x, y, k);
  geo.setAttribute('aCoin', new THREE.Float32BufferAttribute(coins, 3)); geo.setAttribute('position', geo.attributes.aCoin); geo.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  const lot = lotInstances(geo, PLACES, ['aP', 'aE', 'aN']), mat = new THREE.ShaderMaterial({ ...blendOpts, uniforms: { ...BLEME }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'braises'; mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  scene.add(mesh);

  const { rr } = creeHasard(4711);
  // s : où elle est sur le chemin (m depuis le premier point) ; u : la même chose, mais qui ne change jamais, pour l'étincelle ; k : là (1) ou pas (0)
  const l = Array.from({ length: PLACES }, () => ({ on: false, vit: false, x: 0, z: 0, bx: 0, bz: 0, dx: 0, dz: 0, y: 0, nx: 0, nz: 0, graine: 0, taille: 1, s: 0, u: 0, attend: 0, k: 0 }));
  const suite = [];                               // celles du chemin, du personnage vers le but (toujours la même liste)
  let carte = null, lu = NaN, t = 0;

  function pose(b, x, z) {
    const e = 0.3, h = (a, c) => carte.height(a, c) + max(0, carte.profondeur ? carte.profondeur(a, c) : 0);
    b.x = x; b.z = z; b.y = h(x, z); b.nx = (h(x + e, z) - h(x - e, z)) / (2 * e); b.nz = (h(x, z + e) - h(x, z - e)) / (2 * e);
  }
  /** Sème une braise à s mètres le long du chemin g. */
  function seme(g, s, u, attend) {
    let b = null; for (let i = 0; i < PLACES && !b; i++) if (!l[i].on) b = l[i];
    if (!b) return;
    const f = min(g.n - 1, max(0, s / PAS)), i = min(g.n - 1, floor(f)), j = min(g.n - 1, i + 1), q = f - i;
    Object.assign(b, { on: true, vit: true, s, u, attend, k: 0, graine: rr(0, 1), taille: rr(0.36, 0.5), dx: rr(-ECART, ECART), dz: rr(-ECART, ECART) });
    b.bx = g.x[i] + (g.x[j] - g.x[i]) * q + b.dx; b.bz = g.z[i] + (g.z[j] - g.z[i]) * q + b.dz;
    pose(b, b.bx, b.bz); suite.push(b);
  }
  /** Où en est cette braise sur le chemin g ? Règle b.s et l'endroit où elle glisse ; faux si elle n'y est plus. */
  function range(b, g) {
    const x = b.x - b.dx, z = b.z - b.dz; let best = SUR * SUR;
    b.vit = false;
    for (let i = 0; i < g.n; i++) {
      const j = min(g.n - 1, i + 1), ax = g.x[j] - g.x[i], az = g.z[j] - g.z[i], n = ax * ax + az * az, q = n ? min(1, max(0, ((x - g.x[i]) * ax + (z - g.z[i]) * az) / n)) : 0;
      const px = g.x[i] + ax * q, pz = g.z[i] + az * q, d = (x - px) ** 2 + (z - pz) ** 2;
      if (d < best) { best = d; b.vit = true; b.s = (i + q) * PAS; b.bx = px + b.dx; b.bz = pz + b.dz; }
    }
    // dépassée, ou presque sous ses pieds
    if (b.vit && b.s === 0 && best > 0.3) b.vit = false;
    return b.vit;
  }
  /** Le chemin a changé (cinq fois par seconde) : garder, éteindre, semer. */
  function suit(g) {
    suite.length = 0;
    for (const b of l) if (b.on && b.vit && range(b, g)) suite.push(b);
    suite.sort((a, b) => a.s - b.s);
    for (let i = suite.length - 1; i > 0; i--) if (suite[i].s - suite[i - 1].s < PAS * 0.5) { suite[i].vit = false; suite.splice(i, 1); }
    const fin = (g.n - 1) * PAS, n = suite.length;
    if (!n) { for (let s = 0; s <= fin + 0.01; s += PAS) seme(g, s, s + COURSE * t, s / COURSE); return; }      // tout neuf : l'étincelle part du personnage et les allume l'une après l'autre
    const a = suite[0], z = suite[n - 1];
    for (let i = 0; i + 1 < n; i++) {                // un trou au milieu
      const p = suite[i], q = suite[i + 1], trous = round((q.s - p.s) / PAS);
      for (let k = 1; k < trous; k++) seme(g, p.s + ((q.s - p.s) * k) / trous, p.u + ((q.u - p.u) * k) / trous, 0);
    }
    for (let s = a.s - PAS; s >= 0; s -= PAS) seme(g, s, a.u - (a.s - s), 0);
    for (let s = z.s + PAS; s <= fin + 0.01; s += PAS) seme(g, s, z.u + s - z.s, 0);
  }

  return {
    mesh,
    /** actif : l'option « Chemin de braises » est mise, et personne ne parle. */
    update(dt, state, actif = true) {
      t += dt;
      if (carte !== state.map) { carte = state.map; lu = NaN; for (const b of l) b.on = false; }
      const g = actif ? guide(state) : null;
      if (!g) { lu = NaN; for (let i = 0; i < PLACES; i++) l[i].vit = false; } else if (lu !== g.t) { lu = g.t; suit(g); }
      const glisse = 1 - exp(-3 * dt), A = lot.arr; let n = 0;
      for (let i = 0; i < PLACES; i++) {
        const b = l[i]; if (!b.on) continue;
        if (b.attend > 0 && b.vit) { b.attend -= dt; continue; }
        b.k = b.vit ? min(1, b.k + dt / NAIT) : b.k - dt / MEURT;
        if (b.k <= 0) { b.on = false; continue; }
        if (abs(b.bx - b.x) + abs(b.bz - b.z) > 0.01 && b.vit) pose(b, b.x + (b.bx - b.x) * glisse, b.z + (b.bz - b.z) * glisse);
        const p = (COURSE * t - b.u) / ENTRE, m = (p - floor(p)) * ENTRE;                  // m : à combien de mètres devant elle est passée l'étincelle
        const passe = max(exp(-m / 2.6), 1 - min(1, (ENTRE - m) / 0.7)), k = b.k * b.k * (3 - 2 * b.k), o = n++ * lot.pas, vole = min(1, m / 7);
        A[o] = b.x; A[o + 1] = b.y + 0.02; A[o + 2] = b.z; A[o + 3] = b.graine;
        A[o + 4] = k; A[o + 5] = min(1, 0.22 + 0.07 * Math.sin(t * 2.3 + b.graine * 40) + 0.75 * passe); A[o + 6] = k * min(1, m * 1.5) * (1 - vole) * 0.9; A[o + 7] = b.taille * (0.6 + 0.4 * k) * (1 + 0.16 * passe);
        A[o + 8] = b.nx; A[o + 9] = b.nz; A[o + 10] = vole; A[o + 11] = 0;
      }
      mesh.visible = n > 0; lot.envoie(n);
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
  };
}
