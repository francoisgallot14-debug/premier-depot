// Ce qu'on voit SUR les personnages : brûlé, empoisonné, gelé, immobilisé, étourdi, marqué, déséquilibré ;
// et ce que prépare le tien : la boule de feu qui grossit au bout du bâton, l'arc qui se tend, le Mur d'acier.
import { Matrix4 } from 'three';
import { FLAMME, BULLE, ETOILE, MARQUE, MOTE, ECLAT, TRAIT, SPARK, LINE, CROIX, DROP, ROT, VROT, ASP } from './particules.js';
import { AMI } from './marques.js';
import { VAGUE } from './colonnes.js';
import { VIE } from './kit.js';
import { C, corpsDe, sommetDe, largeurDe, hache, sin, cos, min, max, PI, TOUR, hypot, borne } from './commun.js';

const VISEE = -7;                  // le numéro de l'anneau du Perce-cœur
const LOIN = 32;                    // au-delà, on ne dessine pas les états (m)
/** Le pain, selon ce qu'il en reste (objets.js). */
const MICHES = ['', 'miche1', 'miche2', 'miche3', 'miche4'];
/** Ralentis qui viennent du froid : ils laissent du givre aux pattes. */
const FROIDS = new Set(['eclat_givre', 'tombeau_glace', 'onde_froide']);

export function creeEtats(K) {
  const { parts, objets, marques, rr } = K, { P, add, vel, sprite } = parts;
  // depuis quand chaque monstre porte chaque chose : pour que tout apparaisse d'un coup sec, pas en fondu
  const suivis = Array.from({ length: 40 }, () => ({ id: 0, vu: 0, glace: 0, gel: 0, marque: 0, seme: 0 }));
  const pain = new Matrix4(); let mangeT = 0, painN = 0;
  let image = 0, incT = 0, murA = 0, murFlash = 0, murT = 0;

  function suivi(id) {
    let libre = suivis[0];
    for (let i = 0; i < suivis.length; i++) { const s = suivis[i]; if (s.id === id) { s.vu = image; return s; } if (s.vu < libre.vu) libre = s; }
    libre.id = id; libre.vu = image; libre.glace = libre.gel = libre.marque = libre.seme = 0;
    return libre;
  }
  /** Il apparaît en dépassant un peu sa taille, puis se cale. */
  const pop = (t) => (t <= 0 ? 0 : 1 - Math.exp(-t * 16) * cos(t * 22));

  /** Les états d'un personnage. y : ses pieds ; H : sa hauteur ; L : sa largeur (1 : un loup, 0,8 : un humain). */
  function etats(c, id, y, H, L, haut, dt) {
    const e = c.effets, { x, z } = c, s = suivi(id);
    s.seme += dt;
    if (e.brule) {
      const fin = min(1, e.brule.t * 3), n = K.combien(L > 1.6 ? 8 : 6);
      for (let i = 0; i < n; i++) {
        const f = (K.t * (1.7 + 0.5 * hache(i, 2)) + hache(i, id)) % 1, a = i * TOUR / n + id, r = (0.26 + 0.24 * hache(i, 4)) * L, t = (0.11 + 0.08 * hache(i, 9)) * (0.75 + 0.4 * L) * fin;
        sprite(FLAMME, x + sin(a) * r, y + haut + H * (0.30 + 0.52 * hache(i, 5)) + f * 0.26, z + cos(a) * r, t * (0.6 + 0.6 * sin(f * PI)), C.feu, 1, f * 0.75, 0.2 * sin(K.t * 6 + i), 1.6, hache(i, 3) + f * 0.1);
      }
      if (s.seme > 0.2) { s.seme = 0; const o = add(MOTE, x + rr(-0.3, 0.3) * L, y + haut + H * 0.6, z + rr(-0.3, 0.3) * L, 0.05, 0.02, rr(0.5, 0.8), C.feuVif); vel(o, rr(-0.4, 0.4), rr(1.2, 2.2), rr(-0.4, 0.4), -0.5, 0.6); }
    }
    if (e.poison) for (let i = 0, n = K.combien(4); i < n; i++) {
      const f = (K.t * (0.75 + 0.3 * hache(i, 2)) + hache(i, id + 1)) % 1, a = i * TOUR / n + id * 2 + K.t * 0.5, r = (0.24 + 0.16 * hache(i, 4)) * L;
      sprite(BULLE, x + sin(a) * r, y + haut + H * (0.25 + 0.75 * f), z + cos(a) * r, (0.085 + 0.065 * hache(i, 6)) * (0.8 + 0.3 * L), C.poison, 0.95, f);
    }
    // la glace : tombeau (tout le corps), pieds pris, ou simple givre
    const glace = e.etourdi?.glace, froid = e.racine && FROIDS.has(e.racine.sort), givre = !froid && e.ralenti && FROIDS.has(e.ralenti.sort);
    s.glace = glace ? s.glace + dt : 0; s.gel = froid || givre ? s.gel + dt : 0;
    if (glace) {
      const k = pop(s.glace), craque = e.etourdi.t < 0.7 ? 0.05 * sin(K.t * 60) : 0, l = 1.55 * L * k;
      objets.pose('tombeau', x + craque, y - 0.06, z, c.yaw, craque, craque, l, (H * 1.12 + haut) * k, l, 1, max(0, 0.7 - s.glace * 3));
      if (s.seme > 0.35) { s.seme = 0; K.flocons(x, y + H * 0.6, z, 1, 0.7 * L); }
    } else if (froid || givre) {
      const t = (froid ? e.racine : e.ralenti).t, k = pop(s.gel) * min(1, t * 4), l = (froid ? 1.12 : 0.98) * L * k;
      objets.pose(froid ? 'gel' : 'givre', x, y - 0.03, z, id, 0, 0, l, (froid ? 1.05 : 0.95) * (0.5 + 0.5 * L) * k, l);
      if (s.seme > 0.45) { s.seme = 0; K.flocons(x, y + H * 0.3, z, 1, 0.6 * L); }
    }
    if (e.ralenti?.sort === 'fleche_plombee') { const k = min(1, e.ralenti.t * 5); objets.pose('boulet', x, y + 0.17 * L, z, c.yaw + 0.9, 0.06 * sin(K.t * 11) * min(1, (c.speed || 0) / 2), 0, L * k); }
    if (e.racine && !froid) {
      const k = min(1, e.racine.t * 5), q = e.racine.sort;
      if (q === 'piege') { const l = max(0.95, L * 1.02), v = 0.04 * sin(K.t * 31) * max(0, e.racine.t - 2.6); objets.pose('socle', x, y + 0.02, z, id, 0, 0, l * k); objets.pose('machoire', x, y + 0.10, z, id, -0.95 + v, 0, l * k, l * k, l * k); objets.pose('machoire', x, y + 0.10, z, id + PI, -0.95 + v, 0, l * k, l * k, l * k); }
      else if (q !== 'nasse') objets.pose('herbes', x, y - 0.04, z, id + 0.06 * sin(K.t * 5), 0.04 * sin(K.t * 7), 0, 1.15 * L * k, 1.15 * k, 1.15 * L * k);
    }
    // des étoiles autour de la tête : étourdi (vite, trois) ; déséquilibré (lentes, deux, avec un reflet : c'est le moment de frapper)
    const sonne = e.etourdi && !glace, penche = !sonne && c.desequilibre > 0;
    if (sonne || penche) {
      const n = sonne ? 3 : 2, r = 0.30 + 0.16 * L, t = sonne ? e.etourdi.t : c.desequilibre, k = min(1, t * 5);
      for (let i = 0; i < n; i++) { const a = K.t * (sonne ? 5.2 : 3.4) + i * TOUR / n; sprite(ETOILE, x + sin(a) * r, y + haut + H - 0.03 + 0.05 * sin(a * 2), z + cos(a) * r, (0.11 + 0.02 * L) * k, sonne ? C.or : C.creme, 1, 0, a); }
      if (penche && (K.t * 1.1) % 1 < 0.35) sprite(ECLAT, x, y + haut + H, z, 0.34 * k, C.or, 0.9, ((K.t * 1.1) % 1) / 0.35, 0.4);
    }
    s.marque = e.marque ? s.marque + dt : 0;
    if (e.marque) { const k = min(1, e.marque.t * 4), g = 1 + 1.4 * Math.exp(-s.marque * 9); sprite(MARQUE, x, y + haut + H + 0.70 + 0.04 * sin(K.t * 4), z, (0.21 + 0.03 * L) * g * k, C.rouge, 1, 0, s.marque * 1.2 * Math.exp(-s.marque) ); }
  }

  /** Ce que le personnage prépare : la boule de feu au bout du bâton, la flèche qui s'aligne sur la cible. */
  function incantation(dt, state) {
    const h = state.hero, q = h.incante;
    if (!q) { incT = 0; const v = marques.cherche(VISEE); if (v) marques.retire(v); return; }
    incT += dt;
    const f = K.foyer(state), { x, y, z } = f, k = borne(q.t / q.dur, 0, 1), w = K.monstre(state, q.targetId);
    if (q.id === 'boule_braise' || (q.id !== 'tir_appuye' && q.id !== 'perce_coeur')) {
      const r = 0.06 + 0.23 * k, bat = 1 + 0.06 * sin(K.t * 28);
      for (let i = 0; i < 3; i++) { const g = (K.t * 2.4 + i / 3) % 1; sprite(FLAMME, x + sin(i * 2.1 + K.t * 7) * r * 0.35, y + r * 0.35, z + cos(i * 2.1 + K.t * 7) * r * 0.35, r * 0.95 * bat, C.feu, 1, g * 0.4, (i - 1) * 0.55, 1.45, i * 0.3); }
      sprite(MOTE, x, y, z, r * 0.95 * bat, C.feuVif, 1, 0);
      while (incT > 0.045) {                       // des étincelles aspirées vers la boule
        incT -= 0.045;
        const a = rr(0, TOUR), up = rr(-0.8, 0.8), d = rr(0.55, 0.95), v = 1 / 0.26, sx = sin(a) * d, sz = cos(a) * d;
        const o = add(SPARK, x + sx, y + up * d, z + sz, 0.035, 0.02, 0.25, C.feuVif); vel(o, -sx * v, -up * d * v, -sz * v); P[o + VROT] = 0.5; P[o + ASP] = 2.4;
      }
      if (k > 0.9) sprite(ECLAT, x, y, z, 0.55, C.creme, 1, (k - 0.9) * 10, 0.3);
      return;
    }
    if (!w) return;
    // la visée : deux fils de lumière qui se referment sur la cible, puis l'éclat de la pointe quand c'est prêt
    const fort = q.id === 'perce_coeur', col = fort ? C.rouge : C.or, wy = K.pied(w.x, w.z) + corpsDe(w), dx = w.x - x, dy = wy - y, dz = w.z - z, L = hypot(dx, dz) || 1, ecart = (1 - k) ** 1.5 * 0.30, n = max(3, L * 1.3);
    for (let i = -1; i <= 1; i += 2) {
      const a = ecart * i, c = cos(a), s = sin(a), ex = dx * c + dz * s, ez = dz * c - dx * s;
      sprite(TRAIT, x + ex * 0.5, y + dy * 0.5, z + ez * 0.5, fort ? 0.030 : 0.022, col, 0.35 + 0.6 * k, (K.t * 2.2) % 1, 0, 2, n, ex * 0.5, dy * 0.5, ez * 0.5);
    }
    sprite(MOTE, x, y, z, 0.05 + 0.05 * k * (1 + 0.2 * sin(K.t * 30)), fort ? C.or : C.creme, 1, 0);
    if (k > 0.82) sprite(ECLAT, x, y, z, fort ? 0.75 : 0.55, C.creme, 1, (k - 0.82) / 0.18, k * 2);
    if (fort) {                                     // Perce-cœur : un anneau se resserre autour de la proie
      const r = (0.75 + 2.1 * (1 - k)) * largeurDe(w);
      const v = marques.cherche(VISEE) || marques.pose(AMI, w.x, w.z, r, C.rouge, VIE(0, 0.2, 0.95, 0.1, 0.3, VISEE, 0, 1));
      if (v) { v.x = w.x; v.z = w.z; v.p1 = r; v.u = k; }
    }
  }

  let tourne = 0;                                  // chacune part d'un autre côté que la précédente
  /** Une petite croix verte qui monte en se balançant. De loin elle est plus grande : elle se lit aussi vue du ciel. */
  function croix(h, y, r, monte) {
    const a = tourne += 2.4 + rr(-0.35, 0.35), g = borne(K.recul / 9, 0.5, 2.1), o = add(CROIX, h.x + sin(a) * r, y + rr(0.35, 0.8), h.z + cos(a) * r, 0.074 * g, 0.062 * g, rr(1.1, 1.5), C.soin);
    vel(o, sin(a) * 0.12, monte * rr(0.8, 1.15), cos(a) * 0.12, 0, 0.5); P[o + ROT] = 0;
  }
  /** Le repas : le pain dans la main, des miettes à chaque bouchée, et ce signe doux qu'il se soigne. */
  function repas(dt, h) {
    const hero = K.refs?.hero, k = hero?.pain ? hero.pain(pain) : 0, n = Math.ceil(k * 4);
    if (n) objets.tenu(MICHES[n], pain);
    if (n < painN && h.repas) {                    // une bouchée : quelques miettes, un rond doux au sol, deux croix de plus
      const E = pain.elements, y = K.pied(h.x, h.z);
      for (let i = 0; i < 4; i++) { const o = add(DROP, E[12], E[13] + 0.05, E[14], rr(0.008, 0.014), 0.008, 0.6, i % 2 ? C.croute : C.creme); vel(o, rr(-0.5, 0.5), rr(0, 0.7), rr(-0.5, 0.5), 7, 0.5); P[o + VROT] = 0; }
      K.rond(h.x, h.z, 1.05, C.soin, 0.7, 0.5); croix(h, y, 0.42, 0.9); croix(h, y, 0.34, 1.05);
    }
    painN = n;
    if (!h.repas) { mangeT = 0; return; }
    if (h.repas.t > 0.36 && h.repas.t - dt <= 0.36) K.dust(h.x - sin(h.yaw) * 0.1, K.pied(h.x, h.z), h.z - cos(h.yaw) * 0.1, 2, 0.6, 0.13);      // le genou touche terre
    mangeT += dt; const pas = K.eco ? 0.55 : 0.38;
    if (h.repas.t > 0.6) while (mangeT > pas) { mangeT -= pas; croix(h, K.pied(h.x, h.z), rr(0.26, 0.5), 0.8); } else mangeT = min(mangeT, pas);
  }

  /** Le Mur d'acier : des plaques qui tournent autour de lui. */
  function mur(dt, state) {
    const h = state.hero;
    murA = borne(murA + (h.mur ? dt * 5 : -dt * 4), 0, 1); murFlash = max(0, murFlash - dt * 4.5); murT += dt;
    if (murA <= 0) return;
    const n = 6, y = K.pied(h.x, h.z), k = h.mur ? 1 + 0.35 * sin(murA * PI) * (1 - murA) : murA, clig = h.mur && h.mur.t < 1.2 ? 0.75 + 0.25 * cos(h.mur.t * 22) : 1;
    for (let i = 0; i < n; i++) {
      const a = i * TOUR / n + murT * 0.75, r = 1.16 + 0.10 * murFlash + (1 - murA) * 0.6;
      objets.pose('plaque', h.x + sin(a) * r, y + 0.88 + 0.03 * sin(murT * 3 + i * 2), h.z + cos(a) * r, a, -0.10, 0, k * 0.95, k * 0.95, k * 0.95, clig * murA, murFlash * 0.85);
    }
  }

  return {
    onEvent(e, state) {
      const h = state.hero;
      switch (e.type) {
        case 'brise': {                             // la glace vole en éclats
          const w = K.monstre(state, e.targetId), H = w ? corpsDe(w) : 0.8, L = w ? largeurDe(w) : 1, y = K.pied(e.x, e.z);
          K.eclat(e.x, y + H, e.z, 1.25 * L, C.glace, 0.3); K.anneau(e.x, y + H, e.z, 1.15 * L, C.neige, 0.4); K.glacons(e.x, y + H, e.z, 14, 6.5, 0.26 * (0.7 + 0.3 * L)); K.glacons(e.x, y + H * 0.4, e.z, 7, 4, 0.2);
          K.volute(e.x, y + H * 0.5, e.z, 5, 0.6 * L, 0.55, C.neige, 0.8); K.onde(e.x, e.z, 2.6 * L, C.neige, 0.4);
          break;
        }
        case 'bond': {
          const y0 = K.sol(e.x0, e.z0), y1 = K.sol(e.x, e.z), dx = e.x - e.x0, dz = e.z - e.z0, L = hypot(dx, dz) || 1;
          if (e.genre === 'saut_brume') {           // il se défait en brume, un trait file, la brume se recompose
            K.colonnes.pose(VAGUE, e.x0, y0 - 0.1, e.z0, { ay: 1.9, r0: 0.35, e0: 1.1, vie: 0.45 }, C.lilas); K.colonnes.pose(VAGUE, e.x, y1 - 0.1, e.z, { ay: 1.9, r0: 1.3, e0: 0.45, vie: 0.42, retard: 0.08 }, C.lilas);
            K.volute(e.x0, y0 + 0.3, e.z0, 9, 0.55, 0.6, C.brume, 0.9, 1); K.volute(e.x, y1 + 0.3, e.z, 8, 0.6, 0.5, C.brume, 0.85, 1.2); K.rond(e.x, e.z, 1.7, C.lilas, 0.45); K.motes(e.x, y1, e.z, 9, C.lilas, 0.8, 2.4); K.anneau(e.x, y1 + 1, e.z, 0.95, C.neige, 0.32);
            for (let i = 0, n = K.combien(9); i < n; i++) { const u = (i + 0.5) / n, o = add(LINE, e.x0 + dx * u + rr(-0.3, 0.3), y0 + (y1 - y0) * u + rr(0.3, 1.6), e.z0 + dz * u + rr(-0.3, 0.3), 0.05, 0.02, rr(0.2, 0.4), C.brume, 0.85); vel(o, dx / L * 9, 0, dz / L * 9, 0, 3); P[o + VROT] = 3; P[o + ASP] = 9; }
          } else {                                  // la Dérobade : il s'arrache du sol
            K.dust(e.x0, y0, e.z0, 10, 3.6, 0.5); K.rond(e.x0, e.z0, 1.7, C.creme, 0.36); K.leaves(e.x0, e.z0, 5, 0.8, 2.6);
            for (let i = 0, n = K.combien(8); i < n; i++) { const o = add(LINE, e.x0 + dx * rr(0, 0.4) + rr(-0.6, 0.6), y0 + rr(0.3, 1.5), e.z0 + dz * rr(0, 0.4) + rr(-0.6, 0.6), 0.032, 0.016, rr(0.2, 0.34), C.creme, 0.6); vel(o, dx * 1.7, 0.4, dz * 1.7, 0, 2); P[o + VROT] = 3; P[o + ASP] = 8; }
          }
          break;
        }
        case 'bond_fin': if (e.genre !== 'saut_brume') { const y = K.sol(e.x, e.z); K.dust(e.x, y, e.z, 8, 3, 0.42); K.rond(e.x, e.z, 1.3, C.creme, 0.32, 0.8); } break;
        case 'mur_debut': { const y = K.sol(h.x, h.z); murT = 0; murFlash = 1; K.onde(h.x, h.z, 2.4, C.acier, 0.45); K.dust(h.x, y, h.z, 9, 2.8, 0.42); K.sparks(h.x, y + 0.9, h.z, 8, 5, 0.06, C.acier); break; }
        case 'mur_fin': K.motes(h.x, K.pied(h.x, h.z), h.z, 6, C.acier, 0.9); break;
        case 'hit':
          if (e.target === 'hero' && h.mur) { murFlash = 1; const w = e.fromId != null ? K.monstre(state, e.fromId) : null, a = w ? Math.atan2(w.x - h.x, w.z - h.z) : 0; K.sparks(h.x + sin(a) * 1.2, K.pied(h.x, h.z) + 1, h.z + cos(a) * 1.2, 7, 5, 0.06, C.acier, sin(a) * 0.6, cos(a) * 0.6); }
          break;
        case 'flammeche': { const f = K.foyer(state); K.eclat(f.x, f.y, f.z, 0.55, C.feuVif, 0.3); K.sparks(f.x, f.y, f.z, 6, 3, 0.05, C.feuVif); break; }
        case 'repas_fin': if (e.fini) { const y = K.pied(h.x, h.z); K.rond(h.x, h.z, 1.25, C.soin, 0.6, 0.6); for (let i = K.combien(4); i > 0; i--) croix(h, y, 0.5, 1.5); } break;
        case 'incante_fin': if (!e.ok) { const f = K.foyer(state); K.volute(f.x, f.y, f.z, 3, 0.1, 0.26, C.fumee, 0.6); } break;
        default:
      }
    },
    update(dt, state) {
      image++;
      const h = state.hero, l = state.mobs || state.wolves;
      for (let i = 0; i < l.length; i++) {
        const w = l[i];
        if (w.mode === 'dead' || !w.effets) continue;
        const e = w.effets;
        if (!(e.brule || e.poison || e.ralenti || e.racine || e.etourdi || e.marque || w.desequilibre > 0)) continue;
        if (Math.abs(w.x - h.x) > LOIN || Math.abs(w.z - h.z) > LOIN) continue;
        etats(w, w.id, K.pied(w.x, w.z), sommetDe(w) - (w.haut || 0), largeurDe(w), w.haut || 0, dt);
      }
      if (h.alive && h.effets) etats(h, -1, K.pied(h.x, h.z), 1.72, 0.85, 0, dt);
      if (h.flammeche && h.alive && !h.incante) { const f = K.foyer(state); sprite(FLAMME, f.x, f.y + 0.1, f.z, 0.13, C.feuVif, 1, ((K.t * 2.2) % 1) * 0.4, 0, 1.6, 0.4); }
      incantation(dt, state);
      repas(dt, h);
      mur(dt, state);
    },
    clear() { for (const s of suivis) { s.id = 0; s.vu = 0; } murA = murFlash = 0; incT = mangeT = painN = 0; },
  };
}
