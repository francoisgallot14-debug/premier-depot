// Le décor d'une zone : sol, eau, arbres, sous-bois, accessoires, feux, Veilleuse, coffres. Ici on assemble ; chaque chose a son fichier.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { shared } from '../materials.js';
import { QUALITES, SOLEIL, CALQUE_OMBRE, AVANCE_OMBRE, bordDuMonde, poserRecul, poserVeille, poserVague } from '../scene.js';
import { THEMES } from './themes.js';
import { palette, fois, sin, cos, abs, min, max, hypot, floor, sqrt, PI, doux, grainSol, grainNeige, grainDecor } from './outils.js';
import { ARBRES } from './arbres.js';
import { rocher, paroi, souche } from './pierres.js';
import { matiereDecor } from './matieres.js';
import { cuireCarte, cuireEau, matiereSol, plaquesDuSol, creerSol } from './sol.js';
import { creerEau } from './eau.js';
import { matiereSemis, geosSousBois, semer, PLACES } from './sousbois.js';
import { regleRond, TRONC } from './cime.js';
import { Lot, Semis, Tampon, sansCime, CASE, N_CASES, BORD } from './lots.js';
import { axesSoleil, matSilhouette, disqueFeuillu, OMBRE_SERIE, OMBRE_SIMPLE } from './ombres.js';
import { creerRais, creerPoussieres, creerNappes, creerVolants } from './air.js';
import { batir, basculer, creerPoseur } from './accessoires.js';
import { creerCamp } from './camp.js';
import { creerFeux } from './feux.js';
import { geoTour, TOUR } from './veilleuse.js';
import { creerTresors } from './tresors.js';
import { souvenir } from './memoire.js';

const BLANC = [1, 1, 1];
/** Terre battue autour de ce qui sert tous les jours : rayon en mètres, à la taille 1. */
const PLACE = { feu_camp: 1.9, puits: 1.5, etal: 1.2, veilleuse: 3.4, statue: 0.8, tente: 0.9, hutte: 1.6 };
const DUREE_FLAMME = 4.5;         // secondes pour qu'une Veilleuse rallumée change toute la zone

/**
 * Le décor d'une zone, à partir de sa carte (core/map.js).
 * @param {object} map
 * @param {{quality?: 'belle'|'economie', theme?: 'foret'|'marais'|'cols', stage?: object}} [o]
 *   stage : la scène (createStage). S'il est donné, le décor règle lui-même le ciel, la brume et la lumière de la zone.
 *   montre : ce que l'histoire laisse déjà voir (regie.carte), un peu en retard sur la carte des règles. Rien : la carte elle-même.
 * update(dt, heroX, heroZ, camera?) : à chaque image, après avoir placé la caméra.
 */
export function createDecor(map, { quality = 'belle', theme = map.zone?.theme || 'foret', stage = null, montre = map } = {}) {
  const T = THEMES[theme] || THEMES.foret, C = palette(T.couleurs), R = map.radius, zone = map.zone || {};
  if (stage) stage.setTheme(T.id, { rayon: R }); else bordDuMonde(R);
  const S = SOLEIL.clone(), axes = axesSoleil(S), [AXE_X, AXE_Y] = axes;
  const group = new THREE.Group(), rng = createRng(map.seed * 101 + 3), jetables = [], garder = (x) => { if (x) jetables.push(x); return x; };
  group.name = `decor-${T.id}`;
  const nu = map.terrain || map.height;                    // le sol nu (map.height compte aussi les pontons)
  const terre = { ...map, height: nu };

  // ───── l'eau : son niveau partout
  const eaux = map.eaux || [], partout = zone.bord === 'eau' ? R + 45 : 0;
  /** Niveau de l'eau à cet endroit, ou -Infinity au sec. */
  const hauteurEau = (x, z) => {
    if (partout) return zone.niveauEau > nu(x, z) ? zone.niveauEau : -Infinity;
    for (const e of eaux) if (hypot(x - e.x, z - e.z) < e.r + 1 && e.y > nu(x, z) - (zone.gel ? 0.1 : 0)) return e.y;
    return -Infinity;
  };
  const profondeur = (x, z) => {
    if (partout) return zone.niveauEau - nu(x, z);
    let p = -9;
    for (const e of eaux) { const d = hypot(x - e.x, z - e.z) - e.r; if (d < 3) p = max(p, zone.gel ? -d : e.y - nu(x, z)); }
    return p;
  };

  const passages = (zone.passages || []).map((p) => { const l = hypot(p.x, p.z) || 1; return { ...p, ux: p.x / l, uz: p.z / l }; });
  /** Dans la trouée d'un passage (rien n'y pousse) ? */
  const ouvert = (x, z) => passages.some((p) => { const a = x * p.ux + z * p.uz, b = abs(-x * p.uz + z * p.ux); return a > R - 9 && b < 3.4 + max(0, a - R) * 0.12; });

  // ───── arbres : ceux du jeu, plus quelques rangées hors d'atteinte
  const arbres = map.trees.map((t) => ({ ...t, fixe: (zone.arbresPoses || []).some((a) => a.x === t.x && a.z === t.z) }));
  for (let k = 0, essais = 0; k < R * 2.7 && essais < 4000; essais++) {
    const a = rng.range(0, PI * 2), d = rng.range(R + 16.5, R + 30), x = cos(a) * d, z = sin(a) * d;
    if (ouvert(x, z) || arbres.some((t) => abs(t.x - x) < 2.8 && hypot(t.x - x, t.z - z) < 2.8)) continue;
    arbres.push({ x, z, modele: rng.pick(T.dehors), scale: rng.range(1, 1.45), rot: rng.range(0, 6.28), edge: true, dehors: true });
    k++;
  }
  const familles = {}, boules = [], troncs = [], bake = [];
  for (const t of arbres) {
    const choix = T.arbres[t.type] || [t.type], type = t.modele || (choix.length > 1 && !t.fixe ? rng.pick(choix) : choix[0]);
    const M = ARBRES[type], v = rng.int(0, M.n - 1), h = t.scale * rng.range(0.94, 1.12), clair = rng.range(0.8, 1.2), chaud = rng.range(-0.12, 0.16);
    const y = nu(t.x, t.z), cr = cos(t.rot), sr = sin(t.rot);
    (familles[type + v] ||= { M, type, v, l: [] }).l.push({ x: t.x, y, z: t.z, sx: t.scale, sy: h, rot: t.rot, col: [clair * (1 + chaud), clair, clair * (1 - chaud * 0.6)] });
    if (t.dehors) continue;
    // le rectangle commence à 2,6 m : le sol ne lit que les ombres proches (les personnages), celle du tronc y est déjà peinte
    troncs.push(matSilhouette(S, axes, t.x - S.x * t.r * 0.9, y + 2.6, t.z - S.z * t.r * 0.9, t.scale * M.tronc, h * 5.4 - 2.6));
    for (const [bx, by, bz, r, ry] of M.ombres[v]) {
      const x = t.x + (bx * cr + bz * sr) * t.scale, z = t.z + (bz * cr - bx * sr) * t.scale, H = by * h;
      if (map.gladeDistance(x - (S.x / S.y) * H, z - (S.z / S.y) * H) < -2.2) continue;     // une clairière reste ouverte à la lumière
      boules.push(matSilhouette(S, axes, x, y + H, z, r * t.scale, ry * h, rng.range(0, 6.28)));
      bake.push({ x, z, h: H, r: r * t.scale * 1.12, ry: ry * h * 1.12, force: T.neige ? 0.72 : 0.82 });
    }
  }

  // ───── accessoires, fondus en paquets
  const froids = (zone.points || []).filter((p) => p.action === 'Allumer' || p.id.startsWith('feu_froid'));
  const eteint = (p) => (p.type === 'feu_camp' || p.type === 'lanterne') && (froids.some((q) => hypot(q.x - p.x, q.z - p.z) < 2) || (zone.feuxMorts || FEUX_MORTS[zone.id] || []).some(([x, z]) => hypot(x - p.x, z - p.z) < 1));
  // les formes de ce monde ne sont calculées qu'à la première visite
  const formes = souvenir('formes', T.id, () => new Map()), forme = (nom, f) => { let g = formes.get(nom); if (!g) formes.set(nom, g = f()); return g; };
  const poser = creerPoseur(T, C, { sol: map.height, nu, eau: hauteurEau, modeles: forme('modeles', () => ({})) }), B = batir(map, T, C, { eteint, pose: poser });

  // ───── carte du sol
  const places = map.props ? map.props.filter((p) => PLACE[p.type]).map((p) => ({ x: p.x, z: p.z, r: PLACE[p.type] * (p.s || 1) })) : [];
  const sentiers = [...map.trails, ...passages.map((p) => [{ x: p.ux * (R - 4), z: p.uz * (R - 4) }, { x: p.x, z: p.z }, { x: p.ux * (R + 30), z: p.uz * (R + 30) }])];
  const cle = zone.id && `${zone.id}/${T.id}/${map.seed}/${R}`, retiens = (genre, f) => (cle ? souvenir(genre, cle, f) : f());      // ce qui est long à calculer reste pour la prochaine visite
  const carte = cuireCarte(terre, bake, S, { sentiers, places, accessoires: B.ombres, cle });
  garder(carte.tex);
  const eauTout = partout ? [{ x: 0, z: 0, r: carte.cote, y: zone.niveauEau }] : eaux;
  const fond = garder(retiens('eau', () => cuireEau(terre, eauTout, carte.cote, zone.gel)));

  // rais de lumière : là où le feuillage laisse un trou, de préférence près des sentiers et dans les clairières
  const lieux = [], nRais = Math.round(R * 1.25);
  map.glades.forEach((g, k) => { for (let i = 0; i < (k ? 2 : 3); i++) { const a = rng.range(0, 6.28), d = g.r * rng.range(0.55, 0.95); lieux.push({ x: g.x + cos(a) * d, z: g.z + sin(a) * d, l: rng.range(11, 15), w: rng.range(0.8, 1.5), f: rng.range(0.2, 0.3) }); } });
  for (let essais = 0; lieux.length < nRais && essais < 3000; essais++) {
    const a = rng.range(0, 6.28), d = sqrt(rng.next()) * (R + 2), x = cos(a) * d, z = sin(a) * d;
    if (map.gladeDistance(x, z) < 1 || carte.lire(x, z, 2) > (essais > 1200 ? 0.8 : 0.5) || lieux.some((o) => hypot(o.x - x, o.z - z) < 5.5)) continue;
    lieux.push({ x, z, l: rng.range(11, 15), w: rng.range(0.5, 1.15), f: rng.range(0.2, 0.34) });
  }
  for (const o of lieux) carte.trouer(o.x, o.z, o.w * 1.25);
  carte.tex.needsUpdate = true;

  // ───── matières et sol
  // peints une seule fois : dispose() ne rend que la mémoire de la carte graphique, ils y remontent à la visite suivante
  const grain = garder(souvenir('grain', T.neige ? 'neige' : 'sol', () => (T.neige ? grainNeige : grainSol)(createRng(41)))), detail = garder(souvenir('detail', 'decor', () => grainDecor(createRng(42))));
  const neige = T.neige, pres = garder(matiereDecor(detail, { wind: 0.06, fade: true, neige })), loinM = garder(matiereDecor(detail, { fade: false, neige })), fixe = garder(matiereDecor(detail, { fade: true, neige }));
  const pose = garder(matiereDecor(detail, { wind: 0.09, fade: true, neige, pose: true, side: THREE.DoubleSide }));
  const sol = creerSol(garder(matiereSol(T, carte, grain, fond)), retiens('sol', () => plaquesDuSol(terre)));
  group.add(sol);
  if (fond) { const e = creerEau(T, eauTout, carte, fond, grain, partout); garder(e.geometry); garder(e.material); group.add(e); }
  stage?.prepare?.(group);                 // le sol et l'eau sont les plus longs à fabriquer pour la carte graphique : on les demande avant de bâtir le reste

  // ───── ce qui se répète
  const lots = [];
  for (const f of Object.values(familles)) {
    const niveau = (k) => garder(forme(`${f.type}${f.v} ${k}`, () => f.M.fab(C, f.v, k))), fin = niveau(0);
    lots.push(new Lot(group, `${f.type}${f.v}`, f.l, [
      { geo: fin, mat: pres, jusque: 15 },
      { geo: niveau(1), mat: pres, jusque: 26 },   // s'efface aussi : il peut être entre la caméra et le soldat
      ...(f.M.deuxNiveaux ? [] : [{ geo: niveau(2), mat: loinM, jusque: Infinity }]),
    ], { haut: f.M.haut, rayon: f.M.rayon, arbre: true, nu: { geo: garder(forme(`${f.type}${f.v} nu`, () => sansCime(fin, TRONC[1] * 1.15))), mat: pres } }));
  }
  const pierres = map.rocks.filter((r) => !r.mur), murs = map.rocks.filter((r) => r.mur);
  for (let v = 0; v < 3; v++) {
    const l = pierres.filter((_, k) => k % 3 === v).map((r) => ({ x: r.x, y: nu(r.x, r.z) - 0.06 * r.r, z: r.z, sx: r.r, rot: r.rot, col: BLANC }));
    if (l.length) lots.push(new Lot(group, `rocher${v}`, l, [{ geo: garder(forme(`rocher${v}`, () => rocher(C, v))), mat: fixe, jusque: 13 }, { geo: garder(forme(`rocher${v} loin`, () => rocher(C, v, 2))), mat: fixe, jusque: Infinity }], { haut: 0.4, rayon: 1.3, ordre: 1.5, portee: 48 }));
    const m = murs.filter((_, k) => k % 3 === v).map((r) => { const h = 0.8 + ((r.seed * 0.37) % 1) * 0.65, g = 0.88 + ((r.seed * 0.71) % 1) * 0.22; return { x: r.x, y: nu(r.x, r.z) - 0.5, z: r.z, sx: r.r * 0.98, sy: r.r * h, rot: r.rot, tilt: ((r.seed * 0.13) % 1 - 0.5) * 0.24, col: [g, g, g * 1.03] }; });
    if (m.length) lots.push(new Lot(group, `paroi${v}`, m, [{ geo: garder(forme(`paroi${v}`, () => paroi(C, v, false))), mat: fixe, jusque: 24 }, { geo: garder(forme(`paroi${v} loin`, () => paroi(C, v, true))), mat: loinM, jusque: Infinity }], { haut: 1, rayon: 2.2, ordre: 1.45 }));
  }
  if (map.stumps.length) lots.push(new Lot(group, 'souche', map.stumps.map((s) => ({ x: s.x, y: nu(s.x, s.z), z: s.z, sx: s.r, rot: s.rot })), [{ geo: garder(forme('souche', () => souche(C))), mat: fixe, jusque: Infinity }], { haut: 0.5, rayon: 1.7, ordre: 1.5, portee: 42 }));

  // ───── sous-bois
  const uPortee = { value: 24 }, matSemis = garder(matiereSemis(T, carte, grain, uPortee)), listes = retiens('plantes', () => semer(terre, carte, T, profondeur, ouvert));
  const noms = new Set(Object.keys(listes));
  for (const n of ['herbe', 'buisson', 'ronce']) if (noms.has(n)) noms.add(`${n}_`);
  const geos = forme('sous-bois', () => geosSousBois(C, noms)), semis = [];
  for (const n of Object.keys(PLACES)) if (listes[n]) semis.push(new Semis(group, n, garder(geos[n]), matSemis, listes[n], PLACES[n], n === 'herbe' ? { a: 7 } : {}));
  if (listes.herbe) semis.push(new Semis(group, 'herbe_', garder(geos.herbe_), matSemis, null, 1800, { source: semis.find((s) => s.mesh.name === 'herbe'), de: 7 }));
  for (const s of semis) garder(s.geo);
  for (const [nom, portee] of [['buisson', 42], ['ronce', 41]]) if (listes[nom]) {
    lots.push(new Lot(group, nom, listes[nom].map((o) => ({ x: o.x, y: o.y, z: o.z, sx: o.s, rot: o.rot, col: fois([1.06 - o.v * 0.12, 1, 0.9 + o.v * 0.14], 0.82 + ((o.v * 7) % 1) * 0.36) })), [
      { geo: garder(geos[nom]), mat: pres, jusque: nom === 'ronce' ? 9.5 : 12 }, { geo: garder(geos[`${nom}_`]), mat: pres, jusque: Infinity },
    ], { haut: 0.3, rayon: 0.7, ordre: 1.6, portee }));
  }
  const caseHaut = new Float32Array(N_CASES * N_CASES);
  for (let j = 0; j < N_CASES; j++) for (let i = 0; i < N_CASES; i++) caseHaut[j * N_CASES + i] = nu((i + 0.5) * CASE - BORD, (j + 0.5) * CASE - BORD);

  // ───── silhouettes d'ombre : boules et troncs, seulement dans la carte d'ombres
  const matOmbre = garder(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ombre = (geo, liste) => {
    const im = new THREE.InstancedMesh(garder(geo), matOmbre, max(1, liste.length));
    im.castShadow = true; im.frustumCulled = false; im.count = 0; im.layers.set(CALQUE_OMBRE); im.matrixAutoUpdate = false; im.name = 'ombre'; im.customDepthMaterial = OMBRE_SERIE;
    group.add(im);
    return { im, liste, t: new Tampon(im.instanceMatrix) };
  };
  const ombres = [ombre(disqueFeuillu(), boules), ombre(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), troncs)];

  // ───── feux, accessoires, Veilleuse, coffres
  const feux = creerFeux(128);
  group.add(...feux.meshes);
  const paquets = B.paquets.map((p) => {
    const m = new THREE.Mesh(garder(p.geo), pose);
    m.name = 'accessoires'; m.customDepthMaterial = OMBRE_SIMPLE; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 1.4; group.add(m);
    return { ...p, m };
  });
  for (const l of B.lumieres) { l.feu = feux.ajouter(l.genre, l.x, l.y, l.z, l.taille, l.allume ? 1 : 0); if (!l.allume) basculer(l.geo, l.de, l.a, false); }

  // ce que l'histoire bâtit, par-dessus : voir camp.js
  const taillis = lots.filter((l) => l.nom === 'buisson' || l.nom === 'ronce');
  const camp = creerCamp({
    groupe: group, matiere: pose, feux, poser, carte, setFeu, zone, stage, morts: zone.feuxMorts, soleil: [S.x / S.y, S.z / S.y],
    raser(x, z, r) { for (const s of semis) if (s.mesh.name !== 'herbe_') s.raser(x, z, r); for (const l of taillis) l.raser(x, z, r); },
    attise(x, z, k) { for (const l of B.lumieres) if (l.type === 'feu_camp' && hypot(l.px - x, l.pz - z) < 1.5) feux.tailler(l.feu, l.taille * k); },
  });

  const pV = (map.props || []).find((p) => p.type === 'veilleuse'), V = pV ? { x: pV.x, z: pV.z, y: nu(pV.x, pV.z), s: pV.s || 1 } : null;
  let nappesV = null, chaleur = 0, voulue = 0, vague = -1;
  if (V) {
    const { geo, fenetres } = forme('veilleuse', () => geoTour(C)), m = new THREE.Mesh(garder(geo), garder(matiereDecor(detail, { wind: 0.10, fade: true, neige, pose: true, voile: 0.42, creux: true, side: THREE.DoubleSide })));
    m.position.set(V.x, V.y, V.z); m.scale.setScalar(V.s); m.rotation.y = pV.rot || 0; m.updateMatrix(); m.matrixAutoUpdate = false;
    m.name = 'veilleuse'; m.receiveShadow = true; m.renderOrder = 1.3; group.add(m);
    Object.assign(V, { m, fenetres, feu: feux.ajouter('veilleuse', V.x, V.y + TOUR.flamme * V.s, V.z, V.s, 0) });
    basculer(geo, ...fenetres, false);
    const blanc = [0.90, 0.95, 0.97], l = [];
    for (let k = 0; k < 12; k++) { const a = k * 2.399, d = 2.6 + 0.75 * k; l.push({ x: V.x + cos(a) * d, y: V.y + 0.5 + (k % 3) * 0.5, z: V.z + sin(a) * d, l: 4.5 + (k % 4), h: 1.0 + 0.35 * (k % 3), f: 0.5, c: blanc }); }
    for (let k = 0; k < 4; k++) l.push({ x: V.x + cos(k * 1.6) * 1.6, y: V.y + (TOUR.bord - 0.8 - k * 1.7) * V.s, z: V.z + sin(k * 1.6) * 1.6, l: 2.8, h: 1.5, f: 0.32, c: blanc });    // elle coule de la cuve éteinte
    nappesV = creerNappes(l, 0, T); nappesV.name = 'bleme'; group.add(nappesV);
  }
  const tresors = creerTresors(group, C, garder(matiereDecor(detail, { fade: true, neige })), map.height, feux);     // sa matière à lui : partagée avec les rochers, dessinés en série, elle ferait refaire la fiche du programme à chaque image
  for (const c of zone.coffres || []) tresors.poserCoffre(c);

  // ───── l'air ; aux passages, un voile de la couleur du monde suivant
  const voiles = [];
  for (const p of passages) {
    const t = new THREE.Color((THEMES[p.vers] || T).lumiere.brume).getRGB({}, THREE.SRGBColorSpace), c = [t.r * 1.12, t.g * 1.12, t.b * 1.12], y = nu(p.x, p.z);
    for (let k = 0; k < 9; k++) { const a = 3 + k * 1.7, b = ((k * 0.618) % 1 - 0.5) * 5; voiles.push({ x: p.x + p.ux * a - p.uz * b, y: y + 0.8 + (k % 3) * 1.1, z: p.z + p.uz * a + p.ux * b, l: 4.2 + (k % 3), h: 2.0 + 0.6 * (k % 2), f: 0.42, c }); }
    p.feu = feux.ajouter('passage', p.x + p.ux * 5, y + 1.8, p.z + p.uz * 5, 1, 0.5); p.feu.c = c;
  }
  const rais = creerRais(lieux, terre, T), volants = creerVolants(terre, T), nappes = creerNappes(voiles, T.nappes.force ? 26 : 0, T);
  // toutes les poussières existent dès le départ : la qualité ne change que le nombre dessiné, sans rien recompiler
  const poussieres = creerPoussieres(Math.round(max(QUALITES.belle.lucioles, QUALITES.economie.lucioles) * T.poussieres.nombre), T);
  group.add(rais, ...volants, nappes, poussieres);

  let Q = QUALITES[quality] || QUALITES.belle;
  // ───── découpe selon la vue ─────
  const cam2 = new THREE.PerspectiveCamera(75, 1.9, 0.2, 170), frustum = new THREE.Frustum(), VP = new THREE.Matrix4();
  const oeil = new THREE.Vector3(1e9, 0, 0), regard = new THREE.Vector3(), e2 = new THREE.Vector3(), r2 = new THREE.Vector3();
  let hx0 = 1e9, hz0 = 1e9, ox0 = 1e9, oz0 = 1e9, fov0 = 0, asp0 = 0;
  let version = -1;                                   // montre.version la dernière fois : la Blême a pu reculer
  let plafond = Infinity;                             // les arbres plus loin que ça n'ont pas droit au modèle détaillé
  let recul = 0;                                      // de combien l'œil est plus loin du héros que dans la vue proche
  const BATI = 40;                                    // m : voir decouper
  const MARGE = 1.6, NOYE = 10, proches = new Float32Array(16);
  const vue = (x, y, z, r) => {
    if (montre.brume && montre.brume.dist(x, z) > NOYE + r) return false;      // au fond de la Blême : elle le cache tout entier
    const pl = frustum.planes;
    for (let k = 0; k < 4; k++) { const p = pl[k]; if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r - MARGE) return false; }
    return true;
  };
  /** Jusqu'où l'on voit ici : la brume du monde compte. */
  const portee = () => min(R * 1.6, Q.vue * T.lumiere.vue);

  const garnir = (l) => l.remplir(Q === QUALITES.belle ? 1 : 0.5, l.arbre ? plafond : Infinity, recul * (l.arbre ? 0.5 : 0.25));
  function decouper(cam, hx, hz, dt) {
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(VP);
    const belle = Q === QUALITES.belle, loin = portee() + recul;
    for (const m of sol.children) {                  // morceaux perdus dans la brume : cachés ; lointains : allégés
      const { x, z, demi: c, fin, total } = m.userData, d = hypot(max(0, abs(x - oeil.x) - c), max(0, abs(z - oeil.z) - c));
      m.visible = d < loin || c > 50;
      if (d > 27 + recul * 0.5) m.geometry.setDrawRange(fin, total - fin); else m.geometry.setDrawRange(0, fin);
    }
    // les petites choses ne se dessinent plus au loin. Celles que l'histoire a bâties (bougies, caisses, insignes) attendent bien plus : c'est notre avancement, il se voit même du ciel
    const petits = belle ? 24 : 12;
    for (const [l, pres] of [[paquets, petits], [camp.paquets, BATI]]) for (const p of l) {
      const d = hypot(p.x - oeil.x, p.z - oeil.z) - p.r, de = p.debut || 0;      // debut : le chantier ne dessine plus ce qui est déjà rangé
      p.m.visible = p.total > de && d < loin && (vue(p.x, p.y, p.z, p.r) || hypot(p.x - hx, p.z - hz) < p.r + 6);
      p.geo.setDrawRange(de, max(0, (d > pres - min(4, recul) ? p.gros : p.total) - de));
      p.m.castShadow = Q.ombres && d < 14 + recul * 0.3;
    }
    for (const l of lots) { l.trier(vue, oeil.x, oeil.z, loin); if (l.arbre) l.cimer(dt, oeil.x, oeil.y, oeil.z); }
    // jamais plus de N arbres détaillés à la fois, même dans un fourré
    proches.fill(99);
    for (const l of lots) {
      if (!l.arbre) continue;
      for (let j = 0; j < l.nb && l.dist[j] < proches[proches.length - 1]; j++) {
        if (l.cimes[l.ordre[j]] >= 1) continue;
        let k = proches.length - 1;
        while (k > 0 && proches[k - 1] > l.dist[j]) { proches[k] = proches[k - 1]; k--; }
        proches[k] = l.dist[j];
      }
    }
    plafond = proches[recul > 2 ? 3 : belle ? 7 : 5];
    for (const l of lots) garnir(l);
    const P = Q.sousBois, i0 = max(0, floor((hx - P + BORD) / CASE)), i1 = min(N_CASES - 1, floor((hx + P + BORD) / CASE));
    const j0 = max(0, floor((hz - P + BORD) / CASE)), j1 = min(N_CASES - 1, floor((hz + P + BORD) / CASE));
    const serre = Q.densite * (1 - 0.45 * min(1, recul / 6));      // de haut on en voit bien plus, et plus petites : un peu moins serrées, l'œil ne le voit pas
    for (const s of semis) s.n = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * N_CASES + i, cx = (i + 0.5) * CASE - BORD, cz = (j + 0.5) * CASE - BORD, d = Math.sqrt((cx - hx) * (cx - hx) + (cz - hz) * (cz - hz)) - CASE * 0.71 - 0.8;
        if (d > P || !vue(cx, caseHaut[k] + 0.3, cz, CASE * 0.71 - MARGE + 1.4)) continue;
        for (const s of semis) s.case(k, d, P, serre);
      }
    }
    for (const s of semis) s.finir();
  }

  /** Recopie les silhouettes proches (le soleil est fixe : seul le déplacement compte). */
  function majOmbres(cx, cz) {
    const cu = cx * AXE_X.x + cz * AXE_X.z, cv = cx * AXE_Y.x + nu(cx, cz) * AXE_Y.y + cz * AXE_Y.z;
    for (const { im, liste, t } of ombres) {
      const M = im.instanceMatrix.array;
      let n = 0;
      for (const o of liste) {
        const u = o[12] * AXE_X.x + o[14] * AXE_X.z - cu, v = o[12] * AXE_Y.x + o[13] * AXE_Y.y + o[14] * AXE_Y.z - cv;
        if (abs(u) > (im === ombres[0].im ? 20 : 17.6) || v > 20 || v < (im === ombres[0].im ? -20 : -22)) continue;
        const i = n++ * 16;
        for (let a = 0; a < 16; a++) M[i + a] = o[a];
      }
      im.count = n; im.visible = n > 0;
      if (n) t.envoyer(n);
    }
  }

  // ───── la Veilleuse : tout ce qui change avec elle, selon k (0 froide, 1 allumée)
  function reglerVeille() {
    const k = doux(0, 1, chaleur);
    if (stage) stage.setChaleur(k);
    if (!V) return;
    poserVeille(V.x, V.y, V.z, [0.82 + 0.18 * k, 0.90 - 0.12 * k, 0.95 - 0.51 * k], 0.30 + 0.55 * k, 19 * V.s, 0.80 * (1 - k));
    nappesV.material.uniforms.uForce.value = 1 - k; nappesV.visible = k < 0.99;
  }
  /** Allume (ou éteint) la Veilleuse de la zone. anime : la flamme monte, une vague de lumière traverse la zone, la Blême recule. */
  function setVeilleuse(allumee, anime = true) {
    voulue = allumee ? 1 : 0;
    if (V) { feux.regler(V.feu, voulue, anime); basculer(V.m.geometry, ...V.fenetres, !!allumee); }
    if (!anime) { chaleur = voulue; vague = -1; poserVague(0, 0); reglerVeille(); } else if (allumee && chaleur < 1) vague = 0;
  }
  /** Allume ou éteint un feu de camp ou une lanterne : le plus proche de (x, z), à moins de 3 m. Rend vrai s'il y en a un. */
  function setFeu(x, z, allume, anime = true) {
    let l = null, bd = 3;
    for (const q of B.lumieres) { const d = hypot(q.px - x, q.pz - z); if (d < bd && (q.type === 'feu_camp' || q.type === 'lanterne')) { bd = d; l = q; } }
    if (!l) return false;
    if (l.allume !== !!allume) { l.allume = !!allume; feux.regler(l.feu, allume ? 1 : 0, anime); basculer(l.geo, l.de, l.a, l.allume); }
    return true;
  }
  /** Ouvre un passage vers la zone suivante (brume claire et lumineuse) ou le referme (sombre). */
  function setPassage(vers, libre) { for (const p of passages) if (p.vers === vers) p.feu.force = libre ? 1 : 0.35; }

  function setQuality(q) {
    Q = QUALITES[q] || QUALITES.belle;
    uPortee.value = Q.sousBois;
    rais.visible = Q.rayons && lieux.length > 0;
    for (const o of ombres) { o.im.castShadow = Q.ombres; if (!Q.ombres) o.im.visible = false; }
    poussieres.geometry.setDrawRange(0, Math.round(Q.lucioles * T.poussieres.nombre));
    oeil.set(1e9, 0, 0); ox0 = 1e9;
  }

  /** À appeler à chaque image, après la caméra. */
  function update(dt, heroX, heroZ, camera) {
    let cam = camera;
    if (!cam) {
      cam = cam2; cam.position.copy(shared.uEye.value); cam.lookAt(shared.uHero.value);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    }
    e2.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(r2);
    poserRecul(recul = max(0, e2.distanceTo(shared.uHero.value) - 7.7));
    regleRond(r2.x, r2.z);
    const bati = camp.update(dt, heroX, heroZ);          // quelque chose vient d'être bâti ou rangé : la découpe est à refaire
    const bouge = montre.version !== version || bati || e2.distanceToSquared(oeil) > 0.36 || r2.dot(regard) < 0.9995 || hypot(heroX - hx0, heroZ - hz0) > 0.6 || abs(cam.projectionMatrix.elements[5] - fov0) > 0.02 || cam.projectionMatrix.elements[0] !== asp0 && abs(cam.projectionMatrix.elements[0] - asp0) > 0.02;
    if (bouge) {
      const saut = e2.distanceToSquared(oeil) > 9;     // l'œil a changé d'endroit d'un coup (une porte, un relevé) : pas de fondu, tout est déjà en place
      version = montre.version; oeil.copy(e2); regard.copy(r2); hx0 = heroX; hz0 = heroZ;
      fov0 = cam.projectionMatrix.elements[5]; asp0 = cam.projectionMatrix.elements[0];
      decouper(cam, heroX, heroZ, saut ? 1 : dt);
    } else for (const l of lots) if (l.arbre && l.cimer(dt, e2.x, e2.y, e2.z)) garnir(l);
    if (Q.ombres) {                                   // même décalage que stage.follow
      const l = hypot(r2.x, r2.z) || 1, cx = heroX + (r2.x / l) * AVANCE_OMBRE, cz = heroZ + (r2.z / l) * AVANCE_OMBRE;
      if (hypot(cx - ox0, cz - oz0) > 1.2) { ox0 = cx; oz0 = cz; majOmbres(cx, cz); }
    }
    if (chaleur !== voulue) {
      const d = voulue - chaleur; chaleur = abs(d) <= dt / DUREE_FLAMME ? voulue : chaleur + Math.sign(d) * dt / DUREE_FLAMME;
      reglerVeille();
    }
    if (vague >= 0) { vague += dt; const r = 34 * vague; if (r > 190) { vague = -1; poserVague(0, 0); } else poserVague(r, 0.55 * doux(0, 0.3, vague) * doux(190, 60, r)); }
    tresors.update(dt, heroX, heroZ, Q.ombres);
    feux.update(dt, heroX, heroZ);
  }

  function dispose() {
    for (const j of jetables) j.dispose();
    sol.children.forEach((m) => m.geometry.dispose());
    for (const m of [rais, ...volants, nappes, poussieres, nappesV]) if (m) { m.geometry.dispose(); m.material.dispose(); }
    group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    camp.dispose(); tresors.dispose(); feux.dispose(); poserVague(0, 0); poserVeille(0, 0, 0, BLANC, 0, 1, 0);
    group.clear();
  }

  reglerVeille();
  setQuality(quality);
  feux.cale();
  return {
    group, theme: T.id, update, setQuality, dispose, setVeilleuse, setFeu, setPassage,
    /** Met le camp d'accord avec la partie (constructions, bannières, relais, feux rallumés). anime : sous nos yeux. */
    setCamp: camp.maj,
    /** Un chantier est en cours : quelque chose monte, descend, ou le sol n'a pas fini de suivre. */
    get occupe() { return camp.occupe; },
    poserCoffre: tresors.poserCoffre, retirerCoffre: tresors.retirerCoffre, setCoffre: tresors.setCoffre,
    poserObjet: tresors.poserObjet, retirerObjet: tresors.retirerObjet, synchroniser: tresors.synchroniser,
    /** Repères pour les effets et les sons : toutes les lumières { genre, x, y, z, taille, force, k (0 à 1, l'instant présent) }. */
    feux: feux.liste, hauteurEau,
    /** La tour : { x, z, y (pied), sommet (hauteur de la flamme) } ou null. */
    veilleuse: V && { x: V.x, z: V.z, y: V.y, sommet: V.y + TOUR.flamme * V.s },
    get chaleur() { return chaleur; },
  };
}

/** Feux de camp froids dès le départ, en plus de ceux qui sont liés à une quête : [x, z]. */
const FEUX_MORTS = { cols: [[-26, -38.4], [9.4, -59]] };
