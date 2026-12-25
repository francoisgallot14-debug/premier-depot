// D'une posture (posture.js) aux 65 os : la colonne, les bras et les jambes articulés, les pieds sur la pente, les doigts sur l'arme.
// Tout se calcule en « tours depuis le repos », dans les axes du personnage : l'orientation des os au repos (bras en croix) n'apparaît qu'à la fin, dans A et B.
import * as THREE from 'three';
import { RACINE, HANCHES, BASSIN, TORSE, TETE, MAIN_D, MAIN_G, PIED_D, PIED_G, QUAT, COUDE, DOIGTS_D, DOIGTS_G, CORDE, LIBRE, OU, CANNE, POSEE, BOUCHE, borne, doux, vers } from './posture.js';

const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion(), { sin, cos, sqrt, max, min, atan2, acos, abs, PI } = Math;
const HAUT = new THREE.Vector3(0, 1, 0);
/** Au-delà, la main ne plie plus : c'est l'arme qui tourne un peu. */
const POIGNET = 0.95;
/** L'épée plantée à côté de lui (m, dans ses axes) : où elle touche le sol, de combien elle y entre. */
const PLANTEE = [-0.5, 0.34], ENTRE = 0.05;
const PRONATION = 0.62;           // part du tour de la main que l'avant-bras prend pour lui : le poignet n'est jamais tordu

/** Le pain dans la main au repos (main droite, bras en croix) : son milieu depuis le poignet, et de là jusqu'au bout qu'on mord, du côté du pouce. */
export const PAIN = { creux: new THREE.Vector3(-0.088, -0.043, 0.046), bout: 0.074 };

export function createMarionnette(corps) {
  const { os, repos, skeleton } = corps, group = corps.group, liste = skeleton.bones.filter((b) => !/^cape/.test(b.name)), parentOs = liste.map((b) => liste.indexOf(b.parent));
  const CORPS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'], COTES = ['r', 'l'];
  const NOMS = [...CORPS, ...COTES.flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map((n) => `${n}_${s}`))];
  const T = {};                    // par os : D (tour depuis le repos), p (place), A et B (pour revenir à la rotation locale), v (depuis son parent, au repos)
  for (const n of NOMS) T[n] = { os: os[n], par: null, D: Qn(), p: V(), A: Qn(), B: Qn(), v: V() };
  for (const n of NOMS) T[n].par = T[os[n].parent.name] || null;
  const bras = COTES.map((s, i) => ({ s, k: i ? 1 : -1, clav: T[`clavicle_${s}`], haut: T[`upperarm_${s}`], avant: T[`lowerarm_${s}`], main: T[`hand_${s}`], l1: 0, l2: 0, d1: V(), d2: V(), b1: Qn(), b2: Qn(), pli: V(), pris: V(), tenu: V(), epaule: V(), poignet: V(), serre: -1, plie: 0 }));
  const jambes = COTES.map((s, i) => ({ s, k: i ? 1 : -1, cuisse: T[`thigh_${s}`], mollet: T[`calf_${s}`], pied: T[`foot_${s}`], orteils: T[`ball_${s}`], l1: 0, l2: 0, b1: Qn(), b2: Qn(), v: V(), cheville: V(), avant: 0, y0: 0, sol: 0 }));
  /** Longueurs utiles, en mètres. */
  const L = { bras: 0.49, jambe: 0.88, hanches: 0.95, pince: V(), corde: V(), allonge: 0.48, bouche: V() };
  /** L'épée plantée : la direction de sa lame, sa garde de face ; puis sa place, à chaque image. */
  const lame = V().set(0.05, -1, 0.09).normalize(), planteeQ = Qn(), manche = V();
  const racineP = V(), racineQ = Qn(), racineA = Qn(), basP = V(), hautBassin = V(), pente = Qn(), penteVoulue = Qn();
  const racineB = Qn(); let chute = 0, penteX = 0, penteZ = 0, famille = 'vide', neuf = true, corde = -1;

  // brouillons
  const a = V(), b = V(), c = V(), d = V(), f = V(), e = V(), pole = V(), x = V(), y = V(), z = V(), q = Qn(), q1 = Qn(), q2 = Qn(), eul = new THREE.Euler(), M = new THREE.Matrix4();
  const euler = (out, rx, ry, rz) => out.setFromEuler(eul.set(rx, ry, rz, 'YXZ'));
  /** Repère : z' le long de `dir`, x' et y' d'après l'avant. */
  function repere(dir, avant, out) { z.copy(dir).normalize(); x.crossVectors(avant, z).normalize(); y.crossVectors(z, x); return out.setFromRotationMatrix(M.makeBasis(x, y, z)); }
  /** Applique le tour D d'un os. */
  const met = (t) => t.os.quaternion.copy(t.par ? q.copy(t.par.D).invert().multiply(t.D) : t.D).premultiply(t.A).multiply(t.B);
  const place = (t) => t.p.copy(t.v).applyQuaternion(t.par.D).add(t.par.p);

  /** Relit les mesures du corps et l'arme tenue : à appeler après chaque habille(). */
  function mesure() {
    const R = repos;
    for (const n of NOMS) { const t = T[n], r = R[n], pr = R[t.os.parent.name]; t.B.copy(r.q); t.A.copy(pr.q).invert(); t.v.copy(r.p).sub(t.par ? pr.p : r.p); }
    L.bouche.copy(R.bouche_l.p).add(R.bouche_r.p).multiplyScalar(0.5).sub(R.Head.p);
    y.copy(lame); z.set(0, 0, 1).addScaledVector(y, -y.z).normalize(); x.crossVectors(y, z); planteeQ.setFromRotationMatrix(M.makeBasis(x, y, z));
    racineB.copy(R.root.q);
    racineA.copy(R.root.q).invert();
    const avant = a.set(0, 0, 1).clone();
    for (const j of jambes) {
      const h = R[`thigh_${j.s}`].p, g = R[`calf_${j.s}`].p, p = R[`foot_${j.s}`].p, o = R[`ball_${j.s}`].p;
      j.l1 = h.distanceTo(g); j.l2 = g.distanceTo(p); repere(b.copy(g).sub(h), avant, j.b1).invert(); repere(b.copy(p).sub(g), avant, j.b2).invert(); j.avant = o.z - p.z; j.y0 = p.y;
    }
    for (const m of bras) {
      const h = R[`upperarm_${m.s}`].p, g = R[`lowerarm_${m.s}`].p, p = R[`hand_${m.s}`].p, tient = m.k < 0 ? 'arme' : 'bouclier', tenu = corps.arme?.os === tient || corps.bouclier?.os === tient;
      m.l1 = h.distanceTo(g); m.l2 = g.distanceTo(p); repere(b.copy(g).sub(h), avant, m.b1).invert(); repere(b.copy(p).sub(g), avant, m.b2).invert();
      if (tenu) m.pris.copy(R[tient].p).sub(p); else m.pris.set(m.k * corps.M.main * 0.8, -0.03, 0.01);   // main vide : le creux de la paume
      m.serre = -1;
    }
    L.bras = (bras[0].l1 + bras[0].l2); L.jambe = jambes[0].l1 + jambes[0].l2;
    hautBassin.copy(R.thigh_l.p).add(R.thigh_r.p).multiplyScalar(0.5); L.hanches = hautBassin.y; for (const j of jambes) j.v.copy(R[`thigh_${j.s}`].p).sub(hautBassin);
    famille = corps.arme?.famille || (corps.bouclier ? 'epee' : 'vide');
    if (famille === 'arc') { L.corde.fromArray(corps.arme.corde); L.allonge = corps.arme.allonge; corde = -1; mesurePince(); }
    lachee = true; neuf = true;
  }
  /** Le creux des doigts qui tirent la corde, une fois à demi fermés. */
  function mesurePince() {
    corps.remet(); corps.serre('r', 0.72); monde();
    os.hand_r.worldToLocal(os.middle_03_r.getWorldPosition(a)); os.hand_r.worldToLocal(os.index_03_r.getWorldPosition(b)); a.add(b).multiplyScalar(0.5);
    L.pince.copy(a).applyQuaternion(repos.hand_r.q);
    corps.remet(); bras[0].serre = bras[1].serre = -1;
  }

  /** Triangle articulé : place le coude ou le genou dans `e`, l'axe épaule → poignet dans `d`. Rend la distance vraiment atteinte. */
  function plie(de, a1, l1, l2) {
    d.subVectors(a1, de); let len = d.length() || 1e-4; d.divideScalar(len);
    len = borne(len, abs(l1 - l2) + 0.06, l1 + l2 - 0.0008);
    const k = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), h = sqrt(max(0, 1 - k * k));
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    e.copy(de).addScaledVector(d, l1 * k).addScaledVector(pole, l1 * h);
    return len;
  }

  /**
   * P : la posture. o : { dt, spin (tour sur lui-même), nx, nz (pente du sol, dans ses axes), debout (0 : il est à terre) }. Avant : jambes[i].sol = hauteur du sol sous chaque pied.
   */
  function applique(P, o) {
    penteX = o.nx; penteZ = o.nz;
    const J = L.jambe, dt = neuf ? 1 : o.dt, spin = o.spin || 0, cs = cos(spin), ss = sin(spin), debout = o.debout ?? 1;
    // ── la racine : tout le corps penche, bascule, tourne
    racineQ.setFromAxisAngle(a.set(1, 0, 0), P[RACINE + 3]).multiply(q.setFromAxisAngle(a.set(0, 0, 1), P[RACINE + 4])).multiply(q.setFromAxisAngle(HAUT, spin));
    racineP.set(P[RACINE], P[RACINE + 1], P[RACINE + 2]).multiplyScalar(J);
    const bas = T.pelvis; euler(q1, P[BASSIN], P[BASSIN + 1], P[BASSIN + 2]); bas.D.multiplyQuaternions(racineQ, q1);
    basP.set(P[HANCHES], P[HANCHES + 1], P[HANCHES + 2]).multiplyScalar(J).add(hautBassin);
    // ── les chevilles : déroulé du pied, pente du sol ; les hanches descendent juste ce qu'il faut
    penteVoulue.setFromUnitVectors(HAUT, a.set(-o.nx * debout, 1, -o.nz * debout).normalize()); pente.slerp(penteVoulue, vers(dt, 12));
    let bute = 0;
    b.copy(basP).applyQuaternion(racineQ).add(racineP);
    for (let i = 0; i < 2; i++) {
      const j = jambes[i], k = i ? PIED_G : PIED_D, px = P[k] * J, pz = P[k + 2] * J, fx = px * cs + pz * ss, fz = -px * ss + pz * cs, tangage = P[k + 3], yaw = P[k + 4] + spin;
      const piv = tangage > 0 ? j.avant + 0.05 * doux(tangage, 0.35, 1.1) : -0.045, sp = sin(tangage), cp = cos(tangage), ay = j.y0 * cp + piv * sp, az = j.y0 * sp - piv * cp + piv;
      j.cheville.set(sin(yaw) * az, ay, cos(yaw) * az).applyQuaternion(pente);
      j.cheville.x += fx; j.cheville.z += fz; j.cheville.y += P[k + 1] * J + j.sol;
      a.copy(j.v).applyQuaternion(bas.D).add(b);
      const dx = j.cheville.x - a.x, dz = j.cheville.z - a.z, portee = (j.l1 + j.l2) * 0.994, r2 = portee * portee - dx * dx - dz * dz;
      if (debout > 0.5) bute = min(bute, max(-0.2, j.cheville.y + sqrt(max(0.05, r2)) - a.y));
    }
    chute += (bute - chute) * (neuf ? 1 : vers(dt, bute < chute ? 60 : 16));
    racineP.y += min(chute, bute * 0.5) * debout;
    os.root.position.copy(racineP); os.root.quaternion.copy(racineQ).multiply(racineB);
    bas.p.copy(basP).applyQuaternion(racineQ).add(racineP);                                                  // le milieu des deux hanches
    a.copy(repos.pelvis.p).sub(hautBassin).applyQuaternion(bas.D).add(bas.p); bas.p.copy(a);
    os.pelvis.position.copy(a).sub(racineP).applyQuaternion(q.copy(racineQ).invert()).applyQuaternion(racineA);
    os.pelvis.quaternion.copy(q.copy(racineQ).invert().multiply(bas.D)).premultiply(racineA).multiply(bas.B);
    // ── les jambes
    for (let i = 0; i < 2; i++) {
      const j = jambes[i], k = i ? PIED_G : PIED_D, yaw = P[k + 4] + spin, tangage = P[k + 3];
      place(j.cuisse);
      pole.set(j.k * 0.06, 0.05, 0.62).applyQuaternion(bas.D); pole.x += sin(yaw) * 0.6; pole.z += cos(yaw) * 0.6;
      plie(j.cuisse.p, j.cheville, j.l1, j.l2);
      f.copy(pole); repere(c.subVectors(e, j.cuisse.p), f, j.cuisse.D).multiply(j.b1); repere(c.subVectors(j.cheville, e), f, j.mollet.D).multiply(j.b2);
      const leve = doux(P[k + 1], 0.01, 0.12), orteils = tangage > 0 ? min(tangage, 0.85) * (1 - leve * 0.75) : 0;
      j.pied.D.copy(pente).multiply(euler(q1, tangage, yaw, 0)); j.orteils.D.copy(j.pied.D).multiply(q1.setFromAxisAngle(a.set(1, 0, 0), -orteils));
      met(j.cuisse); met(j.mollet); met(j.pied); met(j.orteils);
    }
    // ── la colonne : la torsion se partage, la tête garde son cap
    const s3 = T.spine_03, cou = T.neck_01, tete = T.Head;
    let par = bas; for (const [t, k] of COLONNE) { const s = T[t]; s.p.copy(s.v).applyQuaternion(par.D).add(par.p); s.D.copy(par.D).multiply(euler(q1, P[TORSE] * k, P[TORSE + 1] * k, P[TORSE + 2] * k)); met(s); par = s; }
    tete.D.copy(racineQ).multiply(euler(q1, P[TETE], P[TETE + 1], P[TETE + 2]));
    cou.p.copy(cou.v).applyQuaternion(s3.D).add(s3.p); cou.D.copy(s3.D).slerp(tete.D, 0.42); met(cou); place(tete); met(tete);
    // ── les bras : d'abord celui qui tient l'arme, l'autre peut la rejoindre
    const g = famille === 'arc' ? 1 : 0; membre(bras[g], P, dt, 0); membre(bras[1 - g], P, dt, P[LIBRE]); if (famille === 'arc') tend(P[CORDE], P[LIBRE]);
    serre(bras[0], P[DOIGTS_D]); serre(bras[1], P[DOIGTS_G]);
    neuf = false;
    monde();
  }
  const COLONNE = [['spine_01', 0.27], ['spine_02', 0.33], ['spine_03', 0.4]];

  function membre(m, P, dt, libre) {
    const { k, clav, haut, avant, main } = m, o = k < 0 ? MAIN_D : MAIN_G, s3 = T.spine_03;
    // l'épaule au repos de ce buste, puis la main posée autour d'elle, dans les axes du personnage
    clav.p.copy(clav.v).applyQuaternion(s3.D).add(s3.p);
    m.epaule.copy(haut.v).applyQuaternion(s3.D).add(clav.p);
    main.D.set(P[o + QUAT], P[o + QUAT + 1], P[o + QUAT + 2], P[o + QUAT + 3]).normalize().premultiply(racineQ);
    m.poignet.set(P[o], P[o + 1], P[o + 2]).multiplyScalar(L.bras).applyQuaternion(racineQ).add(m.epaule).sub(a.copy(m.pris).applyQuaternion(main.D));
    if (libre > 0.001) rejoint(m, P, libre);
    const mange = -k * P[BOUCHE], epee = k < 0 && famille === 'epee' && corps.arme ? borne(P[POSEE], 0, 2) : 0;
    if (mange > 0.001) goute(m, mange);
    if (epee > 0.001) { plantee(); a.copy(repos.arme.p).sub(repos.hand_r.p).applyQuaternion(main.D); m.poignet.lerp(a.subVectors(manche, a), 1 - abs(epee - 1)); }
    // la clavicule suit : elle monte quand le bras monte, avance quand il se tend devant
    b.subVectors(m.poignet, m.epaule).multiplyScalar(1 / L.bras).applyQuaternion(q.copy(s3.D).invert());
    const monte = 0.42 * doux(b.y, -0.25, 1) - 0.06 * doux(-b.y, 0.6, 1), av = 0.42 * borne(b.z, -0.7, 1) + 0.12 * doux(-k * b.x, 0.1, 0.8);
    clav.D.copy(s3.D).multiply(q1.setFromAxisAngle(a.set(0, 0, 1), k * monte)).multiply(q2.setFromAxisAngle(HAUT, -k * av));
    haut.p.copy(haut.v).applyQuaternion(clav.D).add(clav.p);
    // le coude : vers le bas et l'extérieur, et surtout là où la main reste dans l'axe de l'avant-bras
    d.subVectors(m.poignet, haut.p).normalize();
    f.set(k, 0, 0).applyQuaternion(main.D);                                                                  // là où pointe la main
    c.copy(m.poignet).addScaledVector(f, -m.l2).sub(haut.p); c.addScaledVector(d, -c.dot(d));
    pole.set(k * 0.5, -0.72, -0.5).applyQuaternion(s3.D).multiplyScalar(0.085); pole.addScaledVector(d, -pole.dot(d)).add(c);
    c.set(0, 1, 0).applyQuaternion(s3.D); const monteCoude = pole.dot(c) / (pole.length() || 1);
    if (monteCoude > 0.25 && P[o + COUDE] <= 0) pole.addScaledVector(c, -(monteCoude - 0.25) * pole.length() * 0.8);   // pas d'aile de poulet
    pole.normalize(); if (P[o + COUDE]) pole.applyQuaternion(q1.setFromAxisAngle(d, -k * P[o + COUDE]));
    b.copy(pole).applyQuaternion(q.copy(s3.D).invert()); m.pli.lerp(b, vers(dt, 30)); if (m.pli.lengthSq() < 0.05) m.pli.copy(b); pole.copy(m.pli).applyQuaternion(s3.D);
    plie(haut.p, m.poignet, m.l1, m.l2);
    // creux du coude : à l'opposé de la pointe
    a.subVectors(e, haut.p).normalize(); f.copy(pole).negate(); repere(a, f, haut.D).multiply(m.b1);
    b.subVectors(m.poignet, e).normalize(); f.addScaledVector(a, -f.dot(a)).normalize(); c.copy(f).multiplyScalar(a.dot(b)).addScaledVector(a, -f.dot(b));   // le creux de l'avant-bras, une fois plié
    avant.p.copy(e); main.p.copy(e).addScaledVector(b, m.l2);
    // le poignet ne plie que ce qu'il peut
    f.set(k, 0, 0).applyQuaternion(main.D); const angle = acos(borne(f.dot(b), -1, 1)); m.plie = angle;
    if (angle > POIGNET) { q1.setFromUnitVectors(f, b); q2.identity().slerp(q1, 1 - (POIGNET + (angle - POIGNET) * 0.12) / angle); main.D.premultiply(q2); m.plie = POIGNET + (angle - POIGNET) * 0.12; }
    // l'avant-bras tourne avec la main
    repere(b, c, avant.D).multiply(m.b2);
    f.set(0, 0, 1).applyQuaternion(main.D); a.set(0, 0, 1).applyQuaternion(avant.D); f.addScaledVector(b, -f.dot(b)); a.addScaledVector(b, -a.dot(b));
    let tw = -k * atan2(c.crossVectors(a, f).dot(b), a.dot(f)); if (tw < -PI * 0.55) tw += PI * 2; m.tour = tw;   // 0 : paume vers le sol, un demi-tour : vers le ciel
    avant.D.premultiply(q1.setFromAxisAngle(b, -k * tw * PRONATION));
    met(clav); met(haut); met(avant); met(main);
    if (k < 0 && famille === 'baton') glisse(P[CANNE], main);
    if (k < 0 && famille === 'epee' && corps.arme) lache(epee - 1, main);
  }
  /** Le bout du pain va à la bouche, où que soit la tête. */
  function goute(m, w) {
    const t = T.Head; b.copy(L.bouche).applyQuaternion(t.D).add(t.p);
    m.poignet.lerp(b.sub(a.copy(PAIN.creux).setX(m.k * -PAIN.creux.x).setZ(PAIN.creux.z + PAIN.bout).applyQuaternion(m.main.D)), min(1, w));
  }
  /** Où est la poignée de l'épée plantée, sur ce sol-là. */
  function plantee() { manche.set(PLANTEE[0], 0, PLANTEE[1]); manche.y = pied(manche.x, manche.z); manche.addScaledVector(lame, ENTRE - corps.arme.pointe[1]); }
  /** La main s'ouvre : l'épée reste où elle est plantée. */
  let lachee = false;
  function lache(k, main) {
    const o = os.arme, r = repos; if (k <= 0) { if (lachee) { o.position.copy(r.arme.lp); o.quaternion.copy(r.arme.lq); lachee = false; } return; }
    lachee = true; q1.copy(main.D).multiply(r.arme.q).slerp(planteeQ, min(1, k * 1.6)); a.copy(r.arme.p).sub(r.hand_r.p).applyQuaternion(main.D).add(main.p).lerp(manche, min(1, k * 1.6));
    q.copy(main.D).multiply(r.hand_r.q).invert(); o.position.copy(a.sub(main.p).applyQuaternion(q)); o.quaternion.copy(q).multiply(q1);
  }
  /** Le bâton coulisse dans la main jusqu'à toucher le sol. */
  function glisse(k, main) {
    const r = repos.arme; let g = 0;
    if (k > 0.001) { q.copy(main.D).multiply(r.q); a.set(0, 1, 0).applyQuaternion(q); c.copy(r.p).sub(repos.hand_r.p).applyQuaternion(main.D).add(main.p); g = k * borne((pied(c.x, c.z) + 0.012 - c.y) / max(0.3, a.y) - corps.arme.base[1], -0.4, 0.4); }
    os.arme.position.copy(a.set(0, g, 0).applyQuaternion(r.lq)).add(r.lp);
  }
  /** Hauteur du sol sous un point proche (la pente, dans ses axes). */
  const pied = (px, pz) => px * penteX + pz * penteZ;
  /** La main libre rejoint l'arme : la corde de l'arc, ou le bois du bâton. */
  function rejoint(m, P, k) {
    const t = bras[famille === 'arc' ? 1 : 0].main;
    if (famille === 'arc') { a.copy(repos.bouclier.q); q.copy(t.D).multiply(a4.copy(repos.bouclier.q)); b.copy(L.corde); b.z -= P[CORDE] * L.allonge; b.applyQuaternion(q).add(c.copy(repos.bouclier.p).sub(repos.hand_l.p).applyQuaternion(t.D)).add(t.p); c.copy(L.pince).applyQuaternion(m.main.D); b.sub(c); } else { q.copy(t.D).multiply(a4.copy(repos.arme.q)); b.set(0, P[OU], 0).applyQuaternion(q).add(c.copy(repos.arme.p).sub(repos.hand_r.p).applyQuaternion(t.D)).add(t.p); c.copy(m.pris).applyQuaternion(m.main.D); b.sub(c); }
    m.poignet.lerp(b, k);
  }
  const a4 = Qn();
  const APPUI = [0.02, 0.046, 0.01];   // la flèche passe à gauche de l'arc, posée sur l'index
  /** La corde recule, les branches plient, la flèche suit. Quand les doigts la tiennent, c'est eux qu'elle suit, où que le poignet les ait menés. */
  function tend(k, libre) {
    k = max(0, k); const r = repos, tenue = doux(libre, 0.6, 1), o = os.corde.position; o.copy(r.corde.lp); o.z -= k * L.allonge;
    if (tenue > 0) {
      const md = T.hand_r, mg = T.hand_l; q.copy(mg.D).multiply(r.bouclier.q); a.copy(r.bouclier.p).sub(r.hand_l.p).applyQuaternion(mg.D).add(mg.p);
      b.copy(L.pince).applyQuaternion(md.D).add(md.p).sub(a).applyQuaternion(q.invert()).sub(L.corde); b.z += k * L.allonge; o.addScaledVector(b, tenue);
    } else if (k === corde) return;
    corde = k; os.fleche.position.copy(o); os.fleche.position.y += 0.012; os.fleche.quaternion.setFromUnitVectors(a.set(0, 0, 1), b.fromArray(APPUI).sub(os.fleche.position).normalize());
    os.arc_haut.quaternion.copy(r.arc_haut.lq).multiply(q1.setFromAxisAngle(a.set(1, 0, 0), -0.3 * k)); os.arc_bas.quaternion.copy(r.arc_bas.lq).multiply(q1.setFromAxisAngle(a.set(1, 0, 0), 0.3 * k));
  }
  function serre(m, k) { k = borne(k, 0, 1); if (abs(k - m.serre) > 0.012) { m.serre = k; corps.serre(m.s, k); } }

  /** Matrices de tous les os, une seule fois par image (la cape fait les siennes, voir cape.js). */
  function monde() {
    group.updateMatrix(); if (group.parent) group.matrixWorld.multiplyMatrices(group.parent.matrixWorld, group.matrix); else group.matrixWorld.copy(group.matrix);
    for (let i = 0; i < liste.length; i++) { const n = liste[i]; n.matrix.compose(n.position, n.quaternion, n.scale); n.matrixWorld.multiplyMatrices(parentOs[i] < 0 ? group.matrixWorld : liste[parentOs[i]].matrixWorld, n.matrix); }
  }
  for (const n of skeleton.bones) n.matrixAutoUpdate = false;
  mesure();
  /** Où est le pain dans le monde : z vers le bout qu'on mord, y vers le dessus de la croûte, tourné vers les doigts. gauche : dans quelle main. */
  function pain(gauche, out) {
    const m = bras[gauche ? 1 : 0].main; a.copy(PAIN.creux).setX((gauche ? -1 : 1) * PAIN.creux.x).applyQuaternion(m.D).add(m.p);
    return out.compose(a, q.copy(m.D).multiply(q1.setFromAxisAngle(b.set(0, 0, 1), gauche ? -PI * 0.7 : PI * 0.7)), c.set(1, 1, 1)).premultiply(group.matrixWorld);
  }
  return { mesure, applique, monde, pain, T, L, bras, jambes, racineQ, get famille() { return famille; }, /** Le prochain calcul repart de zéro : pas de lissage. */ neuf() { neuf = true; } };
}
