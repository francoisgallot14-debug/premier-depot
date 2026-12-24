// La matière du personnage : UNE seule pour tout (un appel de dessin). Elle part de characterMaterial (lumière du jeu, éclair, disparition)
// et ajoute ce que la couleur par sommet ne sait pas faire : trame de la laine, grain du cuir, anneaux des mailles, reflets de l'acier,
// mèches des cheveux, iris vivants, et le dessin du visage (sourcils, cils, lèvres) posé par une petite image.
// Tout est lu dans la pose de repos : rien ne glisse quand le personnage bouge.
import * as THREE from 'three';
import { characterMaterial } from '../../src/render/materials.js';

/** Numéros de matière, écrits dans l'attribut aMat. Une zone « laine:rouge » d'une pièce prend la matière « laine ». */
export const MATIERES = { peau: 0, laine: 1, cuir: 2, mailles: 3, acier: 4, cheveux: 5, oeil: 6, laiton: 7, bois: 8, lin: 9, poil: 10, ras: 11, matelas: 12, bandes: 13, fourrure: 14, lames: 15 };

// ───────── Image des motifs : rouge = anneaux, vert = trame de tissu, bleu = touches de pinceau, alpha = fils (cheveux, bois) ─────────
let motifs = null;
function imageMotifs() {
  if (motifs) return motifs;
  const N = 512, px = new Uint8Array(N * N * 4);
  let g = 7; const rnd = () => ((g = (g * 16807) % 2147483647) / 2147483647);
  const grille = (n) => { const a = Float32Array.from({ length: n * n }, rnd); return (x, y) => { const X = ((x % 1) + 1) % 1 * n, Y = ((y % 1) + 1) % 1 * n, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), k = (p, q) => a[(p % n) + (q % n) * n]; return (k(i, j) * (1 - u) + k(i + 1, j) * u) * (1 - v) + (k(i, j + 1) * (1 - u) + k(i + 1, j + 1) * u) * v; }; };
  const b1 = grille(5), b2 = grille(11), b3 = grille(23), b4 = grille(47), b5 = grille(97), f1 = grille(64), f2 = grille(150);
  const borne = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  // anneaux entrelacés : 8 par rangée, 10 demi-rangées
  const RX = 8, RY = 10, r0 = 0.62, ep = 0.17;
  const anneau = (x, y) => {
    let h = 0.05; const X = x * RX, Y = y * RY;
    for (let j = Math.floor(Y) - 1; j <= Math.floor(Y) + 1; j++) {
      const pair = ((j % 2) + 2) % 2, dec = pair ? 0.5 : 0;
      for (let i = Math.floor(X - dec) - 1; i <= Math.floor(X - dec) + 1; i++) {
        const dx = X - (i + dec + 0.5), dy = (Y - (j + 0.5)) * 0.8, pen = pair ? 1 : -1, d = Math.hypot(dx, dy) - r0, e = 1 - (d / ep) ** 2;
        if (e > 0) h = Math.max(h, 0.42 + 0.58 * Math.sqrt(e) * (0.72 + 0.28 * pen * Math.sin(Math.atan2(dy, dx))));   // chaque anneau penche : un côté dessus, un côté dessous
      }
    }
    return h;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, o = (j * N + i) * 4;
    px[o] = borne(anneau(x, y));
    const fx = 0.5 + 0.5 * Math.cos(x * 64 * 2 * Math.PI), fy = 0.5 + 0.5 * Math.cos(y * 64 * 2 * Math.PI), dessus = (Math.floor(x * 64) + Math.floor(y * 64)) % 2 ? fx : fy;
    px[o + 1] = borne(0.2 + 0.42 * dessus + 0.28 * f1(x * 0.12 + 0.3, y) * 0.9 + 0.22 * f1(x, y * 0.12 + 0.6) + 0.12 * (f2(x, y) - 0.5));
    const tx = x + 0.05 * (b2(x, y) - 0.5), ty = y + 0.05 * (b2(y, x) - 0.5);
    px[o + 2] = borne(0.5 + 1.15 * (0.42 * (b1(tx, ty) - 0.5) + 0.3 * (b2(tx, ty) - 0.5) + 0.22 * (b3(tx * 1, ty) - 0.5) + 0.18 * (b4(tx, ty) - 0.5) + 0.1 * (b5(x, y) - 0.5)));
    const fil = 0.5 * grilleFil(f1, x, y, 0.06) + 0.32 * grilleFil(f2, x, y, 0.04) + 0.25 * grilleFil(b3, x, y, 0.13);
    px[o + 3] = borne(0.5 + 1.35 * (fil - 0.535));
  }
  motifs = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  motifs.wrapS = motifs.wrapT = THREE.RepeatWrapping; motifs.minFilter = THREE.LinearMipmapLinearFilter; motifs.magFilter = THREE.LinearFilter;
  motifs.generateMipmaps = true; motifs.anisotropy = 4; motifs.needsUpdate = true;
  return motifs;
}
/** Bruit étiré en longueur (des fils) qui se raccorde en bas et en haut. */
function grilleFil(f, x, y, k) { const a = Math.sin(y * 2 * Math.PI) * k, b = Math.cos(y * 2 * Math.PI) * k; return 0.5 * f(x, a + 0.37) + 0.5 * f(x, b + 0.71); }

let rampe = null;
/** Passage jour → ombre plus doux que celui du dessin animé : les volumes restent lisibles en pleine lumière. */
function rampePeinte() {
  if (rampe) return rampe;
  const v = Array.from({ length: 32 }, (_, i) => { const n = (i / 31) * 2 - 1; return Math.round(255 * (n < 0 ? 0.36 + 0.12 * (1 + n) ** 2 : 0.48 + 0.52 * Math.min(1, n * 1.06) ** 0.92)); });
  rampe = new THREE.DataTexture(new Uint8Array(v), 32, 1, THREE.RedFormat);
  rampe.minFilter = rampe.magFilter = THREE.LinearFilter; rampe.needsUpdate = true;
  return rampe;
}

const vide = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); vide.needsUpdate = true;

/**
 * @param {{ visage?: THREE.Texture, iris?: number, tete: {y:number, z:number, s:number}, oeil: {x:number,y:number,l:number,h:number} }} o
 */
export function matierePersonnage({ visage = vide, iris = 0x6e4126, tete, oeil, epaule = [0.18, 1.43, -0.02], lames = [1.08, 0.041], rim = 0.16 } = {}) {
  const m = characterMaterial({ rim, rimColor: 0xe8d3b0, gradientMap: rampePeinte() });
  const u = {
    uMotifs: { value: imageMotifs() }, uVisage: { value: visage }, uIris: { value: new THREE.Color(iris) }, uRegard: { value: new THREE.Vector2(0, 0) },
    uTete: { value: new THREE.Vector4(tete.y, tete.z, 1 / tete.s, 0) }, uOeil: { value: new THREE.Vector4(oeil.x, oeil.y, oeil.l, oeil.h) }, uEpaule: { value: new THREE.Vector3(...epaule) }, uLames: { value: new THREE.Vector2(...lames) },
  };
  Object.assign(m.userData, { regard: u.uRegard, iris: u.uIris, visage: u.uVisage });
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    avant(s, r);
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMat; attribute vec3 aRepos; attribute vec3 aReposN; varying vec4 vMat; varying vec3 vRepos, vReposN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMat = aMat; vRepos = aRepos; vReposN = aReposN;`);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `
        uniform sampler2D uMotifs, uVisage; uniform vec3 uIris; uniform vec2 uRegard; uniform vec4 uTete, uOeil; uniform vec3 uEpaule; uniform vec2 uLames;
        varying vec4 vMat; varying vec3 vRepos, vReposN;
        // une image lue sur trois faces, mélangées selon l'orientation : aucun dépliage à faire
        vec4 surTrois(vec3 p, vec3 w, float f) { return texture2D(uMotifs, p.zy * f) * w.x + texture2D(uMotifs, p.xz * f) * w.y + texture2D(uMotifs, p.xy * f) * w.z; }
        float filsTombants(vec3 p, vec3 w, float f, float l) { return texture2D(uMotifs, vec2(p.z * f, p.y * l)).a * w.x + texture2D(uMotifs, vec2(p.x * f, p.z * l)).a * w.y + texture2D(uMotifs, vec2(p.x * f, p.y * l)).a * w.z; }
        vec3 bosse(vec3 n, vec3 v, float h, float k) {   // relief calculé à l'écran
          vec3 px = dFdx(v), py = dFdy(v), r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
          vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          return normalize(abs(det) * n - k * g);
        }
        void main() {`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        int mat = int(vMat.z + 0.5);
        vec3 Pm = vRepos, Wm = pow(abs(normalize(vReposN)), vec3(4.0)); Wm /= Wm.x + Wm.y + Wm.z;
        vec3 surP = -vViewPosition;
        diffuseColor.rgb *= mix(0.79, 1.06, smoothstep(0.0, uEpaule.y, Pm.y));   // plus sombre vers les pieds : l'oeil monte au visage
        float pinceau = surTrois(Pm, Wm, 2.3).b, brille = 0.0, dur = 20.0, eclat = 0.0; vec3 emis = vec3(0.0);
        if (mat == 0) {   // peau
          vec3 t = (Pm - vec3(0.0, uTete.x, uTete.y)) * uTete.z;
          vec4 d = texture2D(uVisage, vec2(t.x / 0.2 + 0.5, (t.y + 0.02) / 0.28));
          float devant = smoothstep(0.02, 0.3, vReposN.z) * step(-0.018, t.y) * step(t.z, 0.2);
          diffuseColor.rgb *= 0.97 + 0.06 * pinceau;
          diffuseColor.rgb = mix(diffuseColor.rgb, d.rgb * (0.62 + 0.38 * vColor.g / max(max(vColor.r, vColor.g), 0.001)), d.a * devant);
          brille = 0.1; dur = 14.0;
        } else if (mat == 1 || mat == 9 || mat == 12 || mat == 13) {   // laine, lin
          float tr = surTrois(Pm, Wm, mat == 1 ? 6.5 : 9.0).g, use = surTrois(Pm + 0.31, Wm, 5.1).b;
          diffuseColor.rgb *= 0.84 + 0.2 * tr + 0.16 * pinceau + 0.06 * (use - 0.5);
          if (mat == 13) {   // bandes de toile enroulées autour du mollet : chaque tour passe sur celui du dessous
            float c = Pm.x < 0.0 ? -1.0 : 1.0, a = atan((Pm.x * c - 0.114) * c, Pm.z + 0.012) / 6.2832, f = fract(Pm.y / 0.041 + a), pli = fract(Pm.y / 0.041 + a + 0.5);
            diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.0, 0.16, f)) * (0.86 + 0.24 * f);
            normal = normalize(normal + viewMatrix[1].xyz * (0.35 * (0.5 - f)));
          }
          if (mat == 12) {   // matelassage : boudins verticaux sur le corps, en longueur sur les manches
            vec2 q = vec2(abs(Pm.x) - uEpaule.x, Pm.y - uEpaule.y); float px = (q.x + q.y) * 0.7071, L = (q.x - q.y) * 0.7071;
            float ph = L > 0.045 && length(vec2(px, Pm.z - uEpaule.z)) < 0.13 && abs(Pm.x) > uEpaule.x - 0.03 ? 5.0 * atan(px, Pm.z - uEpaule.z) + 0.4 : 17.0 * atan(Pm.x, Pm.z + 0.01), se = abs(sin(ph));
            diffuseColor.rgb *= mix(0.62, 1.05, smoothstep(0.0, 0.5, se)) * (0.94 + 0.1 * se);
            normal = bosse(normal, surP, pow(se, 0.6), 0.0022);
          }
        } else if (mat == 2) {   // cuir : grain, usure claire sur les reliefs
          float gr = surTrois(Pm, Wm, 9.0).b, veine = 1.0 - abs(gr * 2.0 - 1.0) * 1.6;
          diffuseColor.rgb *= 0.78 + 0.22 * pinceau + 0.24 * gr - 0.07 * veine;
          normal = normalize(normal + 0.2 * (gr - 0.5) * vec3(0.7, 0.9, 0.0));
          brille = 0.22 + 0.25 * pinceau; dur = 16.0;
        } else if (mat == 3) {   // mailles
          float an = surTrois(Pm, Wm, 13.0).r;
          diffuseColor.rgb *= (0.34 + 0.95 * an * an) * (0.85 + 0.3 * pinceau);
          normal = bosse(normal, surP, an, 0.0035);
          brille = 1.6 * an * an; dur = 18.0; eclat = 0.35 * an;
        } else if (mat == 4 || mat == 7 || mat == 15) {   // acier, laiton : fines rayures, reflet du ciel et du sol
          float ray = texture2D(uMotifs, Pm.xy * vec2(3.0, 11.0) + Pm.z * 5.0).a, gr = surTrois(Pm, Wm, 5.0).b;
          float cog = surTrois(Pm + 0.17, Wm, 2.6).b;   // coups de marteau : la lumière ondule, sans grain
          normal = normalize(normal + 0.1 * (cog - 0.5) * vec3(1.0, 0.6, 0.0) + 0.03 * (gr - 0.5) * vec3(-0.6, 1.0, 0.0));
          diffuseColor.rgb *= 0.88 + 0.14 * gr + 0.12 * (ray - 0.5) + 0.1 * (cog - 0.5);
          brille = 1.0; dur = 40.0; eclat = 1.0;
          if (mat == 15) {   // lames qui se recouvrent, du haut vers le bas
            float t = (uLames.x - Pm.y) / uLames.y, f = fract(t);
            normal = normalize(normal + viewMatrix[1].xyz * (0.34 * (0.45 - f)));
            diffuseColor.rgb *= mix(0.28, 1.0, smoothstep(0.0, 0.13, f)) * (1.0 + 0.3 * smoothstep(0.86, 0.95, f));
          }
        } else if (mat == 5 || mat == 10) {   // cheveux, poils
          float f = vMat.w > 0.5 ? texture2D(uMotifs, vMat.xy).a : filsTombants(Pm + 0.004 * (pinceau - 0.5), Wm, 11.0, 0.9);
          diffuseColor.rgb *= 0.7 + 0.58 * f; normal = bosse(normal, surP, f, 0.0004);
          brille = 0.25 + 0.3 * f; dur = 60.0;
        } else if (mat == 14) {   // fourrure : poils fins, sans grain de bois
          float f = filsTombants(Pm + 0.012 * (pinceau - 0.5), Wm, 26.0, 2.6);
          diffuseColor.rgb *= 0.84 + 0.32 * f; normal = normalize(normal + 0.35 * (f - 0.5) * vec3(1.0, 0.3, 0.0));
        } else if (mat == 6) {   // œil
          vec3 t = (Pm - vec3(0.0, uTete.x, uTete.y)) * uTete.z; float c = t.x < 0.0 ? -1.0 : 1.0;
          vec2 e = vec2(t.x - c * uOeil.x, t.y - uOeil.y), q = e - uRegard - vec2(-c * 0.0004, 0.0006); float d = length(q), an = atan(q.y, q.x);
          float haut = uOeil.w * (1.0 - pow(min(abs(e.x) / uOeil.z, 1.0), 2.3));
          float voile = smoothstep(-0.0006, 0.005, haut - e.y);                                   // ombre de la paupière
          vec3 blanc = vec3(0.64, 0.58, 0.53) * (0.62 + 0.38 * smoothstep(1.0, 0.45, abs(e.x) / uOeil.z)); blanc = mix(blanc, vec3(0.55, 0.26, 0.2), 0.45 * smoothstep(0.72, 1.0, -e.x * c / uOeil.z));
          float fibre = texture2D(uMotifs, vec2(an * 1.27, d * 20.0)).a;
          vec3 ir = uIris * (0.5 + 0.8 * fibre) * mix(0.55, 1.75, smoothstep(0.004, -0.0055, q.y)); ir += uIris * vec3(1.5, 1.1, 0.7) * 0.4 * smoothstep(0.0044, 0.0026, d);
          ir *= mix(1.0, 0.16, smoothstep(0.0055, 0.0077, d));
          vec3 co = mix(ir, vec3(0.008, 0.006, 0.006), smoothstep(0.0031, 0.0024, d));
          diffuseColor.rgb = mix(co, blanc, smoothstep(0.0073, 0.0081, d)) * mix(0.16, 1.0, voile);
          float point = smoothstep(0.0016, 0.0009, length(q - vec2(0.0023, 0.0023))) + 0.35 * smoothstep(0.0011, 0.0005, length(q + vec2(0.0024, 0.0026)));
          emis = vec3(0.95, 0.93, 0.86) * point * step(0.0004, haut - e.y);
        } else if (mat == 8) {   // bois : le fil, et les joints entre les planches quand la pièce les donne
          float f = vMat.w > 0.5 ? texture2D(uMotifs, vec2(vMat.x * 0.21 + floor(vMat.x) * 0.37, vMat.y * 0.8)).a : texture2D(uMotifs, vec2(Pm.x * 3.0, Pm.y * 0.5)).a;
          float joint = vMat.w > 0.5 ? smoothstep(0.0, 0.055, min(fract(vMat.x), 1.0 - fract(vMat.x))) : 1.0;
          diffuseColor.rgb *= (0.55 + 0.7 * f + 0.2 * pinceau) * (0.35 + 0.65 * joint) * (vMat.w > 0.5 ? 0.88 + 0.24 * fract(floor(vMat.x) * 0.618) : 1.0); brille = 0.12; dur = 12.0;
        } else if (mat == 11) {   // cheveux rasés : un grain mat, la peau se devine
          diffuseColor.rgb *= 0.72 + 0.5 * surTrois(Pm, Wm, 17.0).b;
        }`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          vec3 Vu = normalize(vViewPosition), Lu = directionalLights[0].direction, Hu = normalize(Lu + Vu), lum = directionalLights[0].color;
          float jour = clamp(reflectedLight.directDiffuse.g * 3.14159 / max(diffuseColor.g * lum.g, 1e-4), 0.0, 1.0), nl = dot(normal, Lu), nh = clamp(dot(normal, Hu), 0.0, 1.0);
          vec3 haut3 = viewMatrix[1].xyz;
          if (mat == 0) {   // sang sous la peau : le bord de l'ombre rougit
            outgoingLight += diffuseColor.rgb * vec3(0.52, 0.10, 0.05) * exp(-pow((nl - 0.12) / 0.24, 2.0)) * (0.35 + 0.65 * jour);
            outgoingLight += diffuseColor.rgb * vec3(0.10, 0.025, 0.012) * (1.0 - jour);
            outgoingLight += lum * vec3(0.032, 0.027, 0.023) * pow(nh, 18.0) * jour;
          } else if (mat == 5 || mat == 10) {   // reflet en anneau, le long des mèches
            vec3 T = normalize(cross(normal, cross(haut3, normal)) + 1e-4); float th = dot(T, Hu), sn = sqrt(max(1.0 - th * th, 0.0));
            outgoingLight += (0.16 * diffuseColor.rgb * pow(sn, 26.0) + (diffuseColor.rgb * 0.5 + 0.012) * pow(sn, 140.0) * 0.9) * lum * (0.2 + 0.8 * jour) * brille * 1.7;
          } else if (mat != 6) {
            float sp = pow(nh, dur) * brille;
            if (eclat > 0.0) {
              float ry = dot(reflect(-Vu, normal), haut3);   // ciel au-dessus, lisière sombre à l'horizon, mousse en bas
              vec3 env = mix(vec3(0.10, 0.12, 0.08), vec3(0.03, 0.045, 0.05), smoothstep(-0.7, -0.02, ry));
              env = mix(env, vec3(0.42, 0.56, 0.60), smoothstep(-0.02, 0.4, ry)); env = mix(env, vec3(0.74, 0.86, 0.84), smoothstep(0.5, 0.95, ry));
              outgoingLight = outgoingLight * (1.0 - 0.45 * eclat) + env * diffuseColor.rgb * 2.1 * eclat * (0.55 + 0.45 * jour);
              sp = eclat > 0.9 ? smoothstep(0.35, 0.85, pow(nh, dur)) * 0.5 + 0.16 * pow(nh, 8.0) : sp;
            }
            outgoingLight += lum * sp * (0.06 + 0.5 * diffuseColor.rgb) * jour * (eclat > 0.9 ? 1.15 : 0.55);
          }
        #endif
        {   // lumière du ciel : dans l'ombre, le dessus des formes et les bords restent lisibles (vu de dos, le soleil est souvent en face)
          float ciel = clamp(dot(normal, viewMatrix[1].xyz) * 0.5 + 0.5, 0.0, 1.0), bordC = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
          outgoingLight += diffuseColor.rgb * (vec3(0.30, 0.30, 0.28) * (1.0 + 0.55 * (1.0 - jour)) * ciel * ciel + vec3(0.75, 0.72, 0.62) * bordC * ciel);
        }
        outgoingLight *= mix(vec3(1.09, 0.97, 1.03), vec3(1.0), jour);   // l'herbe verdit les ombres du décor ; sur la peau et les étoffes claires, on les garde neutres
        outgoingLight += emis;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'personnage-c2';
  return m;
}
