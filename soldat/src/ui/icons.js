// Tous les dessins de l'interface, en SVG tracés pour ce jeu. Chaque fonction renvoie une chaîne <svg>.

let compteur = 0;
const n1 = (v) => Math.round(v * 10) / 10;
const rad = (d) => (d * Math.PI) / 180;

/** Croissant effilé autour d'un centre : largeur `w` à l'angle a1 (la tête), zéro à a0 (la queue). Angles en degrés. */
function croissant(cx, cy, R, a0, a1, w, inner = 0.62) {
  const N = 26, ext = [], int = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, a = rad(a0 + (a1 - a0) * k), l = w * Math.pow(k, 0.85);
    ext.push([cx + Math.cos(a) * (R + l * (1 - inner)), cy + Math.sin(a) * (R + l * (1 - inner))]);
    int.push([cx + Math.cos(a) * (R - l * inner), cy + Math.sin(a) * (R - l * inner)]);
  }
  return `M${ext.concat(int.reverse()).map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')}Z`;
}
/** Traînée horizontale effilée, de la pointe (x0) à la tête (x1). */
const trainee = (x0, x1, y, h) => `M${x0} ${y}L${x1} ${y - h / 2}L${x1} ${y + h / 2}Z`;
/** Goutte, pointe en haut, centrée en (x, y), rayon r. */
const goutte = (x, y, r) => `M${x} ${n1(y - r * 1.9)}C${n1(x + r * 0.35)} ${n1(y - r * 1.05)} ${n1(x + r)} ${n1(y - r * 0.55)} ${n1(x + r)} ${n1(y + r * 0.1)}A${r} ${r} 0 1 1 ${n1(x - r)} ${n1(y + r * 0.1)}C${n1(x - r)} ${n1(y - r * 0.55)} ${n1(x - r * 0.35)} ${n1(y - r * 1.05)} ${x} ${n1(y - r * 1.9)}Z`;

// Teintes de chaque sort : clair, moyen, sombre (fond émaillé), encre (contours), halo
export const TEINTES = {
  tourbillon: { clair: '#ffd257', moyen: '#e79a1b', sombre: '#7c4309', encre: '#3d1f05', halo: '#ffcf4a' },
  bouclier: { clair: '#74cdf8', moyen: '#2c80c9', sombre: '#143a78', encre: '#0b1f45', halo: '#7fd4ff' },
  charge: { clair: '#ff9a4c', moyen: '#e2511a', sombre: '#7d1f06', encre: '#3c0e03', halo: '#ff8b3d' },
  bolas: { clair: '#9fd65c', moyen: '#4d8f35', sombre: '#1f4a1c', encre: '#10270e', halo: '#a9e66a' },
  entaille: { clair: '#ee4a63', moyen: '#b31535', sombre: '#56061c', encre: '#2c030e', halo: '#ff5470' },
};

// Le motif de chaque sort, dans un carré de 64
const MOTIFS = {
  tourbillon: (g, t) => {
    const s1 = croissant(32, 32, 26, -226, -62, 13, 0.72), s2 = croissant(32, 32, 26, -46, 118, 13, 0.72);
    const lame = 'M27.8 37L28.4 6.5L32 -1L35.6 6.5L36.2 37Z';
    return `
    <g class="motif">
      <g stroke="${t.encre}" stroke-width="5" stroke-linejoin="round" fill="${t.encre}">
        <path d="${s1}"/><path d="${s2}"/>
        <g transform="rotate(45 32 32)"><path d="${lame}M22 37h20v5.2h-20ZM29.6 42h4.8v13h-4.8Z"/><circle cx="32" cy="57" r="3.6"/></g>
      </g>
      <path d="${s1}" fill="url(#${g}a)"/><path d="${s2}" fill="url(#${g}a)"/>
      <path d="${croissant(32, 32, 28, -180, -66, 3.4, 0.5)}${croissant(32, 32, 28, 0, 114, 3.4, 0.5)}" fill="#fffef6"/>
      <g transform="rotate(45 32 32)">
        <path d="${lame}" fill="#fff"/><path d="M32 -1L35.6 6.5L36.2 37H32Z" fill="#b3c1cf"/>
        <path d="M22 37h20v5.2h-20Z" fill="#bb3a31"/><path d="M22 37h20v2h-20Z" fill="#f0805f"/>
        <path d="M29.6 42h4.8v13h-4.8Z" fill="#8a5431"/><circle cx="32" cy="57" r="3.6" fill="#ffd772"/>
      </g>
    </g>
    <linearGradient id="${g}a" x1=".5" y1="0" x2=".5" y2="1"><stop stop-color="#fff3c0"/><stop offset="1" stop-color="#ffd257"/></linearGradient>`;
  },

  bouclier: (g, t) => {
    const forme = 'M32 9C36.5 12.6 42.5 14 49 13.4C50.6 31 46.6 46.5 32 56C17.4 46.5 13.4 31 15 13.4C21.5 14 27.5 12.6 32 9Z';
    const rayons = [-90, -52, -14, 24, 156, 194, 232].map((a) => `<path transform="rotate(${a} 32 32)" d="M57.5 32L63.5 29.9V34.1Z"/>`).join('');
    return `
    <g fill="#d9f4ff" opacity=".9">${rayons}</g>
    <g class="motif">
      <path d="${forme}" fill="${t.encre}" stroke="${t.encre}" stroke-width="5" stroke-linejoin="round"/>
      <path d="${forme}" fill="#f2fbff"/>
      <path d="M32 9C36.5 12.6 42.5 14 49 13.4C50.6 31 46.6 46.5 32 56Z" fill="#b4d3ea"/>
      <path d="M32 15.2C28 17.8 24 18.9 19.6 18.9C19.4 32 23 42.6 32 49.8Z" fill="#58b6ee"/>
      <path d="M32 15.2C36 17.8 40 18.9 44.4 18.9C44.6 32 41 42.6 32 49.8Z" fill="#2a77bd"/>
      <path d="M32 18.5C33.2 27 35.5 29.6 42.5 31C35.5 32.4 33.2 35 32 43.5C30.8 35 28.5 32.4 21.5 31C28.5 29.6 30.8 27 32 18.5Z" fill="#fff"/>
    </g>`;
  },

  charge: (g, t) => {
    // le bouclier du soldat lancé vers l'avant, derrière une pointe d'élan
    const pointe = 'M31 0C44 6 60 19 69 32C60 45 44 58 31 64C40 53 44.5 43 44.5 32C44.5 21 40 11 31 0Z';
    const lignes = `${trainee(-5, 14, 14, 6)}${trainee(-11, 10, 32, 8)}${trainee(-5, 14, 50, 6)}`;
    return `
    <g class="motif" transform="rotate(-16 32 32)">
      <g fill="${t.encre}" stroke="${t.encre}" stroke-width="5" stroke-linejoin="round">
        <path d="${pointe}"/><path d="${lignes}"/><ellipse cx="23" cy="32" rx="14.5" ry="21"/>
      </g>
      <path d="${lignes}" fill="#ffe2b8"/>
      <path d="${pointe}" fill="#fff8e8"/><path d="M69 32C60 45 44 58 31 64C40 53 44.5 43 44.5 32Z" fill="#ffc98a"/>
      <ellipse cx="23" cy="32" rx="14.5" ry="21" fill="#dbe3ea"/>
      <ellipse cx="23.6" cy="32" rx="11.9" ry="18" fill="#fdefd0"/>
      <ellipse cx="24" cy="32" rx="9.6" ry="14.8" fill="#bf3327"/>
      <path d="M24 16.6L26.6 23.4L32.6 24.6L29.2 32L32.6 39.4L26.6 40.6L24 47.4L21.4 40.6L15.4 39.4L18.8 32L15.4 24.6L21.4 23.4Z" fill="#fdefd0"/>
      <ellipse cx="24.2" cy="32" rx="4.3" ry="6.2" fill="${t.encre}"/><ellipse cx="24.5" cy="31.8" rx="3" ry="4.6" fill="#c9d3db"/>
    </g>`;
  },

  bolas: (g, t) => {
    // trois pierres qui tournoient autour d'un nœud, avec leur traînée
    const P = [-100, 20, 140].map((a) => [n1(32 + Math.cos(rad(a)) * 21), n1(32 + Math.sin(rad(a)) * 21), a]);
    const cordes = P.map(([x, y, a]) => { const c = rad(a - 34); return `M32 32Q${n1(32 + Math.cos(c) * 13)} ${n1(32 + Math.sin(c) * 13)} ${x} ${y}`; }).join('');
    const filets = P.map(([, , a]) => croissant(32, 32, 24, a - 84, a - 20, 8, 0.5)).join('');
    const ronds = (r, f) => P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" ${f}/>`).join('');
    return `
    <g class="motif">
      <g stroke="${t.encre}" stroke-linejoin="round" stroke-linecap="round"><path d="${filets}" fill="${t.encre}" stroke-width="4"/><path d="${cordes}" fill="none" stroke-width="8.5"/></g>
      ${ronds(12, `fill="${t.encre}"`)}
      <path d="${filets}" fill="#e9ffd0"/>
      <path d="${cordes}" fill="none" stroke="#ffd68a" stroke-width="4" stroke-linecap="round"/>
      ${ronds(9.4, 'fill="#8f98a5"')}
      ${P.map(([x, y]) => `<path d="M${n1(x - 9.4)} ${y}A9.4 9.4 0 0 1 ${n1(x + 5)} ${n1(y - 8)}C${n1(x - 1)} ${n1(y - 5)} ${n1(x - 6)} ${n1(y - 3)} ${n1(x - 9.4)} ${y}Z" fill="#eef3f7"/>`).join('')}
      <circle cx="32" cy="32" r="5.4" fill="#c8602f" stroke="${t.encre}" stroke-width="2.6"/>
    </g>`;
  },

  entaille: (g, t) => {
    const coup = 'M61 0C46 7 20 27 2 57C12 52 24 47 32.5 39.5C44 29.5 54 16 61 0Z';
    return `
    <g class="motif">
      <path d="${coup}" fill="${t.encre}" stroke="${t.encre}" stroke-width="5.5" stroke-linejoin="round"/>
      <g fill="${t.encre}" stroke="${t.encre}" stroke-width="4.6"><path d="${goutte(38, 53, 6.8)}"/><path d="${goutte(52.5, 39, 5.2)}"/><path d="${goutte(55, 57, 3.6)}"/></g>
      <path d="${coup}" fill="#fff4ee"/>
      <path d="M61 0C54 16 44 29.5 32.5 39.5C24 47 12 52 2 57C19 44 43 26 61 0Z" fill="#ff9aa6"/>
      <g fill="#ff3450"><path d="${goutte(38, 53, 6.8)}"/><path d="${goutte(52.5, 39, 5.2)}"/><path d="${goutte(55, 57, 3.6)}"/></g>
      <g fill="#ffd3d8"><ellipse cx="35.6" cy="52.4" rx="1.7" ry="2.6" transform="rotate(20 35.6 52.4)"/><ellipse cx="50.6" cy="38.6" rx="1.3" ry="1.9" transform="rotate(20 50.6 38.6)"/></g>
    </g>`;
  },
};

/** Anneau de fer et de bois sculpté, commun aux boutons et aux portraits (carré de 80). */
function anneau(g) {
  const veines = [[36.2, 21, 9, 0.35], [35.2, 34, 15, 0.28]]
    .map(([r, a, b, o], i) => `<circle cx="40" cy="40" r="${r}" stroke="${i === 1 ? '#c08a55' : '#2b160a'}" stroke-width=".9" stroke-dasharray="${a} ${b}" opacity="${o + 0.2}"/>`).join('');
  const clous = [45, 135, 225, 315].map((a) => {
    const x = n1(40 + Math.cos(rad(a)) * 36), y = n1(40 + Math.sin(rad(a)) * 36);
    return `<circle cx="${x}" cy="${y}" r="2.6" fill="#1b1d21"/><circle cx="${x}" cy="${n1(y - 0.3)}" r="1.8" fill="#8f98a3"/><circle cx="${n1(x - 0.5)}" cy="${n1(y - 0.9)}" r=".7" fill="#eef3f7"/>`;
  }).join('');
  return `
    <circle cx="40" cy="40" r="39.4" fill="#17181b"/>
    <circle cx="40" cy="40" r="37.9" fill="url(#${g}bois)"/>
    <g fill="none">${veines}<circle cx="40" cy="40" r="38.3" stroke="url(#${g}fer)" stroke-width="1.9"/></g>
    ${clous}
    <circle cx="40" cy="40" r="34" fill="#17110c"/>
    <linearGradient id="${g}bois" x1="0" y1="0" x2=".25" y2="1"><stop stop-color="#b07a48"/><stop offset=".45" stop-color="#7d4f2b"/><stop offset="1" stop-color="#432513"/></linearGradient>
    <linearGradient id="${g}fer" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#cdd5dc"/><stop offset=".35" stop-color="#6c747e"/><stop offset="1" stop-color="#2b2f35"/></linearGradient>`;
}

const svg = (box, inner, cls = '') => `<svg viewBox="0 0 ${box} ${box}" class="${cls}" aria-hidden="true" focusable="false">${inner}</svg>`;

/** Médaillon d'un sort (anneau, émail, et le motif sauf si on le pose à part pour l'animer). */
export function medaillonSort(id, avecMotif = true) {
  const g = `m${++compteur}`, t = TEINTES[id];
  return svg(80, `${anneau(g)}
    <circle cx="40" cy="40" r="32.8" fill="url(#${g}email)"/>
    <path d="M9.6 33A31.2 31.2 0 0 1 70.4 33C58 24.5 22 24.5 9.6 33Z" fill="#fff" opacity=".16"/>
    ${avecMotif ? `<g transform="translate(40 40) scale(.86) translate(-32 -32)">${MOTIFS[id](g, t)}</g>` : ''}
    <radialGradient id="${g}email" cx=".5" cy=".36" r=".72"><stop stop-color="${t.clair}"/><stop offset=".48" stop-color="${t.moyen}"/><stop offset="1" stop-color="${t.sombre}"/></radialGradient>`);
}
/** Médaillon « cible suivante » : une mire et deux flèches qui tournent autour. */
export const medaillonCible = () => {
  const g = `m${++compteur}`, fleche = (a) => `<g transform="rotate(${a} 40 40)"><path d="M20.5 46A20.5 20.5 0 0 1 47 20.8" fill="none" stroke="#1d1208" stroke-width="9.5" stroke-linecap="round"/><path d="M45 10.5L61 25L42 33.5Z" fill="#fbeecb" stroke="#1d1208" stroke-width="3" stroke-linejoin="round"/><path d="M20.5 46A20.5 20.5 0 0 1 47 20.8" fill="none" stroke="#fbeecb" stroke-width="5" stroke-linecap="round"/></g>`;
  return svg(80, `${anneau(g)}<circle cx="40" cy="40" r="32.8" fill="url(#${g}email)"/>
    <path d="M9.6 33A31.2 31.2 0 0 1 70.4 33C58 24.5 22 24.5 9.6 33Z" fill="#fff" opacity=".14"/>
    ${fleche(0)}${fleche(180)}<circle cx="40" cy="40" r="6.4" fill="#ff7a5c" stroke="#1d1208" stroke-width="3"/>
    <radialGradient id="${g}email" cx=".5" cy=".36" r=".72"><stop stop-color="#9a7bd0"/><stop offset=".48" stop-color="#63459c"/><stop offset="1" stop-color="#2f1d56"/></radialGradient>`);
};
/** Motif seul (sans médaillon). */
export const motifSort = (id) => svg(64, MOTIFS[id](`m${++compteur}`, TEINTES[id]));

// ───────────── Petits signes et portraits ─────────────

/** Épées croisées : en combat. */
export const iconeCombat = () => {
  const epee = (a) => `<g transform="rotate(${a} 12 12)"><path d="M12 .8L13.9 4V15.2H10.1V4Z" fill="currentColor"/><path d="M7.6 15.2h8.8v2.2H7.6ZM11 17.4h2v4.6h-2Z" fill="currentColor"/></g>`;
  return svg(24, epee(45) + epee(-45));
};
/** Goutte : saignement. */
export const iconeSaignement = () => svg(24, `<path d="${goutte(12, 15.2, 7)}" fill="#ff4660" stroke="#3a0410" stroke-width="1.6"/><ellipse cx="9.4" cy="14.6" rx="1.5" ry="2.6" transform="rotate(20 9.4 14.6)" fill="#ffd3d8"/>`);
/** Pattes entravées : ralenti. */
export const iconeBolas = () => svg(24, '<path d="M12 12L5.5 6M12 12L19 7M12 12L12.5 20" stroke="#1d1208" stroke-width="5" stroke-linecap="round"/><path d="M12 12L5.5 6M12 12L19 7M12 12L12.5 20" stroke="#ffd68a" stroke-width="2.2" stroke-linecap="round"/><g fill="#c3ccd4" stroke="#1d1208" stroke-width="1.6"><circle cx="5.4" cy="6" r="3.7"/><circle cx="19" cy="7" r="3.7"/><circle cx="12.5" cy="19.6" r="3.7"/></g>');
/** Petit écu : dégâts encore absorbés. */
export const iconeEcu = () => svg(24, '<path d="M12 2.2C14.4 4.2 17.4 4.9 20.6 4.7C21.4 13 19 18.6 12 22.2C5 18.6 2.6 13 3.4 4.7C6.6 4.9 9.6 4.2 12 2.2Z" fill="#e9f8ff" stroke="#0d2c55" stroke-width="1.6"/><path d="M12 5.6C13.8 7 15.8 7.5 18 7.5C18.2 13 16.4 16.8 12 19.4Z" fill="#6fc0ef"/>');
/** Croix : lâcher la cible. */
export const iconeFermer = () => svg(24, '<path d="M6.2 6.2L17.8 17.8M17.8 6.2L6.2 17.8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>');
/** Trois rondins : le menu. */
export const iconeMenu = () => svg(24, '<path d="M5 6.6H19M5 12H19M5 17.4H19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>');
export const iconePleinEcran = () => svg(24, '<path d="M9 4H4V9M15 4H20V9M9 20H4V15M15 20H20V15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>');
/** Main qui touche : les aides. */
export const iconeMain = () => svg(32, `<path d="M12.2 18.4V7.6A2.5 2.5 0 0 1 17.2 7.6V14.4L23.6 15.8A3.6 3.6 0 0 1 26.4 19.8L25.4 25.4A5 5 0 0 1 20.5 29.4H16.4A5 5 0 0 1 12.4 27.4L6.9 20.2A2.3 2.3 0 0 1 10.2 17Z" fill="#f9efd6" stroke="#2a1a0f" stroke-width="2.2" stroke-linejoin="round"/>`);

const rond = (fond) => (motif) => {
  const g = `p${++compteur}`;
  return svg(80, `${anneau(g)}<circle cx="40" cy="40" r="32.8" fill="url(#${g}f)"/>
    <clipPath id="${g}c"><path d="M0 -12H80V40H72.8A32.8 32.8 0 0 1 7.2 40H0Z"/></clipPath>
    <g clip-path="url(#${g}c)">${motif}</g>
    <radialGradient id="${g}f" cx=".5" cy=".35" r=".75"><stop stop-color="${fond[0]}"/><stop offset="1" stop-color="${fond[1]}"/></radialGradient>`);
};

/** Le petit soldat : casque à pointe et bandeau dorés, camail, gros nez, col rouge. */
export const portraitSoldat = () => rond(['#9ccf86', '#2d5a40'])(`<g transform="translate(40 45) scale(1.17) translate(-40 -46)">
  <g stroke="#2a1712" stroke-width="2.4" stroke-linejoin="round">
    <path d="M10 80C12 66 24 62 40 62C56 62 68 66 70 80Z" fill="#c23b29"/>
    <path d="M18.5 40C15 58 25 69 40 69C55 69 65 58 61.5 40Z" fill="#8b9db0"/>
    <path d="M24.6 40C22 55 30 64 40 64C50 64 58 55 55.4 40Z" fill="#f5c39a"/>
    <path d="M36.4 13L37 7L40 1.6L43 7L43.6 13Z" fill="#f3b13c"/>
    <path d="M17.5 36C16 20 26 11 40 11C54 11 64 20 62.5 36Z" fill="#c3ccd4"/>
  </g>
  <path d="M21 33C21 21.5 27 15.6 35 14V33Z" fill="#eef3f6"/><path d="M59.6 33C59.6 22 54 16 46 14.2V33Z" fill="#a3afbb"/>
  <g fill="#fff" stroke="#2a1712" stroke-width="1.5"><ellipse cx="32" cy="49" rx="4.7" ry="5.6"/><ellipse cx="48" cy="49" rx="4.7" ry="5.6"/></g>
  <ellipse cx="33" cy="49.4" rx="2.7" ry="3.6" fill="#33190f"/><ellipse cx="47" cy="49.4" rx="2.7" ry="3.6" fill="#33190f"/>
  <circle cx="34" cy="47.8" r="1.1" fill="#fff"/><circle cx="48" cy="47.8" r="1.1" fill="#fff"/>
  <path d="M35.2 59.4Q40 63 44.8 59.4" fill="none" stroke="#8a2f22" stroke-width="2.1" stroke-linecap="round"/>
  <g stroke="#2a1712" stroke-width="2.2" stroke-linejoin="round">
    <path d="M37 13H43V32H37Z" fill="#f3b13c"/>
    <path d="M37.4 38L36.4 47.6L38 50H42L43.6 47.6L42.6 38Z" fill="#e79a2b"/>
    <path d="M12 41.6C14 36.4 18 35 40 35C62 35 66 36.4 68 41.6C60 39.4 52 38.8 40 38.8C28 38.8 20 39.4 12 41.6Z" fill="#a9b5c1"/>
    <path d="M17 29.4H63L63.4 35.4H16.6Z" fill="#f3b13c"/>
  </g>
  <g fill="#fff3cf"><circle cx="22" cy="32.4" r="1.5"/><circle cx="30.4" cy="32.4" r="1.5"/><circle cx="49.6" cy="32.4" r="1.5"/><circle cx="58" cy="32.4" r="1.5"/></g>
  <circle cx="40" cy="54" r="3.7" fill="#ef9f7f" stroke="#2a1712" stroke-width="1.5"/><circle cx="38.9" cy="52.8" r="1.1" fill="#ffd9c2"/>
  <circle cx="40" cy="71.6" r="3" fill="#f3b13c" stroke="#2a1712" stroke-width="1.6"/></g>`);

/** Tête de loup gris ardoise, yeux ambrés. */
export const portraitLoup = () => rond(['#d9785a', '#5d1f1c'])(`
  <g stroke="#1b1a24" stroke-width="2.4" stroke-linejoin="round">
    <path d="M20 44L15 8L35 24ZM60 44L65 8L45 24Z" fill="#5a6478"/>
    <path d="M40 20C50 20 58 25 61 34L70 48L61 49L64 58L54 57L49 66C46 71 34 71 31 66L26 57L16 58L19 49L10 48L19 34C22 25 30 20 40 20Z" fill="#6f7b91"/>
  </g>
  <path d="M21 34L18.6 15.5L30 26ZM59 34L61.4 15.5L50 26Z" fill="#30343f"/>
  <path d="M40 22L44.5 38L40 46L35.5 38Z" fill="#4c566a"/>
  <path d="M22 45C28 45 33 47 35.6 42C36 50 38 52 40 52C42 52 44 50 44.4 42C47 47 52 45 58 45L55 55L48.6 64C46 69 34 69 31.4 64L25 55Z" fill="#dfe3e8"/>
  <path d="M23.4 36.4L35.4 41.4C32.6 45.6 26 44.4 23.4 36.4ZM56.6 36.4L44.6 41.4C47.4 45.6 54 44.4 56.6 36.4Z" fill="#ffb52e" stroke="#1b1a24" stroke-width="1.8" stroke-linejoin="round"/>
  <ellipse cx="31" cy="41" rx="1.4" ry="2.3" fill="#1b1a24"/><ellipse cx="49" cy="41" rx="1.4" ry="2.3" fill="#1b1a24"/>
  <path d="M34.4 53.6C36 51.4 44 51.4 45.6 53.6C45 57.6 42 59.4 40 59.4C38 59.4 35 57.6 34.4 53.6Z" fill="#1b1a24"/><path d="M36.6 53.9Q39 52.7 41.4 53.4" stroke="#8b93a5" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M40 59.4V62.4M33 63.2Q37 65.6 40 62.4Q43 65.6 47 63.2" fill="none" stroke="#1b1a24" stroke-width="1.8" stroke-linecap="round"/>`);

/** Demi-anneau (côté droit) : temps restant d'un sort en cours. */
export const demiAnneau = () => '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M49 3.5L50 3.5A46.5 46.5 0 0 1 50 96.5L49 96.5" fill="none" stroke="#14100c" stroke-width="7"/><path d="M49 3.5L50 3.5A46.5 46.5 0 0 1 50 96.5L49 96.5" fill="none" stroke="currentColor" stroke-width="4.4"/></svg>';

/** Socle du joystick : cercle de fer léger et quatre encoches. */
export const mancheBase = () => {
  const encoches = [0, 90, 180, 270].map((a) => `<path transform="rotate(${a} 70 70)" d="M70 14L76.5 22.5H63.5Z" fill="#f5e9cf" opacity=".8"/>`).join('');
  return `<svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="62" fill="#10201a" fill-opacity=".34"/><circle cx="70" cy="70" r="62" fill="none" stroke="#14100c" stroke-opacity=".55" stroke-width="5"/><circle cx="70" cy="70" r="62" fill="none" stroke="#f5e9cf" stroke-opacity=".78" stroke-width="2.2"/>${encoches}</svg>`;
};
/** Pommeau du joystick : bois tourné, cerclé de fer. Celui de droite porte un œil : il sert à regarder. */
export const mancheBouton = (oeil = false) => {
  const g = `j${++compteur}`;
  const dessin = oeil ? `<path d="M15.5 32C21 23.6 26 20.6 32 20.6S43 23.6 48.5 32C43 40.4 38 43.4 32 43.4S21 40.4 15.5 32Z" fill="#f3e2bb" stroke="#2a160a" stroke-width="2.6" stroke-linejoin="round"/><circle cx="32" cy="32" r="7.6" fill="#2a160a"/><circle cx="34.6" cy="29.2" r="2.3" fill="#fff6dc"/>` : '';
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30.5" fill="#15110d"/><circle cx="32" cy="32" r="28.6" fill="url(#${g}f)"/><circle cx="32" cy="32" r="25" fill="url(#${g}b)"/>
    <g fill="none" stroke="#2f190c" opacity=".5"><circle cx="32" cy="32" r="19" stroke-dasharray="38 9 20 6"/><circle cx="32" cy="32" r="13" stroke-dasharray="22 7"/><circle cx="32" cy="32" r="7" stroke-dasharray="14 5"/></g>
    ${dessin}
    <path d="M11.5 26A21.5 21.5 0 0 1 52.5 26C44 19 20 19 11.5 26Z" fill="#fff" opacity=".22"/>
    <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d5dce2"/><stop offset=".5" stop-color="#6b737d"/><stop offset="1" stop-color="#2d3138"/></linearGradient>
    <radialGradient id="${g}b" cx=".42" cy=".3" r=".8"><stop stop-color="#c08b57"/><stop offset=".55" stop-color="#85532d"/><stop offset="1" stop-color="#4a2914"/></radialGradient></svg>`;
};
/** L'épée couchée sous le titre. */
export const ornementEpee = () => `<svg class="ornement" viewBox="0 0 260 28" aria-hidden="true"><g stroke="#1a110a" stroke-width="3" stroke-linejoin="round">
  <path d="M66 9.5H236L254 14L236 18.5H66Z" fill="#dfe6ec"/><path d="M58 2.5h8v23h-8Z" fill="#c8453a"/><path d="M24 10.5h34v7H24Z" fill="#8a5431"/><circle cx="18" cy="14" r="6.5" fill="#e2bb62"/></g>
  <path d="M66 14H254L236 18.5H66Z" fill="#9fb0c0"/><path d="M31 10.8v6.4M38 10.8v6.4M45 10.8v6.4M52 10.8v6.4" stroke="#4a2914" stroke-width="2"/></svg>`;
