// Banc d'essai des effets, dans le vrai jeu : vraies règles, vrai décor, vraies bêtes, vraie caméra.
// Sert à effets.js (les planches) et à effets-jeu.js (l'écran du téléphone).
import * as THREE from 'three';
import { createGame, update, selectTarget, castSpell, poseMob, getWolf } from '../src/core/index.js';
import { OBJETS } from '../src/core/objets.js';
import { createBete, chargeBetes, estBete } from '../src/render/betes/index.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createHero } from '../src/render/hero.js';
import { createStage } from '../src/render/scene.js';
import { createDecor } from '../src/render/decor/index.js';
import { createCameraRig } from '../src/render/camera.js';
import { createFx } from '../src/render/fx.js';
import { shared } from '../src/render/materials.js';
import inter from '../assets/fonts/inter-latin.woff2';

const st = document.createElement('style');
st.textContent = `@font-face{font-family:Inter;src:url(${inter});font-weight:100 900}#ui{position:fixed;inset:0;overflow:hidden}.case{position:absolute;overflow:hidden}
.case>em{position:absolute;left:7px;top:5px;font:700 13px Inter;color:#fff;text-shadow:0 1px 3px #000,0 0 2px #000;z-index:2}`;
document.head.append(st);
export const pret = Promise.all([document.fonts.load('800 30px Inter'), chargeHumains(), chargeBetes()]);
export const DT = 1 / 60;

const TENUES = { soldat: ['mailles', 'epee'], rodeur: ['affut', 'arc'], mage: ['encre', 'baton'] }, CORPS = { soldat: { barbe: 'courte' }, rodeur: { genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }, mage: { genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' } };
const tenue = (nom, famille) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && o.emplacement !== 'tete' && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 10, rarete: 'commun' }; return e; };

const Q = window.__quality || 'belle';
let stage = null; const decors = {};
const lieux = {};
/** Le coin le plus dégagé d'une zone : rien à moins de quelques mètres du personnage ni de ce qui lui fait face. */
function degage(map) {
  let mieux = null, note = -9;
  const obstacles = [...map.trees, ...map.rocks, ...map.stumps, ...map.props, { x: map.zone.veilleuse.x, z: map.zone.veilleuse.z, r: 6 }];
  for (let i = 0; i < 1400; i++) {
    const a = i * 2.39996, d = (map.radius - 16) * Math.sqrt((i + 0.5) / 1400), x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!map.ouvert(x, z) || map.estRefuge(x, z) || map.profondeur(x, z) > 0) continue;
    for (const yaw of [0, 1.05, 2.09, 3.14, 4.19, 5.24]) {
      let libre = 9; const sx = Math.sin(yaw), sz = Math.cos(yaw);
      for (const o of obstacles) for (const [u, k] of [[-5, 0.8], [0, 1], [4, 1], [8, 1], [11, 0.8]]) libre = Math.min(libre, (Math.hypot(o.x - x - sx * u, o.z - z - sz * u) - (o.r || 0.5)) / k);
      for (const u of [3, 6, 9]) { libre -= 1.4 * Math.abs(map.height(x + sx * u, z + sz * u) - map.height(x, z)); if (map.profondeur(x + sx * u, z + sz * u) > 0) libre -= 3; }
      if (libre > note) { note = libre; mieux = { x, z, yaw }; }
    }
  }
  return mieux;
}
/** Ouvre une partie dans une zone, au milieu d'une clairière dégagée. w, h : la taille de la case en pixels ; grand : 2 = chiffres deux fois plus petits (petites cases). */
export function ouvre({ zone = 'foret', classe = 'soldat', spe = null, niveau = 10, w = innerWidth, h = innerHeight, lieu = null, graine = 5, grand = 1, avance = 0 }) {
  const state = createGame({ seed: graine, zone, classe, spe, niveau, ouvert: true }), map = state.map, H = state.hero;
  stage ||= createStage(document.getElementById('c'), { quality: Q, theme: zone, renderer: { preserveDrawingBuffer: true } });
  stage.setTheme?.(zone);
  for (const k in decors) stage.scene.remove(decors[k].group);
  const decor = (decors[zone] ||= createDecor(map, { quality: Q, theme: zone, stage }));
  stage.scene.add(decor.group);
  const place = lieu || (lieux[zone] ||= degage(map));
  state.mobs.length = 0; state.pnj = []; state.coffres = [];
  Object.assign(H, { x: place.x, z: place.z, yaw: place.yaw ?? 0, vx: 0, vz: 0 }); H.x += Math.sin(H.yaw) * avance; H.z += Math.cos(H.yaw) * avance; H.hp = H.maxHp = H.maxHp * 20;     // increvable : on regarde
  const hero = createHero({ perso: CORPS[classe], equipement: tenue(...TENUES[classe]) }); stage.scene.add(hero.group);
  const camera = stage.camera; camera.aspect = w / h; camera.fov = w >= h ? 48 : 62; camera.updateProjectionMatrix();
  const rig = createCameraRig(camera, map, { reduced: true });
  const overlay = document.createElement('div'); overlay.style.cssText = `position:absolute;left:0;top:0;width:${w * grand}px;height:${h * grand}px;visibility:hidden`; document.getElementById('ui').append(overlay);
  const fx = createFx(stage.scene, { map, quality: Q, overlay }), betes = new Map(), refs = { hero }, fixes = new Map();
  rig.snap(state);
  const M = {
    state, stage, fx, rig, hero, decor, map, h: H, taille: [w, h], cam: camera, input: { avance: 0, cote: 0, tourne: 0 }, suite: null, log: [], fxMs: 0, fxN: 0, joue: null,
    /** Pose un monstre à d mètres devant, c mètres sur le côté. fixe : il ne bouge ni n'attaque. */
    monstre(espece, d, c = 0, { fixe = false, pv = 20, rang = null, attend = true, ...plus } = {}) {
      const s = Math.sin(H.yaw), k = Math.cos(H.yaw), x = H.x + s * d + k * c, z = H.z + k * d - s * c, m = poseMob(state, espece, x, z, { niveau, camp: 0, ...(rang ? { rang } : {}) });
      Object.assign(m, { mode: 'chase', yaw: Math.atan2(H.x - x, H.z - z), homeX: x, homeZ: z, souffle: 99 }, plus); m.maxHp *= pv; m.hp = m.maxHp * 0.8;
      if (attend || fixe) { m.biteCd = 1e9; m.repos = 1e9; }
      if (fixe) fixes.set(m, { x, z, yaw: m.yaw });
      return m;
    },
    fais(ev) { for (const e of ev) { M.log.push(e.type); if (e.type === 'dialogue') continue; hero.onEvent(e, state); const b = betes.get(e.id ?? e.target ?? e.targetId); b?.onEvent?.(e); fx.onEvent(e, state, refs); } },
    pas(dt = DT) {
      const ev = update(state, M.joue ? M.joue(state) : M.input, dt);
      for (const [m, p] of fixes) if (m.mode !== 'dead') { m.x = p.x; m.z = p.z; m.speed = 0; if (!m.technique) m.yaw = p.yaw; }
      for (const m of state.mobs) if (estBete(m.espece) && !betes.has(m.id)) { const b = createBete(m); betes.set(m.id, b); stage.scene.add(b.group); }
      M.fais(ev); M.suite?.(ev);
      hero.update(dt, state); hero.group.visible = !(H.bond && H.bond.genre === 'saut_brume');
      for (const [id, b] of betes) { const m = getWolf(state, id); b.group.visible = !!m; if (m) b.update(dt, m, state); }
      rig.update(dt, state); decor.update(dt, H.x, H.z, camera); shared.uTime.value = state.time; camera.updateMatrixWorld();
      const t = performance.now(); fx.update(dt, state, refs, camera); M.fxMs += performance.now() - t; M.fxN++;
      return ev;
    },
    avance(s, dt = DT) { for (let i = Math.round(s / dt); i > 0; i--) M.pas(dt); return M; },
    /** Avance jusqu'à un événement (type, ou une fonction), puis encore un peu. */
    jusqua(quoi, encore = 0, max = 14) { for (let t = 0; t < max; t += DT) { const ev = M.pas(); if (ev.some(typeof quoi === 'string' ? (e) => e.type === quoi : quoi)) return M.avance(encore); } throw new Error(`${quoi} n’arrive pas`); },
    vise(m) { selectTarget(state, m.id); return M; },
    sort(id) { H.cds[id] = 0; const r = castSpell(state, id); if (!r.ok) throw new Error(`${id} : ${r.reason || r.code}`); return M; },
    /** Force une technique du monstre, tout de suite. */
    technique(m, id) { m.entree = { ...m.fiche.techniques?.[id], ...(m.fiche.liste.find((t) => t.id === id)) }; m.repos = 1e9; m.recup = 0; return M; },
    appels() { let n = 0; for (const o of stage.scene.children) if (o.isMesh && o.visible && /^fx-|bolas/.test(o.name) || [fx.debug.trail, fx.debug.ring, fx.debug.ground, fx.debug.wind, fx.debug.dome, fx.debug.blobs].some((d) => d.mesh === o && o.visible)) n++; return n; },
    /**
     * Place l'œil à la main : tourné de `ang` par rapport au dos du personnage, à `dist` mètres, `haut` radians au-dessus,
     * et regardant à `vers` mètres devant lui.
     */
    oeil({ ang = 0.6, dist = 8, haut = 0.38, vers = 2.5, y = 0.9, champ = 42 } = {}) {
      const s = Math.sin(H.yaw), k = Math.cos(H.yaw), x = H.x + s * vers, z = H.z + k * vers, py = map.height(H.x, H.z) + y, a = H.yaw + Math.PI + ang;
      camera.fov = champ; camera.updateProjectionMatrix(); camera.position.set(x + Math.sin(a) * Math.cos(haut) * dist, py + Math.sin(haut) * dist, z + Math.cos(a) * Math.cos(haut) * dist);
      camera.position.y = Math.max(camera.position.y, map.height(camera.position.x, camera.position.z) + 0.6); camera.lookAt(x, py, z); camera.updateMatrixWorld();
      fx.update(1e-4, state, refs, camera); decor.update(1e-4, H.x, H.z, camera);
      return M;
    },
    /** Dessine dans une case de la planche, avec une copie figée des chiffres et des barres. */
    dessine(x = 0, y = 0, label = '') {
      const r = stage.renderer, c = getWolf(state, H.targetId ?? -1), py = map.height(H.x, H.z);
      shared.uHero.value.set(H.x, py + 1, H.z); if (c) shared.uCible.value.set(c.x, map.height(c.x, c.z) + 1, c.z, 1); else shared.uCible.value.set(H.x, py + 1, H.z, 0);
      stage.follow(H.x, py, H.z);
      r.setScissorTest(true); r.setViewport(x, innerHeight - y - h, w, h); r.setScissor(x, innerHeight - y - h, w, h);
      stage.render();
      const box = document.createElement('div'); box.className = 'case'; box.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
      const copie = overlay.cloneNode(true); copie.style.visibility = 'visible'; copie.style.transformOrigin = '0 0'; copie.style.transform = `scale(${1 / grand})`;
      box.append(copie); if (label) { const e = document.createElement('em'); e.textContent = label; box.append(e); }
      document.getElementById('ui').append(box);
      return M;
    },
    ferme() { fx.dispose(); overlay.remove(); stage.scene.remove(hero.group); hero.dispose(); for (const b of betes.values()) { stage.scene.remove(b.group); b.dispose?.(); } },
  };
  return M;
}
/** Efface la planche. */
export function neuve() {
  document.querySelectorAll('.case').forEach((e) => e.remove());
  if (!stage) return;
  const r = stage.renderer; r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight); r.setClearColor(0x15181c); r.clear();
}
