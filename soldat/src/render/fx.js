// Les effets visuels : tout ce qui n'est ni un personnage ni le décor. Formes franches, peu de particules, 12 appels de dessin au plus.
//
//   const fx = createFx(scene, { map, quality, overlay })
//   fx.onEvent(e, state, refs)            pour CHAQUE événement renvoyé par update() du jeu
//   fx.update(dt, state, refs, camera)    une fois par image, APRÈS le héros, les monstres et la caméra
//   fx.setMap(map)                        en changeant de zone (vide aussi l'écran) · fx.setQuality('belle' | 'economie') · fx.clear() · fx.resize() · fx.dispose()
//   refs = { hero, gens }                 le héros de hero.js (sans lui, les tirs partent de devant le personnage) ; gens : ceux de jeu/vivants.js, là où on les voit
//
// Où changer quoi : fx/tirs.js (ce qui vole), fx/zones.js (attaques annoncées, zones au sol), fx/etats.js (brûlé, gelé…, incantations, repas),
// fx/coups.js (impacts, chiffres), fx/moments.js (niveau, coffres, Veilleuse) ; les dessins sont dans fx/marques.js, particules.js, objets.js, colonnes.js.
import * as THREE from 'three';
import { SORTS, SOLDAT, LOUP } from '../core/data.js';
import { BESTIAIRE } from '../core/bestiaire.js';
import { porteeAuto, targetDistance } from '../core/heros.js';
import { ZONES } from '../core/zones.js';
import { createBolas } from './bolas.js';
import { PUFF, ORB } from './fx/particules.js';
import { creeKit } from './fx/kit.js';
import { createTrail, createWhirlGround, createWhirlwind } from './fx/epee.js';
import { createTargetRing, createBlobs } from './fx/sol.js';
import { createDome, DOME } from './fx/dome.js';
import { creeTirs } from './fx/tirs.js';
import { creeZones } from './fx/zones.js';
import { creeEtats } from './fx/etats.js';
import { creeCoups, cote } from './fx/coups.js';
import { creeMoments } from './fx/moments.js';
import { CROC } from './decor/ouvrages.js';
import { C, smooth, largeurDe, sommetDe, sin, cos } from './fx/commun.js';

export { FX_CSS } from './fx/chiffres.js';

const personne = (state, id, refs) => { const g = refs?.gens?.get(id); if (g) return g; const l = state.pnj || []; for (let i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };
const monstre = (state, id) => { const l = state.mobs || state.wolves; for (let i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };

/**
 * @param {THREE.Scene} scene
 * @param {{map: object, quality?: 'belle'|'economie', overlay?: HTMLElement}} o
 *   overlay : élément qui recouvre exactement le canvas (chiffres et barres). Sans lui, pas de chiffres.
 */
export function createFx(scene, { map, quality = 'belle', overlay = null } = {}) {
  const K = creeKit(scene, map, overlay, monstre), { parts, rr, rand, relief } = K, { P, add, vel } = parts;
  const trail = createTrail(scene), ring = createTargetRing(scene), ground = createWhirlGround(scene), wind = createWhirlwind(scene), dome = createDome(scene), blobs = createBlobs(scene, 24);
  const bolas = createBolas(scene, relief, monstre);
  K.sens = 1;                                      // sens de rotation du Tourbillon : 1 ou −1
  const tirs = creeTirs(K), zones = creeZones(K), etats = creeEtats(K), coups = creeCoups(K, dome), moments = creeMoments(K), recettes = [tirs, zones, etats, coups, moments];

  K.eco = quality === 'economie';
  const tip = new THREE.Vector3(), base = new THREE.Vector3(), lastTip = new THREE.Vector3(), v3 = new THREE.Vector3();
  let hadTip = false, tipAng = 0, wake = false;
  let whirlA = 0, whirlOn = false, spin = 0, dustT = 0, leafT = 0;
  let shieldOn = false, shieldEnd = 0, shieldFade = 0, chargeT = 0;
  let ringId = null, ringA = 0, ringPop = 0, ringX = 0, ringZ = 0, ringS = 1;
  const alerted = new Map();                       // dernier « ! » de chaque monstre

  /** À appeler pour chaque événement renvoyé par update() du jeu. */
  function onEvent(e, state, refs) {
    if (refs) K.refs = refs;
    const h = state.hero;
    switch (e.type) {                              // ce qui touche aux formes gardées ici : dôme, vent, traînée, anneau
      case 'shield_start': {
        const y = K.pied(h.x, h.z), voile = e.sort === 'voile';
        dome.u.uPop.value = 0; dome.u.uBreak.value = 0; dome.u.uVoile.value = voile ? 1 : 0; shieldEnd = 0; shieldFade = 0;
        for (const s of dome.u.uHits.value) s.w = 9;
        K.rond(h.x, h.z, 2, voile ? C.lilas : C.glace, 0.45, 1); K.motes(h.x, y, h.z, 8, voile ? C.lilas : C.glace);
        if (voile) K.volute(h.x, y + 0.1, h.z, 7, 0.8, 0.45, C.brume, 0.7);
        break;
      }
      case 'shield_end': {
        const y = K.pied(h.x, h.z), voile = dome.u.uVoile.value > 0.5, col = voile ? C.lilas : C.glace;
        if (e.reason === 'brise') {
          shieldEnd = 2; dome.u.uBreak.value = 0.0001;
          K.anneau(h.x, y + 0.95, h.z, 1.7, col, 0.4); K.sparks(h.x, y + 1, h.z, 9, 6.5, 0.06, col);
          if (voile) K.volute(h.x, y + 0.4, h.z, 8, 0.9, 0.5, C.brume, 0.8);
        } else { shieldEnd = 1; K.motes(h.x, y, h.z, 6, col); }
        shieldFade = 0;
        break;
      }
      case 'whirl_start': spin = hadTip ? tipAng : h.yaw; break;
      case 'whirl_tick': ground.u.uPulse.value = 0; break;
      case 'charge_start': chargeT = 0; break;
      case 'target': if (e.id != null) ringPop = 1; break;
      case 'hero_revive': trail.clear(); hadTip = false; break;
      // le camp : sobre. Ce qui se bâtit et la Blême qui recule se voient déjà tout seuls (decor/camp.js, bleme.js).
      case 'promotion': K.rond(h.x, h.z, 1.5, C.or, 0.6, 0.8); K.motes(h.x, K.pied(h.x, h.z), h.z, 9, C.or, 0.7, 2.6); break;
      case 'relais': {
        const a = ZONES[state.zone]?.relais?.find((r) => r.id === e.id)?.yaw || 0, x = e.x + cos(a) * CROC[0], z = e.z - sin(a) * CROC[0], y = K.sol(e.x, e.z) + CROC[1] - 0.5;      // là où pend la lanterne
        if (e.action === 'planter') { K.eclat(x, y, z, 0.5, C.feuVif, 0.3); K.sparks(x, y, z, 7, 2.6, 0.045, C.feuVif); K.motes(x, y - 0.3, z, 5, C.ambre, 0.25, 1.4); }
        else if (e.action === 'reprendre') K.volute(x, y, z, 3, 0.1, 0.24, C.fumee, 0.6);
        break;
      }
      case 'aggro': {
        if (K.t - (alerted.get(e.id) ?? -9) < 3) break;     // une seule fois par alerte
        if (alerted.size > 60) alerted.clear();
        alerted.set(e.id, K.t);
        const w = monstre(state, e.id);
        K.nombre('alerte', '!', e.x, K.pied(e.x, e.z) + (w ? sommetDe(w) + 0.7 : 1.75), e.z, cote(0, 1, e.id));
        break;
      }
      default:
    }
    for (let i = 0; i < recettes.length; i++) recettes[i].onEvent?.(e, state);
  }

  // ── l'épée, le Tourbillon, le bouclier, la Charge ──
  function updateSword(dt, state, refs) {
    const h = state.hero, hero = refs?.hero;
    if (!hero?.swordTip) return;
    hero.swordTip(tip); hero.swordBase(base);
    if (!Number.isFinite(tip.x + base.x)) return;
    const epee = !h.classe || h.classe === 'soldat';       // l'arc et le bâton ne tranchent rien : pas de traînée
    const speed = hadTip ? Math.hypot(tip.x - lastTip.x - h.vx * dt, tip.y - lastTip.y, tip.z - lastTip.z - h.vz * dt) / dt : 0;
    let force = 0, teinte = 0;
    if (h.blow && h.alive && epee) {
      const b = h.blow, k = b.t - b.hitAt;
      teinte = b.kind === 'entaille' || b.kind === 'coup_de_grace' ? 1 : 0;
      force = smooth(5, 15, speed) * smooth(-0.10, -0.06, k) * (1 - smooth(0.10, 0.17, k)); // ni l'armement, ni le retour
      if (teinte) force = Math.min(1, force * 1.2);
    } else if (h.whirl) force = 0.9 * smooth(3, 8, speed);
    if (h.charge) {                                        // sillage entre les deux épaules
      const c = h.charge, x = h.x - c.dx * 0.45, z = h.z - c.dz * 0.45, y = K.pied(x, z) + 0.45;
      if (!wake) { trail.clear(); wake = true; }
      trail.update(dt, v3.set(x - c.dz * 0.55, y, z + c.dx * 0.55), lastTip.set(x + c.dz * 0.55, y, z - c.dx * 0.55), 1, 2);
    } else {
      if (wake) { trail.clear(); wake = false; }
      trail.update(dt, base, tip, force, teinte);
    }
    // sens et angle de rotation de la lame, pour caler les lames de vent dessus
    const a = Math.atan2(tip.x - h.x, tip.z - h.z);
    if (h.whirl && hadTip) {
      let da = a - tipAng;
      da -= Math.round(da / 6.28318) * 6.28318;
      if (Math.abs(da) > 0.02 && Math.abs(da) < 2.4) {
        K.sens = Math.sign(da);
        let err = a - spin; err -= Math.round(err / 6.28318) * 6.28318;
        spin += da + err * 0.35;
      } else spin += K.sens * 13 * dt;
    } else spin += K.sens * 9 * dt;
    tipAng = a; lastTip.copy(tip); hadTip = true;
  }

  function updateWhirl(dt, state, camera) {
    const h = state.hero, on = !!h.whirl;
    if (on && !whirlOn) whirlA = 0;
    whirlOn = on;
    whirlA = on ? Math.min(1, whirlA + dt * 6) : Math.max(0, whirlA - dt * 3.2);
    const show = whirlA > 0;
    ground.mesh.visible = wind.mesh.visible = show;
    if (!show) return;
    const R0 = SORTS.tourbillon.rayon, y = K.sol(h.x, h.z), grow = on ? 0.55 + 0.45 * (1 - (1 - whirlA) ** 3) : 1 + 0.12 * (1 - whirlA);
    const g = ground.u, w = wind.u;
    g.uPulse.value = Math.min(1, g.uPulse.value + dt / 0.38);
    g.uAng.value = w.uAng.value = spin;
    g.uDir.value = w.uDir.value = K.sens;
    g.uA.value = whirlA; g.uGrow.value = Math.min(1.1, grow);
    ground.disc.place(relief, h.x, h.z, R0, 0.05);
    w.uC.value.set(h.x, y, h.z); w.uA.value = whirlA; w.uGrow.value = grow; w.uT.value = K.t;
    w.uEyeA.value = Math.atan2(camera.position.x - h.x, camera.position.z - h.z);
    if (!on) return;
    dustT += dt; leafT += dt;
    const every = K.eco ? 0.09 : 0.055;
    while (dustT > every) {
      dustT -= every;
      const a = spin + rr(-0.5, 0.5) + (rand() < 0.5 ? Math.PI : 0), r = R0 * rr(0.72, 0.98);
      const x = h.x + sin(a) * r, z = h.z + cos(a) * r;
      const o = add(PUFF, x, relief.height(x, z) + 0.08, z, rr(0.06, 0.1), rr(0.18, 0.34), rr(0.35, 0.6), rand() < 0.7 ? C.terre : C.fumee, 0.85);
      vel(o, 0, rr(0.4, 1.3), 0, 0, 1.5); P[o + ORB] = K.sens * rr(2, 3.6);
    }
    while (leafT > 0.12) { leafT -= 0.12; K.leaves(h.x, h.z, 1, R0 * 0.95, 2.4, K.sens * 3.4); }
  }

  function updateShield(dt, state) {
    const h = state.hero, u = dome.u, s = h.shield;
    if (s) {
      if (!shieldOn && u.uPop.value >= 1) u.uPop.value = 0;
      shieldOn = true; shieldEnd = 0;
      u.uVoile.value = s.sort === 'voile' ? 1 : 0;
      u.uPop.value = Math.min(1, u.uPop.value + dt / 0.34);
      u.uBreak.value = 0;
      u.uLife.value += (s.amount / s.max - u.uLife.value) * (1 - Math.exp(-10 * dt));
      // il clignote de plus en plus vite pendant les 1,5 dernières secondes
      const k = 1.5 - s.t;
      u.uA.value = k > 0 ? 0.62 + 0.38 * Math.cos(k * (9 + k * 5)) : 1;
    } else if (shieldOn) {
      shieldFade += dt;
      if (shieldEnd === 2) {
        u.uBreak.value = Math.min(1, shieldFade / 0.65);
        u.uA.value = 1 - smooth(0.6, 1, u.uBreak.value);
        if (shieldFade >= 0.65) shieldOn = false;
      } else {
        u.uA.value = Math.max(0, 1 - shieldFade / 0.45);
        u.uPop.value = Math.max(0.35, 1 - shieldFade * 0.9);
        if (shieldFade >= 0.45) shieldOn = false;
      }
      if (!shieldOn) { u.uPop.value = 1; u.uLife.value = 1; shieldEnd = 0; }
    }
    dome.mesh.visible = shieldOn;
    if (!shieldOn) return;
    u.uC.value.set(h.x, K.pied(h.x, h.z) + DOME.hauteur, h.z); u.uGround.value = K.sol(h.x, h.z); u.uT.value = K.t;
    for (let i = 0; i < 3; i++) { const q = u.uHits.value[i]; if (q.w < 1.01) q.w += dt / 0.55; }
  }

  function updateCharge(dt, state) {
    const h = state.hero;
    if (!h.charge) return;
    chargeT += dt;
    const every = K.eco ? 0.05 : 0.032;
    while (chargeT > every) { chargeT -= every; coups.ventCharge(h, h.charge); }
  }

  // ── au sol, sous les personnages ──
  function updateRing(dt, state, refs) {
    const h = state.hero, u = ring.u, ami = h.amiId != null, t = ami ? personne(state, h.amiId, refs) : h.targetId == null ? null : monstre(state, h.targetId);
    if (t && t.mode !== 'dead' && h.alive) {
      if (ringId !== t.id) { ringId = t.id; ringPop = 1; ringA = 0; u.uReach.value = 0; u.uVif.value = 0; u.uAmi.value = ami ? 1 : 0; }
      ringX = t.x; ringZ = t.z; ringS = ami ? 0.62 : 0.98 * (t.rayon ? largeurDe(t) : t.size || 1);
      const reach = ami || (h.classe ? targetDistance(state) <= porteeAuto(h) : Math.hypot(t.x - h.x, t.z - h.z) <= SOLDAT.portee);
      if (reach && h.attaque && u.uReach.value === 0) ringPop = Math.max(ringPop, 0.6);
      u.uReach.value = reach ? Math.min(1, u.uReach.value + dt * 8) : Math.max(0, u.uReach.value - dt * 6);
      u.uVif.value = h.attaque && !ami ? Math.min(1, u.uVif.value + dt * 9) : Math.max(0, u.uVif.value - dt * 6);
      ringA = Math.min(1, ringA + dt * 9);
    } else { ringId = null; ringA = Math.max(0, ringA - dt * 7); }
    ringPop = Math.max(0, ringPop - dt * 3.6);
    ring.mesh.visible = ringA > 0;
    if (!ring.mesh.visible) return;
    u.uPop.value = ringPop; u.uA.value = ringA; u.uT.value = K.t;
    ring.disc.place(relief, ringX, ringZ, ringS, 0.06);
  }

  function updateBlobs(state) {
    if (!K.eco) { blobs.mesh.visible = false; return; }
    const h = state.hero;
    blobs.begin();
    blobs.put(relief, h.x, h.z, h.yaw, 0.55, 0.55);
    const l = state.mobs || state.wolves;
    for (let i = 0; i < l.length; i++) {
      const w = l[i];
      if (Math.hypot(w.x - h.x, w.z - h.z) > 34) continue;
      const f = BESTIAIRE[w.espece], long = !f || f.genre === 'bete', s = (w.rayon ? largeurDe(w) : w.size) * (w.mode === 'dead' ? Math.max(0, 1 - Math.max(0, w.deadT - (f?.cadavre || LOUP.cadavre) + 1)) : 1) / (1 + 0.35 * (w.haut || 0));
      if (s > 0.02) blobs.put(relief, w.x, w.z, w.yaw, (long ? 0.45 : 0.6) * s, (long ? 0.95 : 0.6) * s);
    }
    blobs.end();
  }

  function clear() {
    K.clear(); trail.clear(); bolas.clear(); hadTip = wake = false;
    whirlA = 0; shieldOn = false; ringId = null; ringA = 0; alerted.clear();
    for (const m of [ground, wind, dome, ring]) m.mesh.visible = false;
    for (const r of recettes) r.clear?.();
  }

  return {
    onEvent,
    /** Une fois par image, APRÈS refs.hero.update, les monstres et la caméra (matrices à jour), avant le rendu. */
    update(dt, state, refs, camera) {
      dt = Math.min(0.1, Math.max(1e-4, dt));
      if (refs) K.refs = refs;
      K.t += dt; K.dt = dt;
      K.recul = Math.hypot(camera.position.x - state.hero.x, camera.position.y - K.pied(state.hero.x, state.hero.z), camera.position.z - state.hero.z);     // de loin, certains signes grandissent
      coups.update(dt);
      updateSword(dt, state, refs);
      updateWhirl(dt, state, camera);
      updateShield(dt, state);
      updateCharge(dt, state);
      updateRing(dt, state, refs);
      updateBlobs(state);
      bolas.update(dt, state);
      tirs.update(dt, state); zones.update(dt, state); etats.update(dt, state); moments.update(dt, state);
      K.marques.update(dt); K.objets.envoie(); K.colonnes.update(dt);
      parts.update(dt, state.hero.x, state.hero.z);
      K.chiffres.update(dt, state, camera);
    },
    setQuality(q) { K.eco = q === 'economie'; },
    /** Nouvelle zone : les effets se posent sur ce sol-là. */
    setMap(m) { clear(); K.setMap(m); },
    /** Nouvelle partie : plus rien à l'écran. */
    clear,
    /** À appeler si l'élément `overlay` change de taille sans que le navigateur le signale. */
    resize() { K.chiffres.resize(); },
    dispose() { K.dispose(); for (const o of [trail, ring, ground, wind, dome, blobs, bolas]) o.dispose(); },
    /** Pour les démos et les mesures. */
    debug: { kit: K, parts, marques: K.marques, objets: K.objets, colonnes: K.colonnes, trail, ring, ground, wind, dome, blobs, bolas, tirs, ui: K.chiffres.ui },
  };
}
