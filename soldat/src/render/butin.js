// Le butin au sol : l'objet lui-même (ou un petit sac s'il y en a plusieurs), qui tourne doucement, et une colonne de lumière selon la rareté.
//
//   const butins = createButins(scene, map)      après chargeHumains() ; un par zone
//   butins.update(dt, state)                     à chaque image : lit state.butins et state.hero, rien d'autre à appeler
//   butins.dispose()
//
// Toutes les lumières sont un seul dessin, tous les sacs aussi. Seuls les objets proches sont dessinés un par un.
import * as THREE from 'three';
import { BUTIN, RARETES } from '../core/data.js';
import { characterMaterial, shared } from './materials.js';
import { pieceDe } from './humains/index.js';
import { arrange } from './vignettes.js';

const { sin, cos, min, max, PI } = Math;
/** Par rareté : hauteur et largeur de la colonne (m), force de la lumière, distance où elle s'efface (m). Commun : presque rien. Légendaire : on la voit de loin. */
const LUEURS = {
  commun: { haut: 0.9, large: 0.2, force: 0.26, loin: 22 },
  soigne: { haut: 1.9, large: 0.27, force: 0.66, loin: 32 },
  rare: { haut: 3.6, large: 0.36, force: 0.92, loin: 44 },
  legendaire: { haut: 11, large: 0.5, force: 1.05, loin: 75 },
};
const RANGS = Object.keys(LUEURS), COULEURS = RANGS.map((r) => { const c = new THREE.Color(RARETES[r].couleur), o = {}; c.getRGB(o, THREE.SRGBColorSpace); return [o.r ** 1.9, o.g ** 1.9, o.b ** 1.9]; });   // un peu plus vive que sur le papier
const PLACES = 40;                // butins éclairés en même temps
const LOIN = 26, PIECES = 8;      // au-delà de cette distance, ou de ce nombre, l'objet n'est plus dessiné un par un
const VOL = 0.46;                 // hauteur où il plane (m)
const SORTIE = 0.34, ENTREE = 0.5;   // secondes : ramassé, tombé
const TAILLES = [0.44, 0.8];      // une bague doit se voir, un bâton ne doit pas barrer la route (m)

/** @param {THREE.Scene} scene  @param {object} map la carte (map.height) */
export function createButins(scene, map) {
  const groupe = new THREE.Group(), lumiere = creeLumieres(), sacs = creeSacs(), places = [], reserve = [], libres = []; groupe.name = 'butin';
  groupe.add(lumiere.mesh, sacs.corps, sacs.contour); scene.add(groupe);
  for (let i = PLACES - 1; i >= 0; i--) libres.push({ id: 0, i, x: 0, y: 0, z: 0, rang: 0, cle: '', objet: null, sac: false, age: 0, part: 0, vie: 1, ax: 0, ay: 0, az: 0, d: 0, piece: null, taille: 1, vu: false });
  // un premier objet, caché sous terre pendant deux images : ses matières sont prêtes avant le premier butin
  const amorce = pieceDe('tunique_toile'); amorce.group.position.y = -60; amorce.mesh.frustumCulled = amorce.contour.frustumCulled = false; groupe.add(amorce.group);
  let chauffe = 3, temps = 0;

  function prend(objet) {
    const cle = `${objet.base} ${objet.rarete}`; let p = null;
    for (let i = 0; i < reserve.length; i++) if (reserve[i].cle === cle) { p = reserve.splice(i, 1)[0]; break; }
    if (!p) {
      p = pieceDe(objet); if (!p) return null; p.cle = cle; arrange(p); p.mesh.geometry.computeBoundingBox(); const b = p.mesh.geometry.boundingBox, t = max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      p.mesh.geometry.computeBoundingSphere(); p.k = min(TAILLES[1], max(TAILLES[0], t)) / t; p.group.rotation.order = 'YXZ'; p.incline = p.emplacement === 'arme' ? 0.42 : 0; p.monte = max(0, (b.max.y - b.min.y) * p.k * 0.5 - VOL + 0.12);
    }
    groupe.add(p.group); return p;
  }
  function rend(p) { groupe.remove(p.group); reserve.push(p); if (reserve.length > 6) reserve.shift().dispose(); }
  const rangDe = (objets) => { let r = 0; for (let i = 0; i < objets.length; i++) r = max(r, RANGS.indexOf(objets[i].rarete)); return r; };

  function arrive(b) {
    const s = libres.pop(); if (!s) return;
    s.id = b.id; s.x = b.x; s.z = b.z; s.y = map.height(b.x, b.z); s.objet = b.objets[0]; s.sac = b.objets.length > 1; s.rang = rangDe(b.objets); s.age = b.t > 0.4 ? 9 : 0; s.part = 0; s.piece = null; s.vie = 1; s.vu = true;
    lumiere.pose(s, (map.height(b.x + 0.4, b.z) - map.height(b.x - 0.4, b.z)) / 0.8, (map.height(b.x, b.z + 0.4) - map.height(b.x, b.z - 0.4)) / 0.8); places.push(s);
  }

  return {
    group: groupe,
    update(dt, state) {
      const { butins, hero } = state, t = (temps += dt);
      if (chauffe && !--chauffe) amorce.group.visible = false;
      for (let i = 0; i < places.length; i++) places[i].vu = false;
      for (let i = 0; i < butins.length; i++) {
        const b = butins[i]; let s = null; for (let k = 0; k < places.length; k++) if (places[k].id === b.id && !places[k].part) s = places[k];
        if (!s) { if (b.objets.length) arrive(b); continue; }
        s.vu = true; s.vie = min(1, (BUTIN.duree - b.t) / 6); const r = rangDe(b.objets); if (r !== s.rang) { s.rang = r; lumiere.teinte(s); }
      }
      let pieces = 0, nSacs = 0, neuve = false;
      for (let i = places.length - 1; i >= 0; i--) {
        const s = places[i]; s.age += dt; s.d = Math.hypot(s.x - hero.x, s.z - hero.z);
        if (!s.vu && s.age > dt && !s.part) { s.part = 0.001; const pres = s.d < BUTIN.portee + 2 && s.vie >= 1; s.ax = pres ? hero.x : s.x; s.az = pres ? hero.z : s.z; s.ay = pres ? map.height(hero.x, hero.z) + 1.05 : s.y; }
        if (s.part && (s.part += dt / SORTIE) >= 1) { if (s.piece) rend(s.piece); s.piece = null; lumiere.cache(s); places.splice(i, 1); libres.push(s); continue; }
        // la lumière naît après l'objet, se resserre quand on le prend, s'éteint à la fin
        const ne = min(1, max(0, (s.age - 0.2) / 0.6)), f = ne * max(0, s.vie) * (1 - s.part) * (s.part ? 1.5 : 1); lumiere.force(s, f, 1 - 0.75 * s.part);
        // tombe en rebondissant un peu, puis plane ; ramassé, il file vers le héros en rapetissant
        const e = min(1, s.age / ENTREE), q = 1 - e, taille = (1 - 2.7 * q * q * q + 1.7 * q * q) * (1 - s.part * s.part) * max(0.01, min(1, s.vie * 2)), vol = VOL + 0.035 * sin(t * 1.7 + s.x * 3) + 0.5 * sin(PI * e) * q, u = s.part * s.part * (3 - 2 * s.part);
        const x = s.x + (s.ax - s.x) * u * !!s.part, z = s.z + (s.az - s.z) * u * !!s.part, y = s.y + (s.ay - s.y) * u * !!s.part, tour = t * 0.75 + s.z * 2;
        const proche = s.d < (s.piece ? LOIN + 2 : LOIN);
        if (!s.sac && proche && pieces < PIECES && !(neuve && !s.piece)) {
          if (!s.piece) { s.piece = prend(s.objet); neuve = true; if (!s.piece) s.sac = true; }     // une pièce neuve par image, pas plus
          const p = s.piece; if (p) { pieces++; p.group.position.set(x, y + vol + p.monte, z); p.group.rotation.set(0, tour, p.incline); p.group.scale.setScalar(max(0.001, p.k * taille)); p.mesh.castShadow = s.d < 13; }
        } else { if (s.piece) { rend(s.piece); s.piece = null; } if (proche && (s.sac || pieces >= PIECES)) sacs.pose(nSacs++, x, y + vol - 0.4 + 0.12, z, tour, taille); }
      }
      sacs.montre(nSacs, chauffe > 0); lumiere.montre(places.length > 0 || chauffe > 0);
    },
    dispose() {
      for (const s of places) if (s.piece) s.piece.dispose(); for (const p of reserve) p.dispose(); amorce.dispose(); places.length = reserve.length = 0;
      lumiere.dispose(); sacs.dispose(); scene.remove(groupe);
    },
  };
}

/** Un seul dessin : pour chaque butin, une colonne tournée vers l'œil, une lueur au sol et quelques étincelles qui montent. */
function creeLumieres() {
  const P = [], I = [], g = new THREE.InstancedBufferGeometry(), quad = (sorte, graine) => { const n = P.length / 4; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) P.push(x, y, sorte, graine); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad(1, 0); quad(0, 0); for (let k = 0; k < 7; k++) quad(2, (k * 0.618) % 1);
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(P, 4)); g.setIndex(I); g.instanceCount = PLACES;
  const att = (nom, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(PLACES * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(nom, a); return a; };
  const lieu = att('aP', 4), couleur = att('aC', 4), forme = att('aF', 4), pente = att('aN', 2);      // aF : hauteur, largeur, force, resserre
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: shared.uTime, uEye: shared.uEye },
    vertexShader: `attribute vec4 aQ, aP, aC, aF; attribute vec2 aN; uniform float uTime; uniform vec3 uEye; varying vec4 vU, vC; varying float vT, vF;
      void main() {
        vT = aF.x; vF = aF.z; float sorte = aQ.z, g = aQ.w, s = aP.w * 6.28; vec3 w = aP.xyz; vec3 c = normalize(vec3(uEye.z - w.z, 0.0, w.x - uEye.x)); vU = aQ; vU.w = s;
        float d = distance(w, uEye), f = aF.z * smoothstep(aC.a, aC.a * 0.6, d);
        if (sorte < 0.5) {
          float l = aF.y * aF.w * (1.0 + 0.012 * d);                      // un rien plus large au loin : elle ne scintille pas
          w += c * aQ.x * l + vec3(0.0, aQ.y * aF.x, 0.0);
          f *= smoothstep(1.0, 3.5, d) * mix(1.0 - 0.45 * smoothstep(0.7, 1.0, aF.z), 1.0, smoothstep(5.0, 18.0, d));   // de pres, jamais un mur de lumiere
        } else if (sorte < 1.5) {
          vec2 q = vec2(aQ.x, aQ.y * 2.0 - 1.0); vU.y = q.y; q *= (0.42 + aF.y * 1.2) * aF.w; w += vec3(q.x, 0.09 + dot(q, aN), q.y);
        } else {
          float v = fract(uTime * (0.13 + 0.09 * g) + g * 7.0 + aP.w), a = g * 6.28 + v * 2.6 + s, h = min(aF.x, 3.2);
          w += vec3(cos(a) * aF.y * 1.1, 0.1 + v * h * 0.8, sin(a) * aF.y * 1.1); vec2 e = vec2(aQ.x, aQ.y * 2.0 - 1.0); vU.y = e.y;
          w += (c * e.x + vec3(0.0, e.y, 0.0)) * 0.026 * (1.0 + 0.05 * d); f *= sin(3.1416 * v) * smoothstep(0.28, 0.6, aF.z) * (0.6 + 0.4 * sin(uTime * 5.0 + g * 40.0));
        }
        vC = vec4(aC.rgb, f); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (f < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float uTime; varying vec4 vU, vC; varying float vT, vF;
      void main() {
        vec3 c; float a = 0.0, x = vU.x, y = vU.y;
        if (vU.z < 0.5) {
          float voile = exp(-x * x * 5.0) * smoothstep(1.0, 0.6, abs(x)), coeur = exp(-x * x * 46.0), fil = 0.72 + 0.28 * sin(x * 7.0 + 1.6 * sin(y * 6.0 - uTime * 0.9 + vU.w));
          float h = pow(1.0 - y, 1.5) * smoothstep(0.0, 0.05, y), m = vU.y * vT;      // a la hauteur de l'objet, la lumiere passe derriere lui
          h *= mix(0.45, 1.0, smoothstep(0.55, 1.1, m)); a = voile * fil * h * 0.55; c = (vC.rgb * (voile * fil * 0.78 + coeur * 0.45) + vec3(1.0) * coeur * mix(0.04, 0.3, smoothstep(0.93, 1.05, vF))) * h;
        } else if (vU.z < 1.5) {
          float d = length(vec2(x, y)), o = fract(uTime * 0.32 + vU.w); a = exp(-d * d * 3.2) * 0.62 * smoothstep(1.0, 0.6, d); c = vC.rgb * (exp(-d * d * 3.6) * 1.05 + smoothstep(0.95, 1.05, vF) * 0.4 * (1.0 - o) * smoothstep(0.09, 0.0, abs(d - o * 0.95))) * smoothstep(1.0, 0.6, d);
        } else { float d = length(vec2(x, y)); c = mix(vC.rgb, vec3(1.0), 0.4) * (exp(-d * d * 4.0) - 0.018); }
        gl_FragColor = vec4(max(c, 0.0) * vC.a, a * vC.a);
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6.5; mesh.name = 'lueurs du butin';
  const teinte = (s) => { const L = LUEURS[RANGS[s.rang]]; couleur.setXYZW(s.i, ...COULEURS[s.rang], L.loin); couleur.needsUpdate = true; };
  return {
    mesh, teinte,
    pose(s, gx, gz) { lieu.setXYZW(s.i, s.x, s.y, s.z, Math.abs(s.x * 0.37 + s.z * 0.71) % 1); pente.setXY(s.i, gx, gz); lieu.needsUpdate = pente.needsUpdate = true; teinte(s); },
    force(s, f, serre) { const L = LUEURS[RANGS[s.rang]], v = f * L.force; if (forme.getZ(s.i) === Math.fround(v) && forme.getX(s.i) === Math.fround(L.haut)) return; forme.setXYZW(s.i, L.haut, L.large, v, serre); forme.needsUpdate = true; },
    cache(s) { forme.setZ(s.i, 0); forme.needsUpdate = true; },
    montre(oui) { mesh.visible = oui; },
    dispose() { g.dispose(); m.dispose(); },
  };
}

/** Le petit sac de toile : un tour de potier, une corde, un col froncé. Un corps et son trait noir, en un dessin chacun pour tous les sacs. */
function creeSacs() {
  const N = 14, C = (h) => new THREE.Color(h), toile = C('#a9794a'), ombre = C('#6e4a2c'), corde = C('#e3b35c'), dedans = C('#3a2518');
  const profil = [[0, 0, ombre], [0.12, 0.005, ombre], [0.185, 0.05, toile], [0.205, 0.12, toile], [0.185, 0.195, toile], [0.12, 0.255, toile], [0.068, 0.285, ombre], [0.078, 0.296, corde], [0.078, 0.318, corde], [0.066, 0.328, ombre], [0.10, 0.365, toile], [0.128, 0.40, toile], [0.07, 0.385, dedans], [0, 0.35, dedans]];
  const P = [], K = [], I = []; profil.forEach(([r, y, c], k) => { for (let j = 0; j <= N; j++) { const a = (j / N) * PI * 2, w = 1 + (k > 1 && k < 6 ? 0.035 * sin(a * 3 + k) : 0) + (k > 9 && k < 12 ? 0.16 * sin(a * 5) : 0); P.push(cos(a) * r * w, y + (k === 11 ? 0.018 * cos(a * 5) : 0), sin(a) * r * w); const f = 0.88 + 0.12 * cos(a * 5 + k); K.push(c.r * f, c.g * f, c.b * f); } });
  for (let k = 0; k < profil.length - 1; k++) for (let j = 0; j < N; j++) { const a = k * (N + 1) + j, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals();
  const gros = g.clone(), p = gros.attributes.position, n = gros.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.008, p.getY(i) + n.getY(i) * 0.008, p.getZ(i) + n.getZ(i) * 0.008);
  const M = characterMaterial({ rim: 0.4 }), noir = new THREE.MeshBasicMaterial({ color: 0x1c1620, side: THREE.BackSide }), corps = new THREE.InstancedMesh(g, M, PLACES), contour = new THREE.InstancedMesh(gros, noir, PLACES), o = new THREE.Object3D();
  corps.name = 'sacs'; contour.name = 'sacs, trait'; for (const x of [corps, contour]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; } corps.castShadow = true; corps.receiveShadow = true;
  return {
    corps, contour,
    pose(i, x, y, z, tour, taille) { o.position.set(x, y, z); o.rotation.y = tour; o.scale.setScalar(max(0.001, taille)); o.updateMatrix(); corps.setMatrixAt(i, o.matrix); contour.setMatrixAt(i, o.matrix); },
    montre(n, force) { corps.count = contour.count = n; corps.visible = contour.visible = n > 0 || force; if (n) corps.instanceMatrix.needsUpdate = contour.instanceMatrix.needsUpdate = true; },
    dispose() { g.dispose(); gros.dispose(); M.dispose(); noir.dispose(); corps.dispose(); contour.dispose(); },
  };
}
