// Ce que fait un corps, image après image : marcher, garder, frapper, encaisser, tomber. Le héros (hero.js) et les figurants (figurant.js) le conduisent en remplissant `A`.
import * as THREE from 'three';
import { N, RACINE, HANCHES, BASSIN, TORSE, TETE, MAIN_D, MAIN_G, PIED_D, PIED_G, PRISE, LIBRE, BOUCHE, TAU, lis, mele, meleMain, meleHaut, meleTout, normalise, ajoute, borne, doux, tour, vers } from './posture.js';
import { createMarionnette } from './marionnette.js';
import { createMarche, createAppuis } from './marche.js';
import { createCape } from './cape.js';
import { FREIN, SONNE, BOND, mort, releve } from './corps.js';
import { EPEE } from './epee.js';
import { ARC } from './arc.js';
import { BATON } from './baton.js';
import { VIDE } from './libre.js';
import { repasDe, DESCENTE, RELEVEE, reste, machoire } from './repas.js';

const { sin, cos, abs, min, max, exp, PI } = Math;
export const FAMILLES = { epee: EPEE, arc: ARC, baton: BATON, vide: VIDE };
for (const n in FAMILLES) { const f = FAMILLES[n]; f.chute = mort(f.mort, f.garde); f.debout = releve(f.releve, f.repos); f.repas = repasDe(n, f.repos); }
const TOURS = 6;                  // tours complets pendant le tourbillon : il finit exactement face à son cap
/** Angle du tourbillon à l'instant t d'une durée T : il se lance, tourne rond, puis freine. */
export function angleTourbillon(t, T) {
  const n = max(1, Math.round(TOURS * T / 3)), a = 0.26, b = 0.45, w = (n * TAU) / (T - (a + b) / 2);
  if (t <= a) return (w * t * t) / (2 * a);
  if (t <= T - b) return w * (t - a / 2);
  const r = max(0, T - t); return n * TAU - (w * r * r) / (2 * b);
}

/** cape : la simuler. fin : les détails qu'on ne voit que de près (pente sous chaque pied, petites secousses). */
export function createActeur(corps, { cape: avecCape = true } = {}) {
  const pantin = createMarionnette(corps), cape = avecCape ? createCape(corps, pantin) : null, { group } = corps;
  /** Le dernier pied posé, pour la poussière et le bruit. */
  const pas = { n: 0, x: 0, z: 0, side: 1 }, marche = createMarche(), appuis = createAppuis(pas, marche), sols = [0, 0], O = { dt: 0, spin: 0, nx: 0, nz: 0, debout: 1 };
  const P = new Float32Array(N), S = new Float32Array(N), B = new Float32Array(N), avant = new Float32Array(N), depart = new Float32Array(N), ajout = new Float32Array(N), voulu = new Float32Array(N), assis = new Float32Array(N), S0 = new Float32Array(N);
  let F = VIDE, temps = 0, garde = 0, vivant = true, coup = null, coupT = 9, coupFondu = 1, coupVite = 1, incT = 0, incG = null, inc = 0;
  let paradeT = 9, freinT = 9, morT = 9, releveT = 9, tenue = 0, tourne = 0, spin = 0, fonce = 0, vol = 0, volK = 0, volT = 9, sonne = 0, surPlace = false, souffleT = 0, calme = 0, regard = 0, regardY = 0, flane = 0;
  let repasK = 0, repasV = 0, repasT = 0, repasSuite = 1, mache = 0;                                    // le repas : 0 debout, 1 à genoux ; à quelle vitesse ; où il en est ; il enchaîne sur un autre (0 à 1)
  let fleche = null, flash = 0, grimace = 0, clin = 2, cligne = 0, ferme = 0;
  const choc = new Float32Array(4), chocV = new Float32Array(4), ex = { fache: 0, effort: 0, surpris: 0, triste: 0, content: 0 };   // petites secousses à ressort : [buste avant/arrière, buste gauche/droite, hanches, main gauche]

  /** Les commandes, à remplir avant chaque anime(). */
  const A = {
    x: 0, z: 0, yaw: 0, map: null, vivant: true, deadT: 0, combat: false,
    coupT: -1,                    // instant du coup en cours (−1 : il avance tout seul)
    incante: null, incanteK: 0,   // geste d'incantation (0 à 1)
    tient: false,                 // garde maintenue (mur d'acier, voile, bouclier levé d'un garde)
    tourbillon: null, charge: false, bond: null,
    repas: -1,                    // il mange : depuis combien de temps (s) ; −1 : non
    sonne: 0, regardX: null, regardY: 0, attitude: null, attitudeK: 1, flaner: true,
  };

  function habille() {
    pantin.mesure(); F = FAMILLES[pantin.famille] || VIDE; cape?.mesure(!!corps.equipement?.dos);
    if (!cape) for (const n in corps.os) if (/^cape/.test(n)) { const b = corps.os[n]; b.quaternion.copy(corps.repos[n].lq); b.updateMatrix(); }
    avant.set(F.repos); coup = null; coupT = 9; inc = tenue = 0; incG = null; paradeT = freinT = 9; fleche = null; flane = 0;
  }
  /** Lance un coup : [geste, instant où il touche]. impact : l'instant voulu, le geste s'étire en conséquence. */
  function frappe(g, impact) { coup = g[0]; coupT = 0; coupFondu = 0; coupVite = g[1] > 0 && impact > 0 ? g[1] / impact : 1; depart.set(avant); }

  /** Renonce au coup en cours (étourdi, interrompu). */
  function annule() { if (coup) { depart.set(avant); coupFondu = 0; coupT = coup.fin; coupVite = 1; A.coupT = -1; } }

  function anime(dt) {
    const { x, z, yaw, map } = A, charge = A.charge, whirl = A.tourbillon, bond = A.bond, echelle = group.scale.y, J = pantin.L.jambe * echelle; temps += dt;
    marche.suit(dt, x, z, yaw, charge || !!bond, J);
    if (marche.saute) { if (cape) cape.prete = false; pantin.neuf(); }
    const { bouge, course } = marche;

    // — Ce qui commence, ce qui finit —
    if (A.vivant !== vivant) { vivant = A.vivant; depart.set(avant); coup = null; coupT = 9; if (vivant) { releveT = 0; surPlace = !marche.saute; if (cape) cape.prete = false; } else { morT = 0; paradeT = freinT = releveT = 9; } }
    if (coup) coupT = A.coupT >= 0 ? A.coupT * coupVite : coupT + dt * coupVite;
    paradeT += dt; freinT += dt; volT += dt;
    const combat = vivant && (A.combat || charge || !!whirl), v = combat ? 5 : -2.2; garde = borne(garde + dt * v, 0, 1);

    // — Au repos ou en garde, à l'arrêt ou en course —
    const g = garde * garde * (3 - 2 * garde);
    lis(F.mise, g, P); lis(F.miseCourse, g, S);
    mele(P, S, RACINE, TORSE, bouge); meleHaut(P, S, max(course, bouge * (0.3 + 0.4 * g)));
    marche.foulee(P, g, F.bras, J, corps.robe);
    if (F.marche) F.marche(P, marche, g);

    // — Respirer, changer d'appui, regarder au loin de temps en temps —
    souffleT += dt * (1.9 + 1.2 * garde);
    const repos = 1 - bouge, souffle = sin(souffleT);
    calme = bouge > 0.1 || combat ? 0 : calme + dt;
    P[TORSE] += repos * 0.016 * souffle; P[TETE] -= repos * 0.014 * souffle; P[MAIN_D + 1] += repos * 0.012 * souffle; P[MAIN_G + 1] += repos * 0.013 * souffle;
    const appui = sin(temps * 0.7) * repos * (1 - g); P[HANCHES] += 0.018 * appui; P[BASSIN + 2] += 0.028 * appui; P[TORSE + 2] -= 0.034 * appui;
    if (A.attitude) { const w = A.attitudeK * repos; lis(A.attitude, (temps * 0.12) % A.attitude.fin, S); meleTout(P, S, w); P[TORSE] += w * 0.016 * souffle; P[MAIN_D + 1] += w * 0.008 * souffle; P[MAIN_G + 1] += w * 0.008 * souffle; }
    const cyc = calme % 8.5, cyc2 = calme % 21, loin = A.regardX === null && A.flaner ? (doux(cyc, 2.6, 3.2) - doux(cyc, 4.1, 4.6) * 2 + doux(cyc, 5.7, 6.3)) * repos * 0.75 : borne(A.regardX || 0, -1.25, 1.25);
    regard += (loin - regard) * vers(dt, 7); regardY += ((A.regardX === null ? 0 : borne(A.regardY, -0.6, 0.6)) - regardY) * vers(dt, 7);
    flane += ((F.flane && A.flaner ? doux(cyc2, 8.6, 9.6) - doux(cyc2, 17, 18) : 0) - flane) * vers(dt, calme ? 9 : 13);
    if (F.flane && flane > 0.003) { lis(F.flane, flane, S); const w = doux(flane, 0, 0.12); meleHaut(P, S, w); }
    P[TETE + 1] += 0.8 * regard; P[TORSE + 1] += 0.18 * regard; P[TETE] -= 0.04 * abs(regard) + 0.7 * regardY;
    // en garde : petit rebond sur les jambes
    const saute = abs(sin(temps * 4.2)) * repos * g; P[HANCHES + 1] += 0.024 * saute - 0.01 * g * repos; P[MAIN_D + 2] += 0.02 * sin(temps * 4.2) * repos * g;

    voulu.fill(0);
    // — Incanter : le haut du corps suit le geste, les jambes restent libres —
    if (A.incante && vivant) { incG = A.incante; incT = A.incanteK; inc += (1 - inc) * vers(dt, 18); } else inc = max(0, inc - dt * (coupT < 0.3 ? 30 : 5));
    if (inc > 0.003 && incG) { lis(incG, incT, S); meleHaut(P, S, inc); ajoute(voulu, S, RACINE, TORSE, inc); ajoute(voulu, S, PIED_D, PRISE, inc * (1 - bouge)); }
    // — Garde tenue : mur d'acier, voile —
    tenue += ((A.tient && vivant ? 1 : 0) - tenue) * vers(dt, A.tient ? 16 : 9);
    if (tenue > 0.003) { S.set(F.tenue || F.garde); S[TORSE + 1] -= marche.bas * 0.8; meleHaut(P, S, tenue); const w = tenue * (1 - bouge * 0.6); mele(P, S, HANCHES, TORSE, w * 0.7); mele(P, S, PIED_D, PRISE, tenue * (1 - bouge)); }

    // — Un coup : le haut du corps remplace, hanches et pieds s'ajoutent —
    let force = 0;
    if (coup && coupT < coup.fin + 0.24 && vivant && !whirl) {
      coupFondu = min(1, coupFondu + dt / 0.06); force = 1 - doux(coupT, coup.fin - 0.08, coup.fin + 0.24);
      lis(coup, coupT, S); ajoute(voulu, S, RACINE, TORSE, force); ajoute(voulu, S, PIED_D, PRISE, force * (1 - bouge));
      if (coupFondu < 1) { B.set(depart); meleHaut(B, S, coupFondu); S.set(B, 0); }
      S[TORSE + 1] -= marche.bas * 0.8; meleHaut(P, S, force);
    } else coup = null;
    // — Le bouclier (ou ce qui en tient lieu) levé un instant —
    const fp = F.parade.fin;
    if (paradeT < fp && vivant) {
      const w = doux(paradeT, 0, 0.07) * (1 - doux(paradeT, fp - 0.16, fp)), libre = (1 - force) * w; lis(F.parade, paradeT, S);
      if (F === EPEE) { mele(P, S, TORSE, MAIN_D, libre); meleMain(P, S, MAIN_D, libre); meleMain(P, S, MAIN_G, w); normalise(P); } else meleHaut(P, S, libre);
      ajoute(voulu, S, RACINE, TORSE, w * (1 - tourne)); ajoute(voulu, S, PIED_D, PRISE, libre * (1 - bouge));
    }
    // — Tourbillon —
    tourne += ((whirl ? 1 : 0) - tourne) * vers(dt, whirl ? 24 : 13);
    if (whirl) spin = angleTourbillon(whirl.t, whirl.dur || 3); else if (spin) { spin = tour(spin) * exp(-dt * 14); if (abs(spin) < 1e-3) spin = 0; }
    if (tourne > 0.002) {
      S.set(F.tourbillon || EPEE.tourbillon); const p = sin(spin * 2 + 0.6), pd = max(0, p), pg = max(0, -p);
      S[PIED_D + 1] = 0.1 * pd; S[PIED_G + 1] = 0.1 * pg; S[PIED_D + 3] = 0.25 + 0.4 * pd; S[PIED_G + 3] = 0.25 + 0.4 * pg; S[HANCHES + 1] += 0.025 * abs(p);
      meleTout(P, S, tourne); P[RACINE + 3] += tourne * marche.dirZ * min(0.14, marche.vitesse * 0.026); P[RACINE + 4] -= tourne * marche.dirX * min(0.14, marche.vitesse * 0.026);
    }
    // — Charge —
    fonce += ((charge ? 1 : 0) - fonce) * vers(dt, charge ? 26 : 9);
    if (fonce > 0.002) { S.set(F.charge || EPEE.charge); S[HANCHES + 1] -= 0.05 * marche.rebond; S[MAIN_D + 2] += 0.1 * sin(marche.w); S[TORSE + 1] += 0.1 * cos(marche.w); mele(P, S, RACINE, TORSE, fonce); meleHaut(P, S, fonce * (1 - force)); }
    // — Bond : ramassé, groupé en l'air, amorti —
    if (bond) { if (volT > 0.5 || volK < 0.2) pas.n++; volK = 1; volT = 0; vol = borne(bond.t / max(0.05, bond.dur), 0, 1); } else volK = max(0, 1 - doux(volT, 0.02, 0.22));
    if (volK > 0.002) { lis(BOND, bond ? vol : 1, S); mele(P, S, RACINE, MAIN_D, volK); mele(P, S, PIED_D, PRISE, volK); if (F.bond && force < 0.5) { S.set(F.bond); mele(P, S, TORSE + 1, TETE, volK * (1 - force)); meleMain(P, S, MAIN_D, volK * (1 - force)); meleMain(P, S, MAIN_G, volK * (1 - force)); mele(P, S, PRISE, N, volK); normalise(P); } }
    if (freinT < FREIN.fin && vivant) { lis(FREIN, freinT, S); ajoute(voulu, S, RACINE, TORSE, 1 - bouge * 0.7); ajoute(voulu, S, PIED_D, PRISE, 1 - bouge); }
    sonne += (A.sonne - sonne) * vers(dt, 9);
    if (sonne > 0.003) { const b = sin(temps * 2.6); ajoute(P, SONNE, RACINE, MAIN_D, sonne); P[TORSE + 2] += sonne * 0.07 * b; P[TETE + 2] += sonne * 0.12 * sin(temps * 2.6 - 0.7); P[HANCHES] += sonne * 0.03 * b; P[MAIN_D + 1] -= sonne * 0.16; P[MAIN_G + 1] -= sonne * 0.16; }

    // les ajouts sont légèrement filtrés : aucun à-coup quand deux gestes s'enchaînent
    const kA = vers(dt, 50); for (let i = 0; i < PRISE; i++) ajout[i] += (voulu[i] - ajout[i]) * kA;
    ajoute(P, ajout, RACINE, TORSE, 1); ajoute(P, ajout, PIED_D, PRISE, 1);

    // — Manger : un genou à terre. Rien ne le retient : dès qu'il bouge ou se bat, il est debout en deux dixièmes de seconde —
    const mange = vivant && A.repas >= 0, vise = mange ? 1 / DESCENTE : -(1 + 1.3 * max(bouge, g)) / RELEVEE;
    repasV += borne(vise - repasV, -90 * dt, 90 * dt); repasK = vivant ? borne(repasK + repasV * dt, 0, 1) : 0; if (repasK === 0 || repasK === 1) repasV = 0;   // s'il change d'avis en route, il freine d'abord
    if (repasK > 0) {
      if (mange) { if (A.repas < repasT && repasK > 0.05) { assis.set(S0); repasSuite = 0; } repasT = A.repas; }
      lis(F.repas[corps.robe ? 1 : 0], repasT, S); if (repasSuite < 1) { repasSuite = min(1, repasSuite + dt / 0.3); B.set(assis); meleTout(B, S, doux(repasSuite, 0, 1)); S.set(B); }
      S0.set(S); const w = doux(repasK, 0, 1), libre = 1 - abs(S[BOUCHE]);
      S[TORSE] += 0.02 * souffle; S[HANCHES + 1] += 0.004 * souffle; S[TETE + 1] += 0.4 * regard * libre; S[TETE] += 0.035 * mache * libre;
      meleTout(P, S, w); P[PIED_D + 1] += 0.07 * sin(PI * w);                                     // le pied arrière passe au-dessus du sol
      if (pantin.famille === 'arc') P[MAIN_G] += 0.1 * sin(PI * w);                                // et l'arc au large des genoux
    } else repasT = 0;

    // — Se relever, tomber : tout le corps —
    if (releveT < F.debout.fin) { releveT += dt * (1 + 2.2 * bouge); lis(F.debout, releveT, S); meleTout(P, S, (1 - doux(releveT, F.debout.fin - 0.25, F.debout.fin)) * (1 - 0.8 * bouge));
      if (surPlace && releveT < 0.4) { S.set(P); P.set(depart); meleTout(P, S, doux(releveT, 0, 0.4)); } }   // pas déplacé entre-temps : du sol au genou, sans saut
    if (!vivant) { morT += dt; lis(F.chute, max(A.deadT, 0), S); const w = doux(morT, 0, 0.12); if (w < 1) { P.set(depart); meleTout(P, S, w); } else P.set(S); }
    avant.set(P);

    // — Secousses —
    for (let reste = min(dt, 0.1); reste > 1e-6;) { const s = min(reste, 1 / 90); reste -= s; for (let i = 0; i < 4; i++) { chocV[i] += (-340 * choc[i] - 21 * chocV[i]) * s; choc[i] += chocV[i] * s; } }
    const kc = vivant ? 1 : 0.3;
    P[TORSE] -= choc[0] * kc; P[TORSE + 1] += choc[1] * kc; P[TETE] -= choc[0] * 0.7 * kc; P[TETE + 1] += choc[1] * 0.6 * kc; P[TETE + 2] += choc[1] * 0.5 * kc;
    P[HANCHES + 1] -= choc[2] * kc; P[HANCHES + 2] -= abs(choc[0]) * 0.14 * kc; P[MAIN_G + 2] -= choc[3] * 2 * kc; P[MAIN_G + 1] += choc[3] * 0.5 * kc;

    // — Du personnage au monde : les pieds sur la terre, les os en place —
    const y = map ? map.height(x, z) : 0, sy = sin(yaw), cy = cos(yaw); group.position.set(x, y + (bond ? 4 * (bond.haut ?? 0.5) * vol * (1 - vol) : 0), z); group.rotation.y = yaw;
    if (map) { const e = 0.3, hx = map.height(x + e, z) - map.height(x - e, z), hz = map.height(x, z + e) - map.height(x, z - e); O.nx = (hx * cy - hz * sy) / (2 * e); O.nz = (hx * sy + hz * cy) / (2 * e); } else O.nx = O.nz = 0;
    appuis.tient(dt, P, marche, A, map, y, J, sols, !vivant || tourne > 0.05 || !!bond || (releveT < 0.6 && bouge < 0.1));
    O.dt = dt; O.spin = spin * (vivant ? 1 : 0); O.debout = bond ? 0 : vivant ? 1 : 1 - doux(A.deadT, 0.4, 0.8);
    pantin.jambes[0].sol = sols[0] / echelle; pantin.jambes[1].sol = sols[1] / echelle;
    pantin.applique(P, O);
    if (pantin.famille === 'arc') montreFleche(vivant && P[LIBRE] > 0.6);
    visage(dt);
    const inv = dt > 1e-5 ? 1 / dt : 0; cape?.update(dt, y, marche.mx * inv, marche.mz * inv);
  }
  function montreFleche(oui) { if (oui !== fleche) corps.fleche((fleche = oui)); }

  /** Clignements, regard, sourcils ; les yeux se ferment quand il tombe. */
  function visage(dt) {
    clin -= dt; if (clin < -0.13) clin = 1.6 + 2.6 * (0.5 + 0.5 * sin(temps * 12.9898)); grimace = max(0, grimace - dt * 3);
    cligne += ((vivant ? (clin < 0 ? 1 : 0.75 * doux(grimace, 0.1, 0.6)) : doux(morT, 0.15, 0.5)) - cligne) * vers(dt, 45);
    if (abs(cligne - ferme) > 0.01 || ferme > 0.01) corps.exprime('cligne', (ferme = cligne));
    if (repasK > 0.5 && vivant) { const k = machoire(repasT); mache += (k - mache) * vers(dt, 30); corps.exprime('content', ex.content); ouvre(mache); } else if (mache) { mache = 0; corps.exprime('content', ex.content); }
    const incanter = inc > 0.3 ? 0.6 : 0; vise('fache', vivant ? max(garde * 0.55, ex.vFache || 0) : 0, dt); vise('effort', vivant ? max(grimace, force01(), incanter) : 0, dt); vise('triste', vivant ? 0 : 0.5, dt); vise('content', vivant && !garde ? ex.vContent || 0 : 0, dt);
    corps.regarde(borne(regard * 0.32 + sin(temps * 0.9) * 0.03, -0.36, 0.36), borne(regardY * 0.4, -0.25, 0.25));
    if (flash > 0) { flash = max(0, flash - dt * 8); corps.setFlash(flash * flash * 0.6); }
  }
  /** Les coins de la bouche descendent et se rapprochent : il mord, il mâche. Après exprime(), qui les remet en place. */
  function ouvre(k) {
    if (k < 0.01) return; const { bouche_l: l, bouche_r: r } = corps.os, tete = corps.repos.Head.q;
    l.position.add(coin.set(-0.003 * k, -0.0065 * k, 0.001 * k).applyQuaternion(versTete.copy(tete).invert())); r.position.add(coin.set(0.003 * k, -0.0065 * k, 0.001 * k).applyQuaternion(versTete));
  }
  const coin = new THREE.Vector3(), versTete = new THREE.Quaternion();
  /** Combien de pain il a en main : 0 (rien) à 1 (entier). */
  const painReste = () => (repasK > 0.7 && vivant ? reste(repasT) : 0);
  const force01 = () => (coup && coupT < 0.4 ? 0.8 : 0);
  function vise(nom, but, dt) { const w = ex[nom] + (but - ex[nom]) * vers(dt, 14); if (abs(w - ex[nom]) > 0.004 || (w > 0.004 && w < 0.996 && abs(but - w) > 0.004)) { ex[nom] = w; corps.exprime(nom, w); } }

  habille();
  return {
    A, P, pas, pantin, marche, appuis, cape, habille, frappe, annule, anime,
    get famille() { return F; }, get coup() { return coup; },
    get pain() { return painReste(); },
    /** Debout tout de suite : une autre région, une autre partie. */
    debout() { repasK = repasV = 0; },
    pare() { paradeT = 0; }, freine() { freinT = 0; }, humeur(nom, k) { if (nom === 'content') ex.vContent = k; else ex.vFache = k; },
    /** Pousse les ressorts : buste en arrière, buste de côté, hanches, main gauche. */
    choque(a, b, c, d) { chocV[0] += a; chocV[1] += b; chocV[2] += c; chocV[3] += d; }, touche(k = 1) { flash = k; grimace = 1; },
  };
}
