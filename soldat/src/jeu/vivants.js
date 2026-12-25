// Tout ce qui vit à l'écran, sauf le héros : les bêtes, les ennemis humains, les gens des refuges.
// Une vue par monstre de state.mobs et par personnage de state.pnj. Les plus proches bougent à chaque image,
// les autres une image sur deux ou trois ; au loin, plus de contour ni d'ombre ; dans la brume, plus rien.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { BESTIAIRE, getTarget } from '../core/index.js';
import { createBete, estBete, prepareBetes } from '../render/betes/index.js';
import { gabarit } from '../render/betes/especes.js';
import { createEnnemi, createHabitant } from '../render/figurant.js';
import { createSilhouettes } from '../render/silhouette.js';

/** Distances en mètres. */
export const VUE = {
  loin: 45,              // perdu dans la brume : ni dessiné, ni animé
  gens: 34,              // les gens des refuges, plus petits détails
  contour: 21, ombre: 16,
  contours: 7, ombres: 6, // et seulement pour les premiers visibles : dans une mêlée de douze, on ne voit pas la différence
  haut: 10, contoursHaut: 5,   // l'œil à plus de 10 m du héros (vues hautes) : tout est plus petit, moins de contours suffisent
  detail: 10,            // tant de monstres au plus sont animés à chaque image
  moyen: 26,             // au-delà, une image sur trois
};

/** Une vue de monstre : bête ou humain, même mode d'emploi. */
function creeVue(mob) {
  const v = estBete(mob.espece) ? createBete(mob) : createEnnemi(mob), g = gabarit(mob.espece), k = mob.size || 1;
  return { id: mob.id, mob, v, group: v.group, d: 0, retard: 0, ombre: null, contour: null, haut: v.hauteur || g.hauteur * k, large: v.rayon || g.rayon * k };
}
/** Ombre et contour : seulement quand ils changent. n : combien d'autres, plus proches, sont déjà à l'écran (celui qui l'a le garde un rang de plus). */
function habille(vue, v, n = 0, contours = VUE.contours) {
  const ombre = vue.d < VUE.ombre && n < VUE.ombres + (vue.ombre ? 1 : 0), contour = vue.d < VUE.contour && n < contours + (vue.contour ? 1 : 0);
  if (vue.ombre !== ombre) { vue.ombre = ombre; if (v.setOmbre) v.setOmbre(ombre); else v.corps.mesh.castShadow = ombre; }
  if (vue.contour !== contour) { vue.contour = contour; if (v.setContour) v.setContour(contour); else v.corps.contour.visible = contour; }
}

const VOILE = 0.62;                  // ce qu'on enlève d'un géant qui se met entre la caméra et nous
const doux = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Chaque matière d'un personnage a sa propre disparition (la mort) : on y ajoute la nôtre, sans la toucher. → { k } à régler. */
function voilable(group) {
  const voile = { k: 0 }, vues = new Set();
  group.traverse((o) => {
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const u = m?.userData?.dissolve;
      if (!u || vues.has(u)) continue;
      vues.add(u);
      let sien = u.value;
      Object.defineProperty(u, 'value', { get: () => (sien > voile.k ? sien : voile.k), set: (v) => { sien = v; } });
    }
  });
  return voile;
}

/** @param {object} [heros] ce que rend createHero() : quand il cache celui qu'il combat, on voit sa cible à travers lui (silhouette.js) */
export function createVivants(scene, heros = null) {
  const silhouettes = heros && createSilhouettes(heros.group), lueur = { k: 0, vue: null };
  const vues = new Map(), rang = [];          // rang : les mêmes vues, de la plus proche à la plus loin
  const gens = new Map();
  const champ = new Frustum(), vp = new Matrix4(), boule = new Sphere(new Vector3(), 1);
  let image = 0;

  function ajoute(mob) {
    const vue = creeVue(mob);
    vue.voile = voilable(vue.group);
    vue.silhouette = silhouettes?.pour(vue.group) || null;
    vue.group.visible = false;
    scene.add(vue.group);
    vues.set(mob.id, vue); rang.push(vue);
    return vue;
  }
  function retire(id) {
    const vue = vues.get(id);
    if (!vue) return;
    vues.delete(id); rang.splice(rang.indexOf(vue), 1);
    vue.group.removeFromParent();
    vue.v.dispose();
  }
  /** Une vue pour chaque monstre présent, aucune pour les autres. */
  function synchronise(state) {
    for (const m of state.mobs) { const v = vues.get(m.id); if (v && v.mob !== m) retire(m.id); if (!vues.has(m.id)) ajoute(m); }
    if (vues.size > state.mobs.length) for (const v of [...vues.values()]) if (!state.mobs.includes(v.mob)) retire(v.id);
  }
  /** Les gens de la zone. Celui qui n'a pas bougé reste le même. */
  function synchroniseGens(state) {
    for (const [id, g] of gens) {
      const p = state.pnj.find((q) => q.id === id && q.x === g.x && q.z === g.z);
      if (p) g.pnj = p; else { g.f.group.removeFromParent(); g.f.dispose(); gens.delete(id); }
    }
    for (const p of state.pnj) {
      if (gens.has(p.id)) continue;
      const f = createHabitant(p.id).place(p.x, p.z, p.repos, state.map);
      f.group.visible = false;
      scene.add(f.group);
      gens.set(p.id, { id: p.id, pnj: p, x: p.x, z: p.z, f, d: 0, retard: 0, ombre: null, contour: null, voile: voilable(f.group), haut: 1.8, large: 0.4 });
    }
  }

  /** Ce corps est-il entre l'œil et le héros ? Alors il se voile, en douceur. */
  function devoile(v, x, y, z, h, yh, oeil, dt) {
    const dx = h.x - oeil.x, dz = h.z - oeil.z, l = Math.hypot(dx, dz) || 1, a = ((x - oeil.x) * dx + (z - oeil.z) * dz) / l;      // a : à combien de mètres devant l'œil
    const cache = a > 0 && a < l - 0.7 && Math.abs((x - oeil.x) * dz - (z - oeil.z) * dx) / l < v.large + 0.35
      && oeil.y + ((yh + 0.7 - oeil.y) * a) / l < y + v.haut + 0.15;
    const but = cache ? VOILE : 0, k = v.voile.k;
    if (k !== but) v.voile.k = Math.abs(but - k) < 0.01 ? but : k + (but - k) * Math.min(1, dt * 9);
  }

  /** À quel point le héros cache le buste de sa cible, vu d'ici (0 à 1). */
  function masque(h, yh, cible, map, oeil) {
    if (!cible || cible.mode === 'dead' || !h.alive) return 0;
    const dx = cible.x - oeil.x, dz = cible.z - oeil.z, l = Math.hypot(dx, dz) || 1, a = ((h.x - oeil.x) * dx + (h.z - oeil.z) * dz) / l;      // a : à combien de mètres il est devant l'œil
    if (a <= 0 || a > l - 0.3 || l - a > 12) return 0;
    const v = vues.get(cible.id), but = map.height(cible.x, cible.z) + (cible.haut || 0) + (v ? v.haut : 1) * 0.6, y = oeil.y + ((but - oeil.y) * a) / l - yh;
    return (1 - doux(0.4, 0.85, Math.abs((h.x - oeil.x) * dz - (h.z - oeil.z) * dx) / l)) * (1 - doux(1.5, 2, y));
  }

  function dansLeChamp(x, y, z, r) {
    boule.center.set(x, y, z); boule.radius = r;
    return champ.intersectsSphere(boule);
  }

  return {
    vues, gens,
    /** La vue d'un monstre par son numéro (effets, événements), ou null. */
    vue: (id) => vues.get(id)?.v || null,
    /** À qui le joueur parle (identifiant), ou null : il le regarde et hoche la tête. Rend cette personne. */
    parleA(id) { for (const g of gens.values()) g.f.parle = false; const g = id ? gens.get(id) : null; if (g) g.f.parle = true; return g || null; },
    synchronise, synchroniseGens,
    /** Ce qui sert à toutes les bêtes d'une zone, préparé derrière le rideau. */
    prepare(state) {
      const especes = new Set();
      for (const m of state.mobs) { especes.add(m.espece); for (const t of Object.values(BESTIAIRE[m.espece].techniques || {})) if (t.appelle) especes.add(t.appelle.espece); }
      prepareBetes([...especes]);
    },
    onEvent(e, state) {
      if (e.type === 'mob_apparait' || e.type === 'mob_part') synchronise(state);
      else if (e.type === 'pnj_change') synchroniseGens(state);
      for (let i = 0; i < rang.length; i++) if (rang[i].d < VUE.loin) rang[i].v.onEvent(e);
    },
    /** Une fois par image, après les règles. Rend true si un ennemi vivant est tout près et à l'écran. */
    update(dt, state, camera) {
      const h = state.hero, map = state.map, yh = map.height(h.x, h.z), oeil = camera.position;
      const contours = Math.hypot(oeil.x - h.x, oeil.y - yh - 1, oeil.z - h.z) > VUE.haut ? VUE.contoursHaut : VUE.contours;
      let pres = false;
      image++;
      champ.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (let i = 0; i < rang.length; i++) { const v = rang[i]; v.d = Math.hypot(v.mob.x - h.x, v.mob.z - h.z); }
      for (let i = 1; i < rang.length; i++) {            // presque déjà trié : quelques échanges suffisent
        const v = rang[i]; let k = i - 1;
        while (k >= 0 && rang[k].d > v.d) { rang[k + 1] = rang[k]; k--; }
        rang[k + 1] = v;
      }
      let vus = 0;
      for (let i = 0; i < rang.length; i++) {
        const v = rang[i], m = v.mob;
        v.retard += dt;
        if (v.d > VUE.loin) { v.group.visible = false; v.retard = 0; continue; }
        const r = Math.max(v.haut, v.large * 2), vu = dansLeChamp(m.x, map.height(m.x, m.z) + (m.haut || 0) + v.haut * 0.5, m.z, r + 0.6);
        v.group.visible = vu;
        if (vu && v.d < 20 && m.mode !== 'dead') pres = true;
        if (vu) devoile(v, m.x, map.height(m.x, m.z) + (m.haut || 0), m.z, h, yh, camera.position, dt);
        habille(v, v.v, m.id === h.targetId ? 0 : vus, contours);
        const chaque = vu ? (vus++ < VUE.detail || m.id === h.targetId ? 1 : v.d < VUE.moyen ? 2 : 3) : 3;
        if (chaque > 1 && (image + m.id) % chaque) continue;
        v.v.update(Math.min(0.1, v.retard), m, state);
        v.retard = 0;
      }
      if (silhouettes) {
        const t = getTarget(state), v = (t && vues.get(t.id)) || null, but = v ? masque(h, yh, t, map, camera.position) : 0;
        if (lueur.vue !== v) { lueur.vue?.silhouette.montre(0); lueur.vue = v; lueur.k = 0; }
        if (lueur.k !== but) { lueur.k = Math.abs(but - lueur.k) < 0.01 ? but : lueur.k + (but - lueur.k) * Math.min(1, dt * 6); v?.silhouette.montre(lueur.k); }
      }
      for (const g of gens.values()) {
        g.d = Math.hypot(g.x - h.x, g.z - h.z);
        g.f.group.visible = g.d < VUE.gens && dansLeChamp(g.x, map.height(g.x, g.z) + 1, g.z, 2);
        if (!g.f.group.visible) continue;
        if (g.f.parle) g.voile.k = 0; else devoile(g, g.x, map.height(g.x, g.z), g.z, h, yh, camera.position, dt);
        habille(g, g.f);
        g.f.update(dt, state);
      }
      return pres;
    },
    /** Tout retirer (changement de zone, autre partie). */
    vide() {
      for (const id of [...vues.keys()]) retire(id);
      for (const g of gens.values()) { g.f.group.removeFromParent(); g.f.dispose(); }
      gens.clear();
    },
  };
}
