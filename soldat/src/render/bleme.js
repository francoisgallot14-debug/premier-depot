// La Blême qui ferme une partie de la forêt (voir docs/CAMP.md, « L'image »).
// Le gros du travail est dans les matières du décor (BLEME_GLSL, scene.js) : au-delà du bord, tout se fond dans la même mer de brume pâle.
// Ici : le masque qu'elles lisent, son recul quand un coin s'ouvre, et quelques nappes qui bougent au bord.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { shared } from './materials.js';
import { AIR, BLEME, BORD_GLSL, HEURE_BLEME, QUALITES, battement, poserBleme, poserBord, teindreBleme } from './scene.js';

const DUREE = 3.2;            // secondes : elle recule de l'ancien bord au nouveau
const PARTOUT = -14;          // quand elle s'en va pour de bon : tout est ouvert, à cette distance du bord (m)
const ECART = 5.4;            // mètres entre deux nappes du bord
const DEHORS = 2;             // elles vivent à cette distance du bord, du côté fermé (m)
const PLACES = 2 * QUALITES.belle.nappes;      // pendant un recul : celles qui partent et celles qui arrivent
/** Ses couleurs, telles qu'à l'écran : au jour, dans les creux ; haut : la hauteur de son dessus (m) ; ciel : ce qu'elle prend au ciel, au ras de l'horizon. */
const COULEURS = { foret: { jour: [0.88, 0.95, 0.98], creux: [0.47, 0.61, 0.73], haut: 1.6, ciel: 1 } };

let peinte = false;
/** Le relief vu de dessus : des boules de nuage de trois tailles, éclairées de côté. L'image se répète sans couture. Une seule fois par partie du téléphone. */
export function peindreNuee(t = BLEME.uNuee.value) {
  const { data, width: n } = t.image, h = new Float32Array(n * n), rng = createRng(77);
  for (const [cases, force] of [[4, 0.64], [9, 0.27], [19, 0.09]]) {
    const p = Array.from({ length: cases * cases }, (_, k) => [(k % cases) + rng.next(), Math.floor(k / cases) + rng.next()]), pas = cases / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * pas, y = j * pas, cx = Math.floor(x), cy = Math.floor(y);
      let d = 9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const [px, py] = p[((cy + b + cases) % cases) * cases + ((cx + a + cases) % cases)];
        const u = px - ((cx + a + cases) % cases) + cx + a - x, v = py - ((cy + b + cases) % cases) + cy + b - y;
        d = Math.min(d, u * u + v * v);
      }
      h[j * n + i] += force * (1 - Math.min(1, d * 0.95));
    }
  }
  const lit = (i, j) => h[((j + n) % n) * n + ((i + n) % n)];
  // étalé une fois : grossie à l'écran, une image trop vive montre ses carrés
  h.set(h.map((v, q) => { const i = q % n, j = (q / n) | 0; return v * 0.25 + (lit(i - 1, j) + lit(i + 1, j) + lit(i, j - 1) + lit(i, j + 1)) * 0.125 + (lit(i - 1, j - 1) + lit(i + 1, j - 1) + lit(i - 1, j + 1) + lit(i + 1, j + 1)) * 0.0625; }));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = (j * n + i) * 2, pente = (lit(i - 2, j) - lit(i + 2, j)) * 0.8 + (lit(i, j - 2) - lit(i, j + 2)) * 0.6;
    data[q] = Math.max(0, Math.min(255, (h[j * n + i] * 1.25 - 0.2) * 255));
    data[q + 1] = Math.max(0, Math.min(255, (0.5 + pente * 1.5) * 255));
  }
  t.needsUpdate = true;
}

/**
 * Le long du bord, un point tous les ECART mètres : { x, z, nx, nz }, n vers la brume. garde : des points à reprendre tels quels.
 * rayon : on n'en met pas au bout du monde, la brume ordinaire le ferme déjà.
 */
export function bordure(brume, rayon, garde = []) {
  const { grille: g, cote, maille, demi } = brume, l = [...garde];
  for (let j = 1; j < cote - 1; j++) for (let i = 1; i < cote - 1; i++) {
    const q = j * cote + i, d = g[q];
    if (d < 0 || d > 2 * DEHORS) continue;
    let nx = g[q + 1] - g[q - 1], nz = g[q + cote] - g[q - cote];
    const n = Math.hypot(nx, nz);
    if (n < maille) continue;                                    // un pli entre deux formes : pas de dehors clair
    nx /= n; nz /= n;
    const x = i * maille - demi + nx * (DEHORS - d), z = j * maille - demi + nz * (DEHORS - d);
    if (Math.hypot(x, z) > rayon + 4 || !auBord(brume, x, z) || l.some((p) => Math.hypot(p.x - x, p.z - z) < ECART)) continue;
    l.push({ x, z, nx, nz });
  }
  return l;
}
const auBord = (brume, x, z) => Math.abs(brume.dist(x, z) - DEHORS) < 0.9;

/** Les nappes du bord, un seul appel de dessin. aP : x, sol, z, hasard ; aN : vers la brume (x, z), sorte (0 reste, 1 s'en va, 2 arrive), taille : plus petites de près, elles couvriraient l'écran. */
function creerVoiles() {
  const g = new THREE.InstancedBufferGeometry(), p = [], idx = [], tampon = () => new THREE.InstancedBufferAttribute(new Float32Array(PLACES * 4), 4).setUsage(THREE.DynamicDrawUsage);
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * Math.PI * 2, r = 1 / Math.cos(Math.PI / 8); p.push(Math.cos(a) * r, Math.sin(a) * r, 0); if (k > 1) idx.push(0, k - 1, k); }      // huit côtés : moins de vide à dessiner qu'un carré
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  const aP = tampon(), aN = tampon();
  g.setAttribute('aP', aP); g.setAttribute('aN', aN); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { ...BLEME, uHero: shared.uHero, uEye: shared.uEye, uAir: { value: AIR } },
    vertexShader: /* glsl */`attribute vec4 aP, aN; uniform vec3 uHero, uEye; varying vec2 vP, vQ; varying float vA, vSol; ${BORD_GLSL}
      void main() {
        float t = uBl[0].w * 0.16 + aP.w * 40.0, s = aN.w * clamp(distance(uEye, aP.xyz) / 14.0, 0.5, 1.0), u = uBl[0].y, va = aN.z > 0.5 && aN.z < 1.5 ? 1.0 : 0.0, vient = aN.z > 1.5 ? 1.0 : 0.0;
        // elle va et vient au ras du bord ; quand la brume recule, elle file avec et se déchire
        vec3 w = aP.xyz; w.xz += aN.xy * (0.7 * sin(t * ${battement(166, 0.16)}) + va * 11.0 * u * u) + vec2(-aN.y, aN.x) * 1.3 * sin(t * ${battement(89, 0.16)});
        vec2 e = position.xy * s * vec2(1.0 + va * u * 0.7, (0.52 + 0.05 * sin(t * ${battement(267, 0.16)})) * (1.0 + va * u * 0.5));
        vec3 vers = uEye - w; float d = length(vers); vers /= max(d, 0.01);
        vec3 cote = normalize(vec3(vers.z, 0.0, -vers.x)), haut = normalize(mix(vec3(0.0, 1.0, 0.0), cross(vers, cote), 0.55));
        w.y += 0.14 * s + 0.45 + va * u * 1.4;
        vSol = w.y + haut.y * e.y - aP.y;                                  // elle s'efface avant de couper le sol
        vec3 c = w - uEye; w += cote * e.x + haut * e.y;
        vec3 r = w - uEye, p = uEye + r * min(1.0, dot(c.xz, c.xz) / max(dot(r.xz, c.xz), 0.01));      // penchée en arrière, un tronc la percerait : pour la profondeur, son haut est debout
        // jamais entre l'œil et le héros
        vec2 ab = uHero.xz - uEye.xz, q = aP.xz - uEye.xz; float l2 = max(dot(ab, ab), 0.01), k = dot(q, ab) / l2;
        float gene = smoothstep(s + 1.6, s * 0.6, length(q - ab * clamp(k, 0.0, 1.0))) * smoothstep(1.12, 0.98, k);
        vA = uBl[0].x * (1.0 - 0.9 * gene) * smoothstep(3.0, 8.0, d) * (1.0 - smoothstep(34.0, 48.0, d)) * (1.0 - va * u * u) * mix(1.0, smoothstep(0.55, 1.0, u), vient);
        vP = position.xy; vQ = position.xy * vec2(0.075, 0.048) * s + vec2(aP.w * 7.0 + t * 0.11, aP.w * 3.0 - t * 0.05);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); vec4 z = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z = z.z / z.w * gl_Position.w;
        if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`varying vec2 vP, vQ; varying float vA, vSol; uniform vec4 uBl[3], uAir[16]; uniform sampler2D uNuee;
      void main() {
        vec2 n = texture2D(uNuee, vQ).rg;
        float r = max(0.0, 1.0 - dot(vP, vP)), k = smoothstep(0.04, 0.80, r * (2.1 * n.x - 0.25)) * smoothstep(-0.05, 0.8, vSol);
        gl_FragColor = vec4(mix(uBl[2].rgb, uBl[1].rgb, clamp(0.35 + 0.5 * n.x + (n.y - 0.5) * 1.3 + 0.15 * vP.y, 0.0, 1.0)) * uAir[15].rgb, 0.66 * k * vA);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 5.4; mesh.name = 'bleme_bord'; mesh.matrixAutoUpdate = false;
  return { mesh, g, m, aP, aN };
}

/**
 * maj(map, anime) : la Blême suit map.brume (null : il n'y en a plus). anime : elle recule en DUREE secondes ; sinon d'un coup.
 * update(dt, state, camera) à chaque image ; dispose() rend tout et laisse le monde ouvert.
 */
export function createBleme(scene, map, { quality = 'belle', theme = 'foret' } = {}) {
  const C = COULEURS[theme] || COULEURS.foret, avant = new Float32Array(BLEME.uBlemeD.value.image.width ** 2);
  let brume = null, apres = null;           // celle qu'on montre, et sa grille ; avant : la grille d'où elle recule
  let presence = 0, recul = 1, heure = 0;   // recul : 0 → 1
  let voiles = null, places = [], nb = QUALITES[quality]?.nappes ?? QUALITES.belle.nappes, hx = null, hz = null;      // hx, hz : où était le héros quand on a choisi les nappes

  /** Écrit les nappes les plus proches du héros. sorte 0 : elle reste ; 1 : elle s'en va avec l'ancien bord ; 2 : elle se lève au nouveau. */
  function choisit(x, z) {
    hx = x; hz = z;
    const { aP, aN, g, mesh } = voiles, reste = [0, nb, nb];      // celles qui restent et celles qui se lèvent finiront ensemble : elles se partagent les places
    for (const p of places) p.d = (p.x - x) ** 2 + (p.z - z) ** 2;
    places.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const p of places) {
      if (reste[p.sorte === 1 ? 1 : 2]-- <= 0) continue;
      const h = Math.abs(p.x * 0.371 + p.z * 0.713) % 1;
      aP.setXYZW(n, p.x, map.height(p.x, p.z), p.z, h); aN.setXYZW(n, p.nx, p.nz, p.sorte, 3 + 1.6 * h); n++;
    }
    g.instanceCount = n; mesh.visible = n > 0; aP.needsUpdate = aN.needsUpdate = true;
  }

  // quand elle s'en va pour de bon, le ciel aussi revient peu à peu
  const pose = () => poserBleme(brume ? presence : presence * Math.min(1, 2 - 2 * recul), doux(recul), recul < 1 ? Math.sin(Math.PI * Math.min(1, recul * 1.15)) : 0, heure);

  function maj(m, anime = true) {
    const neuve = m.brume || null;
    if (neuve === brume && (anime || !brume)) return;            // rien de neuf (deux coins ouverts d'un coup : deux annonces, un seul recul)
    if (!peinte) { peinte = true; peindreNuee(); }
    if (!voiles) { voiles = creerVoiles(); scene.add(voiles.mesh); }
    const grille = neuve?.grille || new Float32Array(avant.length).fill(PARTOUT);
    anime = anime && !!apres;
    // elle part de là où elle en est, même au milieu d'un autre recul
    if (anime) { const k = doux(recul); for (let i = 0; i < avant.length; i++) avant[i] += (apres[i] - avant[i]) * k; } else avant.set(grille);
    const anciennes = anime ? places.filter((p) => p.sorte !== 1) : [], restent = neuve ? anciennes.filter((p) => auBord(neuve, p.x, p.z)) : [];
    for (const p of anciennes) p.sorte = restent.includes(p) ? 0 : 1;
    places = [...(neuve ? bordure(neuve, map.radius, restent) : []), ...anciennes.filter((p) => p.sorte === 1)];
    for (const p of places) p.sorte ??= anime ? 2 : 0;
    brume = neuve; apres = grille; presence = neuve || anime ? 1 : 0; recul = anime ? 0 : 1;
    poserBord(avant, apres); teindreBleme(C.jour, C.creux, C.haut, C.ciel); pose();
    choisit(hx ?? map.refuge?.x ?? 0, hz ?? map.refuge?.z ?? 0);
  }

  pose();                                                        // rien ne reste de la zone d'avant
  maj(map, false);
  return {
    maj,
    update(dt, state) {
      if (!presence) return;
      const { x, z } = state.hero;
      heure = (heure + dt) % HEURE_BLEME;
      if (recul < 1 && (recul = Math.min(1, recul + dt / DUREE)) === 1) {
        places = places.filter((p) => p.sorte !== 1); for (const p of places) p.sorte = 0;
        if (!brume) { presence = 0; apres = null; }
        choisit(x, z);
      } else if ((x - hx) ** 2 + (z - hz) ** 2 > 4) choisit(x, z);
      pose();
    },
    setQuality(q) { nb = QUALITES[q]?.nappes ?? nb; if (voiles) choisit(hx, hz); },
    dispose() {
      brume = apres = null; presence = 0; recul = 1; places = []; pose();
      BLEME.uBlemeD.value.dispose();
      if (voiles) { voiles.mesh.removeFromParent(); voiles.g.dispose(); voiles.m.dispose(); voiles = null; }
    },
  };
}

/** Elle s'ébranle, file, puis se pose. */
const doux = (k) => k * k * (3 - 2 * k);
