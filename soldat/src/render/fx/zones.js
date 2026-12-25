// Ce qui se passe au sol : les attaques annoncées des monstres (« sors de là »), et les zones des sorts.
// Une règle de couleur, partout : rouge plein qui se remplit = ça va frapper ici ; tirets rouges = ça blesse tant qu'on y reste ;
// anneau doré, orange ou vert à pointes = c'est à toi.
import { CERCLE, CONE, LIGNE, AMI, NAPPE, GIVRE, BRULE, FILET, FISSURE, LAMES } from './marques.js';
import { FEU, SOUFFLE, VAGUE } from './colonnes.js';
import { PUFF, SLASH, TRAIT, FLAMME, MOTE, SPARK, ECLAT, ROT, VROT, ASP } from './particules.js';
import { VIE } from './kit.js';
import { C, corpsDe, hache, rgb, sin, cos, hypot, min, max, PI, TOUR, smooth } from './commun.js';
import { dansForme } from '../../core/techniques.js';

const FORMES = { cercle: CERCLE, cone: CONE, ligne: LIGNE }, ECLAIR = 0.42;      // durée de l'éclair quand le coup part (s)

/** Ce que devient la forme quand le coup part : sa couleur, et ce qui jaillit. Par technique (« cri » existe en cône et en cercle). */
const NATURES = {
  souffle: 'givre', grand_souffle: 'givre', cri_cone: 'suie', souffle_noir: 'suie', cri_cercle: 'cri', spores: 'spores', champ: 'spores', grand_champ: 'spores',
  boule_neige: 'neige', nappe: 'bleme', etreinte: 'vase', moulinet: 'rien',
};
const nature = (def, forme) => NATURES[def.id] || NATURES[`${def.id}_${forme}`] || (def.tire ? 'rien' : def.fonce ? 'course' : forme === 'cone' ? 'lame' : 'choc');
const LE_LONG = [0.27, 0.55, 0.84];
const TEINTES = { givre: C.glace, suie: rgb(0x4a3f86), cri: C.blafard, spores: C.spores, neige: C.neige, bleme: C.blafard, vase: rgb(0x5f7f6a), rien: C.danger, course: rgb(0xffb070), lame: rgb(0xff8a5a), choc: rgb(0xffb070) };

export function creeZones(K) {
  const { parts, marques, objets, colonnes, rr, rand } = K, { P, add, vel, sprite } = parts;
  // les flèches de la Pluie : elles tombent, se plantent, puis s'effacent
  const volee = Array.from({ length: 44 }, () => ({ on: false, x: 0, y: 0, z: 0, t: 0, yaw: 0, pen: 0 })); let suivante = 0;
  const filets = Array.from({ length: 3 }, () => ({ t: 0, x: 0, z: 0, r: 1 })), DUREE_FILET = 3;
  const gel = { t: 0, x: 0, z: 0, r: 1 };     // la dernière Onde froide

  // ───────────── les attaques annoncées ─────────────

  /** Le coup part : la forme s'éclaire, et ce qui l'habite jaillit. */
  function frappe(m, state) {
    const c = TEINTES[m.nature] || C.danger, { x, z, yaw, p1, p2, dessin } = m, y = K.sol(x, z), sx = sin(yaw), cz = cos(yaw), w = K.monstre(state, m.de);
    m.ar = c[0]; m.ag = c[1]; m.ab = c[2];
    const [px, pz] = dessin === CERCLE ? [x, z] : [x + sx * p1 * 0.6, z + cz * p1 * 0.6], py = K.sol(px, pz), gros = min(1.6, p1 / 2.6);
    switch (m.nature) {
      case 'choc':                                // un poids qui tombe : la terre se fend
        marques.pose(FISSURE, x, z, p1 * 0.95, C.terre, VIE(1.7, 0.9, 1, 0.2, rand()));
        K.onde(x, z, p1 * 1.15, C.creme, 0.42, 0.9); K.dust(x, y, z, 12, 3.4 * gros, 0.62 * gros); K.leaves(x, z, 6, p1 * 0.7, 3); K.sparks(x, y + 0.2, z, 6, 5, 0.06, C.creme);
        break;
      case 'lame': {                              // un grand revers : le croissant balaie le cône
        const o = add(SLASH, x + sx * p1 * 0.42, y + (w ? 0.55 * corpsDe(w) + 0.35 : 0.9), z + cz * p1 * 0.42, p1 * 0.52, p1 * 0.6, 0.34, C.rouge); P[o + ROT] = rr(-0.25, 0.25); P[o + ASP] = 0.5;
        for (let i = 0, n = K.combien(9); i < n; i++) {
          const a = yaw + ((i + 0.5) / n * 2 - 1) * p2 * 0.95, d = p1 * rr(0.72, 0.95), qx = x + sin(a) * d, qz = z + cos(a) * d;
          const q = add(PUFF, qx, K.sol(qx, qz) + 0.1, qz, 0.14, rr(0.28, 0.46), rr(0.35, 0.6), C.terre, 0.9); vel(q, sin(a) * 2, rr(0.4, 1), cos(a) * 2, 0, 4);
        }
        break;
      }
      case 'givre': {
        const h = w ? corpsDe(w) * 1.05 : 1.6, dep = min(2.2, p1 * 0.18);
        colonnes.pose(SOUFFLE, x + sx * dep, y + h, z + cz * dep, { ax: sx * (p1 - dep), ay: -h + 0.5, az: cz * (p1 - dep), r0: 0.25, r1: Math.tan(min(1.1, p2)) * p1 * 0.86, vie: 0.75, a: 0.95 }, C.givre);
        for (let i = 0, n = K.combien(8); i < n; i++) { const a = yaw + rr(-0.9, 0.9) * p2, d = p1 * rr(0.35, 0.95), qx = x + sin(a) * d, qz = z + cos(a) * d; K.glacons(qx, K.sol(qx, qz) + 0.2, qz, 1, 2.2, 0.17); K.flocons(qx, K.sol(qx, qz) + 0.4, qz, 1, 0.9); }
        for (const u of LE_LONG) { const d = p1 * u; marques.pose(GIVRE, x + sx * d, z + cz * d, min(Math.tan(min(1.1, p2)) * d * 0.88, p1 * 0.3), C.givre, VIE(1.5 + u, 0.8, 0.9, 0.16 + 0.2 * u, rand())); }   // la terre reste gelée un instant, tout le long
        break;
      }
      case 'suie': {
        const h = w ? corpsDe(w) : 1.2, bout = dessin === CONE ? Math.tan(min(1.1, p2)) * p1 * 0.8 : p2 * 0.5;
        colonnes.pose(SOUFFLE, x + sx * 0.4, y + h, z + cz * 0.4, { ax: sx * p1, ay: -h * 0.45, az: cz * p1, r0: 0.18, r1: bout, vie: 0.55, a: 0.95 }, TEINTES.suie);
        for (let i = 0, n = K.combien(8); i < n; i++) { const d = p1 * (i + 0.5) / n, l = rr(-0.5, 0.5) * (dessin === CONE ? d * 0.8 : p2), qx = x + sx * d + cz * l, qz = z + cz * d - sx * l; const q = add(PUFF, qx, K.sol(qx, qz) + rr(0.2, 0.9), qz, 0.16, rr(0.3, 0.5), rr(0.35, 0.65), C.suie, 0.8); vel(q, sx * 3, 0.4, cz * 3, 0, 3); }
        break;
      }
      case 'cri':
        colonnes.pose(VAGUE, x, y - 0.1, z, { ay: 1.7, r0: 0.6, e0: p1, vie: 0.6 }, C.blafard);
        K.onde(x, z, p1 * 1.05, C.blafard, 0.55); K.onde(x, z, p1 * 0.7, C.neige, 0.7, 0.8); K.anneau(x, y + 1.5, z, 1.7, C.blafard, 0.5); K.volute(x, y, z, 9, p1 * 0.6, 0.55, C.brume, 0.75); K.motes(x, y, z, 10, C.blafard, p1 * 0.6);
        break;
      case 'spores': K.volute(x, y + 0.1, z, 9, p1 * 0.55, 0.62, C.spores, 0.88, 1.3); K.motes(x, y, z, 8, C.sporesClair, p1 * 0.7); break;
      case 'bleme': K.volute(x, y, z, 7, p1 * 0.5, 0.5, C.brume, 0.85, 1); K.motes(x, y, z, 9, C.blafard, p1 * 0.7, 2.4); break;
      case 'neige': K.dust(x, y + 0.1, z, 11, 4.2, 0.6, C.neige, 0.95); K.flocons(x, y + 0.4, z, 9, 1.4); K.glacons(x, y + 0.3, z, 4, 3.4, 0.14); K.onde(x, z, p1, C.neige, 0.35, 0.8); break;
      case 'vase':
        for (let i = 0, n = K.combien(7); i < n; i++) { const a = yaw + ((i + 0.5) / n * 2 - 1) * p2 * 0.9, d = p1 * rr(0.4, 0.9), qx = x + sin(a) * d, qz = z + cos(a) * d; K.drops(qx, K.sol(qx, qz) + 0.3, qz, 2, 2, TEINTES.vase); const q = add(PUFF, qx, K.sol(qx, qz), qz, 0.14, 0.36, 0.5, TEINTES.vase, 0.85); vel(q, 0, 1.2, 0, 0, 3); }
        break;
      default:
    }
  }

  function annonces(dt, state) {
    const l = state.annonces, h = state.hero;
    for (let i = 0; i < l.length; i++) {
      const a = l[i], dessin = FORMES[a.forme];
      let m = marques.cherche(a.uid);
      if (!m) {
        m = marques.pose(dessin, a.x, a.z, a.forme === 'ligne' ? a.longueur : a.rayon, C.danger, VIE(0, 0.2, 1, 0.1, 0.4, a.uid, 1, 2, a.yaw, a.forme === 'ligne' ? a.largeur : a.angle / 2));
        if (!m) continue;
        m.nature = nature(a.def, a.forme); m.de = a.de; m.etat = 1;
      }
      m.x = a.x; m.z = a.z; m.yaw = a.yaw; m.u = min(1, a.t / a.delai);
      m.dedans += ((h.alive && dansForme(a, h) ? 1 : 0) - m.dedans) * min(1, dt * 14);
      const w = K.monstre(state, a.de);
      if (a.def.lance === 'neige' && w) {          // la boule de neige du yéti est en l'air pendant que le cercle se remplit
        const u = (a.t - (a.delai - 0.75)) / 0.75;
        if (u > 0) { const x = w.x + (a.x - w.x) * u, z = w.z + (a.z - w.z) * u, y0 = K.pied(w.x, w.z) + 2.4, y1 = K.sol(a.x, a.z) + 0.3; objets.pose('neige', x, y0 + (y1 - y0) * u + sin(u * PI) * 2.6, z, 0, u * 9, 0, 1.15); }
      }
      if (m.nature === 'course' && a.t >= a.delai && w) { // il fonce : la terre vole derrière lui
        m.seme = (m.seme || 0) + dt;
        while (m.seme > 0.045) { m.seme -= 0.045; const q = add(PUFF, w.x + rr(-0.4, 0.4), K.sol(w.x, w.z) + 0.1, w.z + rr(-0.4, 0.4), 0.16, rr(0.36, 0.6), rr(0.4, 0.7), K.zone === 'cols' ? C.neige : C.terre, 0.92); vel(q, -sin(a.yaw) * 1.6, rr(0.6, 1.6), -cos(a.yaw) * 1.6, 0, 3); }
      }
    }
    // après le coup : l'éclair se vide
    for (let i = 0; i < marques.l.length; i++) { const m = marques.l[i]; if (m.on && m.etat === 2) m.apres = min(1, max(0.001, 1 - (m.vie - m.age) / ECLAIR)); }
  }

  // ───────────── les zones au sol ─────────────

  /** genre : marque (dessin, couleur), et ce qui l'anime à chaque image. */
  const ZONES = {
    piege: { dessin: AMI, col: C.or, a: 0.55, chaque(z, m) {
      const pret = z.t >= z.delai, u = pret ? 1 : smooth(0, 1, z.t / z.delai), y = K.sol(z.x, z.z) + 0.02, yaw = (z.uid * 1.7) % 6;
      objets.pose('socle', z.x, y, z.z, yaw); objets.pose('machoire', z.x, y + 0.07, z.z, yaw, -1.35 + 1.3 * u); objets.pose('machoire', z.x, y + 0.07, z.z, yaw + PI, -1.35 + 1.3 * u);
      m.a = pret ? 0.42 + 0.13 * sin(z.t * 3) : 0.9;
      if (pret && !m.etat) { m.etat = 3; m.seme = 0; K.rond(z.x, z.z, 1.6, C.or, 0.4); }
      if (pret) { m.seme += K.dt; const q = m.seme % 2.4; if (q < 0.45) sprite(ECLAT, z.x + sin(yaw) * 0.4, y + 0.24, z.z + cos(yaw) * 0.4, 0.42, C.or, 1, q / 0.45, q * 2); }
    } },
    pluie_fleches: { dessin: AMI, col: C.or, chaque(z, m) {
      const avant = 0.26;                         // les premières partent un peu avant que ça frappe
      if (z.t < z.delai - avant || z.t > z.delai + z.duree - avant) return;
      m.seme = (m.seme || 0) + K.dt * (K.eco ? 9 : 15);
      while (m.seme > 1) {
        m.seme -= 1;
        const f = volee[suivante++ % volee.length], a = rand() * TOUR, d = z.rayon * 0.94 * Math.sqrt(rand());
        f.on = true; f.t = 0; f.x = z.x + sin(a) * d; f.z = z.z + cos(a) * d; f.y = K.sol(f.x, f.z); f.yaw = rr(0, TOUR); f.pen = rr(0.10, 0.34);
      }
    } },
    colonne_feu: { dessin: AMI, col: C.feuVif, p2: 1, chaque(z, m) {      // la terre chauffe : braises qui montent de plus en plus vite
      m.seme = (m.seme || 0) + K.dt * (12 + 34 * m.u);
      while (m.seme > 1) { m.seme -= 1; const a = rr(0, TOUR), d = z.rayon * Math.sqrt(rand()) * 0.9, x = z.x + sin(a) * d, q = z.z + cos(a) * d; const o = add(MOTE, x, K.sol(x, q) + 0.05, q, rr(0.07, 0.12), 0.04, rr(0.4, 0.7), rand() < 0.5 ? C.feuVif : C.feu); vel(o, 0, rr(1.5, 3.4), 0); }
    } },
    flammes: { dessin: BRULE, col: C.braise, chaque(z) { feuAuSol(z, 9); } },
    brume: { dessin: NAPPE, col: C.brume, chaque(z, m) { bouffees(z, m, C.brume, 0.16); } },
    spores: { dessin: NAPPE, col: C.spores, hostile: 1, chaque(z, m) { bouffees(z, m, C.spores, 0.2, C.sporesClair); } },
    glace: { dessin: GIVRE, col: C.givre, hostile: 1 },
    bleme: { dessin: NAPPE, col: C.blafard, hostile: 1, chaque(z, m) { bouffees(z, m, C.brume, 0.2, C.blafard); } },
    lames: { dessin: LAMES, col: C.danger, hostile: 1, chaque(z, m) {
      m.x = z.x; m.z = z.z; m.seme = (m.seme || 0) + K.dt;
      while (m.seme > 0.05) { m.seme -= 0.05; const a = rr(0, TOUR), x = z.x + sin(a) * z.rayon * 0.9, q = z.z + cos(a) * z.rayon * 0.9; const o = add(rand() < 0.4 ? SPARK : PUFF, x, K.sol(x, q) + rr(0.1, 0.9), q, 0.08, 0.26, rr(0.25, 0.45), rand() < 0.4 ? C.creme : K.zone === 'cols' ? C.neige : C.terre, 0.85); vel(o, cos(a) * 3, 0.7, -sin(a) * 3, 0, 2); P[o + VROT] = 0.8; P[o + ASP] = 1.2; }
    } },
  };
  /** Des flammes toujours aux mêmes endroits : on voit où ne pas mettre les pieds. */
  function feuAuSol(z, n) {
    const fin = min(1, (z.delai + z.duree - z.t) * 2.5) * min(1, z.t * 5);
    for (let i = 0; i < K.combien(n); i++) {
      const a = i * 2.4 + z.uid, d = z.rayon * Math.sqrt((i + 0.5) / n) * 0.92, x = z.x + sin(a) * d, q = z.z + cos(a) * d, f = (K.t * (1.5 + hache(i, 3)) + hache(i, 7)) % 1, s = (0.30 + 0.24 * hache(i, 1)) * fin;
      sprite(FLAMME, x, K.sol(x, q) + s * 1.1, q, s, C.feu, 1, 0.28 * f, 0.15 * sin(K.t * 5 + i), 1.6, hache(i, 5) + f * 0.12);
    }
  }
  function bouffees(z, m, col, pas, mote) {
    m.seme = (m.seme || 0) + K.dt;
    if (K.eco) pas *= 2;
    while (m.seme > pas) {
      m.seme -= pas;
      const a = rr(0, TOUR), d = z.rayon * Math.sqrt(rand()) * 0.9, x = z.x + sin(a) * d, q = z.z + cos(a) * d, y = K.sol(x, q);
      const o = add(PUFF, x, y + 0.05, q, 0.10, rr(0.24, 0.42), rr(0.8, 1.3), col, 0.62); vel(o, rr(-0.2, 0.2), rr(0.35, 0.8), rr(-0.2, 0.2), 0, 0.6);
      if (mote && rand() < 0.5) { const b = add(MOTE, x, y + 0.2, q, rr(0.04, 0.07), 0.03, rr(0.8, 1.4), mote); vel(b, rr(-0.3, 0.3), rr(0.4, 1.1), rr(-0.3, 0.3), 0, 0.5); }
    }
  }

  function zonesAuSol(state) {
    const l = state.zonesSol;
    for (let i = 0; i < l.length; i++) {
      const z = l[i], def = ZONES[z.genre];
      if (!def) continue;
      let m = marques.cherche(z.uid);
      if (!m) { m = marques.pose(def.dessin, z.x, z.z, z.rayon, def.col, VIE(0, 0.45, def.a || 1, 0.35, (z.uid * 0.37) % 1, z.uid, def.hostile || 0, 1, 0, def.p2 || 0)); if (!m) continue; m.nature = 'zone'; m.seme = 0; m.etat = 0; }
      if (def.dessin === AMI) m.u = z.delai ? min(1, z.t / z.delai) : 1;
      def.chaque?.(z, m);
    }
  }

  function volees(dt) {
    const CHUTE = 0.24, RESTE = 1.6;
    for (let i = 0; i < volee.length; i++) {
      const f = volee[i];
      if (!f.on) continue;
      const avant = f.t; f.t += dt;
      const px = sin(f.yaw) * sin(f.pen), pz = cos(f.yaw) * sin(f.pen);
      if (f.t < CHUTE) {
        const h = 8.5 * (1 - f.t / CHUTE), x = f.x - px * h, z = f.z - pz * h;
        objets.pose('fleche', x, f.y + h, z, f.yaw, PI / 2 - f.pen, 0, 1.15);
        sprite(TRAIT, x - px * 1.2, f.y + h + 1.2, z - pz * 1.2, 0.045, C.creme, 0.8, 0, 0, 1, 0, px * 1.2, -1.2, pz * 1.2);
        continue;
      }
      if (avant < CHUTE) { K.rond(f.x, f.z, 0.42, C.creme, 0.26, 0.8); if (i % 2 === 0) K.dust(f.x, f.y, f.z, 2, 1, 0.24); }
      const q = f.t - CHUTE;
      if (q > RESTE) { f.on = false; continue; }
      const vib = 0.10 * Math.exp(-q * 9) * sin(q * 60);           // elle vibre en se plantant
      objets.pose('fleche', f.x, f.y - 0.06, f.z, f.yaw, PI / 2 - f.pen + vib, 0, 1.15, 1.15, 1.15, min(1, (RESTE - q) * 4));
    }
  }

  return {
    feuAuSol,
    onEvent(e, state) {
      switch (e.type) {
        case 'technique_fin': {
          const m = marques.cherche(e.uid);
          if (!m) break;
          m.uid = 0;
          if (e.annulee || m.nature === 'rien' || m.nature === 'course') { m.etat = 0; m.fondu = 0.18; m.vie = m.age + 0.18; break; }
          m.etat = 2; m.vie = m.age + ECLAIR; m.fondu = 0.08; m.apres = 0.001; m.priorite = 1;
          frappe(m, state);
          break;
        }
        case 'zone_tick':
          if (e.genre === 'colonne_feu') {
            const y = K.sol(e.x, e.z), r = e.rayon;
            colonnes.pose(FEU, e.x, y - 0.1, e.z, { ay: 5.6, r0: r * 0.62, r1: r * 0.34, e0: r * 0.86, e1: r * 0.5, vie: 0.95 }, C.feu);
            colonnes.pose(FEU, e.x, y - 0.1, e.z, { ay: 3.4, r0: r * 0.5, r1: r * 0.7, e0: r * 1.02, e1: r * 1.1, vie: 0.6, retard: 0.05 }, C.feuVif);
            K.onde(e.x, e.z, r * 1.35, C.feuVif, 0.5); K.brulure(e.x, e.z, r * 1.02, 3.6); K.flammes(e.x, y + 0.2, e.z, 9, 6, 0.42, C.feu, 3); K.sparks(e.x, y + 0.6, e.z, 12, 9, 0.075, C.feuVif); K.volute(e.x, y + 1.4, e.z, 5, r * 0.4, 0.8, C.cendre, 0.55, 2.4);
            const o = K.eclat(e.x, y + 1, e.z, 2.1, C.feuVif, 0.26); P[o + ROT] = 0;
          } else if (e.genre === 'pluie_fleches' && e.hits) K.dust(e.x, K.sol(e.x, e.z), e.z, 4, 2.4, 0.3);
          break;
        case 'zone_fin': { const m = marques.cherche(e.uid); if (m) { m.nature = ''; marques.retire(m); } break; }
        case 'piege_ferme': {
          const w = K.monstre(state, e.targetId), x = w ? w.x : e.x, z = w ? w.z : e.z, y = K.sol(x, z);
          K.eclat(x, y + 0.4, z, 0.8, C.acier, 0.26); K.sparks(x, y + 0.35, z, 9, 6, 0.06, C.or); K.dust(x, y, z, 7, 2.6, 0.4); K.onde(e.x, e.z, 1.9, C.or, 0.35);
          break;
        }
        case 'explosion': explosion(e); break;
        case 'onde': {                              // Onde froide : le sol gèle, une couronne de pics jaillit, un muret de givre s'écarte
          const y = K.sol(e.x, e.z), r = e.rayon;
          marques.pose(GIVRE, e.x, e.z, r, C.givre, VIE(2.2, 0.8, 1, 0.24, rand())); K.onde(e.x, e.z, r * 1.12, C.neige, 0.45);
          colonnes.pose(VAGUE, e.x, y - 0.12, e.z, { ay: 1.35, r0: 0.7, e0: r, vie: 0.5 }, C.givre);
          gel.t = 0.0001; gel.x = e.x; gel.z = e.z; gel.r = r; K.flocons(e.x, y + 0.6, e.z, 10, 2.4); K.glacons(e.x, y + 0.4, e.z, 6, 5, 0.17);
          break;
        }
        default:
      }
    },
    update(dt, state) {
      annonces(dt, state); zonesAuSol(state); volees(dt);
      for (let i = 0; i < filets.length; i++) {      // les lests de la Nasse, au bord du filet
        const f = filets[i];
        if (f.t <= 0) continue;
        f.t -= dt;
        const k = min(1, (DUREE_FILET - f.t) * 6), a1 = min(1, f.t * 3);
        for (let j = 0; j < 8; j++) { const a = j * TOUR / 8, x = f.x + sin(a) * f.r * k, z = f.z + cos(a) * f.r * k; objets.pose('lest', x, K.sol(x, z) + 0.06 + 0.9 * sin(k * PI), z, a, 0, 0, a1); }
      }
      if (gel.t > 0) {                              // les pics de l'Onde froide : ils poussent du centre vers le bord, puis fondent
        gel.t += dt;
        const n = K.eco ? 14 : 22, vie = 1.5;
        for (let i = 0; i < n; i++) {
          const bord = i % 3 !== 0, a = i * 2.399 + 0.4, d = gel.r * (bord ? 0.80 + 0.14 * hache(i, 2) : 0.42 + 0.25 * hache(i, 2)), t = gel.t - d * 0.035;
          if (t < 0) continue;
          const s = smooth(0, 0.10, t) * (1 + 0.25 * Math.exp(-t * 14)) * (1 - smooth(vie * 0.62, vie, t)), x = gel.x + sin(a) * d, z = gel.z + cos(a) * d, h1 = (bord ? 0.62 : 0.42) + 0.42 * hache(i, 4);
          if (s > 0.01) objets.pose('pic', x, K.sol(x, z) - 0.05, z, a, 0.42, 0, h1 * 0.9 * s, h1 * 1.35 * s, h1 * 0.9 * s);
        }
        if (gel.t > vie + 0.3) gel.t = 0;
      }
    },
    clear() { for (const f of volee) f.on = false; for (const f of filets) f.t = 0; gel.t = 0; },
  };

  function explosion(e) {
    const { x, z } = e, y = K.sol(x, z), r = e.rayon || 3;
    switch (e.genre) {
      case 'nasse': {
        marques.pose(FILET, x, z, r, C.corde, VIE(DUREE_FILET, 0.4, 1, 0.22, 0.4, 0, 0, 1));
        const f = filets.find((q) => q.t <= 0) || filets[0]; f.t = DUREE_FILET; f.x = x; f.z = z; f.r = r;
        K.onde(x, z, r * 1.1, C.feuille, 0.4, 0.8); K.dust(x, y, z, 10, 5, 0.42); K.volute(x, y + 0.2, z, 6, r * 0.5, 0.42, C.poison, 0.6, 0.8); K.leaves(x, z, 6, r * 0.7, 2);
        break;
      }
      case 'cendres': case 'brasier':
        K.onde(x, z, r, C.feuVif, 0.42); K.flammes(x, y + 0.4, z, 10, e.genre === 'brasier' ? 6 : 5, 0.36, C.feu, 2.2); K.eclat(x, y + 0.8, z, 1.25, C.feu, 0.3); K.sparks(x, y + 0.6, z, 9, 8, 0.065, C.feuVif); K.brulure(x, z, r * 0.6, 2.2);
        K.volute(x, y + 0.6, z, 4, 0.8, 0.6, C.cendre, 0.55, 1.8);
        break;
      case 'contagion': K.onde(x, z, r, C.poison, 0.55, 0.8); K.volute(x, y + 0.3, z, 9, r * 0.45, 0.5, C.poison, 0.72, 1); K.drops(x, y + 0.6, z, 6, 2.4, C.poisonSombre); break;
      case 'eclats': K.onde(x, z, r, C.glace, 0.4); K.anneau(x, y + 0.9, z, 1.6, C.glace, 0.35); K.sparks(x, y + 0.9, z, 12, 8, 0.07, C.glace); break;
      default: K.onde(x, z, r, C.creme, 0.4); K.dust(x, y, z, 8, 3, 0.4);
    }
  }
}

