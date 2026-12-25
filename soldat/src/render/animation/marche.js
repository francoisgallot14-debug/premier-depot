// Marcher, courir, reculer, faire un pas de côté, se replacer.
// createMarche() lit le déplacement réel et en tire une foulée ; createAppuis() tient les pieds : un pied posé garde SA place dans le monde jusqu'à ce qu'il se lève.
import { HANCHES, BASSIN, TORSE, TETE, RACINE, MAIN_D, MAIN_G, PIED_D, PIED_G, TAU, borne, doux, tour, vers, norme } from './posture.js';

const { sin, cos, abs, min, max, PI, atan2, floor } = Math, J0 = 0.88;

// Le pied en l'air : [instant, place (0 : là où il quitte le sol, 1 : là où il se repose), hauteur (longueurs de jambe), pointe vers le bas (radians)].
const VOL_MARCHE = [[0, 0, 0, 0.95], [0.22, 0.12, 0.075, 1.0], [0.48, 0.5, 0.075, 0.4], [0.76, 0.93, 0.055, -0.16], [0.9, 1.02, 0.025, -0.26], [1, 1, 0, -0.27]];
const VOL_COURSE = [[0, 0, 0.0, 1.0], [0.22, -0.02, 0.2, 1.45], [0.45, 0.36, 0.33, 1.22], [0.7, 0.84, 0.22, 0.42], [0.88, 1.05, 0.09, -0.06], [1, 1, 0, -0.1]];
const K = VOL_MARCHE.length, table = VOL_MARCHE.map((l) => Float32Array.from(l)), PIED = { z: 0, y: 0, tangage: 0 };
/** Une colonne de la table entre les lignes i et i + 1 (Catmull-Rom). `bout` : la pente aux deux bouts. */
function canal(i, k, h, a, b, d, bout) {
  const p0 = table[i], p1 = table[i + 1], droite = (p1[k] - p0[k]) / h, m0 = i ? (p1[k] - table[i - 1][k]) / (p1[0] - table[i - 1][0]) : bout ?? droite, m1 = i < K - 2 ? (table[i + 2][k] - p0[k]) / (table[i + 2][0] - p0[0]) : bout ?? droite;
  return a * p0[k] + b * m0 + (1 - a) * p1[k] + d * m1;
}
/** Où est le pied en l'air à l'instant u (0 à 1) ? `sol` : la vitesse du sol qui défile, pour quitter et retrouver la terre sans à-coup. */
function vole(u, sol) {
  let i = 0; while (i < K - 2 && u > table[i + 1][0]) i++;
  const h = table[i + 1][0] - table[i][0], s = (u - table[i][0]) / h, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * h, d = (s3 - s2) * h;
  PIED.z = canal(i, 1, h, a, b, d, sol); PIED.y = max(0, canal(i, 2, h, a, b, d)); PIED.tangage = canal(i, 3, h, a, b, d);
}

export function createMarche() {
  let lastX = NaN, lastZ = 0, lastYaw = 0;
  const m = {
    vitesse: 0, bouge: 0, course: 0, dirX: 0, dirZ: 1, tourne: 0, elan: 0, virage: 0, bas: 0, phase: 0, appui: 0.6, long: 1.4, w: 0, devant: 1, recule: false, arriere: 0, actif: false, bascule: false, saute: true, mx: 0, mz: 0,
    /** Oublie d'où il venait (apparition, téléportation). */
    recale(x, z, yaw) { lastX = x; lastZ = z; lastYaw = yaw; m.saute = true; m.vitesse = m.bouge = m.course = 0; m.actif = false; },
    /** Lit le déplacement depuis l'image d'avant. rapide : charge ou bond (pas de lissage). */
    suit(dt, x, z, yaw, rapide = false, jambe = J0) {
      m.saute = false; if (!(abs(x - lastX) + abs(z - lastZ) < 5)) m.recale(x, z, yaw);
      const mx = m.mx = x - lastX, mz = m.mz = z - lastZ, dist = norme(mx, mz), inv = dt > 1e-5 ? 1 / dt : 0, sy = sin(yaw), cy = cos(yaw), avant = m.vitesse;
      m.tourne = tour(yaw - lastYaw) * inv; lastX = x; lastZ = z; lastYaw = yaw;
      m.vitesse += (min(dist * inv, rapide ? 30 : 9) - m.vitesse) * vers(dt, rapide ? 40 : 20);
      if (dist > 1e-4 && m.vitesse > 0.15) { const k = m.actif ? vers(dt, 15) : 1; m.dirX += ((mx * cy - mz * sy) / dist - m.dirX) * k; m.dirZ += ((mx * sy + mz * cy) / dist - m.dirZ) * k; }
      const v = m.vitesse;
      m.bouge += (doux(v, 0.15, 1.1) - m.bouge) * vers(dt, 16); m.course += (doux(v, 1.7, 4.4) - m.course) * vers(dt, 11);
      m.elan += (borne((v - avant) * inv * 0.011, -0.2, 0.17) * (rapide ? 0 : 1) - m.elan) * vers(dt, 8);
      m.virage += (borne(m.tourne, -6, 6) * min(v, 6) * 0.0062 - m.virage) * vers(dt, 8);
      // d'où vient-il ? en reculant, tout se joue à l'envers ; de côté, le bassin se tourne vers là où il va
      const angle = atan2(m.dirX, m.dirZ); m.devant = m.dirZ;
      m.recule = abs(angle) > (m.recule ? 1.65 : 1.83);
      m.arriere += ((m.recule ? 1 : 0) - m.arriere) * vers(dt, 12);
      m.bas += (borne(m.recule ? tour(angle + PI) : angle, -1.15, 1.15) * 0.76 * min(1, m.bouge * 1.2) - m.bas) * vers(dt, 12);
      const cote = abs(sin(angle)), C = m.course;
      m.long = v < 8 ? (0.6 + 0.465 * min(v, 6.4)) * (1 - 0.17 * cote) * (1 - 0.14 * m.arriere) * jambe / J0 : 6.4;
      m.appui = v < 8 ? 0.6 - 0.29 * C * (1 - 0.25 * m.arriere) : 0.15;
      // il part du bon pied : celui qui traîne derrière
      const actif = v > (m.actif ? 0.22 : 0.4); m.bascule = actif !== m.actif;
      if (m.bascule && actif) { const [d, g] = m.pieds, gauche = (g.lx - d.lx) * m.dirX + (g.lz - d.lz) * m.dirZ < 0; m.phase = floor(m.phase) + (gauche ? 0.5 : 0) + m.appui + 0.01; }
      m.actif = actif; m.phase += dist / m.long; m.w = m.phase * TAU;
    },
    /** Les deux appuis (voir createAppuis) : ils disent quel pied traîne. */
    pieds: null, rebond: 0,
    /** Écrit la foulée dans P : pieds, hanches, buste, bras. garde : 0 à 1 ; libre : combien les bras balancent ; robe : il en porte une. */
    foulee(P, garde, bras, jambe = J0, robe = false) {
      const { appui, w, course: C, bouge } = m, parcours = appui * m.long / jambe, av = parcours * 0.43, ar = av - parcours, bout = -0.55 * (1 - appui) / appui, dev = borne(m.devant, 0, 1), leve = (1 - 0.42 * (1 - dev)) * (robe ? 0.62 : 1);      // sous une robe, les talons montent moins
      if (m.actif) {
        for (let i = 0; i < K; i++) for (let c = 0; c < 4; c++) table[i][c] = VOL_MARCHE[i][c] + (VOL_COURSE[i][c] - VOL_MARCHE[i][c]) * C;
        for (let i = 0; i < 2; i++) {
          const o = i ? PIED_G : PIED_D, k = i ? 1 : -1; let p = m.phase + (i ? 0.5 : 0), z, y = 0, t; p -= floor(p);
          if (p < appui) { const u = p / appui; z = av - u * parcours; t = u < 0.2 ? table[K - 1][3] * (1 - u / 0.2) : u > 0.5 ? table[0][3] * ((u - 0.5) / 0.5) ** 1.5 : 0; } else { vole((p - appui) / (1 - appui), bout); z = ar + PIED.z * parcours; y = PIED.y * leve; t = PIED.tangage; }
          t *= t > 0 ? 0.35 + 0.65 * dev : dev;                                   // en reculant ou de côté, le pied se déroule moins
          const ecart = (0.085 - 0.035 * C) * k, cy = cos(m.bas), sy = sin(m.bas);
          P[o] = ecart * cy + m.dirX * z; P[o + 1] = y; P[o + 2] = -ecart * sy + m.dirZ * z - sy * k * 0.07 * abs(m.dirX); P[o + 3] = t; P[o + 4] = m.bas + (0.1 - 0.07 * C) * k;
        }
      }
      // le corps porté par la foulée : il s'écrase sur l'appui, s'envole entre deux ; en marchant c'est l'inverse
      const appuiMilieu = w * 2 - appui * TAU, rebond = cos(appuiMilieu), pied = cos(w - appui * PI);
      P[HANCHES + 1] += bouge * (-0.012 - 0.036 * C + (0.013 - 0.054 * C) * rebond);
      P[HANCHES] -= bouge * 0.026 * pied * (1 - 0.35 * C);
      P[BASSIN + 1] += m.bas + bouge * (0.09 + 0.13 * C) * cos(w - 0.25) * borne(0.4 + m.devant, 0, 1);
      P[BASSIN + 2] -= bouge * 0.045 * pied; P[BASSIN] += bouge * C * 0.03 * rebond;
      P[TORSE + 1] -= m.bas * 0.85 + bouge * (0.17 + 0.3 * C) * cos(w - 0.35) * (1 - 0.4 * garde);
      P[TORSE + 2] += bouge * 0.05 * pied; P[TORSE] += bouge * C * 0.045 * rebond - 0.2 * C * m.arriere * bouge;
      P[TETE] -= bouge * C * 0.03 * rebond;
      P[RACINE + 3] += m.elan * 0.8; P[TORSE] += m.elan * 0.5; P[RACINE + 4] -= m.virage;
      const b = bouge * (1 - 0.55 * garde) * (0.1 + 0.2 * C) * cos(w - 0.15), lourd = bouge * C * 0.035 * cos(appuiMilieu - 0.9);
      P[MAIN_D + 2] -= b * bras[0]; P[MAIN_D + 1] += (abs(b) * 0.25 - b * 0.25) * bras[0] - lourd; P[MAIN_G + 2] += b * bras[1]; P[MAIN_G + 1] += (abs(b) * 0.25 + b * 0.25) * bras[1] - lourd;
      m.rebond = rebond;
    },
  };
  return m;
}

const PETIT_PAS = 0.17, LEVE = 0.055;
/** Les deux appuis. pas : le dernier pied posé, pour la poussière et le bruit ({ n, x, z, side }). */
export function createAppuis(pas, marche) {
  const pied = () => ({ pose: false, x: 0, z: 0, h: 0, yaw: 0, t: 1, dur: PETIT_PAS, rx: 0, rz: 0, ryaw: 0, lx: 0, lz: 0, lyaw: 0, y: 0, tangage: 0, ecart: 0, place: false }), F = [pied(), pied()];
  marche.pieds = F;
  function decolle(f, dx, dz, dyaw, dur) { f.pose = false; f.t = 0; f.dur = dur; f.rx = f.lx - dx; f.rz = f.lz - dz; f.ryaw = tour(f.lyaw - dyaw); }
  return {
    F,
    /** Corrige les pieds de P et remplit sols (hauteur du terrain sous chaque pied, relative à y). libre : la posture commande seule (tourbillon, chute, bond). */
    tient(dt, P, m, h, map, y, J, sols, libre) {
      const cy = cos(h.yaw), sy = sin(h.yaw), vite = abs(m.tourne) > 0.25, neuf = m.saute;
      for (let i = 0; i < 2; i++) {
        const f = F[i], g = F[1 - i], o = i ? PIED_G : PIED_D, dx = P[o] * J, dz = P[o + 2] * J, dyaw = P[o + 4], hy = P[o + 1] * J;
        let p = m.phase + (i ? 0.5 : 0); p -= floor(p); const porte = m.actif ? p < m.appui : true;
        if (libre || neuf || !f.place) { f.pose = false; f.t = 1; f.dur = PETIT_PAS; f.rx = f.rz = f.ryaw = 0; f.place = true; f.lx = dx; f.lz = dz; f.lyaw = dyaw; f.y = hy; f.tangage = P[o + 3]; } else if (f.pose) {
          const wx = f.x - h.x, wz = f.z - h.z; f.lx = wx * cy - wz * sy; f.lz = wx * sy + wz * cy; f.lyaw = tour(f.yaw - h.yaw);
          const e = norme(f.lx - dx, f.lz - dz), et = abs(tour(f.lyaw - dyaw)); f.ecart = e + et * 0.2;
          if (m.actif) { if (!porte || norme(f.lx - P[HANCHES] * J, f.lz) > J * 0.86) decolle(f, dx, dz, dyaw, min(0.16, (1 - m.appui) * m.long / max(1, m.vitesse) * 0.55)); }
          // à l'arrêt : un pied trop loin de sa place se lève et se repose, l'un après l'autre
          else if (hy > 0.02 || ((e > (vite ? 0.11 : 0.035) || et > (vite ? 0.36 : 0.12)) && (g.pose || g.t > g.dur * 0.75) && (f.ecart >= g.ecart - 1e-4 || !g.pose))) decolle(f, dx, dz, dyaw, PETIT_PAS);
        } else if (m.bascule) decolle(f, dx, dz, dyaw, PETIT_PAS);
        let leve = 0;
        if (!f.pose && !libre) {
          f.t += dt; const u = min(1, f.t / f.dur), k = 1 - doux(u, 0, 1), but = m.actif ? 0 : borne(m.tourne * 0.1, -0.3, 0.3);          // il se repose un peu en avance sur la rotation
          f.lx = dx + f.rx * k; f.lz = dz + f.rz * k; f.lyaw = dyaw + f.ryaw * k + but * (1 - k);
          if (porte && f.t < f.dur) leve = LEVE * sin(PI * u) * min(1, 0.35 + (norme(f.rx, f.rz) + abs(f.ryaw) * 0.15) * 6);
          if (u >= 1 && porte && hy < 0.02) {
            f.pose = true; f.ecart = 0; f.x = h.x + f.lx * cy + f.lz * sy; f.z = h.z - f.lx * sy + f.lz * cy; f.yaw = h.yaw + f.lyaw; f.h = map ? map.height(f.x, f.z) : 0;
            if (m.actif && m.bouge > 0.4) { pas.n++; pas.side = i ? 1 : -1; pas.x = f.x; pas.z = f.z; }
          }
        }
        P[o] = f.lx / J; P[o + 2] = f.lz / J; P[o + 4] = f.lyaw;
        const k = vers(dt, 45); f.y += ((f.pose ? 0 : hy + leve) - f.y) * (f.pose ? vers(dt, 70) : k); f.tangage += (P[o + 3] - f.tangage) * k;
        if (!libre) { P[o + 1] = f.y / J; P[o + 3] = f.tangage; }
        sols[i] = f.pose ? f.h - y : map && !libre ? map.height(h.x + f.lx * cy + f.lz * sy, h.z - f.lx * sy + f.lz * cy) - y : 0;
      }
    },
  };
}
