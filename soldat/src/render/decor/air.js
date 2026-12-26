// Ce qui flotte : rais de lumière, pollen, lucioles, neige, feuilles, papillons et nappes de brume.
// Tout bouge dans les shaders : rien à calculer par image.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { shared } from '../materials.js';
import { AIR, BLEME, BORD_GLSL } from '../scene.js';
import { tons, vec3, sin, cos } from './outils.js';

const S3 = 'uAir[0].xyz', uAir = { value: AIR };
/** Couleur d'écran (ces matières ne passent pas par la courbe de rendu). */
const ecran = (hex) => { const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };

export function creerRais(lieux, map, T) {
  const n = lieux.length, p = [], a = [], b = [], idx = [];
  lieux.forEach((o, k) => {
    for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(o.x, map.height(o.x, o.z) - 0.2, o.z); a.push(s, t); b.push(o.l, o.w, o.f); }
    idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aCoin', new THREE.Float32BufferAttribute(a, 2));
  g.setAttribute('aRai', new THREE.Float32BufferAttribute(b, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: shared.uTime, uAir, uTeinte: tons([T.rais.c.map((v) => v * T.rais.force)]), ...BLEME },
    vertexShader: `attribute vec2 aCoin; attribute vec3 aRai; uniform float uTime; uniform vec4 uAir[16]; varying vec3 vC; varying float vF; ${BORD_GLSL}
      void main() {
        vec3 axe = ${S3}, bas = position, vers = cameraPosition - (bas + axe * 4.0);
        vec3 cote = normalize(cross(axe, vers));
        float d = length(vers.xz);
        // plus fort quand on regarde vers le soleil ; effacé tout près et au loin
        float face = 0.45 + 0.55 * max(0.0, dot(normalize(-vers), axe) * 0.5 + 0.5);
        vF = aRai.z * face * smoothstep(3.5, 9.0, d) * (1.0 - smoothstep(26.0, 40.0, d)) * horsBleme(bas.xz) * horsBleme(bas.xz + 7.0 * axe.xz);      // pas de soleil à travers la Blême
        vec3 w = bas + axe * (aCoin.y * aRai.x) + cote * aCoin.x * aRai.y * (0.75 + 0.5 * aCoin.y);
        if (vF < 0.01) w = bas;
        vC = vec3(aCoin, bas.x + bas.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; varying float vF; uniform float uTime; uniform vec3 uTeinte[1];
      void main() {
        float x = vC.x, b = 1.0 - x * x;
        float raies = 0.72 + 0.28 * sin(x * 7.0 + vC.z + sin(uTime * 0.23 + vC.z) * 1.4) * sin(x * 3.1 - uTime * 0.17 + vC.z * 2.0);
        float l = smoothstep(0.0, 0.16, vC.y) * (1.0 - smoothstep(0.45, 1.0, vC.y));
        gl_FragColor = vec4(uTeinte[0] * (b * b * raies * l * vF), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'rais'; mesh.matrixAutoUpdate = false; mesh.visible = n > 0;
  return mesh;
}

/** Une « boîte » de points qui suit le soldat et se referme sur elle-même. Le mouvement dépend du monde. */
const SORTES = {
  // poussières dorées qui dérivent, une sur cinq scintille
  pollen: { T: [26, 6, 26], haut: 1.2, vif: 5, tailles: [0.055, 0.17],
    q: 'vec3(uTime * 0.22, sin(uTime * 0.31 + aV.x * 40.0) * 0.5 - uTime * 0.05, uTime * 0.13 + sin(uTime * 0.4 + aV.x * 60.0) * 0.6)',
    a: 'mix(0.55, 0.25 + 0.75 * bat * bat, aV.y)' },
  // lucioles vertes : elles errent et s'allument par bouffées, une sur deux
  lucioles: { T: [30, 5, 30], haut: 1.1, vif: 2, tailles: [0.04, 0.17],
    q: 'vec3(sin(uTime * 0.5 + aV.x * 90.0) * 1.6 + uTime * 0.05, sin(uTime * 0.7 + aV.x * 40.0) * 0.6, cos(uTime * 0.43 + aV.x * 70.0) * 1.5)',
    a: 'mix(0.30, smoothstep(0.35, 1.0, bat) * 1.2, aV.y)' },
  // neige : flocons poussés par le vent, quelques-uns filent au ras du sol
  neige: { T: [28, 11, 28], haut: 2.6, vif: 6, tailles: [0.085, 0.06], normal: true,
    q: 'vec3(uTime * mix(1.3, 5.2, aV.y) + sin(uTime * 0.9 + aV.x * 40.0) * 0.5, -uTime * mix(0.75 + aV.x * 0.5, 0.35, aV.y), uTime * mix(0.5, 1.9, aV.y) + cos(uTime * 0.7 + aV.x * 60.0) * 0.5)',
    a: '0.9' },
};

/** Poussières, lucioles ou flocons autour du soldat (un seul objet Points). */
export function creerPoussieres(nb, T) {
  const S = SORTES[T.poussieres.sorte], rng = createRng(11), g = new THREE.BufferGeometry(), p = [], v = [], f = (n) => n.toFixed(3);
  for (let k = 0; k < nb; k++) { p.push(rng.next(), rng.next(), rng.next()); v.push(rng.next(), k % S.vif === 0 ? 1 : 0); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: S.normal ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: shared.uTime, uHero: shared.uHero, uEye: shared.uEye, uPx: { value: 400 }, uTeinte: tons([T.poussieres.c, T.poussieres.vive]), ...BLEME },
    vertexShader: `attribute vec2 aV; uniform float uTime, uPx; uniform vec3 uHero, uEye; varying float vA; varying float vL; ${BORD_GLSL}
      void main() {
        vec3 T = ${vec3(S.T)};
        vec2 av = normalize(uHero.xz - uEye.xz + 1e-3);
        vec3 c = uHero + vec3(av.x, 0.0, av.y) * 6.0;
        vec3 q = position * T + ${S.q};
        vec3 r = mod(q - c + T * 0.5, T) - T * 0.5;
        vec3 w = c + r + vec3(0.0, ${f(S.haut)}, 0.0);
        float bord = max(abs(r.x) / T.x, abs(r.z) / T.z) * 2.0;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        float bat = 0.5 + 0.5 * sin(uTime * (1.2 + aV.x * 1.6) + aV.x * 50.0);
        vL = aV.y;
        vA = (1.0 - smoothstep(0.75, 1.0, bord)) * (${S.a}) * smoothstep(1.5, 4.0, -mv.z) * (1.0 - smoothstep(0.7, 1.0, abs(r.y) / T.y * 2.0)) * horsBleme(w.xz);
        gl_PointSize = clamp(uPx * mix(${f(S.tailles[0])}, ${f(S.tailles[1])}, aV.y) * (0.6 + 0.8 * aV.x) / -mv.z, 1.5, 40.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; varying float vL; uniform vec3 uTeinte[2];
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        ${S.normal ? `float k = smoothstep(1.0, 0.45, d) * vA; if (k < 0.02) discard;
        gl_FragColor = vec4(mix(uTeinte[0], uTeinte[1], vL), k);` : `float k = max(0.0, 1.0 - d);
        gl_FragColor = vec4(mix(uTeinte[0], uTeinte[1], vL) * (k * k * 0.8 + smoothstep(0.55, 0.25, d) * 0.5) * vA, 1.0);`}
      }`,
  });
  const pts = new THREE.Points(g, m), taille = new THREE.Vector2();
  pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'poussieres';
  pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(taille); m.uniforms.uPx.value = taille.y * cam.projectionMatrix.elements[5] * 0.5; };
  return pts;
}

/**
 * Nappes de brume basse : grands voiles mous. lieux : [{x, y, z, l (largeur), h (hauteur), f (force), c? (couleur d'écran)}] restent en place ;
 * `errantes` autres dérivent autour du soldat (c'est là que vit la brume du marais).
 */
export function creerNappes(lieux, errantes, T) {
  const n = lieux.length + errantes, rng = createRng(31), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3), base = ecran(T.nappes.c);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  lieux.forEach((o, k) => { a.set([o.x, o.y, o.z, 0], k * 4); b.set([o.l, o.h, o.f, rng.next()], k * 4); c.set(o.c || base, k * 3); });
  for (let k = lieux.length; k < n; k++) { a.set([rng.next(), rng.next(), rng.next(), 1], k * 4); b.set([rng.range(4.5, 9), rng.range(0.8, 1.7), rng.range(0.6, 1) * T.nappes.force, rng.next()], k * 4); c.set(base, k * 3); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uTime: shared.uTime, uHero: shared.uHero, uEye: shared.uEye, uForce: { value: 1 }, uAir, ...BLEME },
    vertexShader: `attribute vec4 aA, aB; attribute vec3 aC; uniform float uTime, uForce; uniform vec3 uHero, uEye; varying vec2 vP; varying vec4 vC; varying float vT, vSol; ${BORD_GLSL}
      void main() {
        vec3 w = aA.xyz; float t = uTime * 0.12 + aB.w * 40.0, f = aB.z;
        if (aA.w > 0.5) {
          vec3 T = vec3(46.0, 1.0, 46.0); vec2 av = normalize(uHero.xz - uEye.xz + 1e-3); vec3 c = vec3(uHero.x + av.x * 9.0, 0.0, uHero.z + av.y * 9.0);
          vec3 q = aA.xyz * T + vec3(uTime * 0.35, 0.0, uTime * 0.16), r = mod(q - c + T * 0.5, T) - T * 0.5;
          w = c + r; w.y = uHero.y - 0.65 + aA.y * 0.5;
          f *= 1.0 - smoothstep(0.7, 1.0, max(abs(r.x), abs(r.z)) / 23.0);
        } else w.xz += vec2(sin(t), cos(t * 0.8)) * 0.9;
        vec2 e = position.xy * aB.xy * (1.0 + 0.12 * sin(t * 1.7));
        vec3 cote = normalize(vec3(uEye.z - w.z, 0.0, w.x - uEye.x));
        float d = distance(w, uEye); f *= horsBleme(w.xz);
        vSol = e.y + (aA.w > 0.5 ? 0.35 + aA.y * 0.5 : aB.y * 0.55);        // hauteur au-dessus du sol : le voile s'efface avant de le couper
        w += cote * e.x + vec3(0.0, e.y, 0.0);
        vP = position.xy; vT = t; vC = vec4(aC, f * uForce * smoothstep(3.0, 9.0, d) * (1.0 - smoothstep(34.0, 58.0, d)));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        if (vC.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vT, vSol; uniform vec4 uAir[16];
      void main() {
        vec2 p = vP; p.y += 0.12 * sin(p.x * 5.0 + vT * 3.0) + 0.07 * sin(p.x * 11.0 - vT * 5.0);
        float k = max(0.0, 1.0 - dot(p, p)) * (0.72 + 0.28 * sin(p.x * 4.0 + vT * 2.0) * sin(p.y * 3.0 + p.x * 2.0 - vT));
        gl_FragColor = vec4(vC.rgb * uAir[15].rgb, k * k * vC.a * smoothstep(-0.05, 0.75, vSol));
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 5.5; mesh.name = 'nappes'; mesh.matrixAutoUpdate = false; mesh.visible = n > 0;
  return mesh;
}

/** Feuilles qui tombent (losanges tournoyants) et papillons (deux ailes) : un appel de dessin chacun. */
export function creerVolants(map, T) {
  const rng = createRng(21), vert = `attribute vec4 aG; attribute vec3 aT; varying vec3 vCol; varying float vLoin; uniform float uTime; uniform vec3 uHero, uEye; ${BORD_GLSL}`;
  const frag = `varying vec3 vCol; varying float vLoin; uniform vec3 uTeinte[1];
    void main() { gl_FragColor = vec4(mix(vCol, uTeinte[0], vLoin), 1.0); }`, uTeinte = tons([ecran(T.lumiere.brume)]);
  const faire = (nom, base, idx, inst, corps) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3)); g.setIndex(idx);
    g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(inst.flatMap((q) => q.slice(0, 4))), 4));
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(inst.flatMap((q) => q.slice(4))), 3));
    g.instanceCount = inst.length;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: false, toneMapped: false, uniforms: { uTime: shared.uTime, uHero: shared.uHero, uEye: shared.uEye, uTeinte, ...BLEME },
      vertexShader: `${vert} void main() { vec3 w; ${corps} vLoin = 1.0 - exp(-pow(distance(w, cameraPosition) * 0.028, 2.5)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, fragmentShader: frag,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 2.5; mesh.name = nom; mesh.matrixAutoUpdate = false;
    return mesh;
  };
  const or = T.feuilles.map(ecran), out = [];
  if (T.volants.includes('feuilles')) out.push(faire('feuilles', [-0.06, 0, 0, 0, 0.008, 0.032, 0.07, 0, 0, 0, 0.008, -0.032], [0, 1, 2, 0, 2, 3],
    Array.from({ length: 26 }, (_, k) => [rng.next(), rng.next(), rng.next(), rng.next(), ...or[k % 3]]), `
      vec3 T = vec3(24.0, 8.0, 24.0); vec2 av = normalize(uHero.xz - uEye.xz + 1e-3);
      vec3 c = uHero + vec3(av.x, 0.0, av.y) * 6.0; float t = uTime + aG.w * 100.0;
      vec3 q = aG.xyz * T + vec3(sin(t * 0.9) * 0.9 + t * 0.12, -t * (0.42 + aG.w * 0.25), cos(t * 0.7) * 0.7);
      vec3 r = mod(q - c + T * 0.5, T) - T * 0.5;
      float a = t * 1.3, b = sin(t * 1.9) * 0.9; vec3 p = position * horsBleme((c + r).xz) * (0.8 + aG.w * 0.5) * (1.0 - smoothstep(0.8, 1.0, max(abs(r.x), abs(r.z)) / 12.0)) * smoothstep(2.5, 5.0, distance(c + r, uEye));
      p = vec3(p.x, p.y * cos(b) - p.z * sin(b), p.y * sin(b) + p.z * cos(b)); p = vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
      w = c + r + vec3(0.0, 2.6, 0.0) + p; vCol = aT * (0.75 + 0.35 * abs(cos(b)));`));
  if (!T.volants.includes('papillons')) return out;
  const ailes = [[1.0, 0.95, 0.80], [0.98, 0.74, 0.30], [0.66, 0.80, 0.98]], pap = [];
  map.glades.forEach((g) => { for (let k = 0; k < 3; k++) { const a = rng.range(0, 6.3), d = rng.range(0.3, 0.75) * g.r, x = g.x + cos(a) * d, z = g.z + sin(a) * d; pap.push([x, map.height(x, z) + 0.8, z, rng.next(), ...ailes[k]]); } });
  if (pap.length) out.push(faire('papillons', [0, 0, 0.03, 0.08, 0, 0.065, 0.062, 0, -0.045, 0, 0, -0.025, 0, 0, 0.03, -0.08, 0, 0.065, -0.062, 0, -0.045, 0, 0, -0.025], [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], pap, `
      float t = uTime * 0.55 + aG.w * 90.0, bat = sin(uTime * 13.0 + aG.w * 30.0) * 0.95 + 0.25;
      vec3 c = aG.xyz + vec3(sin(t) * 1.7 + sin(t * 2.3) * 0.5, 0.35 * sin(t * 1.7) + 0.12 * sin(t * 6.0), cos(t * 0.8) * 1.6 + cos(t * 2.7) * 0.4);
      float a = atan(cos(t) * 1.7 + cos(t * 2.3) * 1.15, -sin(t * 0.8) * 1.28 - sin(t * 2.7) * 1.08);
      vec3 p = position; float s = abs(p.x); p = vec3(p.x * cos(bat), s * sin(bat), p.z);
      p *= (1.0 - smoothstep(18.0, 26.0, distance(aG.xyz, cameraPosition))) * smoothstep(2.5, 4.5, distance(c, cameraPosition)) * smoothstep(2.5, 4.5, distance(c, uHero)) * horsBleme(c.xz); // jamais sur le soldat
      w = c + vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a)); vCol = aT * (0.72 + 0.28 * smoothstep(0.0, 0.06, s));`));
  return out;
}
