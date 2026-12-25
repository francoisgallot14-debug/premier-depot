// Les marques au sol : attaques annoncées des monstres, cercles des sorts, givre, spores, filet, fissures, ondes.
// Chaque marque est un petit tapis de 12 × 12 carreaux posé sur le relief ; tous partent dans un seul appel de dessin.
// La forme est calculée au mètre près : le bord dessiné est exactement celui des règles.
import * as THREE from 'three';
import { blendOpts, C, GLSL } from './commun.js';

/** Les dessins possibles. Les trois premiers sont les attaques annoncées. */
export const CERCLE = 0, CONE = 1, LIGNE = 2, AMI = 3, NAPPE = 4, GIVRE = 5, BRULE = 6, FILET = 7, FISSURE = 8, ONDE = 9, LAMES = 10;
const N = 30, G = 12, COTE = G + 1, PAR = COTE * COTE;
const LEVE = 0.07;                // hauteur au-dessus du sol (m)

const VERT = /* glsl */`
  attribute vec3 aQ; uniform vec4 uM[${N * 4}];
  varying vec2 vQ; flat varying vec4 vA, vB, vC, vD;
  void main() {
    int i = int(aQ.z + 0.5) * 4;
    vA = uM[i]; vB = uM[i + 1]; vC = uM[i + 2]; vD = uM[i + 3]; vQ = aQ.xy;
    if (vA.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 mv = viewMatrix * vec4(position, 1.0);
    mv.xyz *= 1.0 - (int(vA.x + 0.5) == ${ONDE} ? 0.9 : 0.34) / max(1.0, length(mv.xyz));   // vers l'œil : l'herbe et les bosses ne la mangent pas
    gl_Position = projectionMatrix * mv;
  }`;

// vA : dessin, avancée (0 à 1), âge (s), opacité     vB : rayon ou longueur, demi-angle ou largeur, graine, avancée après le coup (0 à 1)
// vC : couleur, hostile (0 ou 1)                      vD : le joueur est dedans (0 à 1), couleur d'après le coup
const FRAG = /* glsl */`
  varying vec2 vQ; flat varying vec4 vA, vB, vC, vD;
  ${GLSL}
  vec4 sur(vec4 o, vec3 c, float a) { a = clamp(a, 0.0, 1.0); return o * (1.0 - a) + vec4(c * a, a); }
  float bruit(vec2 q, float t) { return sin(q.x * 1.9 + t * 0.7 + 1.3 * sin(q.y * 0.9 - t * 0.3)) + sin(q.y * 2.3 - t * 0.5 + 1.1 * sin(q.x * 1.2)) + 0.8 * sin((q.x + q.y) * 1.5 + t * 0.4); }
  void main() {
    int g = int(vA.x + 0.5);
    vec2 q = vQ; vec4 o = vec4(0.0);
    float u = vA.y, t = vA.z, R = vB.x, graine = vB.z, apres = vB.w, r = length(q), an = atan(q.x, q.y);
    float pm = max(fwidth(r), 1e-4);
    if (g <= ${LIGNE}) {                                  // ───── « sors de là » : la forme se remplit, puis frappe quand elle est pleine
      float d, s, chev;
      if (g == ${CERCLE}) { d = r - R; s = r / R; chev = 0.0; }
      else if (g == ${CONE}) { d = max(r - R, r * sin(min(abs(an) - vB.y, 1.5708))); s = r / R; chev = r; }
      else { d = max(abs(q.x) - vB.y * 0.5, max(-q.y, q.y - R)); s = q.y / R; chev = q.y - abs(q.x) * 0.7; }
      float px = fwidth(d) + 1e-4, ps = fwidth(s) + 1e-4, dedans = vD.x;
      float dans = bord(d, px), plein = bord(s - u, ps), fin = smoothstep(0.80, 1.0, u), bat = 0.5 + 0.5 * sin(t * 26.0);
      if (apres <= 0.0) {
        o = sur(o, vec3(0.80, 0.08, 0.06), dans * (0.22 + 0.10 * dedans));
        // des chevrons qui montrent vers où ça part
        if (g != ${CERCLE}) { float f = fract(chev * 0.62 - t * 1.3); o = sur(o, vec3(1.0, 0.45, 0.28), dans * 0.20 * step(f, 0.42)); }
        o = sur(o, vec3(0.96, 0.17, 0.09), dans * plein * (0.36 + 0.12 * fin));
        float front = bord(abs(s - u) - max(0.09 / R, ps * 1.2), ps) * step(0.02, u);
        o = sur(o, vec3(1.0, 0.66, 0.36), dans * front * 0.85);
        // le bord : trait sombre dehors (se lit sur la neige), trait vif dedans (se lit sur la vase)
        float e = max(0.085, px * 1.6);
        o = sur(o, vec3(0.24, 0.02, 0.05), bord(abs(d - 0.045) - max(0.05, px * 0.9), px) * 0.62);
        vec3 vif = mix(vec3(1.0, 0.27, 0.15), vec3(1.0, 0.86, 0.62), max(fin * bat, dedans * (0.30 + 0.30 * sin(t * 9.0))));
        o = sur(o, vif, bord(abs(d + e) - e, px) * 0.96);
      } else {                                            // le coup est parti : éclair plein, qui se vide vers l'extérieur
        float k = 1.0 - apres, vide = g == ${CERCLE} ? bord(apres * 1.05 - s, ps * 2.0) : 1.0;
        if (g == ${CONE}) vide = bord(abs(an) / vB.y * 0.35 + s * 0.65 - 1.25 + apres * 1.3, 0.1) ;
        vec3 c = mix(vec3(1.0, 0.95, 0.82), vD.yzw, smoothstep(0.0, 0.35, apres));
        o = sur(o, c, dans * vide * k * 0.78);
        o = sur(o, vec3(1.0, 0.98, 0.92), bord(abs(d + 0.10) - 0.10 * k, px) * k);
      }
    } else if (g == ${AMI}) {                             // ───── un sort à toi : anneau fin, l'aiguille montre quand il part
      float tour = fract(an / 6.28318), tirets = abs(fract(tour * 16.0 + t * 0.12) - 0.5) * 2.0;
      float e = max(0.045, pm * 1.1), pret = step(1.0, u);
      o = sur(o, vC.rgb * 0.25, bord(abs(r - R) - e - 0.045, pm) * 0.45);
      o = sur(o, vC.rgb, bord(max(abs(r - R) - e, (tirets - 0.74) * R * 0.1), pm) * 0.95);
      o = sur(o, mix(vC.rgb, vec3(1.0), 0.6), bord(abs(r - R) - e * 1.5, pm) * step(tour, u) * (1.0 - pret));
      o = sur(o, vC.rgb, (0.05 + 0.10 * r / R) * step(r, R));
      if (vB.y > 0.5) { float v = bruit(q * 1.7, t * 3.0), pv = fwidth(v) + 1e-3, dans = bord(r - R * (0.25 + 0.72 * u), pm); o = sur(o, vC.rgb, dans * bord(0.6 - v, pv) * (0.15 + 0.45 * u)); o = sur(o, vec3(1.0, 0.92, 0.55), dans * bord(1.5 - v, pv) * u * 0.8); }   // la terre chauffe
      float dent = abs(fract(tour * 4.0 + 0.5) - 0.5) / 4.0 * 6.28318 * r;
      o = sur(o, vC.rgb, bord(max(dent - (r - R * 0.80) * 0.5, r - R * 0.93), pm) * 0.85);
    } else if (g == ${NAPPE}) {                           // ───── spores, Blême, brume : une nappe à bosses qui respire
      float b = R * (0.95 + 0.035 * sin(an * 5.0 + graine * 6.0 + t * 0.9) + 0.025 * sin(an * 9.0 - t * 0.7)) * (0.25 + 0.75 * u);
      float v = bruit(q * 1.15 + graine * 9.0, t * 1.6), pv = fwidth(v) + 1e-3, dans = bord(r - b, pm);
      o = sur(o, vC.rgb * 0.62, dans * 0.42);
      o = sur(o, vC.rgb, dans * bord(-0.1 - v, pv) * 0.42);
      o = sur(o, mix(vC.rgb, vec3(1.0), 0.45), dans * bord(1.15 - v, pv) * 0.48);
      o = sur(o, mix(vC.rgb, vec3(1.0), 0.30), bord(abs(r - b + 0.07) - 0.06, pm) * 0.70);
    } else if (g == ${GIVRE}) {                           // ───── sol gelé : plaque anguleuse, fêlures claires
      float m = 9.0, sg = an / 6.28318 * m + graine, id = floor(sg), f = abs(fract(sg) - 0.5) * 2.0;
      float b = R * mix(0.88 + 0.12 * h1(mod(id, m) + graine), 0.80, f) * (1.0 - pow(1.0 - u, 3.0));
      float dans = bord(r - b, pm), fel = 9.0;
      vec2 w = q * 0.85 + graine * 3.0; vec2 cel = floor(w), z = fract(w); float d1 = 9.0, d2 = 9.0, cid = 0.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 v = vec2(float(i), float(j)), h = vec2(h1(dot(cel + v, vec2(1.7, 9.2))), h1(dot(cel + v, vec2(5.3, 2.9)))); float d = length(v + 0.15 + h * 0.7 - z); if (d < d1) { d2 = d1; d1 = d; cid = h.x; } else d2 = min(d2, d); }
      fel = d2 - d1;
      o = sur(o, mix(vec3(0.42, 0.72, 0.93), vec3(0.66, 0.88, 1.0), cid), dans * (0.44 + 0.18 * cid));
      o = sur(o, vec3(0.93, 0.98, 1.0), dans * bord(fel - 0.045, fwidth(fel) + 1e-3) * 0.75);
      o = sur(o, vec3(0.16, 0.38, 0.58), bord(abs(r - b - 0.02) - 0.03, pm) * 0.55 * u);
      o = sur(o, vec3(0.97, 1.0, 1.0), bord(abs(r - b + 0.06) - 0.055, pm) * 0.95);
    } else if (g == ${BRULE}) {                           // ───── terre brûlée, braises au bord
      float b = R * (0.84 + 0.08 * sin(an * 7.0 + graine * 8.0) + 0.05 * sin(an * 13.0)), v = bruit(q * 2.2 + graine * 5.0, t * 2.5), pv = fwidth(v) + 1e-3;
      o = sur(o, vec3(0.12, 0.07, 0.07), smoothstep(b, b * 0.6, r) * 0.55);
      o = sur(o, vC.rgb, bord(r - b * 0.93, pm) * bord(0.9 - v, pv) * 0.75 * u);
      o = sur(o, vec3(1.0, 0.85, 0.40), bord(r - b * 0.85, pm) * bord(1.55 - v, pv) * 0.85 * u);
    } else if (g == ${FILET}) {                           // ───── le filet de la Nasse, tendu au sol
      float b = R * (1.0 - pow(1.0 - u, 3.0)); vec2 w = vec2(q.x + q.y, q.x - q.y) * 0.95 / max(0.3, b / R) + 0.12 * sin(q.yx * 1.7);
      vec2 l = abs(fract(w) - 0.5), pw = fwidth(w) + 1e-4; float dans = bord(r - b, pm), e = 0.046;
      float mx = bord(abs(l.x - 0.0) - e, pw.x), my = bord(abs(l.y - 0.0) - e, pw.y), noeud = bord(length(l) - 0.105, max(pw.x, pw.y));
      float mailles = max(max(mx, my), noeud), ombre = max(bord(l.x - e * 2.0, pw.x), bord(l.y - e * 2.0, pw.y));
      o = sur(o, vec3(0.10, 0.09, 0.05), dans * ombre * 0.42);
      o = sur(o, mix(vC.rgb * 0.8, vC.rgb * 1.12, noeud), dans * mailles * 0.97);
      o = sur(o, vec3(0.16, 0.10, 0.05), bord(abs(r - b) - 0.10, pm) * 0.6);
      o = sur(o, vC.rgb, bord(abs(r - b) - 0.055, pm));
    } else if (g == ${FISSURE}) {                         // ───── le sol fendu
      float m = 9.0, sg = an / 6.28318 * m + graine * 5.0, id = mod(floor(sg), m), l = R * mix(0.45, 1.0, h1(id + graine * 7.0)) * min(1.0, u * 5.0);
      float ecart = abs(fract(sg) - 0.5 + 0.20 * sin(r * 4.0 + id * 2.0) * min(1.0, r)) / m * 6.28318 * r, e = 0.13 * (1.0 - r / l) * (0.7 + 0.3 * sin(r * 11.0 + id));
      o = sur(o, vec3(0.98, 0.92, 0.80), bord(ecart - e - 0.05, pm) * step(r, l) * 0.35);
      o = sur(o, vec3(0.13, 0.09, 0.08), bord(ecart - e, pm) * step(r, l) * 0.85);
      o = sur(o, vec3(0.13, 0.09, 0.08), bord(r - R * 0.10, pm) * 0.5);
    } else if (g == ${ONDE}) {                            // ───── onde de lumière qui court sur le sol
      float av = 1.0 - (1.0 - u) * (1.0 - u), b = R * av, e = R * 0.075 * (1.0 - u);
      float queue = smoothstep(b - R * 0.38, b, r) * step(r, b), loin = smoothstep(9.0, 13.0, R), k = 1.0 - u * u;
      vec4 petite = sur(o, vC.rgb, queue * 0.32 * (1.0 - u));
      petite = sur(petite, vC.rgb, bord(abs(r - b) - e, pm) * k * 0.9);
      petite = sur(petite, mix(vC.rgb, vec3(1.0), 0.8), bord(abs(r - b) - e * 0.42, pm) * k);
      // une vague immense (la Veilleuse) : vue de près, un trait net serait un ruban peint. Une lueur douce, donc, qui laisse voir le sol
      float w = r - b + 0.35 * bruit(q * 0.55, t * 2.0), devant = exp(-w * w * (w > 0.0 ? 1.6 : 0.30)), traine = smoothstep(-R * 0.34, 0.0, w) * step(w, 0.0);
      float pli = 0.72 + 0.28 * sin(w * 1.7 + 0.8 * bruit(q * 0.3, t)), f = (devant * 0.40 + traine * traine * 0.20 * pli) * k;
      vec4 vague = vec4(mix(vC.rgb, vec3(1.0, 0.95, 0.80), 0.7 * exp(-w * w * 5.0)) * f, f * 0.8);   // elle tend vers l'or sans jamais brûler l'image
      o = mix(petite, vague, loin);
    } else {                                              // ───── les lames qui tournent : tant que c'est rouge, on n'y va pas
      float tour = fract(-an / 6.28318 * 3.0 - t * 2.6), larg = 0.36 * smoothstep(0.15, 0.6, r / R), e = max(0.075, pm * 1.4);
      o = sur(o, vec3(0.80, 0.08, 0.06), step(r, R) * 0.24);
      o = sur(o, vec3(1.0, 0.93, 0.86), bord((tour - larg) * 0.5, pm * 0.5) * step(r, R * 0.96) * (0.60 - 0.45 * tour / max(larg, 0.01)));
      o = sur(o, vec3(0.24, 0.02, 0.05), bord(abs(r - R - 0.045) - 0.05, pm) * 0.62);
      o = sur(o, vec3(1.0, 0.30, 0.16), bord(abs(r - R + e) - e, pm) * 0.96);
    }
    // ce qui blesse porte toujours le même liseré rouge, en tirets
    if (g > ${LIGNE} && g != ${LAMES} && vC.w > 0.5) {
      float tirets = abs(fract(an / 6.28318 * 22.0 + t * 0.10) - 0.5) * 2.0, e = max(0.05, pm * 1.2);
      o = sur(o, vec3(0.24, 0.02, 0.05), bord(max(abs(r - R) - e - 0.04, (tirets - 0.72) * R * 0.1), pm) * 0.55);
      o = sur(o, vec3(1.0, 0.30, 0.17), bord(max(abs(r - R) - e, (tirets - 0.62) * R * 0.1), pm) * 0.95);
    }
    o *= min(1.0, vA.w);
    if (o.a < 0.004) discard;
    gl_FragColor = o;
  }`;

export function createMarques(scene, map) {
  const pos = new Float32Array(N * PAR * 3), loc = new Float32Array(N * PAR * 3), idx = [];
  for (let m = 0; m < N; m++) {
    for (let k = 0; k < PAR; k++) loc[(m * PAR + k) * 3 + 2] = m;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = m * PAR + j * COTE + i; idx.push(a, a + COTE, a + 1, a + 1, a + COTE, a + COTE + 1); }
  }
  const geo = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aLoc = new THREE.BufferAttribute(loc, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos); geo.setAttribute('aQ', aLoc); geo.setIndex(idx);
  // seuls les tapis qui ont bougé repartent vers la carte graphique
  const plage = { start: 0, count: 0 };
  const videe = () => { plage.count = 0; };
  aPos.onUpload(videe);
  const U = new Float32Array(N * 16), mat = new THREE.ShaderMaterial({ ...blendOpts, uniforms: { uM: { value: U } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx-marques'; mesh.frustumCulled = false; mesh.renderOrder = 8.5; mesh.visible = false;
  scene.add(mesh);

  const l = Array.from({ length: N }, (_, i) => ({
    i, on: false, uid: 0, dessin: 0, x: 0, z: 0, yaw: 0, u: 0, age: 0, a: 1, p1: 1, p2: 0, graine: 0, apres: 0, r: 1, g: 1, b: 1, hostile: 0, dedans: 0, ar: 1, ag: 1, ab: 1,
    vie: 0, pousse: 0, fondu: 0.3, priorite: 0, etat: 0, nature: '', de: 0, seme: 0, bx: NaN, bz: NaN, byaw: 0, b1: 0, b2: 0,
  }));

  /** Tend le tapis sur le relief, juste assez grand pour la forme. Rien à faire si elle n'a pas bougé. */
  function tend(m) {
    if (m.bx === m.x && m.bz === m.z && m.byaw === m.yaw && m.b1 === m.p1 && m.b2 === m.p2) return;
    m.bx = m.x; m.bz = m.z; m.byaw = m.yaw; m.b1 = m.p1; m.b2 = m.p2;
    const M = 0.25, R = m.p1 + M;
    let x0 = -R, x1 = R, z0 = -R, z1 = R;
    if (m.dessin === LIGNE) { x1 = m.p2 / 2 + M; x0 = -x1; z0 = -M; z1 = R; }
    else if (m.dessin === CONE) { if (m.p2 < Math.PI / 2) { x1 = Math.sin(m.p2) * R + M; x0 = -x1; z0 = -M; } else z0 = Math.cos(m.p2) * R - M; }
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), o0 = m.i * PAR * 3;
    for (let j = 0, o = o0; j < COTE; j++) for (let i = 0; i < COTE; i++, o += 3) {
      const qx = x0 + ((x1 - x0) * i) / G, qz = z0 + ((z1 - z0) * j) / G, x = m.x + qx * c + qz * s, z = m.z - qx * s + qz * c;
      loc[o] = qx; loc[o + 1] = qz;
      pos[o] = x; pos[o + 1] = map.height(x, z) + LEVE; pos[o + 2] = z;
    }
    const fin = plage.count ? Math.max(plage.start + plage.count, o0 + PAR * 3) : o0 + PAR * 3;
    plage.start = plage.count ? Math.min(plage.start, o0) : o0; plage.count = fin - plage.start;
    aPos.updateRanges[0] = plage; aLoc.updateRanges[0] = plage;
    aPos.needsUpdate = aLoc.needsUpdate = true;
  }

  return {
    mesh, l,
    /**
     * Pose une marque. p1 : rayon ou longueur ; p2 : demi-angle ou largeur ; vie : durée (0 : jusqu'à ce qu'on la retire) ;
     * pousse : temps pour s'étaler ; fondu : temps pour s'effacer. Une attaque annoncée (priorite 2) prend la place d'un décor, jamais l'inverse.
     */
    pose(dessin, x, z, p1, col, { uid = 0, yaw = 0, p2 = 0, vie = 0, pousse = 0.2, fondu = 0.3, a = 1, hostile = 0, priorite = 0, graine = 0.37 } = VIDE) {
      let m = null;
      for (let i = 0; i < N; i++) if (!l[i].on) { m = l[i]; break; }
      if (!m) for (let i = 0; i < N; i++) if (l[i].priorite <= priorite && (!m || l[i].priorite < m.priorite || (l[i].priorite === m.priorite && l[i].age > m.age))) m = l[i];
      if (!m) return null;
      m.on = true; m.uid = uid; m.dessin = dessin; m.x = x; m.z = z; m.yaw = yaw; m.p1 = p1; m.p2 = p2; m.r = col[0]; m.g = col[1]; m.b = col[2];
      m.vie = vie; m.pousse = pousse; m.fondu = fondu; m.a = a; m.hostile = hostile; m.priorite = priorite; m.graine = graine;
      m.age = 0; m.u = 0; m.apres = 0; m.dedans = 0; m.etat = 0; m.nature = ''; m.de = 0; m.seme = 0; m.bx = NaN;
      return m;
    },
    cherche(uid) { for (let i = 0; i < N; i++) if (l[i].on && l[i].uid === uid) return l[i]; return null; },
    /** Elle s'efface à partir de maintenant. */
    retire(m) { m.vie = m.age + m.fondu; m.uid = 0; },
    update(dt) {
      let n = 0;
      for (let i = 0; i < N; i++) {
        const m = l[i], o = i * 16;
        if (m.on) {
          m.age += dt;
          if (m.vie && m.age >= m.vie) m.on = false;
        }
        if (!m.on) { U[o + 3] = 0; continue; }
        n = i + 1;
        tend(m);
        const u = m.dessin <= LIGNE || m.dessin === AMI ? m.u : m.dessin === ONDE ? m.age / m.vie : Math.min(1, m.age / m.pousse);
        U[o] = m.dessin; U[o + 1] = u; U[o + 2] = m.age; U[o + 3] = m.a * (m.vie ? Math.min(1, (m.vie - m.age) / m.fondu) : 1) * (m.dessin <= LIGNE ? Math.min(1, m.age / 0.08 + 0.35) : 1);
        U[o + 4] = m.p1; U[o + 5] = m.p2; U[o + 6] = m.graine; U[o + 7] = m.apres;
        U[o + 8] = m.r; U[o + 9] = m.g; U[o + 10] = m.b; U[o + 11] = m.hostile;
        U[o + 12] = m.dedans; U[o + 13] = m.ar; U[o + 14] = m.ag; U[o + 15] = m.ab;
      }
      mesh.visible = n > 0;
      geo.setDrawRange(0, n * G * G * 6);
    },
    clear() { for (const m of l) m.on = false; mesh.visible = false; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
const VIDE = {};
export const DANGER = C.danger;
