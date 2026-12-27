// Tout ce qui vit à l'écran, sauf le héros : les bêtes, les ennemis humains, les gens des refuges.
// Une vue par monstre de state.mobs et par personnage de state.pnj. Les plus proches bougent à chaque image,
// les autres une image sur deux ou trois ; au loin, plus de contour ni d'ombre ; dans la brume, plus rien.
// L'histoire ajoute et retire des monstres, déplace des gens : l'image suit toute seule. Rien n'apparaît ni ne disparaît d'un coup sous nos yeux.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { BESTIAIRE, ZONES, getTarget, vrai } from '../core/index.js';
import { createBete, estBete, prepareBetes } from '../render/betes/index.js';
import { gabarit } from '../render/betes/especes.js';
import { autreDehors, createEnnemi, createHabitant } from '../render/figurant.js';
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
  apied: 10,             // quelqu'un qui change de place à moins de ça y va en marchant
};
const _v = new Vector3();
const VIENT = 0.9, PART = 0.7;       // secondes pour apparaître, pour s'effacer (les gens)
const CHEZ_EUX = 22;                 // plus loin du refuge que ça (m), on n'est pas au camp : voir createHabitant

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
/** Le sol sous les pieds des gens : la carte, et le plancher des cages, fermées ou ouvertes (qui y est enfermé n'a pas les pieds dans les planches). Celles de l'histoire vont et viennent : on les relit quand la carte change. */
export function solDesGens(map) {
  const sol = Object.create(map); let cages = [], version = NaN;
  sol.height = (x, z) => {
    if (map.version !== version) { version = map.version; cages = [...map.props, ...(map.constructions || [])].filter((p) => p.type === 'cage' || p.type === 'cage_ouverte'); }
    let y = map.height(x, z); for (const { x: cx, z: cz, s = 1 } of cages) y += 0.14 * s * (1 - doux(0.6 * s, 0.85 * s, Math.hypot(x - cx, z - cz))); return y;
  };
  return sol;
}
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

/** Un corps qu'on ne voit pas ne bouge pas ses os : three.js, lui, les recalcule tous à chaque image. Une fois suffit, pour savoir où il est ; il se remet à jour dès qu'on le revoit. */
function sommeille(group) {
  const met = group.updateMatrixWorld; let place = false;
  group.updateMatrixWorld = function (force) { if (this.visible || !place) { place = true; met.call(this, force); } };
}

/** @param {object} [heros] ce que rend createHero() : quand il cache celui qu'il combat, on voit sa cible à travers lui (silhouette.js) */
export function createVivants(scene, heros = null) {
  const silhouettes = heros && createSilhouettes(heros.group), lueur = { k: 0, vue: null };
  const vues = new Map(), rang = [];          // rang : les mêmes vues, de la plus proche à la plus loin
  const gens = new Map(), partants = [];      // partants : ceux qui finissent de s'effacer
  const reserve = new Map();                  // des gens tout habillés, hors de la scène, qui attendent d'arriver : clé (voir cleGens) → { f, voile }
  const temoins = [];                         // une vue cachée de chaque espèce qui peut naître ici plus tard (voir prepare)
  let sol = null, solDe = null;               // voir solDesGens
  let connus = -1, aVenir = false;            // connus : le numéro du prochain monstre, la dernière fois qu'on a regardé ; aVenir : il reste des gens à habiller
  const champ = new Frustum(), vp = new Matrix4(), boule = new Sphere(new Vector3(), 1);
  let image = 0;

  function ajoute(mob) {
    const vue = creeVue(mob);
    vue.voile = voilable(vue.group);
    vue.silhouette = silhouettes?.pour(vue.group) || null;
    vue.group.visible = false; sommeille(vue.group);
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
  /**
   * Une vue pour chaque monstre présent, aucune pour les autres. doucement : en plein jeu, une seule vue neuve par image (les monstres
   * de l'histoire naissent loin d'ici) ; le compte n'y est donc qu'au bout de quelques images.
   */
  function synchronise(state, doucement = false) {
    let neuves = 0;
    connus = state.prochainMob;
    if (vues.size) for (const v of rang.slice()) if (!state.mobs.includes(v.mob)) retire(v.id);
    for (const m of state.mobs) {
      if (vues.has(m.id)) continue;
      if (doucement && neuves++) { connus = -1; return; }
      ajoute(m);
    }
  }

  // ───────── Les gens ─────────
  /** Qui, et comment : la même personne n'a pas les mêmes gestes chez elle et loin du camp (voir createHabitant). */
  const auLoin = (state, p) => { const r = ZONES[state.zone].refuge; return Math.hypot(p.x - r.x, p.z - r.z) > CHEZ_EUX; }, cleGens = (id, dehors) => (dehors && autreDehors(id) ? `${id} dehors` : id);
  function habille1(id, dehors) { const f = createHabitant(id, dehors); f.group.visible = false; sommeille(f.group); return { f, voile: voilable(f.group), cle: cleGens(id, dehors) }; }
  /** Il est parti : il se range, et resservira s'il revient. L'habiller de nouveau coûterait une image trop longue. */
  function congedie(g) { g.f.group.removeFromParent(); g.f.group.visible = false; if (reserve.has(g.cle)) g.f.dispose(); else reserve.set(g.cle, g); }
  /** Les gens de la zone. Celui qui n'a pas bougé reste le même ; tout près, il y va à pied ; plus loin, il s'efface ici et apparaît là-bas. doucement : en plein jeu. */
  function synchroniseGens(state, doucement = false) {
    aVenir = false;
    for (const g of [...gens.values()]) {
      const p = state.pnj.find((q) => q.id === g.id);
      if (p && p.x === g.bx && p.z === g.bz) { g.pnj = p; continue; }
      if (p && doucement && !g.f.assis && Math.hypot(p.x - g.x, p.z - g.z) < VUE.apied) { Object.assign(g, { pnj: p, bx: p.x, bz: p.z }); g.f.va(p.x, p.z, p.repos); continue; }
      gens.delete(g.id);
      if (doucement && g.f.group.visible) { g.f.parle = false; partants.push(g); } else congedie(g);
    }
    if (solDe !== state.map) { solDe = state.map; sol = solDesGens(solDe); }
    let neufs = 0;
    for (const p of state.pnj) {
      if (gens.has(p.id)) continue;
      const dehors = auLoin(state, p), cle = cleGens(p.id, dehors);
      if (partants.some((g) => g.cle === cle)) { aVenir = true; continue; }      // le même corps finit de s'effacer là-bas : il arrive juste après
      if (doucement && neufs++) { aVenir = true; return; }          // une seule personne à habiller par image
      const pret = reserve.get(cle) || habille1(p.id, dehors), { f, voile } = pret;
      reserve.delete(cle); f.place(p.x, p.z, p.repos, sol); f.efface(doucement ? 1 : 0); voile.k = 0;
      scene.add(f.group);
      gens.set(p.id, { id: p.id, cle, pnj: p, x: p.x, z: p.z, bx: p.x, bz: p.z, f, d: 0, ombre: null, contour: null, voile, la: doucement ? 0 : 1, haut: 1.8, large: 0.4 });
    }
  }
  /** Quelqu'un vient ou s'en va : but, 1 ou 0. Rend false quand il a fini de partir. */
  function fond(g, dt, but) {
    g.la = Math.min(1, Math.max(0, g.la + (but ? dt / VIENT : -dt / PART)));
    g.f.efface(1 - g.la);
    if (g.la === 1) g.contour = null;                              // le fondu a remis le contour : habille() en redécide
    g.f.corps.mesh.castShadow = !!g.ombre && g.la > 0.5;
    return g.la > 0;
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

  /** Une personne, une image : elle marche si elle change de place, et n'est animée que si on la voit. */
  function quelquun(g, dt, state, h, yh, oeil) {
    const { f } = g;
    if (f.marche) { f.avance(dt); g.x = f.x; g.z = f.z; }
    g.d = Math.hypot(g.x - h.x, g.z - h.z);
    const y = state.map.height(g.x, g.z);
    f.group.visible = g.d < VUE.gens && dansLeChamp(g.x, y + 1, g.z, 2);
    if (g.la < 1 && gens.get(g.id) === g) fond(g, f.group.visible ? dt : 9, 1);
    if (!f.group.visible) return;
    if (f.parle) g.voile.k = 0; else devoile(g, g.x, y, g.z, h, yh, oeil, dt);
    habille(g, f);
    f.update(dt, state);
  }

  return {
    vues, gens, reserve,
    /** Quelqu'un est-il en train de changer de place ? */
    get enMarche() { for (const g of gens.values()) if (g.f.marche) return true; return false; },
    /** La vue d'un monstre par son numéro (effets, événements), ou null. */
    vue: (id) => vues.get(id)?.v || null,
    /** À qui le joueur parle (identifiant), ou null : il le regarde et hoche la tête. Rend cette personne. */
    parleA(id) { for (const g of gens.values()) g.f.parle = false; const g = id ? gens.get(id) : null; if (g) g.f.parle = true; return g || null; },
    /** À quelle hauteur au-dessus de ses pieds est son visage (m) : assis, penché sur sa canne ou debout, comme on le voit. */
    visage(g, map) { const y = g.f.corps.os.Head.getWorldPosition(_v).y + 0.1 - map.height(g.x, g.z); return y > 0.5 && y < 2.4 ? y : g.f.assis ? 1.15 : 1.58; },
    synchronise, synchroniseGens,
    /**
     * Derrière le rideau, tout ce que cette zone pourra montrer : les espèces de ses meutes (l'histoire en amène plus tard) et leurs renforts.
     * De chacune, un témoin reste là, caché, jusqu'à ce qu'on parte : la carte graphique garde ainsi sa forme, ses images et ses programmes.
     * Et ceux que l'histoire fera venir : habiller quelqu'un en plein jeu se voit, l'image s'arrête un instant.
     */
    prepare(state) {
      const especes = new Set(), l = [...ZONES[state.zone].meutes, ...state.mobs].map((m) => m.espece);
      for (const e of l) if (!especes.has(e)) { especes.add(e); for (const t of Object.values(BESTIAIRE[e].techniques || {})) if (t.appelle) l.push(t.appelle.espece); }
      prepareBetes([...especes]);
      for (const espece of especes) for (const coat of espece === 'loup' ? [0, 1, 2] : [0]) {
        const t = creeVue({ id: 0, espece, coat, size: 1, x: 0, z: 0 });
        t.group.visible = false; sommeille(t.group); scene.add(t.group); temoins.push(t);
      }
      for (const p of ZONES[state.zone].pnj) {
        const poste = p.jusqua?.startsWith?.('poste:');                 // une recrue va et vient entre le camp et son relais
        if (p.jusqua && !poste && vrai(state, p.jusqua)) continue;      // il a quitté cet endroit pour de bon
        for (const dehors of poste ? [false, true] : [auLoin(state, p)]) { const cle = cleGens(p.id, dehors); if (!reserve.has(cle)) reserve.set(cle, habille1(p.id, dehors)); }
      }
    },
    onEvent(e, state) {
      if (e.type === 'mob_apparait' || e.type === 'mob_part') synchronise(state);
      else if (e.type === 'pnj_change') aVenir = true;                 // à l'image suivante, un par un
      for (let i = 0; i < rang.length; i++) if (rang[i].d < VUE.loin) rang[i].v.onEvent(e);
    },
    /** Une fois par image, après les règles. Rend true si un ennemi vivant est tout près et à l'écran. */
    update(dt, state, camera) {
      const h = state.hero, map = state.map, yh = map.height(h.x, h.z), oeil = camera.position;
      const contours = Math.hypot(oeil.x - h.x, oeil.y - yh - 1, oeil.z - h.z) > VUE.haut ? VUE.contoursHaut : VUE.contours;
      let pres = false;
      image++;
      if (connus !== state.prochainMob || vues.size !== state.mobs.length) synchronise(state, true);
      if (aVenir) synchroniseGens(state, true);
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
      for (const g of gens.values()) quelquun(g, dt, state, h, yh, oeil);
      for (let i = partants.length - 1; i >= 0; i--) {
        const g = partants[i]; quelquun(g, dt, state, h, yh, oeil);
        if (!fond(g, dt, 0)) { partants.splice(i, 1); congedie(g); }
      }
      return pres;
    },
    /** Tout retirer (changement de zone, autre partie). */
    vide() {
      for (const id of [...vues.keys()]) retire(id);
      for (const g of [...gens.values(), ...partants, ...reserve.values()]) { g.f.group.removeFromParent(); g.f.dispose(); }
      for (const t of temoins) { t.group.removeFromParent(); t.v.dispose(); }
      gens.clear(); reserve.clear(); partants.length = temoins.length = 0; connus = -1; aVenir = false;
    },
  };
}
