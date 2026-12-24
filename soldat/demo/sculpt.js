// Démo de l'atelier de sculpture : un buste (tête, tunique, cheveux, mains), bras plié, avec les vraies matières du jeu.
// Sert d'exemple aux sculpteurs : chaque pièce tient en quelques volumes.
import * as THREE from 'three';
import { shared } from '../src/render/materials.js';
import {
  ellipsoide, capsule, cylindre, boule, tube, tore, plan, champ, union, fondre, creuser, garder, miroir, habit, plisTombants, plisAnneaux, meche,
  poser, fabriquer, assembler, creerPersonnage, serialiser, lire, compresser, controler, mele, tache, doux, pres,
} from '../src/render/sculpt.js';

// ───────── Os : même format que buildRig, avec « bout » (fin de l'os) et « poids: false » (ne plie rien) ─────────
const OS = [
  { name: 'root', pos: [0, 0, 0], poids: false },
  { name: 'hips', parent: 'root', pos: [0, 0.93, 0] },
  { name: 'spine', parent: 'hips', pos: [0, 0.12, 0] },
  { name: 'chest', parent: 'spine', pos: [0, 0.15, 0] },
  { name: 'neck', parent: 'chest', pos: [0, 0.2, -0.01] },
  { name: 'head', parent: 'neck', pos: [0, 0.075, 0.01], bout: [0, 0.2, 0.01] },
];
for (const [c, k] of [['L', 1], ['R', -1]]) {
  OS.push(
    { name: `arm${c}`, parent: 'chest', pos: [0.172 * k, 0.135, -0.005] },
    { name: `fore${c}`, parent: `arm${c}`, pos: [0.17 * k, -0.17, 0] },
    { name: `hand${c}`, parent: `fore${c}`, pos: [0.15 * k, -0.15, 0.03], bout: [0.06 * k, -0.06, 0.01] },
  );
}
const EPAULE = [0.172, 1.335, -0.005], COUDE = [0.342, 1.165, -0.005], POIGNET = [0.492, 1.015, 0.025];

// ───────── Volumes ─────────
const PEAU = 0xf2b98f, PEAU_ROSE = 0xe07a5e, LEVRE = 0xd6806a, BRUN = 0x6b3a22, BRUN_CLAIR = 0xa8683a;
const VERT = 0x2f6f63, VERT_SOMBRE = 0x1f4c48, CREME = 0xf0dcae, CUIR = 0x8a5430;

const oeil = ellipsoide([0.0425, 1.606, 0.0885], [0.0255, 0.0245, 0.0195]);
const crane = fondre(0.05,
  ellipsoide([0, 1.665, -0.012], [0.113, 0.112, 0.124]),
  ellipsoide([0, 1.575, 0.022], [0.084, 0.082, 0.088]),
  miroir(ellipsoide([0.05, 1.538, 0.024], [0.032, 0.03, 0.045])).fondu(0.05),                     // mâchoire
  ellipsoide([0, 1.507, 0.068], [0.034, 0.024, 0.03]).fondu(0.045));                              // menton
const oreille = creuser(0.008, ellipsoide([0.119, 1.602, -0.006], [0.0125, 0.034, 0.023], [0, 22, -8]),
  ellipsoide([0.1335, 1.606, 0.001], [0.0115, 0.021, 0.0125], [0, 22, -8]));
const bouche = (x) => 1.5385 + 4.6 * x * x;   // ligne de la bouche, un peu souriante
const visagePlein = creuser(0.022,
    fondre(0.03, crane,
      miroir(ellipsoide([0.053, 1.568, 0.076], [0.03, 0.026, 0.026])).fondu(0.045),               // pommettes
      miroir(tube([[0.014, 1.643, 0.108], [0.046, 1.655, 0.101], [0.084, 1.638, 0.07]], [0.009, 0.012, 0.008])).fondu(0.035),   // arcade
      tube([[0, 1.63, 0.103], [0, 1.6, 0.117], [0, 1.578, 0.1285]], [0.007, 0.0095, 0.0125]).fondu(0.022),                       // nez
      miroir(boule([0.0115, 1.573, 0.118], 0.0085)).fondu(0.012),
      miroir(oreille).fondu(0.01),
      ellipsoide([0, 1.5445, 0.1015], [0.025, 0.0065, 0.0105]).fondu(0.014),                       // lèvres
      ellipsoide([0, 1.5325, 0.101], [0.021, 0.0075, 0.0105]).fondu(0.014)),
    miroir(ellipsoide([0.0435, 1.604, 0.112], [0.03, 0.0235, 0.02])));                             // orbites
// sillon de la bouche : posé sur la peau et effilé aux coins, sinon il finit en trou
const sillon = [-0.029, -0.02, -0.01, 0, 0.01, 0.02, 0.029].map((x) => poser(visagePlein, [x, bouche(x), 0.112 - 9 * x * x], Math.abs(x) > 0.025 ? 0.0015 : 0.0005));
const tete = fondre(0.004,
  creuser(0.004, visagePlein, tube(sillon, [0.0012, 0.0026, 0.0032, 0.0034, 0.0032, 0.0026, 0.0012])),
  // paupières : une coque mince autour de l'œil, ouverte devant
  miroir(habit(oeil, { region: champ((x, y, z) => 1.6185 - 0.12 * (x - 0.04) + 1.2 * Math.max(0, Math.abs(x - 0.0425) - 0.012) ** 1.4 - y), epaisseur: 0.0034, bord: 0.0016 })).fondu(0.006),
  miroir(habit(oeil, { region: champ((x, y) => y - 1.5905), epaisseur: 0.0024, bord: 0.0012 })).fondu(0.008));
const cou = capsule([0, 1.38, -0.02], [0, 1.53, -0.012], 0.058, 0.052);
const torse = fondre(0.06,
  ellipsoide([0, 1.25, -0.004], [0.168, 0.14, 0.112]),
  ellipsoide([0, 1.08, 0], [0.138, 0.15, 0.1]),
  ellipsoide([0, 0.93, -0.005], [0.158, 0.11, 0.112]),
  miroir(ellipsoide([0.075, 1.27, 0.062], [0.075, 0.055, 0.045], [0, 0, 12])),
  miroir(capsule([0.03, 1.385, -0.02], [0.15, 1.345, -0.012], 0.045, 0.05)));
const doigt = (a, b, c, r) => tube([a, b, c], [r, r * 0.95, r * 0.8]);
const main = fondre(0.012,
  ellipsoide([0.535, 0.972, 0.034], [0.047, 0.043, 0.021], [0, 0, -45]),
  doigt([0.552, 0.985, 0.036], [0.588, 0.957, 0.04], [0.606, 0.929, 0.032], 0.0125),
  doigt([0.546, 0.968, 0.036], [0.581, 0.935, 0.039], [0.597, 0.905, 0.029], 0.013),
  doigt([0.535, 0.955, 0.036], [0.566, 0.92, 0.037], [0.579, 0.893, 0.027], 0.0125),
  doigt([0.522, 0.945, 0.034], [0.548, 0.911, 0.033], [0.557, 0.889, 0.024], 0.011),
  doigt([0.528, 1.0, 0.045], [0.553, 1.0, 0.07], [0.577, 0.986, 0.079], 0.014).fondu(0.02));
const bras = fondre(0.03,
  capsule(EPAULE, COUDE, 0.062, 0.045), ellipsoide([0.245, 1.268, 0.008], [0.062, 0.042, 0.044], [0, 0, -45]),
  capsule(COUDE, POIGNET, 0.045, 0.031), ellipsoide([0.39, 1.12, 0.004], [0.06, 0.044, 0.044], [0, 0, -45]), main.fondu(0.02));
const corps = fondre(0.05, torse, miroir(bras).fondu(0.07), cou.fondu(0.05), tete.fondu(0.035));

// La tunique : le corps épaissi, entre l'encolure, les poignets et l'ourlet ; une jupe évasée ajoutée en bas.
const region = creuser(0.01,
  union(cylindre([0, 0.8, 0], [0, 1.6, 0], 0.27), miroir(cylindre([0.1, 1.407, 0], [0.4, 1.107, 0], 0.13)), miroir(cylindre([0.257, 1.25, 0], [0.432, 1.075, 0.013], 0.11))),   // les morceaux se chevauchent
  capsule([0, 1.45, 0.012], [0, 1.75, -0.02], 0.088, 0.25));   // encolure
const jupe = ellipsoide([0, 0.8, 0], [0.205, 0.28, 0.165]);
const plisJupe = plisTombants({ haut: 1.0, bas: 0.86, nombre: 10, force: 0.014 });
const plisManche = plisAnneaux({ a: [0.375, 1.132, 0], b: [0.43, 1.077, 0], pas: 0.03, force: 0.006 });
const plisCoude = plisAnneaux({ a: [0.31, 1.197, 0], b: [0.375, 1.132, 0], pas: 0.034, force: 0.003 });
const tunique = habit(corps, {
  region, epaisseur: (x, y) => 0.011 + 0.012 * doux(Math.abs(x), 0.3, 0.41) + 0.004 * doux(y, 1.1, 1.0), forme: jupe, fondu: 0.05,
  plis: (x, y, z) => plisJupe(x, y, z) + plisManche(Math.abs(x), y, z) + plisCoude(Math.abs(x), y, z),
  ourlet: { large: 0.022, epais: 0.005 }, bord: 0.006, creux: 0.12, paroi: 0.016,
});
const taille = champ((x, y, z) => Math.abs(y - 1.0 + 0.12 * z) - 0.021);
const ceinture = habit(union(corps, tunique), { region: garder(0, taille, plan([1, 0, 0], 0.3), plan([-1, 0, 0], 0.3)), epaisseur: 0.008, bord: 0.004 });
const boucle = tore(poser(ceinture, [0, 0.985, 0.2], 0.003), 0.024, 0.0065, { axe: [0, 0.1, 1] });
const habille = union(corps, tunique, ceinture);

// Les cheveux : une calotte collée au crâne et quelques grosses mèches fondues ensemble.
const naissance = champ((x, y, z) => 1.69 - 1.4 * Math.max(-z, 0) + 0.3 * Math.abs(x) - y);
const calotte = habit(crane, { region: naissance, epaisseur: 0.017, bord: 0.008 });
const m = (pts, large, o = {}) => meche(pts, { crane, large, epais: large * 0.55, colle: [0.012, 0.02, 0.018, 0.008], ...o });
const cheveux = fondre(0.01, calotte,
  // frange balayée vers la gauche
  m([[-0.04, 1.77, 0.03], [0.0, 1.765, 0.09], [0.05, 1.725, 0.118], [0.088, 1.67, 0.1]], 0.03),
  m([[-0.05, 1.765, 0.02], [-0.03, 1.755, 0.09], [0.01, 1.715, 0.122], [0.048, 1.682, 0.122]], 0.028, { colle: [0.012, 0.024, 0.024, 0.014] }),
  m([[-0.05, 1.765, 0.01], [-0.066, 1.735, 0.08], [-0.05, 1.7, 0.108], [-0.022, 1.68, 0.122]], 0.024),
  m([[-0.055, 1.76, 0.0], [-0.09, 1.72, 0.05], [-0.1, 1.675, 0.062], [-0.092, 1.635, 0.075]], 0.026),
  // côtés
  miroir(m([[0.05, 1.765, 0.0], [0.1, 1.71, 0.03], [0.112, 1.655, 0.035], [0.1, 1.6, 0.05]], 0.026)),
  miroir(m([[0.05, 1.765, -0.03], [0.108, 1.7, -0.03], [0.12, 1.645, -0.035], [0.112, 1.585, -0.03]], 0.03)),
  // nuque
  miroir(m([[0.04, 1.765, -0.06], [0.08, 1.7, -0.1], [0.085, 1.62, -0.105], [0.07, 1.53, -0.075]], 0.034, { colle: [0.012, 0.02, 0.02, 0.022] })),
  m([[0.0, 1.77, -0.06], [0.01, 1.7, -0.13], [0.008, 1.61, -0.13], [0.0, 1.51, -0.09]], 0.036, { colle: [0.012, 0.024, 0.024, 0.026] }),
  // épis sur le dessus
  m([[-0.01, 1.77, -0.05], [0.015, 1.785, 0.0], [0.045, 1.785, 0.045], [0.075, 1.755, 0.075]], 0.028, { colle: [0.01, 0.022, 0.026, 0.03] }),
  m([[0.0, 1.76, -0.08], [-0.03, 1.785, -0.03], [-0.05, 1.78, 0.02], [-0.07, 1.755, 0.055]], 0.028, { colle: [0.01, 0.022, 0.024, 0.026] }));
const sourcil = meche([[0.017, 1.648, 0.116], [0.045, 1.659, 0.107], [0.079, 1.644, 0.08]], { crane: tete, large: 0.007, epais: 0.0045, colle: 0.002, racine: 0.85, pointe: 0.25 });

// ───────── Pièces ─────────
const t0 = performance.now();
const peau = (s) => mele(mele(PEAU, PEAU_ROSE, 0.55 * tache(s, [0.058, 1.572, 0.09], 0.042) + 0.4 * tache(s, [0, 1.575, 0.14], 0.026) + 0.35 * tache(s, [0.12, 1.61, 0], 0.045)), PEAU_ROSE, 0.35 * (1 - s.ao));
// Pas de trait noir autour des yeux, des sourcils ni de la bouche : ils sont déjà dessinés par la couleur.
const contour = ({ x, y, z, ao }) => doux(ao, 0.4, 0.85) * doux(Math.hypot(Math.abs(x) - 0.03, (y - 1.625) * 0.8, z - 0.1), 0.03, 0.055) * doux(Math.hypot(x * 0.7, y - 1.539, z - 0.105), 0.018, 0.034);
const visage = pres([[0, 1.6, 0.12], [0.05, 1.61, 0.1], [0, 1.54, 0.11]], 0.06, 6);
export const reference = fabriquer({ nom: 'reference', champ: corps, maille: 0.01, triangles: 6000, poids: { os: OS, regions: [{ volume: plan([0, -1, 0], -1.53), os: 'head', fondu: 0.05 }] }, ao: false });
const levres = champ((x, y, z) => {   // arc de Cupidon en haut, arrondi en bas
  const c = Math.sqrt(Math.max(0, 1 - (x / 0.029) ** 2)), haut = 0.0085 * c - 0.0018 * Math.exp(-((x / 0.006) ** 2)), bas = -0.0115 * c, h = y - bouche(x);
  return z < 0.05 ? 1 : Math.max(h - haut, bas - h, Math.abs(x) - 0.0275);
});
const ligne = champ((x, y, z) => (z < 0.05 ? 1 : Math.max(Math.abs(y - bouche(x)) - 0.0013 - 0.0007 * Math.cos(x * 55), Math.abs(x) - 0.029)));
export const pieces = [
  fabriquer({
    nom: 'tete', champ: garder(0, corps, plan([0, -1, 0], -1.36), champ((x) => Math.abs(x) - 0.125)), maille: 0.003, triangles: 4000, symetrie: true, importance: visage, contour, ao: union(habille, cheveux), portee: 0.06,
    couleur: peau, nomZone: 'peau', zones: [{ nom: 'levres', champ: levres, couleur: LEVRE }, { nom: 'bouche', champ: ligne, couleur: 0x7a3a34 }], poids: { de: reference }, caches: [calotte, tunique],
  }),
  fabriquer({
    nom: 'mains', champ: garder(0, corps, champ((x, y) => 0.43 - Math.abs(x))), maille: 0.004, triangles: 1600, symetrie: true, ao: habille, couleur: peau, nomZone: 'peau',
    poids: { de: reference, lisse: 0 }, caches: [tunique],
  }),
  fabriquer({
    nom: 'tunique', champ: tunique, maille: 0.007, triangles: 3600, symetrie: false, ao: habille, caches: [corps, ceinture], importance: pres([[0.342, 1.165, 0], [-0.342, 1.165, 0], [0.172, 1.3, 0], [-0.172, 1.3, 0]], 0.09, 3),
    couleur: ({ y }) => mele(VERT_SOMBRE, VERT, doux(y, 0.8, 1.15)), nomZone: 'tissu', poids: { de: reference, lisse: 0.02 },
    zones: [{ nom: 'galon', champ: tunique.lisiere(0.02), couleur: CREME }],
  }),
  fabriquer({ nom: 'ceinture', champ: ceinture, maille: 0.006, triangles: 500, ao: habille, caches: [corps, tunique], couleur: CUIR, poids: { de: reference } }),
  fabriquer({ nom: 'boucle', champ: boucle, maille: 0.004, triangles: 200, couleur: 0xe0a63e, poids: { de: reference } }),
  fabriquer({ nom: 'cheveux', champ: cheveux, maille: 0.005, triangles: 3000, ao: union(corps, cheveux), portee: 0.05, ombre: 0.75, caches: [crane], couleur: ({ ao, ny }) => mele(BRUN, BRUN_CLAIR, doux(ao, 0.6, 1) * doux(ny, -0.3, 0.8)), nomZone: 'cheveux', poids: { seul: 'head' } }),
  fabriquer({ nom: 'sourcils', champ: miroir(sourcil), maille: 0.0025, triangles: 160, couleur: 0x4a2716, contour: false, ao: false, poids: { seul: 'head' } }),
  fabriquer({
    nom: 'yeux', champ: miroir(oeil), maille: 0.0025, triangles: 560, symetrie: true, contour: false, ao: false, couleur: 0xfffaf0, nomZone: 'blanc', poids: { seul: 'head' },
    zones: [
      { nom: 'iris', champ: champ((x, y) => Math.hypot(Math.abs(x) - 0.041, y - 1.604) - 0.0135), couleur: ({ y }) => mele(0x2b4f3a, 0x6fae6a, doux(y, 1.612, 1.594)) },
      { nom: 'pupille', champ: champ((x, y) => Math.hypot(Math.abs(x) - 0.041, y - 1.604) - 0.0072), couleur: 0x15100e },
      { nom: 'reflet', champ: champ((x, y) => Math.hypot(Math.abs(x) - 0.0455, y - 1.609) - 0.0034), couleur: 0xffffff },
    ],
  }),
];
const msTotal = performance.now() - t0;
export const octets = pieces.map((p) => serialiser(p));
export const perso = creerPersonnage(OS, octets.map(lire), { outline: 0.007, material: { rim: 0.3 } });

// ───────── Scène et captures (dans la page seulement ; la fabrication marche aussi dans Node) ─────────
if (typeof document !== 'undefined') montrer();
function montrer() {
const canvas = document.getElementById('c'), W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(devicePixelRatio); r.setSize(W, H, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7fae9d);
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x5a6b3a, 1.5));
const soleil = new THREE.DirectionalLight(0xffe2b4, 2.5);
soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.normalBias = 0.01;
Object.assign(soleil.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 1, far: 12 });
soleil.position.set(2, 5, 3.4); soleil.target.position.set(0, 1.2, 0);
scene.add(soleil, soleil.target, perso.group);
const fil = new THREE.SkinnedMesh(perso.mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x10222a, wireframe: true, transparent: true, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }));
fil.bind(perso.mesh.skeleton, perso.mesh.bindMatrix); fil.frustumCulled = false; fil.visible = false; perso.group.add(fil);
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);

function pose(k = 1) {
  const b = perso.bones;
  for (const n in perso.rest) { b[n].position.copy(perso.rest[n].pos); b[n].quaternion.copy(perso.rest[n].quat); }
  if (!k) return;
  b.armL.rotation.set(0.5 * k, 0.35 * k, -0.45 * k); b.foreL.rotation.set(-0.9 * k, -1.5 * k, 0.9 * k);
  b.armR.rotation.set(0, 0, 0.55 * k); b.foreR.rotation.set(-0.25 * k, 0.25 * k, 0);
  b.head.rotation.set(0.02, 0.18 * k, 0.05 * k); b.chest.rotation.set(0, -0.08 * k, 0);
}
function cadre(cols, rows, i, { ang = 0, dist = 2.6, y = 1.33, pitch = 0.08, x = 0, z = 0 } = {}) {
  const w = Math.floor(W / cols), h = Math.floor(H / rows), cx = (i % cols) * w, cy = H - (Math.floor(i / cols) + 1) * h;
  cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(x + Math.sin(ang) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(ang) * Math.cos(pitch) * dist); cam.lookAt(x, y, z);
  shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position);
  r.setScissorTest(true); r.setViewport(cx, cy, w, h); r.setScissor(cx, cy, w, h); r.render(scene, cam);
}
const shots = [], shot = (name, run) => shots.push({ name, run: () => { document.getElementById('ui').textContent = ''; fil.visible = false; run(); } });
shot('buste', () => { pose(1); cadre(1, 1, 0, { ang: 0.35, dist: 2.35, y: 1.36 }); });
shot('tour', () => { pose(1); [0, 0.8, 1.57, 3.14].forEach((a, i) => cadre(4, 1, i, { ang: a, dist: 3 })); });
shot('visage', () => { pose(0); [0, 0.7, 1.57].forEach((a, i) => cadre(3, 1, i, { ang: a, dist: 1.05, y: 1.63, pitch: 0.02 })); });
shot('maillage', () => { fil.visible = true; pose(1); cadre(2, 1, 0, { ang: 0.35 }); cadre(2, 1, 1, { ang: 0.2, dist: 1.1, y: 1.62 }); });
shot('coude', () => { pose(1); cadre(3, 1, 0, { ang: 0.9, dist: 1.3, y: 1.2, x: 0.25 }); cadre(3, 1, 1, { ang: -0.2, dist: 1.3, y: 1.2, x: 0.25 }); cadre(3, 1, 2, { ang: 2.6, dist: 1.4, y: 1.25, x: 0.15 }); });
shot('chiffres', () => {
  pose(0); cadre(1, 1, 0, { dist: 3.4 });
  const c = controler(assembler(pieces)), ui = document.getElementById('ui');
  ui.style.cssText = 'position:fixed;left:16px;top:16px;font:14px monospace;color:#fff;background:#000a;padding:12px;white-space:pre';
  ui.textContent = [...[reference, ...pieces].map((p) => `${p.nom.padEnd(10)} ${String(p.stats.brut).padStart(7)} → ${String(p.stats.triangles).padStart(5)} triangles  ${p.stats.sommets} sommets  ${p.stats.ms} ms`),
    `total ${c.triangles} triangles, ${c.sommets} sommets, ${octets.reduce((s, o) => s + o.length, 0)} octets, ${Math.round(msTotal)} ms`].join('\n');
  console.log(ui.textContent);
});
window.__compresse = () => Promise.all(octets.map(compresser)).then((l) => l.reduce((s, o) => s + o.length, 0));
const seulement = window.__only;
window.__shots = seulement ? shots.filter((s) => seulement.split(',').includes(s.name)) : shots;
}
