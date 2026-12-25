// Les bêtes à l'écran. Un monstre du jeu entre (state.mobs), une bête animée sort.
//   await chargeBetes();                    une fois, avant le premier createBete
//   prepareBetes(['loup', 'cerf']);         pendant l'écran de chargement d'une zone (les loups demandent un vrai calcul la première fois)
//   const b = createBete(mob);              scene.add(b.group)
//   b.update(dt, mob, state)                à chaque image ; b.onEvent(e) pour chaque événement du jeu
// Tout ce qui est réglable est dans especes.js.
import * as THREE from 'three';
import { BESTIAIRE } from '../../core/bestiaire.js';
import { createWolf } from '../wolf.js';
import { chargeBetes, betesPretes, createCorpsBete } from './corps.js';
import { ESPECES, LOUPS, GIVRE, gabarit } from './especes.js';
import { envolDe, prochainCoup } from './temps.js';

export { chargeBetes, betesPretes, gabarit, ESPECES, LOUPS };
/** Toutes les espèces que createBete sait dessiner (les humains n'en font pas partie). */
export const ESPECES_DESSINEES = [...Object.keys(LOUPS), ...Object.keys(ESPECES)];
export const estBete = (espece) => espece in ESPECES || espece in LOUPS;

/** Construit d'avance ce que ces espèces partagent (géométrie, poses) : aucune saccade quand la première apparaît. Les humains sont ignorés. */
export function prepareBetes(especes) { for (const espece of new Set(especes)) if (estBete(espece)) createBete({ espece }).dispose(); }

const { sin, cos, abs, min, max, PI, hypot, atan2, exp } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (k, dt) => 1 - exp(-k * dt), frac = (v) => v - Math.floor(v);
const wrap = (a) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI; };
const hash = (a, b) => frac(sin(a * 127.1 + b * 311.7) * 43758.5453);
/** Bruit doux, de −1 à 1. */
const noise = (id, t) => { const i = Math.floor(t), f = t - i; return lerp(hash(id, i), hash(id, i + 1), f * f * (3 - 2 * f)) * 2 - 1; };

const SAISIE = 0.12;               // passage d'une animation à une autre
const FONDU = 1.5;                 // le cadavre s'efface pendant ses dernières secondes
const NAIT = 0.45;                 // une bête apparaît
const RIEN = { gestes: {} };
const TEINTES = { brule: [1.0, 0.42, 0.12, 0.34], poison: [0.35, 0.85, 0.3, 0.34] };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

// ───────────────────────── Poses, lues une fois par espèce ─────────────────────────

const lues = new Map();
/** Prépare les tables d'especes.js pour une espèce : numéros des os, gestes, masque du haut du corps. */
function prepare(nom, E) {
  if (lues.has(nom)) return lues.get(nom);
  const F = ESPECES[nom] || RIEN, rang = (n) => { const r = E.numero[n]; if (r === undefined) throw new Error(`${nom} : pas d’os « ${n} »`); return r; };
  const pose = (p) => { if (!p) return null; const { corps = [0, 0, 0, 0, 0, 0], ...o } = p, L = Object.entries(o); return { corps: Float32Array.from(corps), os: Int16Array.from(L, ([n]) => rang(n)), r: Float32Array.from(L.flatMap(([, v]) => v)) }; };
  const gestes = {};
  for (const [id, g0] of Object.entries(F.gestes)) {
    const g = g0.comme ? { ...F.gestes[g0.comme], ...g0 } : g0, clip = g.clip ? E.clips[g.clip] : null;
    if (g.clip && !clip) throw new Error(`${nom} : pas d’animation « ${g.clip} »`);
    gestes[id] = { id, clip, a: g.repere?.[0] ?? clip?.arme ?? 0, b: g.repere?.[1] ?? clip?.frappe ?? 1, arme: pose(g.arme), coup: pose(g.coup), course: pose(g.course), canal: pose(g.canal), tremble: g.tremble || 0, yeux: g.yeux || 1.4, tient: g.tient ?? 0.28, balaie: g.balaie || 0, garde: !!g.garde };
  }
  // les jambes gardent leur pas quand elle frappe en avançant
  const debout = E.os.some((o) => /^UpperLeg/.test(o.nom)) && !F.vol, bas = (o) => { for (let i = o; i >= 0; i = E.os[i].parent) if (/Leg(L|R)$|^Foot/.test(E.os[i].nom)) return true; return /^(Root|Body|Hips)$/.test(E.os[o].nom); };
  const r = {
    F, gestes, C: E.clips, haut: debout ? Float32Array.from(E.os, (_, i) => (bas(i) ? 0 : 1)) : null, col: Float32Array.from(E.os, (_, i) => { for (let j = i; j >= 0; j = E.os[j].parent) if (F.cou?.includes(E.os[j].nom)) return 1; return 0; }),
    cou: (F.cou || []).map(rang), tete: rang(F.tete), buste: rang(F.buste), os: E.numero,
    sommet: new THREE.Vector3(0, E.hauteur, E.os[rang(F.tete)].z),   // haut de la tête : le nom et la vie se posent là
    pivot: F.vol ? E.os[rang(F.buste)].y : 0,
  };
  lues.set(nom, r);
  return r;
}

// ───────────────────────── La bête ─────────────────────────

/**
 * @param {{ espece: string, id?: number, size?: number, coat?: number }} mob un monstre de state.mobs (ou un objet qui lui ressemble)
 * → { group, update(dt, mob, state), onEvent(e), headPosition(out), bodyPosition(out), setOmbre(b), setContour(b), rayon, hauteur, dispose() }
 */
export function createBete(mob) {
  if (mob.espece in LOUPS) return loup(mob);
  if (!(mob.espece in ESPECES)) throw new Error(`createBete : « ${mob.espece} » n’est pas une bête`);
  const { rim, rimColor, trait, clair } = ESPECES[mob.espece], K = createCorpsBete(mob.espece, { trait, clair, rim, rimColor });
  const { sq, u, E } = K, D = prepare(mob.espece, E), { F, C } = D, cadavre = BESTIAIRE[mob.espece]?.cadavre ?? 7;
  const group = new THREE.Group(), corps = K.group; group.add(corps);
  const A = new Float32Array(sq.n * 3), vie = VIES[mob.espece];      // rotations en plus, os par os
  const libre = () => ({ clip: null, u: 0, w: 0, but: 0, masque: false });
  const piste = [libre(), libre()];                                  // deux gestes à la fois : l'un s'en va, l'autre arrive
  const st = {
    id: mob.id ?? 1, size: mob.size || 1, frais: true, t: hash(mob.id ?? 1, 3) * 20, mode: 'idle', ombre: true,
    x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, vit: 0, tour: 0, acc: 0, haut: 0, monte: 0, pente: 0, cote: 0,
    pas: hash(mob.id ?? 1, 5), wm: 0, wc: 0, biais: 0, sens: 1, vole: 0, tassement: 0, tassementV: 0, incline: 0,
    regard: 0, g: null, qui: null, n: 0, frappe: false, piste: 0, arme: 0, coup: 0, tenue: 0, course: 0, canal: 0, vrille: 0, balai: 0, garde: 0, gorge: 0,
    choc: 9, chocK: 0, chocX: 0, chocZ: 0, neuf: false, eclair: 0, mou: 0, gel: 0, glace: 0, teinte: 0, mort: 0, leve: 0, nait: 1, voile: 0, yeux: 1, occupe: 0,
    hx: 0, hy: 1, hz: 0, tetePrete: false, bx: 0, by: 1, bz: 0, orbite: 0, feux: 1, saute: 0, ma: 0, mb: 1,
  };

  const ajoute = (o, x, y, z) => { const i = o * 3; A[i] += x; A[i + 1] += y; A[i + 2] += z; };
  /** Ajoute une pose des tables, plus ou moins fort. */
  function applique(p, k, c) {
    if (!p || k < 0.001) return;
    for (let i = 0; i < 6; i++) c[i] += p.corps[i] * k;
    for (let i = 0; i < p.os.length; i++) ajoute(p.os[i], p.r[i * 3] * k, p.r[i * 3 + 1] * k, p.r[i * 3 + 2] * k);
  }
  const c = new Float32Array(6);   // avance, monte, bascule, penche, s'aplatit, tourne

  function remet(m, map) { // elle vient d'apparaître (ou de changer de place d'un coup) : tout d'aplomb
    Object.assign(st, { x: m.x, z: m.z, y: map ? map.height(m.x, m.z) : 0, yaw: m.yaw || 0, vx: 0, vz: 0, vit: 0, tour: 0, acc: 0, haut: m.haut || 0, monte: 0, wm: 0, wc: 0, biais: 0, frais: false, tetePrete: false, choc: 9, eclair: 0, tassement: 0, tassementV: 0 });
  }
  function joue(g, clip) { // un nouveau geste prend la piste libre
    st.piste ^= 1; const p = piste[st.piste];
    p.clip = clip; p.u = 0; p.w = 0;
  }

  /** Le geste du moment : lequel, et dans combien de temps le coup part. Tout vient du monstre (technique ou bite). */
  function gestes(m, dt) {
    const q = m.technique, b = m.bite, P = piste[st.piste];
    let g = null, qui = null, reste = 0, long = 1, envol = 0, course = 0, canal = 0, coups = 0, avant = false;
    if (q) {
      g = D.gestes[q.id] || D.gestes.morsure || D.gestes.tir; qui = q; envol = envolDe(q.def);
      if (q.course) course = 1; else if (q.canal > 0) canal = 1;
      const r = prochainCoup(q); avant = r.avant; reste = r.reste; long = r.long; coups = r.coups;
    } else if (b) {
      g = (b.tir && D.gestes.tir) || D.gestes.morsure || D.gestes.tir; qui = b; long = b.hitAt; reste = b.hitAt - b.t; avant = reste > 0; coups = avant ? 0 : 1;
    }
    if (qui && (qui !== st.qui || (avant && coups !== st.n))) { // nouvelle préparation
      st.qui = qui; st.g = g; st.n = coups; st.frappe = false; st.garde++;
      const autre = F.alterne && g.id === 'morsure' && st.garde % 2 ? C.attaque2 : null;
      joue(g, autre || g.clip); P.but = 0;
      st.ma = autre ? autre.arme : g.a; st.mb = autre ? autre.frappe : g.b;
      if (!avant) st.frappe = true;
    }
    if (!qui) { if (st.qui && !st.frappe) { piste[st.piste].but = 0; st.arme *= exp(-9 * dt); st.g = st.arme < 0.02 ? null : st.g; } st.qui = null; }

    const p = piste[st.piste], G = st.g;
    if (avant && G) {
      const clip = p.clip, T = envol || (clip && !clip.boucle ? min(long * 0.5, max(0.09, (st.mb - st.ma) * clip.duree)) : min(0.16, long * 0.4)), x = clamp(1 - (reste - T) / max(0.05, long - T), 0, 1);
      st.arme += ((reste > T ? smooth(0, 0.55, x) : envol ? 0 : clamp(reste / T, 0, 1)) - st.arme) * ease(reste > T ? 22 : 30, dt);
      if (clip) {
        p.but = 1;
        if (clip.boucle) p.u += dt / clip.duree;
        else p.u = reste > T ? st.ma * (1 - (1 - min(1, x / 0.55)) ** 2) + (st.mb - st.ma) * 0.05 * x : lerp(st.ma + (st.mb - st.ma) * 0.05, st.mb, (1 - reste / T) ** (envol ? 1 : 1.5));
      }
      if (reste < min(0.1, T)) st.coup += (1 - st.coup) * ease(30, dt); else st.coup *= exp(-10 * dt);
      st.tenue = G.tient;
    } else {
      if (qui && !st.frappe) { st.frappe = true; st.coup = 1; p.u = max(p.u, p.clip?.boucle ? 0 : st.mb); }
      st.arme *= exp(-26 * dt);
      st.tenue -= dt;
      if (st.tenue <= 0) st.coup *= exp(-7 * dt);
      if (p.clip) { if (!p.clip.boucle && st.frappe) p.u += dt / p.clip.duree; p.but = st.frappe && !p.clip.boucle && p.u < 0.94 ? 1 : 0; }
      if (st.coup < 0.01 && st.arme < 0.01 && !qui) st.g = null;
    }
    if (canal || course) p.but = 0;                                          // il court ou tournoie : c'est la pose qui parle
    if (course && st.g?.garde) { p.but = 1; p.u = st.mb; }
    st.course += (course - st.course) * ease(course ? 16 : 8, dt);
    st.canal += (canal - st.canal) * ease(14, dt);
    if (canal) st.vrille += dt * 13; else if (st.vrille) { st.vrille = wrap(st.vrille); st.vrille = st.vrille < 0 ? st.vrille + PI * 2 : st.vrille; const r = PI * 2 - st.vrille; st.vrille = r < 0.02 ? 0 : st.vrille + r * ease(9, dt); }
    st.balai += dt;
    for (const s of piste) s.w += (s.but - s.w) * ease(s.but ? (long < 0.7 ? 26 : 14) : 13, dt);
    const autre = piste[st.piste ^ 1]; autre.but = 0; if (autre.clip && !autre.clip.boucle) autre.u += dt / autre.clip.duree;
  }

  /** Repos, marche, course, vol : un seul pas partagé, à la vitesse réelle. */
  function allure(m, dt) {
    const v = st.vit / st.size;
    sq.vide();
    if (F.vol) { // battre des ailes : plus vite pour monter et pour foncer
      const k = (F.battement || 1) * (1 + 0.5 * smooth(1.5, 6, v) + clamp(st.monte * 0.16, -0.6, 1.2) + 0.5 * st.arme);
      st.vole += dt * k / C.vol.duree; sq.mele(C.vol, st.vole, 1);
      if (C.course) { st.wc += (smooth(1.6, 4, v) * (1 - st.arme) - st.wc) * ease(7, dt); sq.mele(C.course, st.vole, st.wc); }
      return;
    }
    st.occupe += dt;
    sq.mele(C.repos, st.t / C.repos.duree, 1);
    if (C.flaire && st.mode === 'idle') { const u = frac(st.occupe / 9 + hash(st.id, 8)); sq.mele(C.flaire, st.t / C.flaire.duree, smooth(0.4, 0.46, u) * smooth(0.86, 0.8, u) * (1 - st.wm)); }
    if (F.saute) { // la rainette n'a qu'une allure : le bond
      const jeu = m.hop > 0 && m.mode === 'chase', actif = jeu ? m.hop < 0.44 && st.vit > 0.5 : v > 0.25;
      if (actif && !jeu) st.pas = frac(st.pas + dt * clamp(v / 1.5, 1, 2.6)); else if (!actif) st.pas = 0;
      st.wm += ((actif ? 1 : 0) - st.wm) * ease(actif ? 30 : 12, dt);
      const x = jeu ? min(1, m.hop / 0.42) : smooth(0, 0.72, st.pas);
      st.saute = actif && !jeu ? sin(PI * x) * 0.08 : st.saute * exp(-20 * dt);
      sq.mele(C.course, 0.12 + x * 0.72, st.wm);
      return;
    }
    const [vm, am] = F.pas.marche, [vc, ac] = F.pas.course || [vm, am], [t0, t1] = F.trot || [98, 99];
    st.wm += (smooth(0.12, 0.7, v) - st.wm) * ease(v > 0.4 ? 14 : 9, dt);
    st.wc += (smooth(t0, t1, v) - st.wc) * ease(9, dt);
    const long = lerp(vm * C.marche.duree, vc * (C.course || C.marche).duree, st.wc), base = lerp(C.marche.duree, (C.course || C.marche).duree, st.wc);
    let r = v / long * base; if (r > 1.6) r = 1.6 + (r - 1.6) * 0.45;          // au-delà, l'œil ne suit plus : on laisse glisser un peu
    // sur place, elle piétine pour tourner
    r += clamp(abs(st.tour) * 0.22, 0, 0.8) * (1 - st.wm);
    st.pas = frac(st.pas + dt * r * st.sens / base + 1);
    const w = max(st.wm, clamp((abs(st.tour) - 0.5) * 0.3, 0, 0.5));
    sq.mele(C.marche, st.pas, w * am);
    if (C.course) sq.mele(C.course, st.pas, w * st.wc * ac);
  }

  function update(dt, m, state) {
    const map = state?.map, hero = state?.hero;
    st.id = m.id ?? st.id;
    if ((m.size || 1) !== st.size) st.size = m.size || 1;
    corps.scale.setScalar(st.size);
    if (!group.visible) { // hors de vue : rien à calculer, elle se remettra d'aplomb en revenant
      st.frais = true; group.position.set(m.x, (map ? map.height(m.x, m.z) : 0) + (m.haut || 0), m.z); group.rotation.y = m.yaw || 0; st.x = m.x; st.z = m.z; st.y = group.position.y;
      st.hx = st.hz = st.bx = st.bz = 0; st.hy = st.size * (E.hauteur + 0.2); st.by = st.size * E.hauteur * 0.5; return;
    }
    dt = clamp(dt, 1e-4, 0.1);
    const mode = m.mode || 'idle', mort = mode === 'dead', T = m.deadT || 0, fx = m.effets, releve = mort && m.seReleve > 0;
    if (st.mode === 'dead' && !mort && !m.releve) { st.nait = st.frais ? 1 : 0; remet(m, map); }
    else if (st.frais || hypot(m.x - st.x, m.z - st.z) > 3) remet(m, map);
    if (mode !== st.mode) { st.mode = mode; st.occupe = 0; if (mort) { piste[0].but = piste[1].but = 0; st.g = st.qui = null; } }

    // ce qu'elle a sur elle : gel, brûlure, poison, étourdissement
    const pris = fx?.etourdi?.glace ? 1 : fx?.racine && GIVRE.has(fx.racine.sort) ? 0.75 : fx?.ralenti && (fx.ralenti.glace || GIVRE.has(fx.ralenti.sort)) ? 0.4 : 0;
    st.gel += (pris - st.gel) * ease(pris > st.gel ? 16 : 6, dt);
    st.glace = fx?.etourdi?.glace ? 1 : 0;                                   // dans le bloc : plus un geste
    const sonne = mort ? 0 : fx?.etourdi && !st.glace ? 1 : m.desequilibre > 0 && m.recup > 0 ? 0.85 : m.recup > 0 ? 0.3 : 0;
    st.mou += (sonne - st.mou) * ease(sonne > st.mou ? 7 : 5, dt);
    const temps = st.glace ? 0 : dt * (fx?.ralenti ? lerp(1, fx.ralenti.k ?? 0.6, 0.6) : 1);
    st.t += temps;

    // place, vitesse (lissées sans retard), pente
    const a = 1 - exp(-24 * dt), b = 2 * (2 - a) - 4 * Math.sqrt(1 - a), rx = m.x - st.x - st.vx * dt, rz = m.z - st.z - st.vz * dt, avant = st.vit;
    st.x += st.vx * dt + rx * a; st.z += st.vz * dt + rz * a; st.vx += rx * b / dt; st.vz += rz * b / dt; st.vit = hypot(st.vx, st.vz);
    const yaw = m.yaw || 0; st.tour += (clamp(wrap(yaw - st.yaw) / dt, -14, 14) - st.tour) * ease(16, dt); st.yaw = yaw;
    st.acc += ((st.vit - avant) / dt - st.acc) * ease(10, dt);
    st.y = map ? map.height(st.x, st.z) : 0;
    const cy = cos(yaw), sy = sin(yaw), k = F.pente * (mort ? 0.6 / max(0.6, F.pente) + 0.4 : 1);
    if (map && k > 0) {
      const e = F.rayon * st.size, av = map.height(st.x + sy * e, st.z + cy * e), ar = map.height(st.x - sy * e, st.z - cy * e), ga = map.height(st.x + cy * e, st.z - sy * e), dr = map.height(st.x - cy * e, st.z + sy * e), kp = ease(14, dt);
      st.pente += (atan2(ar - av, 2 * e) * k - st.pente) * kp; st.cote += (atan2(ga - dr, 2 * e) * k - st.cote) * kp;
    }
    // hauteur : vol et bonds viennent du jeu ; une bête tuée en l'air tombe
    const h0 = st.haut;
    if (mort) { st.monte -= 26 * dt; st.haut = max(0, st.haut + st.monte * dt); if (!st.haut) st.monte = 0; }
    else { st.haut += ((m.haut || 0) - st.haut) * ease(32, dt); st.monte += ((st.haut - h0) / dt - st.monte) * ease(18, dt); }

    // pas de côté et recul : le corps se tourne un peu vers où il va, la tête reste sur toi
    let biais = 0; st.sens = 1;
    if (!F.vol && !F.saute && st.vit > 0.35 && !st.course) { biais = wrap(atan2(st.vx, st.vz) - yaw); if (abs(biais) > 1.9) { st.sens = -1; biais = wrap(biais - PI); } biais = clamp(biais, -0.75, 0.75); }
    st.biais += (biais * smooth(0.35, 1.2, st.vit) - st.biais) * ease(9, dt);

    // coup reçu : elle part à l'opposé, un éclair clair
    if (st.neuf) { st.neuf = false; st.choc = 0; const d = hero ? atan2(m.x - hero.x, m.z - hero.z) - yaw : PI; st.chocX = sin(d); st.chocZ = cos(d); }
    st.choc += dt; st.eclair *= exp(-25 * dt); K.setFlash(st.eclair < 0.01 ? 0 : st.eclair);
    const ch = st.choc < 0.7 ? st.chocK * (1 - 0.8 * F.poids) * exp(-st.choc * 9) * min(1, st.choc / 0.035) : 0;

    // ── les animations
    allure(m, temps);
    if (!mort) gestes(m, temps); else { st.arme *= exp(-20 * dt); st.coup *= exp(-20 * dt); st.course *= exp(-20 * dt); st.canal *= exp(-20 * dt); for (const s of piste) s.w += (0 - s.w) * ease(16, dt); }
    const bouge = D.haut && st.wm > 0.35 && !st.canal;
    for (const s of piste) if (s.clip && s.w > 0.004) sq.mele(s.clip, s.u, s.w, st.course > 0.05 && st.g?.garde ? D.col : bouge ? D.haut : null);
    const L = C.leve ? min(C.leve.duree, BESTIAIRE[mob.espece]?.releve?.delai ?? 2.2) : 0, debout = releve && m.seReleve < L;
    if (mort) { st.mort = smooth(0, SAISIE, T + 0.02); sq.mele(C.mort, T / C.mort.duree, st.mort); if (debout) { st.leve = 1 - m.seReleve / L; sq.mele(C.leve, st.leve, smooth(0, 0.2, st.leve)); } }
    else if (st.mort > 0.01) { st.mort *= exp(-12 * dt); if (st.leve > 0.5) sq.mele(C.leve, 1, st.mort); if (st.mort <= 0.01) st.leve = 0; }

    // ── par-dessus : ce que le corps fait de lui-même
    const vif = 1 - st.mort, t = st.t, id = st.id;
    A.fill(0); c.fill(0); sq.grand.fill(1);
    const combat = mode === 'alert' || mode === 'chase', geste = max(st.arme, st.coup);
    const versToi = hero && (combat || st.qui) ? clamp(wrap(atan2(hero.x - st.x, hero.z - st.z) - yaw), -1.1, 1.1) : 0;
    st.regard += ((combat ? versToi * (1 - 0.7 * geste) : noise(id + 3, t * 0.35) * 0.55 * (1 - 0.6 * st.wm)) - st.regard) * ease(6, dt);
    const re = (st.regard - st.biais * 0.8) * vif * (1 - st.mou * 0.6), nc = D.cou.length;
    for (let i = 0; i < nc; i++) ajoute(D.cou[i], -ch * 0.25 / nc, re * 0.5 / nc, 0);
    ajoute(D.tete, -ch * 0.35 + st.mou * 0.35 + st.mou * 0.08 * sin(t * 3.1), re * (nc ? 0.5 : 0.8) - ch * 0.35 * st.chocX + st.mou * 0.22 * sin(t * 2.3), st.mou * 0.2 * sin(t * 2.3 + 1));
    ajoute(D.buste, st.mou * 0.16 + st.mou * 0.05 * sin(t * 4.2), 0, 0);
    if (st.g) {
      applique(st.g.arme, st.arme * vif, c); applique(st.g.coup, st.coup * vif, c); applique(st.g.course, st.course * vif, c); applique(st.g.canal, st.canal * vif, c);
      if (st.arme > 0.05 && st.g.tremble) { c[3] += st.g.tremble * st.arme * sin(st.balai * 58); c[1] += st.g.tremble * 0.5 * st.arme * sin(st.balai * 71); }
      if (st.g.balaie) c[5] += st.g.balaie * st.coup * sin(st.balai * 7);
    }
    if (F.voute) ajoute(D.buste, F.voute * vif, 0, 0);
    if (F.tangue) { c[3] += F.tangue * vif * sin(st.wm > 0.3 ? st.pas * PI * 2 : t * 1.3); ajoute(D.tete, 0, 0, -F.tangue * vif * sin(t * 1.3 + 1)); }
    if (F.dandine) { c[3] += F.dandine * st.wm * vif * sin(st.pas * PI * 2); c[4] += F.dandine * 0.25 * vif * sin(t * 2.2 + id); }
    if (F.lourd && !F.vol) c[1] -= 0.04 * st.wm * vif * abs(sin(st.pas * PI * 2));
    // élan, freinage, virage, réception d'un bond
    if (!F.vol) { const dv = temps ? min(dt, 0.04) : 0; st.tassementV += ((clamp(-st.acc * 0.006, -0.1, 0.12) - st.tassement) * 150 - st.tassementV * 15) * dv; st.tassement += st.tassementV * dv; c[2] += st.tassement * vif; }
    st.incline += (clamp(st.tour * min(st.vit, 8) * (F.vol ? 0.05 : 0.018), -0.4, 0.4) - st.incline) * ease(8, dt); c[3] -= st.incline * vif;
    if (F.vol) {
      const av = (st.vx * sy + st.vz * cy) / st.size, co = (st.vx * cy - st.vz * sy) / st.size, k = F.plane ?? 1;
      c[2] += clamp(av * 0.055, -0.25, 0.4) * vif * k * 0.8; c[3] -= clamp(co * 0.09, -0.4, 0.4) * vif * k;
      c[1] += ((F.flotte || 0) + 0.09 * k * sin(t * 1.9 + id)) * vif;
      if (st.haut > F.rayon * 1.2 && k < 1) c[2] += clamp(-st.monte * 0.06, -0.45, 0.75) * vif;         // la vouivre se cabre pour monter, pique pour tomber
    } else if (st.haut > 0.05) c[2] += clamp(-st.monte * 0.055, -0.45, 0.45) * vif;
    c[0] += ch * 0.16 * st.chocZ; c[2] -= ch * 0.16 * st.chocZ; c[3] += ch * 0.2 * st.chocX;
    vie?.(st, { sq, D, ajoute, c, vif, m, dt: temps, t });

    for (let o = 0; o < sq.n; o++) sq.tourne(o, A[o * 3], A[o * 3 + 1], A[o * 3 + 2]);
    sq.pose();

    // ── le corps entier : autour de ses pieds, ou de son buste s'il vole
    const S = st.size, plat = clamp(c[4], -0.4, 0.45);
    corps.scale.set(S * (1 + plat * 0.5), S * (1 - plat), S * (1 + plat * 0.5));
    _q.setFromEuler(_e.set(c[2] + st.pente, st.biais * 0.8 * vif + c[5] * vif + st.vrille, c[3] + st.cote, 'YXZ')); corps.quaternion.copy(_q);
    const pv = D.pivot * S; _v.set(0, pv, 0).applyQuaternion(_q);
    corps.position.set(-_v.x + ch * 0.12 * st.chocX * S, pv - _v.y + (c[1] + st.saute) * S + st.haut * (F.saute || 1), -_v.z + c[0] * S);
    group.position.set(st.x, st.y, st.z); group.rotation.y = yaw;

    // ── lumière des yeux, gel, teinte, apparition et disparition
    const eveil = mort ? (debout ? smooth(0.2, 0.7, st.leve) : max(0, 1 - T * 2.2)) : st.g && geste > 0.05 ? lerp(1.15, st.g.yeux, geste) : combat ? 1.3 : 0.95;
    st.yeux += (eveil * (1 - 0.45 * st.mou) - st.yeux) * ease(12, dt); u.uYeux.value = st.yeux * (0.94 + 0.06 * sin(t * 7 + id));
    u.uGel.value = st.gel < 0.01 ? 0 : st.gel * (mort ? 0 : 1);
    const ta = fx?.brule ? TEINTES.brule : fx?.poison ? TEINTES.poison : null; st.teinte += ((ta ? ta[3] * (0.75 + 0.25 * sin(t * 9)) : 0) - st.teinte) * ease(8, dt);
    if (ta) u.uTeinte.value.set(ta[0], ta[1], ta[2], st.teinte); else u.uTeinte.value.w = st.teinte < 0.01 ? 0 : st.teinte;
    if (st.nait < 1) st.nait = min(1, st.nait + dt / NAIT);
    st.voile = max(0, st.voile - dt * 1.8);
    const parti = mort && !releve ? clamp((T - cadavre + FONDU) / FONDU, 0, 1) : m.renfort && mode === 'return' && m.modeT < 1.2 ? clamp(1 - m.modeT / 1.2, 0, 1) : 0, d = max(parti, 1 - st.nait, st.voile);
    K.setDissolve(d); corps.visible = d < 1; K.mesh.castShadow = st.ombre && d < 0.45;

    // ── point au-dessus de la tête (stable), milieu du corps
    corps.updateMatrix();
    sq.point(D.tete, D.sommet.x, D.sommet.y, D.sommet.z, _v); _v.applyMatrix4(corps.matrix);
    const X = _v.x * cy + _v.z * sy, Z = _v.z * cy - _v.x * sy, kh = st.tetePrete ? ease(9, dt) : 1, bas = mort ? 0.55 : F.hauteur * 0.7 * S;
    st.hx += (X * 0.8 - st.hx) * kh; st.hz += (Z * 0.8 - st.hz) * kh; st.hy += (max(_v.y + 0.18, bas) - st.hy) * kh; st.tetePrete = true;
    const o = E.os[D.buste]; sq.point(D.buste, o.x, o.y, o.z, _v).applyMatrix4(corps.matrix); st.bx = _v.x * cy + _v.z * sy; st.bz = _v.z * cy - _v.x * sy; st.by = _v.y;
  }

  return {
    group, corps: K, update, espece: mob.espece,
    rayon: F.rayon * st.size, hauteur: F.hauteur * st.size,
    onEvent(e) {
      if (e.type === 'hit' && e.target === st.id) {
        const doux = e.source === 'saignement' || e.source === 'brulure' || e.source === 'poison', k = doux ? 0.25 : e.kill ? 1.3 : e.source === 'tourbillon' ? 0.75 : e.decisif ? 1.3 : 1;
        st.eclair = max(st.eclair, (doux ? 0.2 : 0.5) * (1 - 0.6 * F.poids));   // une masse de 3 m qui blanchit d'un coup éblouirait
        if (st.choc > 0.18 || k > st.chocK) { st.neuf = true; st.chocK = k; }
      } else if ((e.type === 'mob_apparait' || e.type === 'wolf_respawn') && e.id === st.id) st.nait = 0;
      else if (e.type === 'dissipe' && e.id === st.id) st.voile = 1;
    },
    /** Point stable au-dessus de la tête : barre de vie, chiffres. */
    headPosition(out) { return out.set(st.x + st.hx, st.y + st.hy, st.z + st.hz); },
    /** Milieu du corps : étincelles, traits, anneau de cible. */
    bodyPosition(out) { return out.set(st.x + st.bx, st.y + st.by, st.z + st.bz); },
    setOmbre(b) { st.ombre = b; if (!b) K.mesh.castShadow = false; },
    setContour(b) { K.trait.visible = b; },
    dispose() { K.dispose(); group.removeFromParent(); },
  };
}

// ───────────────────────── Ce que chacune a en propre ─────────────────────────

const VIES = {
  /** Les trois feux tournent, s'emballent, partent, et renaissent. */
  crane_errant(st, { sq, D, ajoute, dt, vif }) {
    st.orbite += dt * (1.4 + 9 * st.arme); ajoute(D.os.Orbite, 0, st.orbite % (PI * 2), 0);
    st.feux = st.coup > 0.6 && st.g?.id === 'trois_cranes' ? 0 : min(1, st.feux + dt * 0.7);
    const k = max(0.001, st.feux * vif * (1 + 0.6 * st.arme)); for (let i = 1; i < 4; i++) sq.grand[D.os[`Feu${i}`]] = k;
  },
  /** Le cou et la queue ondulent ; le cou reste levé. */
  vouivre(st, { D, ajoute, t, vif }) {
    for (let i = 1; i < 5; i++) ajoute(D.os[`Tail${i}`], 0.05 * sin(t * 1.7 - i * 0.7) * vif, (0.12 * sin(t * 1.1 - i * 0.8) - clamp(st.tour * 0.12, -0.3, 0.3)) * vif, 0);
    ajoute(D.os.Neck, 0.04 * sin(t * 1.4) * vif, 0.05 * sin(t * 0.9) * vif, 0);
    ajoute(D.os.Nose, 0.05 * (1 + sin(t * 1.4)) * vif, 0, 0);
  },
  /** Elle vole penchée en avant, la tête droite. */
  chauve_souris(st, { D, ajoute, c, vif }) { c[2] += 0.45 * vif * (1 - st.arme); ajoute(D.os.Neck, -0.4 * vif * (1 - st.arme), 0, 0); },
  /** La gorge enfle au repos. */
  grenouille(st, { sq, D, t, vif }) { sq.grand[D.os.Neck] = 1 + 0.05 * vif * max(0, sin(t * 3.2)); },
};

// ───────────────────────── Les loups ─────────────────────────

/** Notre loup (src/render/wolf.js), avec la même prise que les autres bêtes. */
function loup(mob) {
  const { pelage, rayon, hauteur } = LOUPS[mob.espece], size = mob.size || 1, w = createWolf({ coat: pelage ?? mob.coat ?? 0, size, id: mob.id, pelage });
  const couleur = w.rig.mesh.material.color, but = new THREE.Color();
  let ombre = true, teint = 0;
  /** Gelé, brûlé, empoisonné : son poil prend la couleur. */
  function teinte(dt, fx) {
    const gel = fx?.etourdi?.glace ? 2 : GIVRE.has(fx?.racine?.sort) || GIVRE.has(fx?.ralenti?.sort) ? 1 : 0;
    if (gel) but.setRGB(gel > 1 ? 0.35 : 0.6, gel > 1 ? 0.75 : 0.88, gel > 1 ? 1.35 : 1.2); else if (fx?.brule) but.setRGB(1.35, 0.72, 0.5); else if (fx?.poison) but.setRGB(0.62, 1.1, 0.5); else but.setRGB(1, 1, 1);
    if (gel || fx?.brule || fx?.poison) teint = 1; else if (!teint) return; else teint = max(0, teint - dt);
    couleur.lerp(but, teint ? ease(9, dt) : 1);
  }
  return {
    group: w.group, rig: w.rig, espece: mob.espece, rayon: rayon * size, hauteur: hauteur * size,
    update(dt, m, state) { w.update(dt, m, state); teinte(dt, m.effets); if (!ombre) w.rig.mesh.castShadow = false; },
    onEvent: w.onEvent, headPosition: w.headPosition, bodyPosition: w.bodyPosition, dispose: w.dispose,
    setOmbre(b) { ombre = b; w.rig.mesh.castShadow = b; },
    setContour(b) { if (w.rig.outline) w.rig.outline.visible = b; },
  };
}
