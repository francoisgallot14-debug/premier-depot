// La boussole du haut de l'écran, la carte de la zone (dessinée à l'encre à partir de la vraie carte du jeu)
// et la carte du royaume avec ses cinq Veilleuses.
// Lit : state.map (avec ce que la Blême ferme : map.brume), state.zone, state.decouvertes, state.veilleuses, ZONES, suivi, marqueur et present (core/quetes.js), lanternes (core/camp.js).
// Ce que la Blême cache n'est ni nommé, ni montré du doigt : ni sur la carte, ni par la boussole.
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, memo, texte, classe, auToucher } from './menu.js';
import { butOuvert, reperes } from './journal.js';

const TOUR = Math.PI * 2;
/** Le nord est vers les z négatifs (voir core/zones.js), l'est vers les x positifs. */
const CAPS = [['S', 0], ['E', Math.PI / 2], ['N', Math.PI], ['O', -Math.PI / 2]];
/** Ce point du monde est-il noyé dans la Blême ? (au bord, sur deux mètres, on le devine encore) */
export const noye = (state, p) => p?.x != null && !!state.map?.brume && state.map.brume.dist(p.x, p.z) > 2;

// ───────────────────────── Boussole ─────────────────────────
const PX_RADIAN = 44;          // largeur d'un radian sur le ruban
const DEMI_RUBAN = 58;         // demi-largeur visible

/** Un ruban gradué qui glisse quand on tourne. Le milieu est ce qu'on regarde ; la flamme, l'objectif ; le toit, le refuge. */
export function createBoussole() {
  const e = el('div', 'boussole', { role: 'img', 'aria-label': 'Boussole' }, `<div class="boussole-fenetre"><div class="ruban"></div>
    <i class="repere maison">${icones.icone('refuge')}</i><i class="repere but"><span class="a">${icones.flamme('doree')}</span><span class="b">${icones.flamme('bleue')}</span></i></div><i class="boussole-aiguille"></i><small></small>`);
  const ruban = un(e, '.ruban');
  let html = '';
  for (let t = -1; t <= 1; t++) {
    for (const [nom, a] of CAPS) html += `<b class="${nom === 'N' ? 'nord' : ''}" style="left:${(-(a + t * TOUR) * PX_RADIAN).toFixed(1)}px">${nom}</b>`;
    for (let i = 0; i < 16; i++) if (i % 4) html += `<u style="left:${(-((i / 16 + t) * TOUR) * PX_RADIAN).toFixed(1)}px"${i % 2 ? '' : ' class="demi"'}></u>`;
  }
  ruban.innerHTML = html;
  const glisse = memo((v) => { ruban.style.transform = `translateX(${v / 2}px)`; });
  const repere = (sel) => {
    const r = un(e, sel);
    const place = memo((v) => { r.style.transform = `translateX(${v / 2}px)`; });
    return { ou: 0, place(v) { this.ou = v; place(v); }, la: classe(r, 'la'), bord: classe(r, 'bord') };
  };
  const but = repere('.but'), maison = repere('.maison'), metres = texte(un(e, 'small')), teinte = classe(e, 'prete');
  const pose = (r, cible, yaw, x, z) => {
    if (!cible || cible.x == null) return Infinity;
    const dx = cible.x - x, dz = cible.z - z;
    let d = (Math.atan2(dx, dz) - yaw) % TOUR;
    if (d > Math.PI) d -= TOUR; else if (d < -Math.PI) d += TOUR;
    const px = -d * PX_RADIAN, bord = Math.abs(px) > DEMI_RUBAN - 9;
    r.bord(bord);
    r.place(Math.round((bord ? Math.sign(px) * (DEMI_RUBAN - 9) : px) * 2));
    return Math.hypot(dx, dz);
  };
  return {
    e,
    /** yaw : où regarde la caméra. objectif, refuge : { x, z } ou null. prete : l'objectif est quelqu'un à qui rendre une quête (flamme bleue). */
    met(yaw, x, z, objectif, refuge, prete) {
      let y = yaw % TOUR;
      if (y > Math.PI) y -= TOUR; else if (y < -Math.PI) y += TOUR;
      glisse(Math.round(y * PX_RADIAN * 2));
      const d = pose(but, objectif, y, x, z), chezSoi = pose(maison, refuge, y, x, z);
      but.la(d < Infinity);
      maison.la(chezSoi >= 12 && chezSoi < Infinity && (d === Infinity || Math.abs(maison.ou - but.ou) > 30));       // jamais l'un sur l'autre
      metres(d < 5 || d === Infinity ? '' : `${d > 40 ? Math.round(d / 2) * 2 : Math.round(d)}${nb}m`);
      teinte(!!prete);
    },
  };
}

// ───────────────────────── Dessins à l'encre des lieux ─────────────────────────
// Dans un carré de 32, le pied en bas. p : formes pleines couleur papier, cernées d'encre ; t : traits ; n : noir plein.
const LIEUX = {
  veilleuse: { p: 'M10.5 30L12.6 13H19.4L21.5 30ZM10 13V9.4H12V11H14.6V9.4H17.4V11H20V9.4H22V13Z', t: 'M12 19H20M11.6 24H20.6M14.6 13V17M18 19V24' },
  ruine: { p: 'M3 29V13L7 10.6V17H11V14L14 16V29ZM17 29V8L20 5.6L22 9H26V15L29 18V29Z', t: 'M3 21H9M8 25H14M17 14H22M20 20H29M17 25H24', n: 'M20 29V25.4A2 2 0 0 1 24 25.4V29Z' },
  camp: { p: 'M1.6 28L10 11L18.6 28ZM14.6 28L22 15L30 28Z', t: 'M10 11L11 7.6M22 15L22.8 11.6', n: 'M7.4 28L10 19L12.8 28ZM20 28L22 21.6L24.2 28Z' },
  taniere: { p: 'M1.6 29C2.6 17 7 8 13 9C16 4.6 22 7 23.4 11C28 13 30 21 30.4 29Z', t: 'M6 21L9 17M24 16L27 21M14 10L15 13', n: 'M9.6 29C9.4 21 12.4 16.6 16 16.6S22.6 21 22.4 29L20 26L18 29L16 25.6L14 29L12 26Z' },
  cabane: { p: 'M6 29V17H26V29ZM2.6 18.4L16 6.6L29.4 18.4L27 20L16 11L5 20ZM21 10V5H24V12.6Z', t: 'M9.4 22H13.4V26H9.4ZM22.6 3.4C23.6 1.6 21.6 1 22.6 -.6', n: 'M17.4 29V21.4H22V29Z' },
  cercle: { p: 'M2 25L3 15L6.6 14L7.4 25ZM9.4 21L10 9L14 7.6L15 21ZM17.4 21L18 8.6L22 9.6L22.6 21ZM24.6 25L25.4 14.6L29 16L30 25ZM12 30L13 23L18.6 22L20 30Z', t: 'M4.6 17V22M12.6 11V17M20 12V18M27.4 18V23' },
  eau: { p: 'M2 22C2 15 30 15 30 22S2 29 2 22Z', t: 'M8 21C10 19.6 12 22.4 14 21S18 19.6 20 21M13 25C15 23.6 17 26.4 19 25S22 24 23 25M20.6 5A5.4 5.4 0 1 0 24.6 13A6 6 0 0 1 20.6 5Z' },
  ponton: { p: 'M2 17H19V20.4H2ZM17 25C22 27 27 27 31 24.6L29 29.4H19Z', t: 'M4.6 20.4V28M10 20.4V28M15.6 20.4V26M24 25V12M24 13L29 21H24M2 30C4 28.6 6 31.4 8 30S12 28.6 14 30' },
  cimetiere: { p: 'M3 28V17A4 4 0 0 1 11 17V28ZM21 28V17A4 4 0 0 1 29 17V28ZM14 28V14H10.6V10.6H14V6H18V10.6H21.4V14H18V28Z', t: 'M5 20H9M5 23H9M23 20H27M23 23H27' },
  arbre: { p: 'M14 30L14.6 20C6 21 2 15 6 11C5 5 12 2 16 4.6C21 1.6 28 5 26.4 11C30.6 15 26 21 17.8 20L18.6 30Z', t: 'M9 20V26L10.6 24.6M22.6 19.6V25L24.4 23.6M12 11C13 13 15 13 16 11M20 13C21 14.6 23 14.6 24 13' },
  epave: { p: 'M3 21C8 24 20 25 29 18L26 28C18 31 9 30 5 28Z', t: 'M14 23L10 4M10.6 7L20 10L12.6 15M8 26L23 25M2 31C4 29.6 6 32 8 31S12 29.6 14 31' },
  champignons: { p: 'M9 29L10 19H15L16 29ZM3 19C3 11 22 11 22 19C18 21 7 21 3 19ZM21 29L21.6 22.6H25L25.6 29ZM17.6 23C18 17.6 29 17.6 29.4 23C27 24.4 20 24.4 17.6 23Z', t: 'M8 16A1 1 0 1 0 10 16A1 1 0 1 0 8 16M14 15A1.4 1.4 0 1 0 16.8 15A1.4 1.4 0 1 0 14 15' },
  arche: { p: 'M3 30V14C3 6 10 2.6 16 2.6S29 6 29 14V30H23V15C23 10.6 20 8.6 16 8.6S9 10.6 9 15V30Z', t: 'M3 19H9M23 19H29M10 5.4L12 9.4M22 5.4L20 9.4M16 2.6V8.6' },
  cache: { p: 'M2 29L10 9L14 17L19 6L30 29Z', t: 'M10 9L11 16M19 6L20.4 14M12 24L18 30M18 24L12 30' },
  nid: { p: 'M3 22C6 31 26 31 29 22C24 25 8 25 3 22ZM9 22.4C8 16 14 13 15 22.8ZM16 22.8C15.6 14.6 23 15 22.6 22.4Z', t: 'M4 20L9 24M28 20L23 24M6 28L13 25M26 28L19 25M12 3C9 1 6 2 4 4.6C7 4 8 5 9 7L12 6L15 7C16 5 17 4 20 4.6C18 2 15 1 12 3Z' },
  fort: { p: 'M3 29V11H5V13H7.6V11H10V17H22V11H24.4V13H27V11H29V29Z', t: 'M13 17V14.6H15V17M17 17V14.6H19V17M5 20H8M24 20H27M16 9V2L22 4.4L16 6.6', n: 'M13 29V24.4A3 3 0 0 1 19 24.4V29Z' },
};

/** Les couleurs de lavis de chaque pays. */
const LAVIS = {
  foret: { sol: '116,132,58', sombre: '78,98,44', eau: '82,128,140', arbre: '126,142,70' },
  marais: { sol: '112,130,98', sombre: '70,92,78', eau: '78,116,116', arbre: '122,132,92' },
  cols: { sol: '150,172,190', sombre: '96,124,152', eau: '150,196,214', arbre: '118,142,140' },
};
const ENCRE = '#3a2414', PAPIER = '#f0e2bf';

/** Dés à nous : le même dessin à chaque fois. */
const des = (g) => () => (g = (g * 16807) % 2147483647) / 2147483647;

/** Trait de plume le long d'une ligne [[x,y],…] : tremble un peu, change d'épaisseur. */
function plume(g, pts, { l = 1.2, tremble = 0.7, tirets = null, h = des(9) } = {}) {
  g.lineCap = g.lineJoin = 'round';
  if (tirets) g.setLineDash(tirets);
  g.beginPath();
  pts.forEach(([x, y], i) => { const a = x + (h() - 0.5) * tremble * 2, b = y + (h() - 0.5) * tremble * 2; if (i) g.lineTo(a, b); else g.moveTo(a, b); });
  g.lineWidth = l;
  g.stroke();
  g.setLineDash([]);
}

/** Petits signes d'arbres, de rochers et de sommets. (x, y) : le pied ; s : la taille. */
const SIGNES = {
  sapin(g, x, y, s) { g.beginPath(); g.moveTo(x, y - s * 1.7); g.lineTo(x + s * 0.62, y - s * 0.3); g.lineTo(x - s * 0.62, y - s * 0.3); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - s * 0.3); g.lineTo(x, y); g.moveTo(x + s * 0.08, y - s * 1.2); g.lineTo(x + s * 0.36, y - s * 0.42); g.stroke(); },
  chene(g, x, y, s) { g.beginPath(); g.arc(x - s * 0.34, y - s * 0.72, s * 0.4, 1.9, 4.8); g.arc(x + s * 0.02, y - s * 1.12, s * 0.44, 3.5, 6); g.arc(x + s * 0.38, y - s * 0.7, s * 0.4, 4.9, 1.4); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - s * 0.4); g.lineTo(x, y); g.moveTo(x + s * 0.5, y - s * 0.85); g.arc(x + s * 0.3, y - s * 0.75, s * 0.24, -0.5, 1.2); g.stroke(); },
  bouleau(g, x, y, s) { g.beginPath(); g.ellipse(x, y - s * 0.95, s * 0.36, s * 0.66, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - s * 0.7); g.lineTo(x, y); g.stroke(); },
  saule(g, x, y, s) { g.beginPath(); g.arc(x, y - s * 0.85, s * 0.6, Math.PI, 0); g.lineTo(x + s * 0.6, y - s * 0.2); g.lineTo(x - s * 0.6, y - s * 0.2); g.closePath(); g.fill(); g.beginPath(); g.arc(x, y - s * 0.85, s * 0.6, Math.PI, 0); for (const k of [-0.6, -0.3, 0.3, 0.6]) { g.moveTo(x + s * k, y - s * 0.85); g.lineTo(x + s * k * 1.08, y - s * 0.16); } g.moveTo(x, y - s * 0.6); g.lineTo(x, y); g.stroke(); },
  mort(g, x, y, s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 1.2); g.moveTo(x, y - s * 0.6); g.lineTo(x + s * 0.45, y - s * 1.15); g.moveTo(x, y - s * 0.75); g.lineTo(x - s * 0.42, y - s * 1.2); g.stroke(); },
  mont(g, x, y, s) { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 1.15); g.lineTo(x + s * 0.05, y - s * 0.85); g.lineTo(x + s * 0.3, y - s * 1.35); g.lineTo(x + s * 1.1, y); g.fill(); g.stroke(); g.beginPath(); for (const [a, b, c, d] of [[0.34, -1.15, 0.52, -0.5], [0.52, -0.95, 0.74, -0.35], [-0.2, -0.95, -0.08, -0.5], [0.7, -0.6, 0.9, -0.15]]) { g.moveTo(x + s * a, y + s * b); g.lineTo(x + s * c, y + s * d); } g.stroke(); },
};

/** Dessine un lieu : son pied au point (x, y), `t` pixels de large. */
function dessineLieu(g, genre, x, y, t, allumee) {
  const d = LIEUX[genre] || LIEUX.cercle, k = t / 32;
  g.save();
  g.translate(x - t / 2, y - t * 0.92);
  g.scale(k, k);
  g.lineJoin = g.lineCap = 'round';
  const p = new Path2D(d.p);
  g.strokeStyle = PAPIER; g.lineWidth = 7; g.stroke(p);
  g.strokeStyle = ENCRE; g.fillStyle = '#f7ecd0'; g.lineWidth = 3; g.stroke(p); g.fill(p);
  g.save(); g.clip(p); g.fillStyle = 'rgba(120,78,36,.2)'; g.fillRect(17, -4, 20, 40); g.restore();
  if (d.n) { g.fillStyle = ENCRE; g.fill(new Path2D(d.n)); }
  g.lineWidth = 1.3; g.stroke(new Path2D(d.t));
  if (genre === 'veilleuse') {
    if (allumee) {
      g.fillStyle = 'rgba(255,170,50,.28)'; g.beginPath(); g.arc(16, 3, 12, 0, 7); g.fill();
      const f = new Path2D('M16 -8C19 -3 21.6 -1 21 3.4C20.4 6.6 18.4 8 16 8S11.6 6.6 11 3.4C10.6 .6 13 0 13.8 -2.4C15.6 -3.6 16.2 -5.6 16 -8Z');
      g.lineWidth = 2; g.stroke(f); g.fillStyle = '#f0942c'; g.fill(f); g.fillStyle = '#ffe08a'; g.fill(new Path2D('M16 0C17.8 2 18.6 3 18.2 5C17.8 6.6 17 7.4 16 7.4S14.2 6.6 13.8 5C13.6 3.2 15.6 2.4 16 0Z'));
    } else g.stroke(new Path2D('M15 6C12 3 18 1 15.6 -2S19 -6 17 -9'));
  }
  g.restore();
}

const doux = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const PAYS = 115;                                // m : la moitié du carré où l'on peint le voile, un point par mètre
let peint = { brume: null, toile: null };
/** La Blême, peinte une fois pour toutes les tailles de carte : un lavis froid qui sèche en gardant un bord plus foncé, et déborde un peu du pays. */
function peintBrume(brume, rayon) {
  if (peint.brume === brume) return peint.toile;
  const N = PAYS * 2, toile = peint.brume ? peint.toile : document.createElement('canvas');
  toile.width = toile.height = N;
  const g = toile.getContext('2d'), image = g.createImageData(N, N), p = image.data;
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q += 4) {
    const x = i + 0.5 - PAYS, z = j + 0.5 - PAYS, loin = Math.hypot(x, z) - rayon;
    if (loin > 11) continue;
    // le bord ondule, comme au bout d'un pinceau trop mouillé
    const d = brume.dist(x, z) + Math.sin(x * 0.43 + z * 0.17) * 0.8 + Math.sin(z * 0.51 - x * 0.23 + 2) * 0.8;
    if (d < -2.2) continue;
    const seche = Math.exp(-(((d - 0.9) / 1.5) ** 2)), tache = 0.5 + 0.25 * Math.sin(x * 0.11 + z * 0.07 + 1) + 0.25 * Math.sin(z * 0.13 - x * 0.05), f = 0.62 * tache + 0.3 * Math.min(1, d / 34);
    p[q] = 238 - 40 * f - 78 * seche; p[q + 1] = 241 - 31 * f - 62 * seche; p[q + 2] = 238 - 23 * f - 52 * seche;
    p[q + 3] = 249 * doux((d + 2.2) / 5.4) * (1 - doux((loin - 2) / 9));
  }
  g.putImageData(image, 0, 0);
  peint = { brume, toile };
  return toile;
}
/** Trois nuages de brume, à la plume et au lavis, dans un carré de 64 : des ronds [x, y, r], et les boucles tracées dedans [x, y, r, de, à]. Le pied s'efface : le nuage de devant le recouvre. */
const NUAGES = [
  { ronds: [[14, 34, 8], [25, 25, 11], [40, 23, 12.5], [52, 33, 8.5], [33, 35, 12]], boucles: [[25, 26, 5.6, 2.6, 6], [41, 25, 7, 3.1, 7.4], [41.4, 26.4, 3.2, 4.4, 8.4]] },
  { ronds: [[12, 36, 6.5], [21, 29, 9], [33, 21, 11], [44, 30, 9.5], [54, 37, 6], [32, 36, 12]], boucles: [[33, 23, 6.4, 2.4, 6.8], [32.6, 24.2, 2.9, 3.8, 8], [21, 31, 4.6, 2.8, 5.9]] },
  { ronds: [[18, 32, 9.5], [33, 28, 11], [47, 34, 8], [31, 37, 10]], boucles: [[19, 33.4, 5, 2.4, 6.6], [34, 29.4, 6, 3.2, 7.6], [34.4, 30.6, 2.7, 4.6, 8.6]] },
];
function peintNuage({ ronds, boucles }, l) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = Math.ceil(l);
  g.scale(l / 64, l / 64);
  g.lineCap = 'round';
  const tour = () => { g.beginPath(); for (const [x, y, r] of ronds) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } };
  tour(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(86,104,118,.6)'; g.stroke();
  const f = g.createLinearGradient(0, 11, 0, 48);
  f.addColorStop(0, '#fdfdf9'); f.addColorStop(0.45, '#eef1ee'); f.addColorStop(1, '#c3cfd4');
  g.fillStyle = f; tour(); g.fill();
  g.strokeStyle = 'rgba(82,100,114,.5)'; g.lineWidth = 1.15;
  for (const [x, y, r, de, a] of boucles) { g.beginPath(); g.arc(x, y, r, de, a); g.stroke(); }
  const pied = g.createLinearGradient(0, 28, 0, 47);
  pied.addColorStop(0, '#000'); pied.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = pied; g.fillRect(0, 0, 64, 64);
  return c;
}
/** Pose le voile sur la carte : la peinture, une mer de nuages plus serrée au fond qu'au bord, et son nom là où elle est la plus large (dans l'image). Rend la place que prend ce nom, ou null. */
function dessineBrume(g, brume, { X, Y, k, t, rayon, marge }) {
  const h = des(907), l = 2 * PAYS * k, poses = [], plus = g.getTransform().a;
  g.save();
  g.imageSmoothingQuality = 'high';
  g.drawImage(peintBrume(brume, rayon), X(-PAYS), Y(-PAYS), l, l);
  let large = 0, ou = null;                      // où écrire son nom : il faut de la place à gauche et à droite aussi
  const cote = (50 * t) / k, vide = (x, z) => Math.min(brume.dist(x, z), rayon + 9 - Math.hypot(x, z), marge(x, z) + 3);
  for (let z = -rayon - 4, rang = 0; z <= rayon + 4; z += 7.4, rang++) for (let x = -rayon - 6 + (rang % 2) * 6; x <= rayon + 6; x += 12) {
    const px = x + (h() - 0.5) * 6, pz = z + (h() - 0.5) * 4, a = h(), b = h(), d = brume.dist(px, pz), bord = rayon - Math.hypot(px, pz);
    if (bord > -2 && d > 1.6 && marge(px, pz) > -20) poses.push([px, pz, Math.min(1, 0.45 + d / 16), d < 5 ? 14 + a * 6 : 16 + a * a * 15, b]);
    const v = Math.min(vide(x, z), vide(x - cote, z) + 5, vide(x + cote, z) + 5);
    if (v > large) { large = v; ou = [x, z]; }
  }
  const nuages = NUAGES.map((n) => peintNuage(n, 27 * k * plus));
  poses.sort((a, b) => a[1] - b[1]);
  for (const [x, z, fort, large, b] of poses) {
    const w = large * k;
    g.save(); g.translate(X(x), Y(z)); if (b > 0.5) g.scale(-1, 1);
    g.globalAlpha = fort; g.drawImage(nuages[Math.floor(b * 6) % 3], -w / 2, -w * 0.54, w, w);
    g.restore();
  }
  if (large * k > 15 * t) {
    const x = X(ou[0]), y = Y(ou[1]), fond = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    fond.addColorStop(0, 'rgba(247,249,246,.95)'); fond.addColorStop(0.55, 'rgba(247,249,246,.8)'); fond.addColorStop(1, 'rgba(247,249,246,0)');
    g.save(); g.translate(x, y); g.scale(66 * t, 25 * t); g.fillStyle = fond; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    g.font = `italic 700 ${(25 * t).toFixed(1)}px Grenze, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = `${(1.6 * t).toFixed(1)}px`;
    g.fillStyle = '#4a6170'; g.fillText('La Blême', x, y);
    g.restore();
    return [x - 52 * t, y - 14 * t, x + 52 * t, y + 14 * t];
  }
  g.restore();
  return null;
}

/** Coupe un nom trop long en deux lignes, au milieu. */
function coupe(nom) {
  if (nom.length < 17) return [nom];
  const mots = nom.split(' ');
  let a = mots.shift();
  while (mots.length > 1 && a.length + mots[0].length / 2 < nom.length / 2) a += ` ${mots.shift()}`;
  return [a, mots.join(' ')];
}

/** Un endroit où l'on n'est pas encore allé : un rond de plume pâle, et « ? ». */
function dessineInconnu(g, x, y, t) {
  g.save();
  g.translate(x, y);
  g.beginPath(); g.arc(0, 0, 10 * t, 0, 7);
  g.fillStyle = 'rgba(247,236,208,.8)'; g.fill();
  g.setLineDash([3.4 * t, 2.6 * t]); g.lineWidth = 1.3 * t; g.strokeStyle = 'rgba(92,62,34,.7)'; g.stroke();
  g.font = `700 ${(16 * t).toFixed(1)}px Grenze, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(92,62,34,.85)'; g.fillText('?', 0, 0.5 * t);
  g.restore();
}

/**
 * Les lieux dont une quête acceptée a parlé : un but s'y trouve, ou son nom est dans le texte. On les nomme avant d'y être allé.
 * @returns {Set<string>} des id de lieux de la zone
 */
export function lieuxDits(R, state, zone) {
  const dits = new Set(), ids = [...Object.keys(state.quetes.encours), ...state.quetes.faites].filter((id) => R.QUETES[id]);
  const proche = (p, l) => !!p && Math.hypot(p.x - l.x, p.z - l.z) <= l.r;
  for (const id of ids) {
    const q = R.QUETES[id], ici = q.buts.filter((b) => (b.zone || q.zone) === zone.id), dit = JSON.stringify([q.textes.propose, q.buts.map((b) => [b.texte, b.indice?.nom])]);
    for (const l of zone.lieux) {
      if (dits.has(l.id)) continue;
      const nom = l.nom.replace(/^(?:Le |La |Les |L’)/, '');
      if ((q.zone === zone.id && dit.includes(nom)) || ici.some((b) => [b.lieu, ...(b.lieux || [])].some((x) => x && (x === l.id || proche(zone.points.find((o) => o.id === x), l)))
        || (b.type === 'tuer' && b.n === 1 && proche(zone.meutes.find((m) => m.espece === b.espece && (!b.unique || m.nom === b.unique)), l)))) dits.add(l.id);
    }
  }
  return dits;
}

const AUTOUR = 15, PRES = 2.5;      // m de brume autour de ce qui est ouvert ; et jamais plus près que tant de fois la zone entière
/**
 * De quoi placer un point du monde sur l'image. k : pixels par mètre ; t : l'échelle des dessins.
 * Tant que la Blême ferme presque tout, on regarde de près ce qui est ouvert ; la carte recule à mesure que la zone s'ouvre.
 * `serre` : on ne voit pas toute la zone. `marge(x, z)` : à combien de mètres ce point est du bord de l'image.
 */
export function placeDe(W, H, zone, brume) {
  const tout = zone.rayon + 11, loin = Math.min(W, H) / 2 / tout;
  let k = loin, x0 = 0, z0 = 0;
  if (brume) {
    const b = [Infinity, -Infinity, Infinity, -Infinity], prend = (x, z, r) => { b[0] = Math.min(b[0], x - r); b[1] = Math.max(b[1], x + r); b[2] = Math.min(b[2], z - r); b[3] = Math.max(b[3], z + r); };
    for (const f of brume.formes) { const r = f.at(-1) + AUTOUR; prend(f[0], f[1], r); if (f.length > 3) prend(f[2], f[3], r); }
    const [g, d, n, s] = b.map((v) => Math.max(-tout, Math.min(tout, v)));
    k = Math.max(loin, Math.min(loin * PRES, W / (d - g), H / (s - n)));
    // au milieu de ce qui est ouvert, sans montrer du papier vide au-delà du pays quand on peut l'éviter
    const centre = (a, c, demi) => { const m = Math.max(0, tout - demi / k); return Math.max(-m, Math.min(m, (a + c) / 2)); };
    x0 = centre(g, d, W / 2); z0 = centre(n, s, H / 2);
  }
  return { X: (x) => W / 2 + (x - x0) * k, Y: (z) => H / 2 + (z - z0) * k, k, t: (Math.min(W, H) / 346) * Math.min(1.25, (k / loin) ** 0.3), rayon: zone.rayon, serre: k > loin * 1.01, marge: (x, z) => Math.min(W / 2 / k - Math.abs(x - x0), H / 2 / k - Math.abs(z - z0)) };
}
/** Dessine toute la zone, telle que placeDe la pose. `dits` : voir lieuxDits. `reperes` : [{x, z}], les épingles et la flèche posées par-dessus (les noms les évitent). `veilleurs` : [{x, z, nom}], les lanternes plantées et qui veille à côté. Rend les noms écrits : [{ nom, b: [x0, y0, x1, y1] }]. */
function dessineZone(g, W, H, state, zone, place, dits, reperes, veilleurs) {
  const map = state.map, { X, Y, k, t, rayon } = place, cx = X(0), cy = Y(0), h = des(4242), c = LAVIS[zone.theme] || LAVIS.foret;
  const decouverts = new Set(state.decouvertes || []);
  g.clearRect(0, 0, W, H);
  g.lineJoin = g.lineCap = 'round';

  // le bord du pays, tracé d'une main qui tremble un peu
  const bord = [];
  for (let i = 0; i <= 120; i++) { const a = (i / 120) * TOUR, r = (rayon + 3 + Math.sin(a * 7 + 1) * 1.3 + Math.sin(a * 13) * 0.9 + (h() - 0.5) * 0.7) * k; bord.push([cx + Math.sin(a) * r, cy + Math.cos(a) * r]); }
  const contour = new Path2D(`M${bord.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`);
  // lavis : plus sombre au bord, comme une encre qui sèche
  g.save();
  g.clip(contour);
  const fond = g.createRadialGradient(cx, cy, rayon * k * 0.2, cx, cy, rayon * k * 1.04);
  fond.addColorStop(0, `rgba(${c.sol},.2)`); fond.addColorStop(0.8, `rgba(${c.sol},.34)`); fond.addColorStop(1, `rgba(${c.sombre},.6)`);
  g.fillStyle = fond; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const a = h() * TOUR, d = Math.sqrt(h()) * rayon * k, r = (8 + h() * 26) * t; g.fillStyle = `rgba(${h() > 0.45 ? c.sombre : '250,240,205'},.07)`; g.beginPath(); g.ellipse(cx + Math.sin(a) * d, cy + Math.cos(a) * d, r, r * 0.7, h() * 3, 0, 7); g.fill(); }
  // clairières
  for (const cl of map.glades) { const r = cl.r * k * 1.25, d = g.createRadialGradient(X(cl.x), Y(cl.z), 0, X(cl.x), Y(cl.z), r); d.addColorStop(0, 'rgba(250,238,200,.75)'); d.addColorStop(1, 'rgba(250,238,200,0)'); g.fillStyle = d; g.fillRect(X(cl.x) - r, Y(cl.z) - r, 2 * r, 2 * r); }

  // les eaux : d'abord tout le contour, puis l'intérieur, pour que les ronds se fondent
  const ronds = (liste, plus) => { g.beginPath(); for (const e of liste) { g.moveTo(X(e.x) + e.r * k + plus, Y(e.z)); g.ellipse(X(e.x), Y(e.z), e.r * k + plus, e.r * k * 0.97 + plus, 0, 0, 7); } };
  const eaux = zone.eaux || [], iles = zone.iles || [];
  if (eaux.length) {
    g.fillStyle = ENCRE; ronds(eaux, 1.1); g.fill();
    g.fillStyle = '#e4dcbd'; ronds(eaux, 0); g.fill('nonzero');
    g.fillStyle = `rgba(${c.eau},.5)`; ronds(eaux, 0); g.fill('nonzero');
    g.strokeStyle = zone.gel ? 'rgba(255,255,255,.8)' : 'rgba(38,66,72,.5)'; g.lineWidth = 0.9;
    for (const e of eaux) {
      for (let i = 0; i < e.r * 0.55; i++) {
        const a = h() * TOUR, d = Math.sqrt(h()) * (e.r - 2) * k, x = X(e.x) + Math.sin(a) * d, y = Y(e.z) + Math.cos(a) * d, l = 3.4 * t;
        g.beginPath();
        if (zone.gel) { g.moveTo(x - l, y + l * 0.6); g.lineTo(x + l, y - l * 0.6); } else { g.moveTo(x - l, y); g.quadraticCurveTo(x - l / 2, y - 2 * t, x, y); g.quadraticCurveTo(x + l / 2, y + 2 * t, x + l, y); }
        g.stroke();
      }
    }
    if (iles.length) { g.fillStyle = ENCRE; ronds(iles, 1); g.fill(); g.fillStyle = '#e8dfb9'; ronds(iles, 0); g.fill(); g.fillStyle = `rgba(${c.sol},.25)`; ronds(iles, 0); g.fill(); }
  }
  g.restore();

  // le tour : l'encre du bord, et des hachures vers l'extérieur
  g.strokeStyle = ENCRE;
  plume(g, bord, { l: 1.5, tremble: 0.2, h });
  g.globalAlpha = 0.45;
  for (let i = 0; i < 120; i += 1) { const [x, y] = bord[i], a = (i / 120) * TOUR, l = (3 + h() * 4) * t; g.beginPath(); g.moveTo(x + Math.sin(a) * 2, y + Math.cos(a) * 2); g.lineTo(x + Math.sin(a) * l, y + Math.cos(a) * l); g.lineWidth = 0.8; g.stroke(); }
  g.globalAlpha = 1;

  // les sentiers : une bande claire, puis des tirets d'encre
  for (const s of map.trails) { const pts = s.map((p) => [X(p.x), Y(p.z)]); g.strokeStyle = 'rgba(248,236,200,.92)'; plume(g, pts, { l: 5.4 * t, tremble: 0, h }); }
  for (const s of map.trails) { const pts = s.map((p) => [X(p.x), Y(p.z)]); g.strokeStyle = '#8a5530'; plume(g, pts, { l: 1.9 * t, tremble: 0.25, tirets: [4.6 * t, 3.4 * t], h }); }

  // falaises : la crête, et des hachures dans la pente
  for (const f of zone.falaises || []) {
    g.strokeStyle = ENCRE;
    plume(g, f.map(([x, z]) => [X(x), Y(z)]), { l: 1.7 * t, tremble: 1, h });
    for (let i = 0; i < f.length - 1; i++) {
      const [ax, az] = f[i], [bx, bz] = f[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 2.2);
      for (let j = 0; j < n; j++) { const q = (j + h() * 0.6) / n, x = X(ax + (bx - ax) * q), y = Y(az + (bz - az) * q), d = (4 + h() * 4.6) * t; g.globalAlpha = 0.7; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (h() - 0.5) * 2, y + d); g.stroke(); g.globalAlpha = 1; }
    }
  }

  // ce qui prend de la place : les lieux connus, le refuge, les passages
  const refuge = map.refuge || zone.refuge, camp = refuge.r * k, montres = zone.lieux.filter((l) => !noye(state, l)), passages = zone.passages.filter((p) => !noye(state, p));
  const lieux = montres.filter((l) => decouverts.has(l.id) || l.genre === 'veilleuse');
  const inconnus = montres.filter((l) => !lieux.includes(l) && (l.genre !== 'cache' || dits.has(l.id)));      // une cachette ne se montre pas toute seule
  const prises = [...lieux.map((l) => ({ x: X(l.x), y: Y(l.z), r: 17 * t })), ...inconnus.map((l) => ({ x: X(l.x), y: Y(l.z), r: 12 * t })), { x: X(refuge.x), y: Y(refuge.z), r: Math.max(17 * t, camp) }, ...passages.map((p) => ({ x: X(p.x), y: Y(p.z), r: 11 * t })), ...veilleurs.map((l) => ({ x: X(l.x), y: Y(l.z), r: 9 * t }))];

  // arbres et sommets, du plus loin au plus près
  const signes = [], pas = 8.4 * t, grille = new Set();
  for (const b of zone.relief?.bosses || []) if (b.h > 6 && Math.hypot(b.x, b.z) < 99) for (let i = 0; i < 4; i++) { const a = h() * TOUR, d = h() * b.r * 0.55; signes.push(['mont', b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, 8 + h() * 4]); }
  for (const a of map.trees) {
    const x = X(a.x), y = Y(a.z);
    if (a.edge && Math.hypot(a.x, a.z) > rayon + 9) continue;
    const cle = Math.floor(x / pas) * 1000 + Math.floor(y / pas);
    if (grille.has(cle) || map.sentier(a.x, a.z) < 2.9 || map.brume?.dist(a.x, a.z) > 4) continue;
    grille.add(cle);
    signes.push([a.type, a.x, a.z, (4.3 + (a.scale || 1) * 1.7) * (a.scale > 1.45 ? 1.25 : 1)]);
  }
  for (const r of map.rocks) if (r.r > 0.85 && h() > 0.5 && !noye(state, r)) signes.push(['rocher', r.x, r.z, 2 + r.r * 1.4]);
  signes.sort((a, b) => a[2] - b[2]);
  g.strokeStyle = '#4a321d'; g.lineWidth = 0.95 * Math.max(1, t * 0.9);
  for (const [type, x, z, s] of signes) {
    const px = X(x), py = Y(z), T = s * t;
    if (prises.some((p) => Math.hypot(px - p.x, py - T * 0.6 - p.y) < p.r + T * 0.5)) continue;
    g.fillStyle = type === 'mont' ? '#eef0ea' : type === 'rocher' ? '#ded3b6' : `rgb(${zone.theme === 'cols' ? '214,220,206' : zone.theme === 'marais' ? '204,206,160' : '207,206,142'})`;
    if (type === 'rocher') { g.beginPath(); g.moveTo(px - T, py); g.lineTo(px - T * 0.5, py - T * 0.9); g.lineTo(px + T * 0.4, py - T * 0.8); g.lineTo(px + T, py); g.closePath(); g.fill(); g.stroke(); } else (SIGNES[type] || SIGNES.chene)(g, px, py, T);
  }

  const bleme = map.brume && dessineBrume(g, map.brume, place);
  if (place.serre) {                             // le pays continue sous les bords de l'image : ils s'estompent dans le papier
    g.save(); g.globalCompositeOperation = 'destination-out';
    const b = 20 * t;
    for (const [x0, y0, x1, y1] of [[0, 0, b, 0], [W, 0, W - b, 0], [0, 0, 0, b], [0, H, 0, H - b]]) { const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, '#000'); f.addColorStop(0.25, 'rgba(0,0,0,.72)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    g.restore();
  }

  // les lieux
  const allumee = (state.veilleuses || []).includes(zone.id);
  for (const l of lieux) dessineLieu(g, l.genre, X(l.x), Y(l.z) + 12 * t, (l.genre === 'veilleuse' ? 38 : 30) * t, allumee);
  for (const l of inconnus) dessineInconnu(g, X(l.x), Y(l.z), t);

  const commun = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  // les noms, là où ils gênent le moins : sur un dessin s'il le faut, jamais sur un autre nom
  const boites = [...prises.map((p) => [p.x - p.r * 0.8, p.y - p.r, p.x + p.r * 0.8, p.y + p.r * 0.8]), ...reperes.map((p) => [X(p.x) - 13, Y(p.z) - (p.moi ? 13 : 34), X(p.x) + 13, Y(p.z) + (p.moi ? 13 : 2)])], noms = [];
  if (bleme) noms.push({ nom: 'La Blême', b: bleme });
  // rose des vents : dans un coin que le pays laisse vide ; de près, le premier coin libre
  const rose = ([x, y]) => [x - 15 * t, y - 28 * t, x + 15 * t, y + 16 * t], coins = [[27 * t, 36 * t], [W - 27 * t, 36 * t], [27 * t, H - 26 * t], [W - 27 * t, H - 26 * t]];
  const [rx, ry] = place.serre ? coins.find((p) => ![...boites, ...noms.map((o) => o.b)].some((o) => commun(o, rose(p)) > 0)) || coins[0] : [Math.min(24 * t, cx - rayon * k * 0.74), Math.max(26 * t, cy - rayon * k * 1.02)];
  noms.push({ nom: 'N', b: rose([rx, ry]) });
  g.textBaseline = 'middle';
  function nomme(nom, x, y, taille, couleur, ecarts) {
    g.font = `700 ${taille}px Grenze, Georgia, serif`;
    const lignes = coupe(nom), l = Math.max(...lignes.map((s) => g.measureText(s).width)), ht = lignes.length * taille * 0.96;
    let choix = null, mieux = Infinity;
    for (const [dx, dy, al, loin] of ecarts) {
      let bx = x + dx * t - (al === 'center' ? l / 2 : al === 'right' ? l : 0);
      bx = Math.max(3, Math.min(W - l - 3, bx));
      const by = Math.max(2, Math.min(H - ht - 2, y + dy * t - ht / 2)), b = [bx - 1, by - 1, bx + l + 1, by + ht + 1];
      let gene = Math.abs(by - (y + dy * t - ht / 2)) * 4 + loin * 3;
      for (const o of boites) gene += commun(b, o);
      for (const o of noms) if (commun(b, o.b) > 0) gene += 2000 + 20 * commun(b, o.b);
      if (gene < mieux - 1) { mieux = gene; choix = [bx, by, b]; }
    }
    noms.push({ nom, b: choix[2] });
    g.textAlign = 'center';
    lignes.forEach((s, i) => { const px = choix[0] + l / 2, py = choix[1] + (i + 0.5) * taille * 0.96; g.strokeStyle = 'rgba(243,231,200,.92)'; g.lineWidth = 3.6; g.strokeText(s, px, py); g.fillStyle = couleur; g.fillText(s, px, py); });
  }
  // tout contre d'abord ; puis un peu plus loin, si tout est pris
  const autour = (r) => [0, 9, 20].flatMap((p) => [[0, r + 11 + p, 'center', p], [0, -r - 11 - p, 'center', p], [r + 4 + p, 0, 'left', p], [-r - 4 - p, 0, 'right', p], [r + p, r + 4 + p, 'left', p], [-r - p, r + 4 + p, 'right', p], [r + p, -r - 4 - p, 'left', p], [-r - p, -r - 4 - p, 'right', p]]);
  const T1 = Math.max(12, 12.6 * Math.min(1.25, t));
  const maison = [X(refuge.x), Y(refuge.z)], bati = (nom) => (map.evolutions || []).some((id) => id.startsWith(nom));
  dessineEnceinte(g, maison[0], maison[1], camp, bati('rempart_') ? 2 : bati('palissade_') ? 1 : 0, t);
  const toit = 30 * t * Math.sqrt(refuge.r / 12.5);
  dessineRefuge(g, maison[0], maison[1], toit);
  nomme(zone.refuge.nom, maison[0], maison[1], T1 + 0.6, '#9c2a20', autour(Math.max(camp, toit * 0.55) / t + 6));
  for (const l of veilleurs) dessineLanterne(g, X(l.x), Y(l.z), 21 * t);
  for (const l of veilleurs) if (l.nom) nomme(l.nom, X(l.x), Y(l.z), T1 - 0.4, '#7a4a12', autour(8));
  for (const l of lieux) nomme(l.nom, X(l.x), Y(l.z), T1, ENCRE, autour(l.genre === 'veilleuse' ? 17 : 13));
  for (const l of inconnus) if (dits.has(l.id)) nomme(l.nom, X(l.x), Y(l.z), T1 - 0.4, '#7d5c39', autour(10));
  for (const p of passages) {
    const a = Math.atan2(p.x, p.z), x = X(p.x), y = Y(p.z);
    g.save(); g.translate(x, y); g.rotate(-a); g.scale(t, t); g.beginPath(); g.moveTo(-5, -7); g.lineTo(0, -4); g.lineTo(5, -7); g.lineTo(5, 1); g.lineTo(9, 1); g.lineTo(0, 11); g.lineTo(-9, 1); g.lineTo(-5, 1); g.closePath(); g.lineWidth = 4; g.strokeStyle = PAPIER; g.stroke(); g.lineWidth = 1.7; g.strokeStyle = ENCRE; g.fillStyle = '#c8573a'; g.stroke(); g.fill(); g.restore();
    nomme(p.nom, x, y, T1 - 0.4, '#8a3a22', autour(12));
  }
  g.save(); g.translate(rx, ry); g.scale(t, t);
  if (place.serre) { const f = g.createRadialGradient(0, -3, 8, 0, -3, 28); f.addColorStop(0, 'rgba(243,231,200,.95)'); f.addColorStop(0.55, 'rgba(243,231,200,.8)'); f.addColorStop(1, 'rgba(243,231,200,0)'); g.fillStyle = f; g.fillRect(-28, -31, 56, 56); }
  g.strokeStyle = ENCRE; g.lineWidth = 1; g.beginPath(); g.arc(0, 2, 11, 0, 7); g.stroke();
  for (let i = 0; i < 4; i++) { g.save(); g.translate(0, 2); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(0, i ? -13 : -17); g.lineTo(3, -3); g.lineTo(0, 0); g.closePath(); g.fillStyle = i ? ENCRE : '#b8342a'; g.fill(); g.beginPath(); g.moveTo(0, i ? -13 : -17); g.lineTo(-3, -3); g.lineTo(0, 0); g.closePath(); g.fillStyle = PAPIER; g.fill(); g.stroke(); g.restore(); }
  g.font = '700 13px Grenze, Georgia, serif'; g.textAlign = 'center'; g.fillStyle = ENCRE; g.fillText('N', 0, -20);
  g.restore();
  return noms;
}
/** Le tour du camp, à sa taille du moment. `stade` : 0, de l'herbe foulée ; 1, une palissade de pieux ; 2, un rempart. */
function dessineEnceinte(g, x, y, r, stade, t) {
  g.save(); g.translate(x, y);
  const sol = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.08);
  sol.addColorStop(0, 'rgba(252,238,196,.95)'); sol.addColorStop(0.8, 'rgba(246,224,170,.75)'); sol.addColorStop(1, 'rgba(246,224,170,0)');
  g.fillStyle = sol; g.beginPath(); g.arc(0, 0, r * 1.08, 0, 7); g.fill();
  g.strokeStyle = ENCRE;
  if (!stade) { g.setLineDash([1.6 * t, 4 * t]); g.globalAlpha = 0.6; }
  g.lineWidth = (stade === 2 ? 3.6 : 1.3) * t; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
  if (stade === 2) { g.strokeStyle = '#e9d3a0'; g.lineWidth = 1.5 * t; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.strokeStyle = ENCRE;
  // des pieux, ou des créneaux
  const n = Math.round((TOUR * r) / ((stade === 2 ? 6.4 : 4.4) * t)), de = stade === 2 ? 1.6 * t : -1.6 * t, a = stade === 2 ? 3.8 * t : 2.6 * t;
  if (stade) { g.lineWidth = (stade === 2 ? 2.8 : 1.4) * t; g.beginPath(); for (let i = 0; i < n; i++) { const s = Math.sin((i / n) * TOUR), c = Math.cos((i / n) * TOUR); g.moveTo(s * (r + de), c * (r + de)); g.lineTo(s * (r + a), c * (r + a)); } g.stroke(); }
  g.restore();
}
/** Une lanterne plantée : un poteau, une petite cage de verre, et sa lueur. */
function dessineLanterne(g, x, y, t) {
  const lueur = g.createRadialGradient(x, y - t * 0.3, 0, x, y - t * 0.3, t * 1.05);
  lueur.addColorStop(0, 'rgba(255,190,70,.85)'); lueur.addColorStop(0.5, 'rgba(255,190,70,.3)'); lueur.addColorStop(1, 'rgba(255,190,70,0)');
  g.fillStyle = lueur; g.fillRect(x - t * 1.05, y - t * 1.35, t * 2.1, t * 2.1);
  g.save(); g.translate(x - t / 2, y - t * 0.8); g.scale(t / 32, t / 32); g.lineJoin = g.lineCap = 'round';
  const poteau = new Path2D('M14.6 31V24H17.4V31Z'), cage = new Path2D('M9.6 9H22.4L21 24H11ZM11 9L16 3L21 9Z'), feu = new Path2D('M16 11C18.6 14.4 19.6 16 19 18.8C18.6 21 17.4 21.8 16 21.8S13.4 21 13 18.8C12.6 16.4 15 15 16 11Z');
  for (const [p, f] of [[poteau, '#9a6a3c'], [cage, '#fff0bd']]) { g.lineWidth = 7; g.strokeStyle = PAPIER; g.stroke(p); g.lineWidth = 3; g.strokeStyle = ENCRE; g.stroke(p); g.fillStyle = f; g.fill(p); }
  g.fillStyle = '#ee8a24'; g.fill(feu);
  g.restore();
}
function dessineRefuge(g, x, y, t) {
  g.save(); g.translate(x - t / 2, y - t * 0.55); g.scale(t / 32, t / 32); g.lineJoin = 'round';
  const murs = new Path2D('M5.6 15H26.4V28H5.6Z'), toit = new Path2D('M16 3.4L30 16.4L27.4 19L16 8.6L4.6 19L2 16.4Z'), chem = new Path2D('M22 5H26V13H22Z');
  g.lineWidth = 7; g.strokeStyle = PAPIER; g.stroke(murs); g.stroke(toit);
  g.lineWidth = 3; g.strokeStyle = ENCRE;
  for (const [p, f] of [[chem, '#c9b48a'], [murs, '#f7ecd0'], [toit, '#c04634']]) { g.stroke(p); g.fillStyle = f; g.fill(p); }
  g.fillStyle = ENCRE; g.fill(new Path2D('M13 28V20H19V28Z'));
  g.restore();
}

// ───────────────────────── Le royaume ─────────────────────────
/** Les cinq Veilleuses. `zone` : son pays dans le jeu ; sans zone, on n'y va pas encore. (x, y) : sur le dessin de 360 × 400. */
const VEILLEUSES = [
  { zone: 'foret', nom: 'Chênebrume', x: 112, y: 92, mot: 'La forêt des vieux chênes. C’est là que tout a commencé.' },
  { zone: 'marais', nom: 'Tristelande', x: 128, y: 206, mot: 'Un marais où l’eau monte sans bruit. On y passe en barque.' },
  { zone: 'cols', nom: 'Givrelune', x: 262, y: 176, mot: 'Les cols du levant, sous la neige. Le premier Guet y dort.' },
  { nom: 'Le Sud', x: 106, y: 326, mot: 'Un feu brûle encore par là-bas. On le voit les nuits claires.' },
  { nom: 'Le bout des terres', x: 238, y: 316, mot: 'La plus vieille des cinq. Elle veille sur la mer.' },
];
const arbreR = (x, y) => `<path d="M${x} ${y}V${y - 4}M${x - 6} ${y - 5}A4 4 0 0 1 ${x - 3} ${y - 11}A4.6 4.6 0 0 1 ${x + 5} ${y - 11}A4 4 0 0 1 ${x + 6} ${y - 5}Z"/>`;
const montR = (x, y, s = 1) => `<path d="M${x - 15 * s} ${y}L${x - 3 * s} ${y - 20 * s}L${x + 2 * s} ${y - 15 * s}L${x + 7 * s} ${y - 25 * s}L${x + 20 * s} ${y}"/><path d="M${x + 8 * s} ${y - 20 * s}L${x + 12 * s} ${y - 9 * s}M${x + 12 * s} ${y - 14 * s}L${x + 16 * s} ${y - 5 * s}M${x - 2 * s} ${y - 16 * s}L${x} ${y - 7 * s}" stroke-width=".9"/>`;
const joncR = (x, y) => `<path d="M${x - 9} ${y}q4.5 -3 9 0t9 0M${x - 3} ${y - 2}V${y - 11}M${x + 1} ${y - 3}V${y - 14}M${x + 5} ${y - 2}V${y - 9}"/><path d="M${x + 1} ${y - 14}v-4" stroke-width="3"/>`;
const vagueR = (x, y) => `<path d="M${x} ${y}q4 -3.4 8 0t8 0" stroke-width="1" opacity=".55"/>`;

function dessineRoyaume(state, choisi) {
  const lit = new Set(state.veilleuses || []), h = des(17);
  const vues = new Set(state.visitees || [state.zone, ...lit]);
  const cote = 'M58 38C84 20 128 24 160 34C190 24 236 26 270 48C308 58 332 92 326 128C340 160 334 204 314 226C322 258 304 290 296 316C286 352 252 374 214 364C184 384 140 380 118 366C82 372 54 346 58 314C38 292 34 258 48 234C28 206 30 170 46 150C26 116 32 60 58 38Z';
  const mers = [[8, 60], [14, 130], [4, 200], [18, 290], [30, 372], [150, 392], [250, 388], [322, 350], [336, 260], [340, 60], [300, 24], [180, 10], [80, 12], [334, 16], [10, 340]].map(([x, y]) => vagueR(x, y)).join('');
  const chemin = 'M112 100C110 136 124 160 128 196M136 204C176 214 212 200 252 182M124 214C108 250 98 286 106 314M116 320C156 334 196 330 228 314M262 188C274 230 262 276 244 304';
  const brume = VEILLEUSES.filter((v) => v.zone && !lit.has(v.zone)).map((v) => { let s = ''; for (let i = 0; i < 7; i++) { const a = h() * TOUR, d = 14 + h() * 34, r = 20 + h() * 20; s += `<circle cx="${(v.x + Math.sin(a) * d).toFixed(0)}" cy="${(v.y + Math.cos(a) * d * 0.7).toFixed(0)}" r="${r.toFixed(0)}" fill="url(#brumeR)"/>`; } return s; }).join('');
  const tour = (v, i) => {
    const allumee = v.zone ? lit.has(v.zone) : true, ici = v.zone && v.zone === state.zone, faible = !v.zone && i === 3 && lit.size >= 3;
    return `<g class="tour${allumee ? ' allumee' : ''}${faible ? ' vacille' : ''}${ici ? ' ici' : ''}" transform="translate(${v.x} ${v.y})">
      ${allumee ? '<circle class="halo" cy="-22" r="36" fill="url(#lueurR)" stroke="none"/>' : ''}
      <path d="M-8 6L-5.4 -13H5.4L8 6Z" fill="#f7ecd0"/><path d="M0 -13H5.4L8 6H0Z" fill="#c9a878" stroke="none" opacity=".55"/><path d="M-8.6 -13V-18H-5.4V-16H-1.8V-18H1.8V-16H5.4V-18H8.6V-13Z" fill="#f7ecd0"/><path d="M-6.4 -5H6.4M-7 0H7" stroke-width="1"/>
      ${allumee ? '<g class="feu-r"><path d="M0 -42C5 -34 9 -31 8 -25C7 -20.6 4 -18.6 0 -18.6S-7 -20.6 -8 -25C-8.8 -29 -5 -30 -3.8 -33.6C-.8 -35 .6 -38.4 0 -42Z" fill="#f0852a"/><path d="M0 -31C3 -27.6 4 -26 3.4 -23C3 -20.8 1.6 -20 0 -20S-3 -20.8 -3.4 -23C-3.8 -25.8 -.6 -27 0 -31Z" fill="#ffe08a" stroke="none"/></g>' : '<path d="M-1 -20C-5 -24 3 -27 0 -31S4 -36 2 -40" stroke-width="1.2" opacity=".6"/>'}
      ${ici ? '<g class="ici-r"><path d="M0 25L-7 14H7Z" fill="#b8342a" stroke-width="1.2" transform="rotate(180 0 19)"/></g>' : ''}</g>`;
  };
  const nom = (v) => `<text x="${v.x}" y="${v.y + (v.zone === state.zone ? 40 : 21)}" class="${v.zone && !vues.has(v.zone) ? 'inconnu' : ''}">${propre(v.nom)}</text>`;
  return `<svg class="royaume-dessin" viewBox="10 8 340 388" role="img" aria-label="Carte du royaume"><defs>
      <radialGradient id="brumeR"><stop stop-color="#eaf6ff" stop-opacity=".62"/><stop offset=".6" stop-color="#dcebf5" stop-opacity=".38"/><stop offset="1" stop-color="#dcebf5" stop-opacity="0"/></radialGradient>
      <radialGradient id="lueurR"><stop stop-color="#ffc04a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb43c" stop-opacity="0"/></radialGradient></defs>
    <g fill="none" stroke="#3a2414" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">
      ${mers}<path d="${cote}" stroke-width="13" stroke="#5e8a92" opacity=".22"/><path d="${cote}" stroke-width="6" stroke="#5e8a92" opacity=".25"/>
      <path d="${cote}" fill="#efe0b8" stroke-width="2"/>
      <path d="M58 40C100 26 150 40 176 70C190 110 160 140 120 142C80 142 46 140 46 118C36 90 40 54 58 40Z" fill="#7c8f42" opacity=".28" stroke="none"/>
      <path d="M52 160C90 146 160 150 186 178C200 220 170 250 120 252C80 254 44 240 44 210Z" fill="#5f8782" opacity=".3" stroke="none"/>
      <path d="M212 92C250 60 316 80 322 130C332 180 322 214 290 226C240 232 206 200 204 160Z" fill="#8fb0c6" opacity=".34" stroke="none"/>
      <g fill="#dfd9a4">${[[74, 66], [92, 58], [140, 60], [156, 74], [70, 96], [84, 116], [146, 104], [160, 122], [128, 128], [62, 122], [178, 90], [92, 136]].map(([x, y]) => arbreR(x, y)).join('')}</g>
      ${[[70, 186], [88, 226], [166, 196], [156, 232], [104, 178], [60, 212], [182, 172]].map(([x, y]) => joncR(x, y)).join('')}
      <g fill="#f4f1e4">${[[236, 110, 1], [276, 96, 1.2], [308, 128, 1], [222, 150, 0.8], [304, 168, 1.1], [296, 208, 0.9], [226, 216, 0.7]].map(([x, y, s]) => montR(x, y, s)).join('')}</g>
      ${[[72, 280], [150, 290], [180, 350], [200, 276], [70, 330], [270, 336], [150, 356]].map(([x, y]) => `<path d="M${x - 12} ${y}q6 -7 12 0q5 -6 11 0" stroke-width="1" opacity=".7"/>`).join('')}
      <path d="${chemin}" stroke="#8a5530" stroke-width="1.8" stroke-dasharray="5 4"/>
      <g stroke="none">${brume}</g>${VEILLEUSES.map(tour).join('')}
    </g><g class="noms-r">${VEILLEUSES.map(nom).join('')}</g>
    ${choisi != null ? `<circle cx="${VEILLEUSES[choisi].x}" cy="${VEILLEUSES[choisi].y - 12}" r="31" fill="none" stroke="#b8342a" stroke-width="1.8" stroke-dasharray="6 5"/>` : ''}
    <g fill="none" stroke="#3a2414" stroke-width="1.2" transform="translate(326 372)"><circle r="12"/><path d="M0 -19L4 0L0 14L-4 0Z" fill="#efe0b8"/><path d="M0 -19L4 0H-4Z" fill="#b8342a"/></g>
  </svg>`;
}

// ───────────────────────── La page ─────────────────────────
export function createCarte({ regles: R }) {
  const e = el('div', 'carte', {}, `
    <header class="page-tete"><h2></h2><p></p></header>
    <div class="carte-vue"><canvas></canvas><div class="carte-points"></div></div>
    <div class="carte-royaume" hidden></div>
    <aside class="carte-legende"><ul></ul><p class="carte-compte"></p></aside>
    <div class="bascule" role="radiogroup" aria-label="Carte montrée"></div>`);
  const vue = un(e, '.carte-vue'), toile = un(e, 'canvas'), points = un(e, '.carte-points'), royaume = un(e, '.carte-royaume');
  const liste = un(e, 'ul'), compte = un(e, '.carte-compte'), titre = un(e, 'h2'), sous = un(e, '.page-tete p');
  let mode = 'zone', etat = null, dessinee = '', pays = null, choisi = null, attend = 0;
  const boutons = [['zone', 'La région'], ['royaume', 'Le royaume']].map(([id, nom]) => {
    const b = bouton('', nom, nom);
    b.setAttribute('role', 'radio');
    auToucher(b, () => { mode = id; montre(); });
    un(e, '.bascule').append(b);
    return [id, b];
  });

  function montre(quete) {
    const zone = R.ZONES?.[etat.zone];
    if (!zone) mode = 'royaume';
    e.dataset.mode = mode;
    for (const [id, b] of boutons) { b.setAttribute('aria-checked', String(id === mode)); b.hidden = id === 'zone' && !zone; }
    vue.hidden = mode !== 'zone'; royaume.hidden = mode === 'zone';
    if (mode === 'royaume') { montreRoyaume(); return; }
    titre.textContent = zone.nom;
    sous.textContent = zone.sousTitre || '';
    const W = vue.clientWidth, H = vue.clientHeight, place = placeDe(W, H, zone, etat.map.brume);
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    // les trois quêtes suivies (celle qu'on a demandé à voir passe devant), et les autres en simples points
    const toutes = reperes(R, etat, ...Object.keys(etat.quetes.encours)).filter((q) => !q.ou.ici || !noye(etat, q.ou)), tenues = toutes.slice(0, 3), voulue = quete && toutes.find((q) => q.id === quete);
    const suivies = voulue && !tenues.includes(voulue) ? [voulue, ...tenues.slice(0, 2)] : tenues, autres = toutes.filter((q) => !suivies.includes(q));
    const epingles = suivies.filter((q) => q.ou.x != null), dits = lieuxDits(R, etat, zone);
    const veilleurs = R.lanternes(etat).map((l) => ({ x: l.x, z: l.z, nom: l.qui === 'lanterne' ? '' : R.PNJS[l.qui]?.nom || '' }));
    const cle = [zone.id, W, H, dpr, etat.map.version, veilleurs.map((l) => `${l.x}${l.nom}`).join(), (etat.decouvertes || []).join(), (etat.veilleuses || []).join(), [...dits].join(), epingles.map((q) => `${Math.round(q.ou.x)},${Math.round(q.ou.z)}`).join(' '), Math.round(etat.hero.x / 12), Math.round(etat.hero.z / 12), !!document.fonts?.check?.('700 12px Grenze')].join('|');
    if (cle !== dessinee || etat.map !== pays) {   // deux parties différentes peuvent avoir la même clé
      dessinee = cle; pays = etat.map;
      // la page s'ouvre d'abord, la carte se dessine juste après : l'ouverture ne s'arrête jamais
      const s = etat, ici = [...epingles.map((q) => q.ou), { x: s.hero.x, z: s.hero.z, moi: true }];
      toile.classList.toggle('neuve', toile.dataset.zone !== zone.id);
      cancelAnimationFrame(attend);
      attend = requestAnimationFrame(() => { attend = requestAnimationFrame(() => {
        toile.width = W * dpr; toile.height = H * dpr;
        const g = toile.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        toile.noms = dessineZone(g, W, H, s, zone, place, dits, ici, veilleurs);       // pour les essais : ce qui est écrit, et où
        toile.dataset.zone = zone.id;
        toile.classList.remove('neuve');
      }); });
    }
    const { X, Y } = place, h = etat.hero, quoi = (q) => (q.prete ? { texte: R.vaVoir(R.QUETES[q.id].rend, 'Retourne') } : butOuvert(q) || {});
    // des épingles au même endroit s'écartent, pour qu'on lise leurs numéros
    const tas = [];
    for (const q of epingles) { const x = X(q.ou.x), y = Y(q.ou.z), t = tas.find((o) => Math.abs(o.x - x) < 22 && Math.abs(o.y - y) < 24); if (t) t.l.push(q); else tas.push({ x, y, l: [q] }); }
    const ecarte = (q) => { const t = tas.find((o) => o.l.includes(q)); return (t.l.indexOf(q) - (t.l.length - 1) / 2) * 24; };
    // ce qui bouge est posé par-dessus le dessin
    const flammes = [...zone.pnj.filter((p) => R.present(etat, p)).map((p) => p.id), zone.tableau.id].map((id) => R.marqueur(etat, id));
    const genre = flammes.includes('prete') && !epingles.some((q) => q.prete && q.ou.ici) ? 'bleue' : flammes.includes('nouvelle') ? 'doree' : '';
    const a = (p) => `left:${X(p.x).toFixed(1)}px;top:${Y(p.z).toFixed(1)}px`;
    points.innerHTML = autres.map((q) => (q.ou.x != null && q.ou.ici ? `<i class="point-autre" style="${a(q.ou)}"></i>` : '')).join('')
      + epingles.map((q) => `<i class="point-but${q.prete ? ' prete' : ''}${q === (voulue || suivies[0]) ? ' premier' : ''}" style="${a(q.ou)}">${q.ou.ici && !q.prete && q.ou.r > 4 ? `<u style="width:${(X(q.ou.r) - X(-q.ou.r)).toFixed(0)}px"></u>` : ''}<b style="margin-left:${ecarte(q)}px">${suivies.indexOf(q) + 1}</b></i>`).join('')
      + (genre ? `<i class="point-flamme" style="left:${(X(zone.refuge.x) + 15 * place.t).toFixed(1)}px;top:${(Y(zone.refuge.z) - 15 * place.t).toFixed(1)}px">${icones.flamme(genre)}</i>` : '')
      + `<i class="point-moi" style="${a(h)}"><svg viewBox="0 0 32 32" style="transform:rotate(${(180 - (h.yaw * 180) / Math.PI).toFixed(0)}deg)"><path d="M16 2L26 27L16 21L6 27Z" fill="#c8402f" stroke="#fff6dc" stroke-width="5" stroke-linejoin="round"/><path d="M16 2L26 27L16 21L6 27Z" fill="#c8402f" stroke="#2a1a0f" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 2L26 27L16 21Z" fill="#8f2219"/></svg></i>`;
    liste.innerHTML = suivies.map((q, i) => `<li class="${q.prete ? 'prete' : ''}${q.id === quete ? ' vue' : ''}"><b>${i + 1}</b><span><strong>${propre(q.titre)}</strong>${propre(quoi(q).texte)}${quoi(q).n > 1 ? ` <em>${quoi(q).compte}/${quoi(q).n}</em>` : ''}${q.ou.zone && !q.ou.ici ? `<small>Ailleurs${nb}: ${propre(R.ZONES[q.ou.zone].nom)}</small>` : ''}</span></li>`).join('') || '<li class="rien"><span>Aucune quête en cours. Au refuge, une flamme dorée brûle au-dessus de ceux qui ont besoin de toi.</span></li>';
    if (autres.length) liste.append(el('li', 'autres', {}, `<b></b><span>${autres.length > 1 ? `${autres.length} autres quêtes, dans ton journal` : 'Une autre quête, dans ton journal'}</span>`));
    const vus = zone.lieux.filter((l) => (etat.decouvertes || []).includes(l.id)).length;
    compte.textContent = etat.map.brume ? `Lieux découverts${nb}: ${vus}. La Blême cache le reste.` : `Lieux découverts${nb}: ${vus} sur ${zone.lieux.length}`;
  }

  function montreRoyaume() {
    const lit = new Set(etat.veilleuses || []);
    titre.textContent = 'Le royaume';
    sous.textContent = 'Cinq feux tiennent la Blême à distance';
    royaume.innerHTML = dessineRoyaume(etat, choisi);
    const boite = el('div', 'royaume-touches');
    VEILLEUSES.forEach((v, i) => {
      const b = bouton('', v.nom, '');
      b.style.left = `${((v.x - 10) / 340) * 100}%`; b.style.top = `${((v.y - 20) / 388) * 100}%`;
      auToucher(b, () => { choisi = choisi === i ? null : i; montreRoyaume(); });
      boite.append(b);
    });
    royaume.append(boite);
    const ici = VEILLEUSES.findIndex((v) => v.zone === etat.zone), v = VEILLEUSES[choisi ?? (ici < 0 ? 0 : ici)], z = R.ZONES?.[v.zone];
    const vacille = !v.zone && v === VEILLEUSES[3] && lit.size >= 3;
    const etatFeu = v.zone ? (lit.has(v.zone) ? 'Rallumée' : 'Éteinte') : vacille ? 'Elle vacille' : 'Elle brûle encore';
    liste.innerHTML = `<li class="feu-dit"><i>${icones.flamme(v.zone && !lit.has(v.zone) ? 'grise' : 'doree')}</i><span><strong>${propre(z?.nom || v.nom)}</strong>${propre(v.mot)}<em>${etatFeu}${z ? ` · niveaux ${z.niveaux[0]} à ${z.niveaux[1]}` : ''}</em></span></li>`;
    const n = VEILLEUSES.filter((x) => !x.zone || lit.has(x.zone)).length;
    compte.textContent = `Veilleuses allumées${nb}: ${n} sur 5`;
  }

  return {
    id: 'carte', nom: 'Carte', e,
    /** `quete` : id d'une quête à mettre en avant (« Voir sur la carte »). */
    ouvre(state, quete) {
      etat = state;
      if (quete) mode = 'zone'; else if (quete === null) mode = 'royaume';
      montre(quete);
      // la police peut arriver après la première image : les noms sont alors redessinés
      document.fonts?.load?.('700 12px Grenze').then(() => { if (!e.hidden && mode === 'zone') montre(quete); }).catch(() => {});
    },
    ferme() { choisi = null; mode = 'zone'; },
  };
}
