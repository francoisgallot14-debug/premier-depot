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

/** Trait droit d'épaisseur `e`, en forme pleine. */
const trait = (x0, y0, x1, y1, e) => { const a = Math.atan2(y1 - y0, x1 - x0), s = Math.sin(a) * e / 2, c = Math.cos(a) * e / 2; return `M${n1(x0 + s)} ${n1(y0 - c)}L${n1(x1 + s)} ${n1(y1 - c)}L${n1(x1 - s)} ${n1(y1 + c)}L${n1(x0 - s)} ${n1(y0 + c)}Z`; };
/** Formes posées l'une sur l'autre, avec un seul contour d'encre autour de l'ensemble. [tracé, couleur, sans contour ?] */
const couches = (encre, formes, l = 5) => `<g class="motif"><g fill="${encre}" stroke="${encre}" stroke-width="${l}" stroke-linejoin="round">${formes.filter((f) => !f[2]).map((f) => `<path d="${f[0]}"/>`).join('')}</g>${formes.map((f) => `<path d="${f[0]}" fill="${f[1]}"/>`).join('')}</g>`;

// Teintes de chaque sort : clair, moyen, sombre (fond émaillé), encre (contours), halo
export const TEINTES = {
  tourbillon: { clair: '#ffd257', moyen: '#e79a1b', sombre: '#7c4309', encre: '#3d1f05', halo: '#ffcf4a' },
  bouclier: { clair: '#74cdf8', moyen: '#2c80c9', sombre: '#143a78', encre: '#0b1f45', halo: '#7fd4ff' },
  charge: { clair: '#ff9a4c', moyen: '#e2511a', sombre: '#7d1f06', encre: '#3c0e03', halo: '#ff8b3d' },
  bolas: { clair: '#9fd65c', moyen: '#4d8f35', sombre: '#1f4a1c', encre: '#10270e', halo: '#a9e66a' },
  entaille: { clair: '#ee4a63', moyen: '#b31535', sombre: '#56061c', encre: '#2c030e', halo: '#ff5470' },
  mur_acier: { clair: '#c3d0de', moyen: '#657a92', sombre: '#26323f', encre: '#131b24', halo: '#d5e6f7' },
  coup_de_grace: { clair: '#8d87a8', moyen: '#463f61', sombre: '#17122a', encre: '#0c0818', halo: '#ff7a5e' },
  // rôdeur
  tir_appuye: { clair: '#8fd89a', moyen: '#2f8d5c', sombre: '#0f412d', encre: '#07251a', halo: '#8ff0ac' },
  fleche_plombee: { clair: '#a4bad0', moyen: '#4c6985', sombre: '#1b2a3b', encre: '#0d1722', halo: '#b9d6f2' },
  derobade: { clair: '#ffe08a', moyen: '#d2952a', sombre: '#69400c', encre: '#352003', halo: '#ffe08a' },
  piege: { clair: '#e9a870', moyen: '#a05a2c', sombre: '#46200b', encre: '#241005', halo: '#ffb878' },
  pluie_fleches: { clair: '#82dcd2', moyen: '#26858a', sombre: '#0b3a42', encre: '#052126', halo: '#8ff0e6' },
  perce_coeur: { clair: '#ff7286', moyen: '#b61c3c', sombre: '#4d0619', encre: '#2b030d', halo: '#ff7d92' },
  nasse: { clair: '#bfe463', moyen: '#5f9226', sombre: '#26420a', encre: '#132404', halo: '#c9f26a' },
  // mage
  boule_braise: { clair: '#ffb24a', moyen: '#e0561a', sombre: '#701c06', encre: '#380c02', halo: '#ffa03d' },
  eclat_givre: { clair: '#a5e9ff', moyen: '#3897cf', sombre: '#0f406f', encre: '#07223f', halo: '#a0e6ff' },
  voile: { clair: '#cdb4ff', moyen: '#7755c6', sombre: '#2b1a62', encre: '#160b38', halo: '#cbb2ff' },
  onde_froide: { clair: '#cdeefb', moyen: '#5fa6cf', sombre: '#1d4870', encre: '#0c2540', halo: '#d4f3ff' },
  saut_brume: { clair: '#dfe3f6', moyen: '#838dbb', sombre: '#353b66', encre: '#1a1e3a', halo: '#e2e7ff' },
  colonne_feu: { clair: '#ffd763', moyen: '#dd4a16', sombre: '#5f1205', encre: '#300802', halo: '#ffc04a' },
  tombeau_glace: { clair: '#bff3f3', moyen: '#3b95a5', sombre: '#0c3846', encre: '#051f28', halo: '#bff6f6' },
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

  // ───────────── signatures du soldat ─────────────
  mur_acier: (g, t) => {
    // trois grands pavois serrés : on ne passe pas
    const pavois = 'M-9.5 -21C-4 -24.5 4 -24.5 9.5 -21V17C6 22 -6 22 -9.5 17Z';
    const un = (x, y, k, c1, c2) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="${pavois}" fill="${t.encre}" stroke="${t.encre}" stroke-width="5.4" stroke-linejoin="round"/><path d="${pavois}" fill="${c1}"/><path d="M0 -23.6C4 -23.4 7.4 -22.4 9.5 -21V17C7.6 19.6 4 20.8 0 20.8Z" fill="${c2}"/><path d="M-9.5 -6H9.5V-1H-9.5Z" fill="${t.encre}" opacity=".32"/><g fill="#fff"><circle cx="-6" cy="-16.5" r="1.4"/><circle cx="6" cy="-16.5" r="1.4"/><circle cx="-6" cy="13.5" r="1.4"/><circle cx="6" cy="13.5" r="1.4"/></g><path d="M0 -14L3.6 -3.5L0 9L-3.6 -3.5Z" fill="#ffd772" stroke="${t.encre}" stroke-width="1.6"/></g>`;
    return `<g class="motif">${un(12, 34, 0.9, '#aab9c8', '#7e8fa1')}${un(52, 34, 0.9, '#aab9c8', '#6f8092')}${un(32, 32, 1.14, '#f2f7fb', '#b7c6d4')}</g>`;
  },
  coup_de_grace: (g, t) => {
    // une lourde lame qui tombe droit, et le sol se fend en rouge
    const eclats = 'M32 63L20 57L4 60L15 51L6 44L20 47L32 40L44 47L58 44L49 51L60 60L44 57Z';
    const lame = 'M25 8L39 8L38 42L32 53L26 42Z';
    return couches(t.encre, [[eclats, '#ff5a45'], ['M32 57L23 53.5L16 54L22 50L32 45L42 50L48 54L41 53.5Z', '#ffd9a8', 1], [lame, '#f4f8fb'], ['M32 8H39L38 42L32 53Z', '#a9b6c4', 1],
      ['M31 13h2v25h-2Z', '#7f8d9c', 1], ['M17 2.5H47V9H17Z', '#ffcf5e'], ['M17 6.4H47V9H17Z', '#c98a26', 1], ['M29 -7H35V3H29Z', '#8a5431']]);
  },

  // ───────────── rôdeur ─────────────
  tir_appuye: (g, t) => {
    // l'arc bandé à fond, vu de profil
    const arc = 'M22 -1C44 6 52 18 52 32C52 46 44 58 22 65C35 55 42 45 42 32C42 19 35 9 22 -1Z';
    return `<g class="motif" transform="rotate(-24 32 32)">
      <path d="M23 0L4 32L23 64" fill="none" stroke="${t.encre}" stroke-width="6.4" stroke-linejoin="round"/>
      ${couches(t.encre, [[arc, '#c98a4e'], ['M52 32C52 46 44 58 22 65C35 55 42 45 42 32Z', '#8a5431', 1], [trait(2, 32, 56, 32, 4.4), '#f6ead0'], ['M54 24L70 32L54 40L58 32Z', '#eef4f8'], ['M54 40L70 32H58Z', '#9fb0c0', 1], ['M-3 26L9 26L13 32L9 38L-3 38L1.6 32Z', '#ff6a4d']])}
      <path d="M23 0L4 32L23 64" fill="none" stroke="#fff6dc" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M40 25h12.5v14H40Z" fill="#b8342a"/></g>`;
  },
  fleche_plombee: (g, t) => {
    // une flèche tirée vers le bas par un gros plomb
    return `<g class="motif">${couches(t.encre, [[trait(8, 6, 41, 39, 5), '#e6cf9f'], ['M35.4 47.6L49.6 33.4L56 54Z', '#eef4f8'], ['M49.6 33.4L56 54L42.6 40.4Z', '#a8b6c4', 1], ['M-1 6L9 -3L17 5L18 15L8 16L0 14Z', '#ffd257'], ['M3.6 1.6L16.6 14L18 15L8 16L0 14Z', '#d9972b', 1]])}
      <path d="M31 28C35 38 24 38 23 46" fill="none" stroke="${t.encre}" stroke-width="7" stroke-linecap="round"/><path d="M31 28C35 38 24 38 23 46" fill="none" stroke="#d3dbe3" stroke-width="2.6" stroke-dasharray="4.4 2.2"/>
      <circle cx="21.5" cy="53" r="11" fill="${t.encre}"/><circle cx="21.5" cy="53" r="8.6" fill="#6d7a89"/><path d="M13.6 50A8.6 8.6 0 0 1 27 46.4C22 46.4 17 47.6 13.6 50Z" fill="#dfe7ee"/></g>`;
  },
  derobade: (g, t) => {
    // une botte ailée qui repart en arrière
    const botte = 'M25 14L45 14L44 34C50 37 57 40 58 46C58.4 49 57 51 54 51L22 51C20 45 21 40 24 34Z';
    return `<g class="motif">${couches(t.encre, [['M20 34C9 34 0 27 -4 15C4 20 9 20 13 19C8 15 6 10 6 4C12 11 19 13 26 14L24 34Z', '#fffaf0'], ['M24 34C13 33 6 27 1 21C6 23 11 23.6 16 22.6L25 24Z', '#d8c39a', 1],
      [botte, '#a5633a'], ['M45 14L44 34C50 37 57 40 58 46C58.4 49 57 51 54 51L40 51C38 42 36 30 37 14Z', '#7a4423', 1], ['M22 47H58.2C58.4 49.6 57 53.6 54 53.6H22Z', '#3d2210'], ['M22.6 11H47V18H22.6Z', '#e9c88e']])}
      <g fill="none" stroke-linecap="round"><path d="M-3 47H10M-6 57H22M34 60H54" stroke="${t.encre}" stroke-width="7"/><path d="M-3 47H10M-6 57H22M34 60H54" stroke="#fff3cf" stroke-width="3"/></g></g>`;
  },
  piege: (g, t) => {
    // mâchoires de fer ouvertes à plat, dents en l'air, et le plateau qui attend
    const dents = (a0, a1, n, h) => Array.from({ length: n }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / (n - 1)), x = 32 + Math.cos(a) * 26, y = 37 + Math.sin(a) * 16; return `M${n1(x - 4)} ${n1(y + 1)}L${n1(x)} ${n1(y - h)}L${n1(x + 4)} ${n1(y + 1)}Z`; }).join('');
    const anneau2 = 'M3 37A29 19 0 0 1 61 37A29 19 0 0 1 3 37ZM11 37A21 11.5 0 0 0 53 37A21 11.5 0 0 0 11 37Z';
    return `<g class="motif"><ellipse cx="32" cy="37" rx="25" ry="15" fill="${t.encre}" opacity=".55"/>
      ${couches(t.encre, [[dents(200, 340, 5, 15), '#c3ced8']])}
      <path d="${anneau2}" fill-rule="evenodd" fill="${t.encre}" stroke="${t.encre}" stroke-width="5"/><path d="${anneau2}" fill-rule="evenodd" fill="#8f9dab"/><path d="M3 37A29 19 0 0 1 61 37L57 37A25 15.4 0 0 0 7 37Z" fill="#dfe7ee"/>
      <ellipse cx="32" cy="38" rx="10" ry="6" fill="${t.encre}"/><ellipse cx="32" cy="37" rx="7.6" ry="4.2" fill="#ff7a4d"/><ellipse cx="30" cy="36" rx="3" ry="1.3" fill="#ffd0b0"/>
      ${couches(t.encre, [[dents(170, 10, 6, 17), '#fbfdff']])}
      <g fill="${t.encre}"><circle cx="3" cy="38" r="6"/><circle cx="61" cy="38" r="6"/></g><g fill="#ffd772"><circle cx="3" cy="38" r="3.5"/><circle cx="61" cy="38" r="3.5"/></g></g>`;
  },
  pluie_fleches: (g, t) => {
    const f = (x, y, k) => `<g transform="translate(${x} ${y}) rotate(24) scale(${k})">${couches(t.encre, [['M-1.9 -26H1.9V8H-1.9Z', '#f0dcb0'], ['M-6.4 5L6.4 5L0 22Z', '#f4f9fc'], ['M0 5H6.4L0 22Z', '#a3b7c6', 1], ['M0 -20L-7 -27V-37L0 -31L7 -37V-27Z', '#ffd257']], 5.4)}</g>`;
    return `<g class="motif">${f(15, 25, 0.82)}${f(54, 28, 0.82)}${f(35, 39, 1.06)}<g fill="none" stroke="#eafffb" stroke-width="2.4" stroke-linecap="round" opacity=".9"><path d="M4 60Q14 55 24 60M38 61Q48 56 58 61"/></g></g>`;
  },
  perce_coeur: (g, t) => {
    const coeur = 'M32 56C12 42 4 31 6 19C8 8 22 5 32 17C42 5 56 8 58 19C60 31 52 42 32 56Z';
    return `<g class="motif">${couches(t.encre, [[trait(-6, 53, 20, 40, 5), '#f0dcb0'], ['M-14 50L-4 45L4 51L-2 60L-12 61Z', '#ffd257'], [coeur, '#ff5c74'], ['M32 17C42 5 56 8 58 19C60 31 52 42 32 56Z', '#c51f42', 1], ['M13 19C14 13 20 12 25 16C19 17 15 21 14 27C12.6 24 12.4 21.6 13 19Z', '#ffd0d7', 1],
      [trait(36, 32, 60, 19, 5), '#f0dcb0'], ['M54 11L74 11L62 27Z', '#f6fafc'], ['M74 11L62 27L58 19Z', '#a9b6c4', 1]])}
      <path d="M27 30L36 27L33 34L41 35L33 43L35 36L27 37Z" fill="${t.encre}"/></g>`;
  },
  nasse: (g, t) => {
    // un filet qui s'ouvre, lesté de plombs, et ses gouttes de poison
    const bord = [[32, 4], [54, 14], [61, 34], [48, 53], [32, 58], [16, 53], [3, 34], [10, 14]];
    const rayons = bord.map(([x, y]) => `M32 31L${x} ${y}`).join('');
    const tour = (k) => `M${bord.map(([x, y], i) => { const [a, b] = bord[(i + 1) % 8], p = (u, c) => c + (u - c) * k; return `${i ? '' : `${n1(p(x, 32))} ${n1(p(y, 31))}`}Q${n1(p((x + a) / 2, 32) * 0.88 + 3.84)} ${n1(p((y + b) / 2, 31) * 0.88 + 3.72)} ${n1(p(a, 32))} ${n1(p(b, 31))}`; }).join('')}`;
    const mailles = `${rayons}${tour(1)}${tour(0.66)}${tour(0.34)}`;
    return `<g class="motif"><path d="${tour(1)}Z" fill="${t.encre}" opacity=".45"/><path d="${mailles}" fill="none" stroke="${t.encre}" stroke-width="7" stroke-linejoin="round"/><path d="${mailles}" fill="none" stroke="#f6ecc4" stroke-width="2.7" stroke-linejoin="round"/>
      ${bord.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${t.encre}"/><circle cx="${x}" cy="${y}" r="3.9" fill="#c9d3dc"/>`).join('')}
      <path d="${goutte(32, 34, 8)}" fill="${t.encre}" stroke="${t.encre}" stroke-width="5"/><path d="${goutte(32, 34, 8)}" fill="#c9f26a"/><ellipse cx="29" cy="33.6" rx="1.9" ry="3.1" fill="#fbffe8"/></g>`;
  },

  // ───────────── mage ─────────────
  boule_braise: (g, t) => {
    const queue = 'M66 -4C60 6 58 14 60 26C54 20 52 24 50 34C52 50 38 62 23 60C8 58 0 45 4 32C8 19 20 14 29 15C26 9 30 4 36 0C36 6 40 8 45 6C52 3 58 0 66 -4Z';
    return couches(t.encre, [[queue, '#ff8a2e'], ['M52 9C46 16 45 22 45 32C47 46 36 56 24 55C12 54 6 45 8 35C11 24 21 20 31 21C36 17 45 13 52 9Z', '#ffc23f', 1], ['M36 24C40 31 38 45 26 48C16 50 11 43 13 36C16 28 27 26 36 24Z', '#fff4c4', 1], ['M22 35L28 31L27 38L33 40L25 45L18 42Z', '#ff7a2a', 1]]);
  },
  eclat_givre: (g, t) => {
    // trois éclats de glace lancés en avant
    const e = (x, y, k, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${couches(t.encre, [['M0 -30L9 -8L5 21L0 28L-6 20L-9 -9Z', '#eafaff'], ['M0 -30L9 -8L5 21L0 28L1 -6Z', '#78c7ee', 1], ['M0 -30L1 -6L-9 -9Z', '#fff', 1], ['M1 -6L0 28L-6 20L-9 -9Z', '#bfe9fb', 1]], 5.4)}</g>`;
    return `<g class="motif">${e(13, 40, 0.62, 38)}${e(52, 45, 0.6, 62)}${e(36, 28, 1.16, 45)}</g>`;
  },
  voile: (g, t) => {
    // une bulle de lumière autour d'une petite flamme gardée
    return `<g class="motif"><circle cx="32" cy="32" r="29" fill="${t.encre}" opacity=".5"/>
      <path d="${croissant(32, 32, 27, -250, -40, 10, 0.6)}${croissant(32, 32, 27, -70, 140, 10, 0.6)}" fill="${t.encre}" stroke="${t.encre}" stroke-width="5" stroke-linejoin="round"/>
      <path d="${croissant(32, 32, 27, -250, -40, 10, 0.6)}" fill="#fbf6ff"/><path d="${croissant(32, 32, 27, -70, 140, 10, 0.6)}" fill="#c9b0ff"/>
      ${couches(t.encre, [['M32 13C39 22 44 28 43 37C42 45 37 49 32 49C27 49 22 45 21 37C20 30 25 28 27 21C29 24 30 25 31 25C33 21 33 17 32 13Z', '#fff'], ['M32 28C36 33 38 36 37 41C36 45 34 46 32 46C30 46 28 45 27 41C26 36 30 34 32 28Z', '#b794ff', 1]])}</g>`;
  },
  onde_froide: (g, t) => {
    const branche = 'M30 32V8L25 3L28 0L32 4L36 0L39 3L34 8V32Z', cotes = 'M32 21L22 13L24.6 9.6L32 15.4L39.4 9.6L42 13L32 21Z';
    const six = (d) => [0, 60, 120, 180, 240, 300].map((a) => `<path transform="rotate(${a} 32 32)" d="${d}"/>`).join('');
    return `<g class="motif"><g fill="none" stroke-linecap="round"><path d="M-3 40A35.4 35.4 0 0 0 67 40" stroke="${t.encre}" stroke-width="8" opacity=".75"/><path d="M-3 40A35.4 35.4 0 0 0 67 40" stroke="#e9faff" stroke-width="3.4"/></g>
      <g transform="translate(32 28) scale(.94) translate(-32 -32)"><g fill="${t.encre}" stroke="${t.encre}" stroke-width="6" stroke-linejoin="round">${six(branche + cotes)}</g><g fill="#fff">${six(branche)}</g><g fill="#a9dcf5">${six(cotes)}</g><circle cx="32" cy="32" r="5.4" fill="#5fa6cf"/><circle cx="32" cy="32" r="2.6" fill="#fff"/></g></g>`;
  },
  saut_brume: (g, t) => {
    // une silhouette qui se défait d'un côté et se reforme de l'autre
    const corps = 'M0 -20A7 7 0 0 1 7 -13C7 -10 5.6 -8 4 -7C10 -5 13 1 14 24L7 20L0 25L-7 20L-14 24C-13 1 -10 -5 -4 -7C-5.6 -8 -7 -10 -7 -13A7 7 0 0 1 0 -20Z';
    return `<g class="motif"><g transform="translate(12 33)" opacity=".62"><path d="${corps}" fill="${t.encre}" stroke="${t.encre}" stroke-width="4"/><path d="${corps}" fill="#b9c2e6" stroke-dasharray="3 3"/></g>
      <path d="M8 8C22 -4 40 -4 50 6" fill="none" stroke="${t.encre}" stroke-width="8.4" stroke-linecap="round"/>
      ${couches(t.encre, [['M43.6 9.4L58 -1L58.6 16Z', '#fff']])}<path d="M8 8C22 -4 40 -4 50 6" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/>
      <g transform="translate(47 37)">${couches(t.encre, [[corps, '#fbfcff'], ['M0 -20A7 7 0 0 1 7 -13C7 -10 5.6 -8 4 -7C10 -5 13 1 14 24L7 20L0 25Z', '#c3cbeb', 1]])}</g>
      <g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".85"><path d="M-4 60H16M24 63H60"/></g></g>`;
  },
  colonne_feu: (g, t) => couches(t.encre, [['M32 -6C41 6 36 12 43 20C46 18 47 15 47 12C55 24 57 38 51 50C48 56 41 60 32 60C23 60 16 56 13 50C7 38 10 28 17 20C18 24 20 26 22 26C23 14 32 8 32 -6Z', '#ff7a1f'],
    ['M33 12C38 22 38 26 43 32C45 42 43 55 32 56C21 55 18 44 21 34C23 37 25 38 27 37C27 28 33 22 33 12Z', '#ffc93f', 1], ['M32 33C37 40 39 45 37 50C36 54 34 55 32 55C30 55 27 54 26.6 50C26 44 31 40 32 33Z', '#fff6cf', 1],
    ['M2 55C10 50 20 58 32 58C44 58 54 50 62 55C58 63 46 67 32 67C18 67 6 63 2 55Z', '#ffdf7a'], ['M12 59C20 62 44 62 52 59C46 64 18 64 12 59Z', '#e2621b', 1]]),
  tombeau_glace: (g, t) => {
    const bloc = 'M14 10L34 1L54 12L58 52L40 63L10 56Z';
    return `<g class="motif">${couches(t.encre, [[bloc, '#d9fbff'], ['M34 1L54 12L58 52L40 63L38 21Z', '#6fc6d4', 1], ['M14 10L34 1L54 12L38 21Z', '#fff', 1]])}
      <path d="M26 24A6 6 0 0 1 32.6 30C32.6 32.4 31.6 34 30.4 35C35 37 36.4 42 36.4 54L15.6 50C16 40 18 36 21.6 34.4C20.4 33 19.6 31.6 19.6 30A6.2 6.2 0 0 1 26 24Z" fill="#1f6678" opacity=".85"/>
      <g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M44 27L49 33L46 41M17 17L22 20"/></g></g>`;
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
/** L'arme du bouton Attaque, selon la classe (carré de 64). */
const ARMES = {
  soldat: (e) => `<g transform="rotate(45 32 32)">${couches(e, [['M25.6 41L26.4 3L32 -7L37.6 3L38.4 41Z', '#fbfdff'], ['M32 -7L37.6 3L38.4 41H32Z', '#aebccb', 1], ['M31 3h2v32h-2Z', '#8b99a8', 1], ['M16.5 39.5C20 42 44 42 47.5 39.5V46.5C44 48.6 20 48.6 16.5 46.5Z', '#ffd257'], ['M16.5 43.6C20 45.6 44 45.6 47.5 43.6V46.5C44 48.6 20 48.6 16.5 46.5Z', '#c98a26', 1], ['M28.6 48H35.4V61H28.6Z', '#9a5c33'], ['M32 59A5 5 0 1 1 31.9 59Z', '#ffd257']], 5.4)}</g>`,
  rodeur: (e) => { const arc = 'M20 -3C44 4 53 17 53 32C53 47 44 60 20 67C34 56 42 46 42 32C42 18 34 8 20 -3Z'; return `<g transform="rotate(-45 32 32)"><path d="M21 -2V66" stroke="${e}" stroke-width="6.4"/>${couches(e, [[arc, '#d79a5b'], ['M53 32C53 47 44 60 20 67C34 56 42 46 42 32Z', '#94592f', 1], [trait(4, 32, 60, 32, 4.6), '#f8edd2'], ['M56 23L73 32L56 41L60.5 32Z', '#f4f9fc'], ['M56 41L73 32H60.5Z', '#a3b3c3', 1], ['M-3 25L9 25L13.5 32L9 39L-3 39L2 32Z', '#ffd257']], 5.4)}<path d="M21 -2V66" stroke="#fff6dc" stroke-width="2.2"/><path d="M41.4 25h12v14h-12Z" fill="#b8342a"/></g>`; },
  mage: (e) => `<g transform="rotate(40 32 32)">${couches(e, [['M28.8 17H35.2L34.4 71H29.6Z', '#a9713f'], ['M32 17H35.2L34.4 71H32Z', '#74431f', 1], ['M20 1C16 14 22 22 32 24C42 22 48 14 44 1C43 10 39 15 32 16C25 15 21 10 20 1Z', '#ffd257'], ['M32 24C42 22 48 14 44 1C43 10 39 15 32 16Z', '#c98a26', 1], ['M32 -15L41 -2L32 13L23 -2Z', '#d8f6ff'], ['M32 -15L41 -2L32 13Z', '#6fbdf0', 1], ['M32 -15L36 -2L32 13L28 -2Z', '#fff', 1]], 5.4)}</g>`,
};
/** Médaillon du bouton Attaque, sans son arme (voir motifArme). Son émail prend les couleurs --e1 à --e3 du style : elles changent quand on l'allume. */
export const medaillonAttaque = () => {
  const g = `m${++compteur}`;
  return svg(80, `${anneau(g)}<circle cx="40" cy="40" r="32.8" fill="url(#${g}email)"/><path d="M9.6 33A31.2 31.2 0 0 1 70.4 33C58 24.5 22 24.5 9.6 33Z" fill="#fff" opacity=".15"/>
    <radialGradient id="${g}email" cx=".5" cy=".36" r=".72"><stop style="stop-color:var(--e1)"/><stop offset=".48" style="stop-color:var(--e2)"/><stop offset="1" style="stop-color:var(--e3)"/></radialGradient>`);
};
export const motifArme = (classe) => svg(64, `<g class="motif">${(ARMES[classe] || ARMES.soldat)('#2a0d08')}</g>`);
const fleches = (d) => svg(64, `<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#1d0d06" stroke-width="16"/><path d="${d}" stroke="#ffe9a8" stroke-width="7.6"/></g>`);
/** Allumé, mais il ne peut pas frapper : avance, ou tourne-toi (vers la droite ; le style la retourne pour la gauche). */
export const flecheAvance = () => fleches('M14 33L32 15L50 33M14 52L32 34L50 52');
export const flecheTourne = () => fleches('M10 47C10 25 24 15 46 19M34 6L48.5 19.5L33 32');
/** Médaillon du bouton d'action : un parchemin clair dans le même anneau. Le signe est posé dessus. */
export const medaillonAction = () => {
  const g = `m${++compteur}`;
  return svg(80, `${anneau(g)}<circle cx="40" cy="40" r="32.8" fill="url(#${g}email)"/><circle cx="40" cy="40" r="28.6" fill="none" stroke="#a5743c" stroke-width="1.2" stroke-dasharray="3.4 3" opacity=".7"/>
    <radialGradient id="${g}email" cx=".5" cy=".36" r=".72"><stop stop-color="#fff6df"/><stop offset=".55" stop-color="#efd9a6"/><stop offset="1" stop-color="#b98a4c"/></radialGradient>`);
};
/** Le dessin du personnage selon sa classe, en attendant sa vraie image. */
export function portraitClasse(classe) {
  if (classe !== 'rodeur' && classe !== 'mage') return portraitSoldat();
  const [fond, cape, ombre, doublure, plus] = classe === 'rodeur'
    ? [['#c3d58a', '#3f5a2c'], '#5f8a3c', '#3f6327', '#2a3a1c', '<path d="M55 12L68 -2M57.6 14.6L71 1M60 17L74 4" stroke="#17151f" stroke-width="6"/><path d="M55 12L68 -2M57.6 14.6L71 1M60 17L74 4" stroke="#f3dcae" stroke-width="2.4"/>']
    : [['#c9b4f0', '#3c2a6b'], '#7a5cc0', '#553c94', '#2c1f52', '<path d="M40 13L43 19L49 20L44.6 24.4L45.8 31L40 27.8L34.2 31L35.4 24.4L31 20L37 19Z" fill="#ffd257" stroke="#17151f" stroke-width="1.6" stroke-linejoin="round"/>'];
  return rond(fond)(`${classe === 'rodeur' ? plus : ''}${tete([['M8 84C10 64 24 60 40 60C56 60 70 64 72 84Z', ombre], ['M40 5C58 8 66 26 63 48C62 60 52 68 40 68C28 68 18 60 17 48C14 26 22 8 40 5Z', cape], ['M40 19C52 21 57 33 55 47C53 58 47 62 40 62C33 62 27 58 25 47C23 33 28 21 40 19Z', doublure], ['M40 29C49 29 52.6 37 51.6 46C50 56 46 61 40 61C34 61 30 56 28.4 46C27.4 37 31 29 40 29Z', '#f0bd93', 1], ['M40 5C58 8 66 26 63 48C60 36 54 20 40 16Z', ombre, 1]])}
    <g fill="#2a1712"><ellipse cx="34.6" cy="44" rx="2.1" ry="2.7"/><ellipse cx="45.4" cy="44" rx="2.1" ry="2.7"/></g><path d="M31 38.6Q34.6 36.6 37.4 38.6M42.6 38.6Q45.4 36.6 49 38.6M37 53Q40 55 43 53" fill="none" stroke="#6b3a22" stroke-width="1.8" stroke-linecap="round"/>${classe === 'mage' ? plus : ''}`);
}
/** L'anneau seul, à poser par-dessus une image ronde. */
export const cadreVide = () => {
  const g = `m${++compteur}`;
  return svg(80, `<mask id="${g}m"><rect width="80" height="80" fill="#fff"/><circle cx="40" cy="40" r="32.4"/></mask><g mask="url(#${g}m)">${anneau(g)}</g>`);
};
/** Une place vide dans la barre : l'anneau de bois, et un creux sombre où viendra le sort. */
export const douille = () => {
  const g = `m${++compteur}`;
  return svg(80, `${anneau(g)}<circle cx="40" cy="40" r="32.8" fill="url(#${g}creux)"/><circle cx="40" cy="40" r="25" fill="none" stroke="#cdb68a" stroke-width="1.3" stroke-dasharray="2.6 5" opacity=".45"/>
    <radialGradient id="${g}creux" cx=".5" cy=".7" r=".7"><stop stop-color="#4a3a2a"/><stop offset=".7" stop-color="#241a12"/><stop offset="1" stop-color="#120c08"/></radialGradient>`);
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

// ───────────── Portraits des monstres ─────────────
/** Yeux blêmis : creux sombres, lueur bleu pâle. [x, y, taille, inclinaison] */
const yeux = (liste, c = '#c6ecff') => liste.map(([x, y, r = 4, a = 0]) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="${n1(r * 1.7)}" ry="${n1(r * 1.35)}" fill="#0d1018"/><ellipse rx="${n1(r * 1.5)}" ry="${n1(r * 1.15)}" fill="${c}" opacity=".35"/><ellipse rx="${r}" ry="${n1(r * 0.62)}" fill="${c}"/><ellipse rx="${n1(r * 0.55)}" ry="${n1(r * 0.34)}" fill="#fff"/></g>`).join('');
const tete = (formes, plus = '') => `${couches('#17151f', formes, 4.6)}${plus}`;

const loup = (c, plus = '', oeil) => tete([['M20 44L15 8L35 24ZM60 44L65 8L45 24Z', c[1]], ['M21 34L18.6 15.5L30 26ZM59 34L61.4 15.5L50 26Z', '#262833', 1],
  ['M40 20C50 20 58 25 61 34L70 48L61 49L64 58L54 57L49 66C46 71 34 71 31 66L26 57L16 58L19 49L10 48L19 34C22 25 30 20 40 20Z', c[0]], ['M40 22L44.5 38L40 46L35.5 38Z', c[2], 1],
  ['M22 45C28 45 33 47 35.6 42C36 50 38 52 40 52C42 52 44 50 44.4 42C47 47 52 45 58 45L55 55L48.6 64C46 69 34 69 31.4 64L25 55Z', c[3], 1]],
  `${oeil ? yeux([[30.5, 40.5, 4.3, 24], [49.5, 40.5, 4.3, -24]]) : ''}<path d="M34.4 53.6C36 51.4 44 51.4 45.6 53.6C45 57.6 42 59.4 40 59.4C38 59.4 35 57.6 34.4 53.6Z" fill="#1b1a24"/><path d="M36.6 53.9Q39 52.7 41.4 53.4" stroke="#8b93a5" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M40 59.4V62.4M33 63.2Q37 65.6 40 62.4Q43 65.6 47 63.2" fill="none" stroke="#1b1a24" stroke-width="1.8" stroke-linecap="round"/>${plus}`);
const cerf = (c, bois) => tete([['M33 24C24 18 22 8 25 -4L19 6L11 1L18 11L8 14L21 17C23 22 27 26 32 28ZM47 24C56 18 58 8 55 -4L61 6L69 1L62 11L72 14L59 17C57 22 53 26 48 28Z', bois], ['M29 32L11 27C12 37 20 41 28 40ZM51 32L69 27C68 37 60 41 52 40Z', c[1]],
  ['M40 22C49 22 53 29 52 38L48 58C47 68 33 68 32 58L28 38C27 29 31 22 40 22Z', c[0]], ['M40 24L45 40L43 54H37L35 40Z', c[2], 1], ['M32.6 57C35 54 45 54 47.4 57C47 67 33 67 32.6 57Z', c[3], 1]],
  `${yeux([[32, 41, 3.6, 28], [48, 41, 3.6, -28]])}<path d="M36 58Q40 55.6 44 58Q43 62 40 62Q37 62 36 58Z" fill="#17151f"/>`);
const crane = (os, plus = '', dessous = []) => tete([...dessous, ['M40 14C56 14 63 25 62 38C61.6 45 58 48 55 50L54 60C52 66 28 66 26 60L25 50C22 48 18.4 45 18 38C17 25 24 14 40 14Z', os[0]], ['M40 14C56 14 63 25 62 38C61.6 45 58 48 55 50L54 60C53 63 47 64.6 40 64.6Z', os[1], 1]],
  `${yeux([[31, 40, 5], [49, 40, 5]])}<path d="M40 46L43.4 52.6H36.6Z" fill="#17151f"/><path d="M29 57H51M33 54.4V61.6M37.7 54.8V62.6M42.3 54.8V62.6M47 54.4V61.6" stroke="#17151f" stroke-width="1.9" fill="none"/>${plus}`);
/** Un visage sous une capuche ; `bas` : foulard qui cache la bouche. */
const capuche = (c, bas, plus = '', humain = true) => tete([['M8 80C10 64 22 60 40 60C58 60 70 64 72 80Z', c[2]], ['M40 9C58 11 64 28 62 48C61 58 54 66 40 67C26 66 19 58 18 48C16 28 22 11 40 9Z', c[0]], ['M40 9C58 11 64 28 62 48C61 58 54 66 40 67Z', c[1], 1],
  ['M40 24C52 24 55 33 54 44C53 55 48 62 40 63C32 62 27 55 26 44C25 33 28 24 40 24Z', humain ? '#dba57c' : '#8fa3b8'], ['M26.4 36C28 27 34 24 40 24C46 24 52 27 53.6 36C46 31 34 31 26.4 36Z', '#17151f', 1], ['M26 47C34 51 46 51 54 47C53.4 56 48 62.6 40 63C32 62.6 26.6 56 26 47Z', bas, 1]],
  humain ? `<g fill="#17151f"><path d="M29.6 41.6L38 44.4L36.4 46.4C33 46.6 30.6 45 29.6 41.6ZM50.4 41.6L42 44.4L43.6 46.4C47 46.6 49.4 45 50.4 41.6Z"/><path d="M28.6 38L38.4 42L38 40L29.6 35.6ZM51.4 38L41.6 42L42 40L50.4 35.6Z"/></g>${plus}` : `${yeux([[33.4, 42, 3.8, 14], [46.6, 42, 3.8, -14]])}${plus}`);
const heaume = (c, plumet, plus = '') => tete([['M8 80C10 66 22 62 40 62C58 62 70 66 72 80Z', '#3b4354'], ...(plumet ? [['M40 14C30 6 34 -6 48 -6C44 -2 46 2 52 2C48 6 46 12 40 14Z', plumet]] : []), ['M17 40C15 20 26 11 40 11C54 11 65 20 63 40L60 60C56 66 47 69 40 69C33 69 24 66 20 60Z', c[0]], ['M40 11C54 11 65 20 63 40L60 60C56 66 47 69 40 69Z', c[1], 1],
  ['M19 36H61L58 46H43.6V62H36.4V46H22Z', '#12141c', 1], ['M37.6 11H42.4V36H37.6Z', c[2], 1]], `${yeux([[30, 41, 3.8, 6], [50, 41, 3.8, -6]])}<g fill="${c[2]}"><circle cx="22" cy="51" r="1.6"/><circle cx="58" cy="51" r="1.6"/><circle cx="26" cy="59" r="1.6"/><circle cx="54" cy="59" r="1.6"/></g>${plus}`);
const vesse = (c, roi) => tete([['M27 44H53L56 66C52 72 28 72 24 66Z', '#e9dcc2'], ['M40 44H53L56 66C52.6 71 45 71 40 71Z', '#bfae93', 1], ['M40 12C62 12 73 30 71 42C70 50 56 53 40 53C24 53 10 50 9 42C7 30 18 12 40 12Z', c[0]], ['M9 42C16 47 28 48.6 40 48.6C52 48.6 64 47 71 42C70 50 56 53 40 53C24 53 10 50 9 42Z', c[1], 1],
  ...(roi ? [['M22 16L19 -3L30 7L40 -7L50 7L61 -3L58 16C50 20 30 20 22 16Z', '#f0c04a'], ['M22 16C30 20 50 20 58 16L58.6 11.6C50 15.6 30 15.6 21.4 11.6Z', '#a56a1c', 1]] : [])],
  `<g fill="${c[2]}"><ellipse cx="24" cy="30" rx="6" ry="5"/><ellipse cx="44" cy="${roi ? 29 : 24}" rx="7" ry="5"/><ellipse cx="60" cy="35" rx="4.4" ry="4"/><ellipse cx="36" cy="39" rx="3.6" ry="2.6"/></g>${yeux([[33, 58.6, 3.8, 10], [47, 58.6, 3.8, -10]])}<path d="M35 66.4Q40 63.6 45 66.4" stroke="#17151f" stroke-width="2" fill="none" stroke-linecap="round"/>`);

const GRIS = ['#6f7b91', '#5a6478', '#4c566a', '#dfe3e8'], NEIGE = ['#e6edf4', '#c3cedb', '#b3c0cf', '#ffffff'], FER = ['#9aa7b5', '#6a7685', '#c9a45a'];
/** Une ligne par monstre : fond du médaillon [clair, sombre] et dessin. Les ids sont ceux du bestiaire. */
export const BETES = {
  loup: [['#d9785a', '#5d1f1c'], () => loup(GRIS, '', true)],
  renard: [['#e8a662', '#6a3012'], () => tete([['M19 40L12 4L34 23ZM61 40L68 4L46 23Z', '#b9602c'], ['M20 32L16 13L29 25ZM60 32L64 13L51 25Z', '#2b1712', 1], ['M40 19C51 19 60 26 63 37L70 50L56 55L45 68C42 71 38 71 35 68L24 55L10 50L17 37C20 26 29 19 40 19Z', '#d27a3c'], ['M10 50L22 45C30 47 35 50 40 62C45 50 50 47 58 45L70 50L56 55L45 68C42 71 38 71 35 68L24 55Z', '#f6e7d2', 1]],
    `${yeux([[29.5, 41, 3.8, 26], [50.5, 41, 3.8, -26]])}<path d="M36 65C37 62.6 43 62.6 44 65C43.4 68 41.4 69.4 40 69.4C38.6 69.4 36.6 68 36 65Z" fill="#17151f"/>`)],
  cerf: [['#c7b27c', '#4e3a1c'], () => cerf(['#9a6a43', '#7b5133', '#6d472c', '#d9c3a4'], '#d8bf94')],
  brigand: [['#d9785a', '#4f1c18'], () => capuche(['#6b5a45', '#4d3f30', '#3b3026'], '#b8342a')],
  brigand_archer: [['#b9c47a', '#3a4620'], () => capuche(['#5d7044', '#43532f', '#2f3b22'], '#3f4d2c', '<path d="M55 20L74 2M62 13L66 3L76 -2L71 9ZM60 15L68 17" stroke="#17151f" stroke-width="2.4" fill="#f3dfae" stroke-linejoin="round"/>')],
  chef_brigand: [['#e0a24a', '#5a2a12'], () => tete([['M8 80C10 66 22 62 40 62C58 62 70 66 72 80Z', '#7a2620'], ['M21 30H59V48C58 60 50 68 40 68C30 68 22 60 21 48Z', '#d99c72'], ['M13 30C15 13 27 8 40 8C53 8 65 13 67 30C60 26 50 25 40 25C30 25 20 26 13 30Z', '#a92b22'], ['M58 15C66 12 72 16 77 25C70 21 64 21 59 24Z', '#7d1c17'], ['M22 50C24 64 33 72 40 72C47 72 56 64 58 50C52 53 47 52 40 55C33 52 28 53 22 50Z', '#3a2016']],
    '<g fill="#17151f"><path d="M26 36L38 40.6L37.4 37.4L27.6 32.6ZM54 36L42 40.6L42.6 37.4L52.4 32.6Z"/><ellipse cx="32" cy="42.4" rx="2.6" ry="3.2"/><ellipse cx="48" cy="42.4" rx="2.6" ry="3.2"/></g><path d="M35 60Q41 63 47 58" stroke="#f3dfae" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M51 33L47 49" stroke="#8a4a34" stroke-width="2.2" stroke-linecap="round"/><g fill="#f7ecd2"><circle cx="24" cy="21" r="2"/><circle cx="33" cy="17" r="2"/><circle cx="43" cy="19" r="2"/><circle cx="53" cy="18" r="2"/></g>')],
  croc_gris: [['#8f3a34', '#200a10'], () => loup(['#4b5265', '#363c4c', '#2c3140', '#a9b0bd'], '<path d="M54 26L49 34M57 29L52 37M59 33L55 40" stroke="#e9b7a8" stroke-width="2" stroke-linecap="round"/><path d="M32 62L34.6 71L37.4 63ZM48 62L45.4 71L42.6 63Z" fill="#fffdf2" stroke="#17151f" stroke-width="1.5" stroke-linejoin="round"/>', true)],
  grenouille: [['#b9cf7a', '#2c4a26'], () => tete([['M12 33A12 12 0 0 1 35 27H45A12 12 0 0 1 68 33C75 42 74 56 62 62C50 68 30 68 18 62C6 56 5 42 12 33Z', '#6f9a4c'], ['M9 48C20 56 60 56 71 48C71 56 68 59 62 62C50 68 30 68 18 62C12 59 9 56 9 48Z', '#c9d79a', 1], ['M22 21L25 11L30 20ZM50 20L55 11L58 21Z', '#567c3a']],
    `${yeux([[23, 32, 5], [57, 32, 5]])}<path d="M9.6 47.6C22 55 58 55 70.4 47.6" stroke="#17151f" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M24 53L27 60L30 54.4ZM50 54.4L53 60L56 53Z" fill="#fff" stroke="#17151f" stroke-width="1.2"/><g fill="#4d7233"><circle cx="40" cy="36" r="2.4"/><circle cx="33" cy="41" r="1.8"/><circle cx="47" cy="42" r="1.8"/></g>`)],
  chauve_souris: [['#8f86ad', '#241c36'], () => tete([['M26 40C14 34 2 36 -8 48C2 46 6 50 8 58C13 52 19 54 24 60ZM54 40C66 34 78 36 88 48C78 46 74 50 72 58C67 52 61 54 56 60Z', '#3a3048'], ['M22 38L15 2L36 23ZM58 38L65 2L44 23Z', '#5b4d6e'], ['M23 30L19.6 11L31 24ZM57 30L60.4 11L49 24Z', '#a77f94', 1], ['M40 20C54 20 60 30 58 43C56 56 49 64 40 64C31 64 24 56 22 43C20 30 26 20 40 20Z', '#5b4d6e'], ['M32 48C36 45 44 45 48 48C49 56 45 61 40 61C35 61 31 56 32 48Z', '#7d6b92', 1]],
    `${yeux([[31, 38, 4.4, 18], [49, 38, 4.4, -18]])}<path d="M37 48L40 44.6L43 48L40 51Z" fill="#17151f"/><path d="M34 53.4H46L43.4 60.6L41 54H39L36.6 60.6Z" fill="#fff" stroke="#17151f" stroke-width="1.3" stroke-linejoin="round"/>`)],
  champignon: [['#b99bc7', '#3c2247'], () => vesse(['#9c5a86', '#6b3560', '#e6c5dc'])],
  noye: [['#8fb5a4', '#1c3b3a'], () => crane(['#cfd9b8', '#93a583'], '<path d="M20 26C26 30 24 40 20 50C25 46 28 38 27 28ZM58 18C52 26 57 34 60 44C63 34 63 26 58 18ZM36 13C34 20 37 24 35 30C40 26 41 18 40 13Z" fill="#3f7050" stroke="#17151f" stroke-width="1.6" stroke-linejoin="round"/>')],
  spectre: [['#7fa8b8', '#101a2a'], () => tete([['M40 -2C46 8 58 14 62 32C66 48 60 58 64 74L54 66L48 76L40 67L32 76L26 66L16 74C20 58 14 48 18 32C21 20 30 16 32 8C34 13 37 13 38 15C41 10 41 4 40 -2Z', '#1c2230'], ['M40 18C50 22 55 30 54 42C53 52 48 58 40 58C32 58 27 52 26 42C25 30 32 24 40 18Z', '#2f3a50', 1]], `${yeux([[32, 40, 5.4, 12], [48, 40, 5.4, -12]])}<path d="M35 52Q40 47 45 52Q43 57 40 57Q37 57 35 52Z" fill="#0b0e16"/>`)],
  roi_vesse: [['#d9a24a', '#4a1c3c'], () => vesse(['#7c2d5a', '#4a1638', '#f0c04a'], true)],
  loup_blanc: [['#a9cfe6', '#28486a'], () => loup(NEIGE, '', true)],
  cerf_givre: [['#b9dcee', '#2b4e72'], () => cerf(['#e3ebf2', '#c5d2df', '#b3c3d3', '#ffffff'], '#8fd0ee')],
  yeti: [['#9fc4dc', '#24405f'], () => tete([['M18 28C8 26 4 16 8 6C12 16 20 16 26 20ZM62 28C72 26 76 16 72 6C68 16 60 16 54 20Z', '#8a7a63'], ['M40 10C58 10 68 24 67 42L71 52L64 54L66 64L56 62L52 70L44 66L40 72L36 66L28 70L24 62L14 64L16 54L9 52L13 42C12 24 22 10 40 10Z', '#eef3f7'], ['M40 25C52 25 57 33 55 43C53 55 48 61 40 61C32 61 27 55 25 43C23 33 28 25 40 25Z', '#7f9cb5', 1]],
    `${yeux([[32, 38, 4.4, 12], [48, 38, 4.4, -12]])}<path d="M27 33L38 36M53 33L42 36" stroke="#17151f" stroke-width="2.6" stroke-linecap="round"/><path d="M31 50C36 47 44 47 49 50C47 57 33 57 31 50Z" fill="#17151f"/><path d="M33.6 55L36 47.6L38.4 55ZM41.6 55L44 47.6L46.4 55Z" fill="#fff"/><path d="M37 43H43L40 46Z" fill="#17151f"/>`)],
  garde_dechu: [['#93a7bd', '#1d2a40'], () => heaume(FER)],
  tireur_dechu: [['#93a7bd', '#1d2a40'], () => capuche(['#4f5d73', '#37435a', '#262f42'], '#3a4459', '<path d="M55 20L74 2M62 13L66 3L76 -2L71 9Z" stroke="#17151f" stroke-width="2.4" fill="#cfe9f7" stroke-linejoin="round"/>', false)],
  squelette_guerrier: [['#a3b2bd', '#263242'], () => crane(['#efe9d6', '#c0b79e'], '<path d="M16 33C15 15 26 8 40 8C54 8 65 15 64 33L58 30C54 26 26 26 22 30Z" fill="#8895a3" stroke="#17151f" stroke-width="2.3" stroke-linejoin="round"/><path d="M40 8C54 8 65 15 64 33L58 30C55 27.4 48 26.6 40 26.6Z" fill="#5f6b7a"/><path d="M37 5H43V28H37Z" fill="#c9a45a" stroke="#17151f" stroke-width="1.6"/>', [['M16 26C6 24 2 14 6 4C10 14 16 14 21 18ZM64 26C74 24 78 14 74 4C70 14 64 14 59 18Z', '#d8c9a6']])],
  crane_errant: [['#7fa8d8', '#141a3a'], () => crane(['#e6ecf4', '#aebcd0'], '', [['M40 -4C50 6 64 4 68 24C76 20 76 12 75 8C82 26 78 48 66 58C50 72 30 72 14 58C2 48 -2 26 5 8C4 12 4 20 12 24C14 10 28 10 40 -4Z', '#4d8fd9']])],
  vouivre: [['#8fc9c4', '#17304a'], () => tete([['M26 26C16 22 10 12 12 -2C18 8 28 10 34 18ZM54 26C64 22 70 12 68 -2C62 8 52 10 46 18Z', '#d9cdb0'], ['M20 40L4 32L14 48L6 56L22 54ZM60 40L76 32L66 48L74 56L58 54Z', '#2f6a78'], ['M40 16C52 16 60 24 60 36C60 46 54 50 52 58C50 68 46 73 40 73C34 73 30 68 28 58C26 50 20 46 20 36C20 24 28 16 40 16Z', '#4d97a3'], ['M40 18L46 32L43 52H37L34 32Z', '#2f6a78', 1], ['M29 60C35 57 45 57 51 60C49 69 45 73 40 73C35 73 31 69 29 60Z', '#a9d5d2', 1]],
    `${yeux([[29.6, 38, 4.4, 28], [50.4, 38, 4.4, -28]])}<g fill="#17151f"><ellipse cx="36" cy="59" rx="1.8" ry="1.3"/><ellipse cx="44" cy="59" rx="1.8" ry="1.3"/></g><path d="M31 64L33.4 70L35.6 65.6ZM49 64L46.6 70L44.4 65.6Z" fill="#fff" stroke="#17151f" stroke-width="1.1"/>`)],
  capitaine: [['#c9a45a', '#2a1c34'], () => heaume(['#b7a06a', '#7d6a40', '#f0d48a'], '#b8342a', '<path d="M43.6 47V62M58 48L61 56" stroke="#8fdcff" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>')],
};
/** Portrait d'un monstre ; un loup si on ne le connaît pas. */
export const portraitMob = (espece) => { const [fond, dessin] = BETES[espece] || BETES.loup; return rond(fond)(dessin()); };
/** Tête de loup gris ardoise. */
export const portraitLoup = () => portraitMob('loup');
/** Quelqu'un dont on n'a pas encore le portrait peint : une silhouette au coin du feu. */
export const portraitInconnu = () => rond(['#f0c98a', '#7a4a26'])(tete([['M10 82C12 64 24 58 40 58C56 58 68 64 70 82Z', '#6b4a34'], ['M40 14C52 14 58 24 57 36C56 50 50 60 40 60C30 60 24 50 23 36C22 24 28 14 40 14Z', '#8a6147']]));

// ───────────── Signes : boutons, actions, repères ─────────────
const E = '#2a1a0f';
/** Dessins à deux ou trois tons, contour d'encre, dans un carré de 32. */
export const ICONES = {
  sac: [['M10.6 9C10.6 3 21.4 3 21.4 9L18.6 9C18.6 6.6 13.4 6.6 13.4 9Z', '#e0c090'], ['M5.6 16C5.6 10 10 8 16 8S26.4 10 26.4 16V25.4C26.4 27.6 25 28.6 23 28.6H9C7 28.6 5.6 27.6 5.6 25.4Z', '#c98a4e'], ['M10.6 20.4H21.4V25.6H10.6Z', '#a5632f'], ['M5.6 13.6C8 17.6 24 17.6 26.4 13.6C25.6 9.6 21.4 8 16 8S6.4 9.6 5.6 13.6Z', '#e9b679'], ['M14 14.4H18V20H14Z', '#f7e3b5']],
  journal: [['M3 7C8 4.4 13 5 16 7.6C19 5 24 4.4 29 7V25.6C24 23.4 19 24 16 26.4C13 24 8 23.4 3 25.6Z', '#fbf0d6'], ['M16 7.6C19 5 24 4.4 29 7V25.6C24 23.4 19 24 16 26.4Z', '#e3cf9f', 1], ['M20.4 4.6H25V14L22.7 12L20.4 14Z', '#c8402f'], ['M6 11.4H13V13H6ZM6 15.4H13V17H6ZM6 19.4H11V21H6ZM19 17.4H26V19H19Z', '#8a6a44', 1]],
  carte: [['M2.6 8L11.4 4.6L20.6 8L29.4 4.6V24L20.6 27.4L11.4 24L2.6 27.4Z', '#fbf0d6'], ['M11.4 4.6L20.6 8V27.4L11.4 24Z', '#e0ca97', 1], ['M6 20C9 14 14 21 17 15.6S22 11 24 12.4L23.4 14C21 13 20.4 15 18.6 17.4C15 22 10.4 17 7.4 21Z', '#8a5a34', 1], ['M21.6 14.6L23.2 13L25 14.8L26.8 13L28.4 14.6L26.6 16.4L28.4 18.2L26.8 19.8L25 18L23.2 19.8L21.6 18.2L23.4 16.4Z', '#c8402f', 1]],
  talents: [['M14.2 30V20.6C8 21 4.4 17 4.6 11.6C9 11.4 12.6 13.4 14 16.4C13 10 14 5 16 1.6C18 5 19 10 18 16.4C19.4 13.4 23 11.4 27.4 11.6C27.6 17 24 21 17.8 20.6V30Z', '#8fbf5a'], ['M16 1.6C18 5 19 10 18 16.4C19.4 13.4 23 11.4 27.4 11.6C27.6 17 24 21 17.8 20.6V30H16Z', '#5f9434', 1]],
  pause: [['M7.4 5.4H13.4V26.6H7.4ZM18.6 5.4H24.6V26.6H18.6Z', '#fbeecb'], ['M10.8 5.4H13.4V26.6H10.8ZM22 5.4H24.6V26.6H22Z', '#d6bd87', 1]],
  parler: [['M4 13C4 7 9 4 16 4S28 7 28 13S23 22 16 22L14.6 21.9L8 28L9 20.4C6 18.8 4 16.4 4 13Z', '#fffaf0'], ['M9.4 13A1.9 1.9 0 1 0 13.2 13A1.9 1.9 0 1 0 9.4 13ZM14.1 13A1.9 1.9 0 1 0 17.9 13A1.9 1.9 0 1 0 14.1 13ZM18.8 13A1.9 1.9 0 1 0 22.6 13A1.9 1.9 0 1 0 18.8 13Z', '#8a5431', 1]],
  ouvrir: [['M4 13C4 7.6 7 5 11 5H21C25 5 28 7.6 28 13V15H4Z', '#b0713c'], ['M4 15H28V26.4H4Z', '#8f5529'], ['M8.4 5.6H11.4V26.4H8.4ZM20.6 5.6H23.6V26.4H20.6Z', '#dfb75a', 1], ['M13.2 12.4H18.8V19H13.2Z', '#ffdf7a'], ['M15.2 14.6H16.8V17.4H15.2Z', E, 1]],
  ramasser: [['M16 2.4L21.4 8H18V14H14V8H10.6Z', '#ffd45e'], ['M3 19.6L9 16C11.6 14.8 13.6 16 16.4 17.4H20.6C22.4 17.4 22.6 20 20.6 20.4L26.4 17.6C28.6 16.8 30 19 28.2 20.4L20.4 26.2C18.6 27.6 14.6 28 11.6 26.6L8 25.4L3 27.6Z', '#f7dfb8']],
  butin: [['M12 9L9.6 3.6C12 5 13.4 3 16 3S20 5 22.4 3.6L20 9Z', '#e9c07a'], ['M12 9H20C26 13 28 19 27 24C26 28.6 6 28.6 5 24C4 19 6 13 12 9Z', '#c9914f'], ['M16 9H20C26 13 28 19 27 24C26.4 27.4 21 28 16 28Z', '#a56b32', 1], ['M11 8.4H21V11H11Z', '#8a2f22'], ['M12.6 19A3.4 3.4 0 1 0 19.4 19A3.4 3.4 0 1 0 12.6 19Z', '#ffdf7a']],
  passer: [['M4 28V14C4 6.6 9 3 16 3S28 6.6 28 14V28H22.4V15C22.4 10.6 20 8.4 16 8.4S9.6 10.6 9.6 15V28Z', '#c3ccd4'], ['M16 3C23 3 28 6.6 28 14V28H22.4V15C22.4 10.6 20 8.4 16 8.4Z', '#8e9aa6', 1], ['M16 12.6L22 19H18.4V28H13.6V19H10Z', '#ffd45e']],
  rallumer: [['M9 23H23L21 30H11Z', '#8e9aa6'], ['M7.6 20.4H24.4V24H7.6Z', '#c3ccd4'], ['M16 1.4C20.4 7 24.6 10.4 23.4 16C22.6 19.6 19.6 21 16 21S9.4 19.6 8.6 16C8 12.6 11 11.4 12 8C13 9.6 13.6 10.4 14.4 10.4C16 8 16 5 16 1.4Z', '#ff8a2e'], ['M16.4 11.4C19 14 20 15.4 19.4 17.6C18.8 19.6 17.4 20 16 20S13 19.4 12.8 17.4C12.6 15.4 15.6 14.6 16.4 11.4Z', '#ffe59a', 1]],
  activer: [['M12.2 18.4V7.6A2.5 2.5 0 0 1 17.2 7.6V14.4L23.6 15.8A3.6 3.6 0 0 1 26.4 19.8L25.4 25.4A5 5 0 0 1 20.5 29.4H16.4A5 5 0 0 1 12.4 27.4L6.9 20.2A2.3 2.3 0 0 1 10.2 17Z', '#f9efd6']],
  lire: [['M14.4 20H17.6V30.6H14.4Z', '#8f5529'], ['M3 5.4L28 3.4L29 20.4L3.6 21.4Z', '#b0713c'], ['M6.4 8.4L14.6 7.8L15 17.4L7 18Z', '#fbf0d6'], ['M17.6 7L25 6.4L25.6 14.6L18 15.2Z', '#fbf0d6'], ['M8.4 11H12.8V12.4H8.4ZM8.6 14H12V15.4H8.6ZM19.4 9.4H23.4V10.8H19.4Z', '#8a6a44', 1], ['M9.6 8.2A1.5 1.5 0 1 0 12.6 8.2A1.5 1.5 0 1 0 9.6 8.2ZM20 6.8A1.5 1.5 0 1 0 23 6.8A1.5 1.5 0 1 0 20 6.8Z', '#c8402f', 1]],
  refuge: [['M22 5H26V13H22Z', '#a5632f'], ['M5.6 15H26.4V28H5.6Z', '#f3e2bb'], ['M16 3.4L30 16.4L27.4 19L16 8.6L4.6 19L2 16.4Z', '#c8402f'], ['M13 19H19V28H13Z', '#8a5431']],
  objectif: [['M16 2L27 16L16 30L5 16Z', '#ffcf4a'], ['M16 2L27 16L16 30Z', '#d9922a', 1], ['M16 9L21.4 16L16 23L10.6 16Z', '#fff6d2', 1]],
  cadenas: [['M9 14V10.6C9 2.6 23 2.6 23 10.6V14H19V11C19 7.4 13 7.4 13 11V14Z', '#c3ccd4'], ['M6 13.4H26V28H6Z', '#dfb75a'], ['M14.6 18H17.4V24H14.6Z', E, 1]],
  coche: [['M4 17.4L8.4 13L13.4 18L24.4 5.6L28.6 9.8L13.6 26.6Z', '#8fcf5a']],
  elite: [['M16 2.4L20 10.4L29 11.6L22.4 17.8L24 26.8L16 22.6L8 26.8L9.6 17.8L3 11.6L12 10.4Z', '#e9eef3'], ['M16 2.4L20 10.4L29 11.6L22.4 17.8L24 26.8L16 22.6Z', '#a7b4c2', 1]],
  chef: [['M3 9L9.6 14.6L16 4L22.4 14.6L29 9L26.4 26H5.6Z', '#ffcf4a'], ['M16 4L22.4 14.6L29 9L26.4 26H16Z', '#d9922a', 1], ['M5.8 22.4H26.2L25.6 27.6H6.4Z', '#c8402f']],
  epingle: [['M16 30C10 21 6 17 6 11.4C6 5.6 10.4 2 16 2S26 5.6 26 11.4C26 17 22 21 16 30Z', '#c8402f'], ['M11.6 11.4A4.4 4.4 0 1 0 20.4 11.4A4.4 4.4 0 1 0 11.6 11.4Z', '#fff6dc', 1]],
  pieces: [['M10 5.4C5.6 5.4 3 7 3 9.2V23.8C3 26 5.6 27.6 10 27.6S17 26 17 23.8V9.2C17 7 14.4 5.4 10 5.4Z', '#dd9a2e'], ['M10 5.4C5.6 5.4 3 7 3 9.2S5.6 13 10 13S17 11.4 17 9.2S14.4 5.4 10 5.4Z', '#ffdf7e', 1], ['M3 13.6C5 16 15 16 17 13.6V15.8C15 18.2 5 18.2 3 15.8ZM3 19C5 21.4 15 21.4 17 19V21.2C15 23.6 5 23.6 3 21.2Z', '#8f5a16', 1], ['M21 11.6A8.6 8.6 0 1 0 21 28.8A8.6 8.6 0 1 0 21 11.6Z', '#ffd45e'], ['M21 14.6A5.6 5.6 0 1 0 21 25.8A5.6 5.6 0 1 0 21 14.6ZM21 16.6A3.6 3.6 0 1 1 21 23.8A3.6 3.6 0 1 1 21 16.6Z', '#b9781f', 1]],
  repas: [['M3.4 17.6C2 11 8 6.6 16 6.6S30 11 28.6 17.6C28 20.4 26.6 21.6 26.6 23.4C26.6 26 24 27 16 27S5.4 26 5.4 23.4C5.4 21.6 4 20.4 3.4 17.6Z', '#d98d3c'], ['M5 14.6C6.4 10.4 11 8.6 16 8.6S25.6 10.4 27 14.6C24 12.4 20.4 11.8 16 11.8S8 12.4 5 14.6Z', '#f6c479', 1], ['M5.4 23C8 25 12 25.4 16 25.4S24 25 26.6 23C26.8 26 24 27 16 27S5.2 26 5.4 23Z', '#a9601f', 1], ['M9 12.6L12.4 19.4L10.8 20.2L7.2 13.6ZM15 11.8L18.4 19.2L16.8 20L13.2 12.4ZM21 12L24.2 18.4L22.6 19.2L19.2 12.2Z', '#fff0c4', 1]],
  xp: [['M16 2L19 12.4L30 16L19 19.6L16 30L13 19.6L2 16L13 12.4Z', '#ffd45e'], ['M16 2L19 12.4L30 16L19 19.6L16 30Z', '#dd9a2e', 1]],
  // le camp : ce qu'on rapporte, ce qu'on plante, ce qu'on bâtit
  peau: [['M12.4 3.4C14.4 5.4 17.6 5.4 19.6 3.4L21.6 7.6C24.4 7.8 27.4 6.4 29.6 4.6C30.4 8.4 28.2 11.8 25.4 13.4C26 17 25.6 19.4 25 22C27.6 23 29 25.2 28.8 28.4C25.6 28.6 22.4 27.4 20.6 25.4C19 26.2 17.6 28 16 30.6C14.4 28 13 26.2 11.4 25.4C9.6 27.4 6.4 28.6 3.2 28.4C3 25.2 4.4 23 7 22C6.4 19.4 6 17 6.6 13.4C3.8 11.8 1.6 8.4 2.4 4.6C4.6 6.4 7.6 7.8 10.4 7.6Z', '#8793a6'], ['M12.6 9.6C14.6 11 17.4 11 19.4 9.6C22.4 13 22.6 18.6 20.4 22.4C18.4 23.4 17 24.8 16 26.6C15 24.8 13.6 23.4 11.6 22.4C9.4 18.6 9.6 13 12.6 9.6Z', '#dfe3e8', 1], ['M13.4 14.4L15 13L14.8 17ZM18.6 14.4L17 13L17.2 17ZM15 19L16 18L17 19L16 21.6Z', '#8793a6', 1]],
  pieu: [['M12.4 9L18.6 1.6L22.8 10.4L20 30H9.6Z', '#c98a4e'], ['M12.4 9L18.6 1.6L22.8 10.4L18.8 12.4Z', '#f7dfb0', 1], ['M18.8 12.4L22.8 10.4L20 30H15.6Z', '#9a5f2f', 1], ['M12.6 15.6L15.4 17L15 19.4L12.2 18ZM11.8 22.6L14.4 24L14.2 26L11.4 24.8Z', '#9a5f2f', 1]],
  madrier: [['M2.6 20.4L23.4 6.6L29.6 10.4V15.8L9 29.6L2.6 25.8Z', '#a5632f'], ['M2.6 20.4L23.4 6.6L29.6 10.4L9 24.2Z', '#d9a263', 1], ['M2.6 20.4L9 24.2V29.6L2.6 25.8Z', '#f2d6a0', 1], ['M9.6 18.2L22 10L23.2 10.7L10.8 18.9ZM15.6 18L24.4 12.2L25.4 12.8L16.6 18.6Z', '#a5632f', 1], ['M4.4 23.2A1.5 1.7 0 1 0 7.4 25A1.5 1.7 0 1 0 4.4 23.2Z', '#c98a4e', 1]],
  ferrure: [['M3 10.6H18.6C19.4 6 24.4 3.4 29.4 5.4C27.6 7.4 27.6 9 28.4 11C30 12.4 30 19.6 28.4 21C27.6 23 27.6 24.6 29.4 26.6C24.4 28.6 19.4 26 18.6 21.4H3Z', '#8e9aa6'], ['M3 10.6H18.6C19.4 6 24.4 3.4 29.4 5.4C27.6 7.4 27.6 9 28.4 11C29.2 11.7 29.6 13.8 29.6 16H3Z', '#c3ccd4', 1], ['M5.4 16A2.2 2.2 0 1 0 9.8 16A2.2 2.2 0 1 0 5.4 16ZM12.6 16A2.2 2.2 0 1 0 17 16A2.2 2.2 0 1 0 12.6 16ZM21 16A2.4 2.4 0 1 0 25.8 16A2.4 2.4 0 1 0 21 16Z', '#3b4354', 1]],
  lanterne: [['M11.4 7.4C10.6 0.8 21.4 0.8 20.6 7.4L18.4 7.4C18.8 3.6 13.2 3.6 13.6 7.4Z', '#c3ccd4'], ['M10.4 6.6H21.6L25 12H7Z', '#8e9aa6'], ['M8.6 12H23.4L22.4 25.4H9.6Z', '#ffc85a'], ['M16 13.4C18 16.4 20 17.8 19.6 20.6C19.2 23 17.8 24 16 24S12.8 23 12.4 20.6C12.2 18.6 13.8 18 14.4 16.2C15 17 15.4 17.2 15.6 17.2C16.2 16 16.2 14.8 16 13.4Z', '#fff6cf', 1], ['M8.6 12H10.8L11.6 25.4H9.6ZM23.4 12H21.2L20.4 25.4H22.4Z', '#6a7685', 1], ['M7.4 25H24.6L25.6 29.6H6.4Z', '#c3ccd4'], ['M16 25H24.6L25.6 29.6H16Z', '#8e9aa6', 1]],
  planter: [['M12.6 2H18.4V11.6H22.8L15.5 19.4L8.2 11.6H12.6Z', '#ffd45e'], ['M15.5 2H18.4V11.6H22.8L15.5 19.4Z', '#dd9a2e', 1], ['M2.4 27C5 21.4 10 20.4 16 20.4S27 21.4 29.6 27C27 30.6 5 30.6 2.4 27Z', '#8f5529'], ['M5 25C8 22.4 12 21.9 16 21.9S24 22.4 27 25C23 24.2 9 24.2 5 25Z', '#c98a4e', 1]],
  oeil: [['M2 16C6.4 8.8 11 6 16 6S25.6 8.8 30 16C25.6 23.2 21 26 16 26S6.4 23.2 2 16Z', '#fffaf0'], ['M16 8.8A7.2 7.2 0 1 0 16 23.2A7.2 7.2 0 1 0 16 8.8Z', '#c98a24', 1], ['M16 12.4A3.6 3.6 0 1 0 16 19.6A3.6 3.6 0 1 0 16 12.4Z', '#3a2312', 1], ['M13.4 10.6A2 2 0 1 0 13.4 14.6A2 2 0 1 0 13.4 10.6Z', '#fffaf0', 1]],
  batir: [['M4.6 27.2L17.4 11.6L21.2 14.8L8.4 30.2C6.8 31.4 3.4 28.8 4.6 27.2Z', '#c98a4e'], ['M19.4 13.2L21.2 14.8L8.4 30.2C7.6 30.8 6.4 30.4 5.6 29.8Z', '#9a5f2f', 1], ['M11 7.4L16.4 1.6C20.4 1.8 24.4 4 27 7L29.6 9.4L23.6 16.6L20.8 14.2L18.6 15.6L10.6 9.4Z', '#c3ccd4'], ['M29.6 9.4L23.6 16.6L20.8 14.2L18.6 15.6L15.4 13.1L26.4 6.4Z', '#8e9aa6', 1]],
};
export const icone = (nom) => svg(32, couches(E, ICONES[nom] || ICONES.objectif, 3.6));
/** Petite flamme : dorée (nouvelle quête, objectif) ou bleue claire (à rendre) ; éteinte : une mèche et sa fumée. */
const FLAMMES = { doree: ['#ff9d2e', '#ffd95e', '#fff6cf'], bleue: ['#4aa8ea', '#a5e2ff', '#ffffff'], grise: ['#8f8574', '#b9ae9a', '#d9cfba'] };
export const flamme = (c = 'doree') => { const [a, b, d] = FLAMMES[c]; return svg(32, couches(E, [['M16 1C22 8.6 27.4 13 26 21C24.8 27.4 20.8 30 16 30S7.2 27.4 6 21C5 16 9 14 10.6 9C12 11.4 13 12.6 14 12.6C16 9.4 16 5.4 16 1Z', a], ['M16.4 9C20 14 23.4 16.6 22.6 21.6C21.8 26 19 28 16 28S10.2 26 9.4 21.6C9 18.6 11.4 17.8 12.6 14.8C13.4 16.2 14 16.6 14.6 16.6C16 14.4 16.4 12 16.4 9Z', b, 1], ['M16.4 17C18.6 19.8 20 21.4 19.6 23.8C19.2 26 17.6 27 16 27S13 26 12.6 23.8C12.4 21.6 15.4 20.6 16.4 17Z', d, 1]], 3.6)); };

// ───────────── Les insignes du Guet : un par grade ─────────────
/** Lanterne du Guet, dans un carré de 20 × 27 posé en (x, y), à l'échelle k : [formes]. `m` : métal clair, sombre. */
const lanterneGuet = (x, y, k, m) => { const p = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n1(x + a * k)} ${n1(y + b * k)}`); return [
  [p('M5.6 5.6C4.6 -1.4 15.4 -1.4 14.4 5.6L12 5.6C12.4 1.6 7.6 1.6 8 5.6Z'), m[0]], [p('M5 5L15 5L19 10L1 10Z'), m[1]],
  [p('M2.6 10L17.4 10L16.4 22.4L3.6 22.4Z'), '#ff9d2e'], [p('M4.8 10.6L15.2 10.6L14.4 21.8L5.6 21.8Z'), '#ffd05e', 1],
  [p('M10 11.6C12 14.6 14 16 13.6 18.6C13.2 20.8 11.8 21.6 10 21.6C8.2 21.6 6.8 20.8 6.4 18.6C6.2 16.6 7.8 16 8.4 14.2C9 15 9.4 15.2 9.6 15.2C10.2 14 10.2 13 10 11.6Z'), '#fffbe2', 1],
  [p('M1.8 22L18.2 22L19.4 26.4L0.6 26.4Z'), m[0]], [p('M10 22L18.2 22L19.4 26.4L10 26.4Z'), m[1], 1]]; };
/** Étoile à n branches (rayons R et r), en forme pleine. `k` : combien de sommets (n + 1 : sa moitié droite). */
const branches = (cx, cy, n, R, r, a0 = -90, k = 2 * n) => `M${Array.from({ length: k }, (_, i) => { const a = rad(a0 + (i * 180) / n), d = i % 2 ? r : R; return `${n1(cx + Math.cos(a) * d)} ${n1(cy + Math.sin(a) * d)}`; }).join('L')}Z`;
const disque = (cx, cy, r) => `M${n1(cx - r)} ${cy}A${r} ${r} 0 1 0 ${n1(cx + r)} ${cy}A${r} ${r} 0 1 0 ${n1(cx - r)} ${cy}Z`;
const demi = (cx, cy, r) => `M${cx} ${n1(cy - r)}A${r} ${r} 0 0 1 ${cx} ${n1(cy + r)}Z`;
const ACIER = ['#dbe4ec', '#8c9cac'], CUIVRE = ['#f0b47a', '#b06a34'], OR_ = ['#ffe08a', '#d1922a'];
/** Dans un carré de 80. Du bouton cousu de travers à l'étoile d'or : chacun ajoute quelque chose au précédent. */
const INSIGNES = {
  // un bouton d'étain, cousu au fil rouge : c'est tout ce qu'il restait
  recrue: () => [[disque(40, 40, 25), '#c9c1b0'], [demi(40, 40, 25), '#a89e8a', 1], [disque(40, 40, 18.5), '#8f8674', 1], [disque(40, 41, 17.5), '#bfb6a3', 1],
    [`${disque(33.6, 33.6, 3.6)}${disque(46.4, 33.6, 3.6)}${disque(33.6, 46.4, 3.6)}${disque(46.4, 46.4, 3.6)}`, '#4a4236', 1], [trait(32, 32, 48, 48, 4), '#c8402f', 1], [trait(48, 32, 32, 48, 4), '#e0604b', 1]],
  // un écu de fer, et la flamme qu'il garde
  garde: () => [['M40 9C47 14.6 56 17 66 16.4C68 42 60 60.6 40 72C20 60.6 12 42 14 16.4C24 17 33 14.6 40 9Z', ACIER[0]], ['M40 9C47 14.6 56 17 66 16.4C68 42 60 60.6 40 72Z', ACIER[1], 1],
    ['M40 17.4C46 21.6 52.4 23.4 59.4 23.4C60 42.4 54 55.6 40 64.2C26 55.6 20 42.4 20.6 23.4C27.6 23.4 34 21.6 40 17.4Z', '#3d5a78', 1], ['M40 17.4C46 21.6 52.4 23.4 59.4 23.4C60 42.4 54 55.6 40 64.2Z', '#2c4460', 1],
    ['M40.4 23C46 31 51.4 35 50.4 42.8C49.4 49.4 45.4 52.4 40 52.4S30.6 49.4 29.6 42.8C28.8 37.8 32.6 36 34 31C35.4 33.4 36.4 34.4 37.4 34.4C39.8 31.2 40.8 27.4 40.4 23Z', '#ff9d2e', 1], ['M40.4 34.6C43.4 39 46 41 45.4 44.8C44.9 48.4 42.8 50 40 50S35.1 48.4 34.6 44.8C34.2 42 37 41 38 38.4C39.4 39 40.4 36.8 40.4 34.6Z', '#fff0b0', 1]],
  // une lanterne qui rayonne, sur un soleil de cuivre
  vigie: () => [[branches(40, 40, 12, 35, 27), CUIVRE[0]], [branches(40, 40, 12, 35, 27, -90, 13), CUIVRE[1], 1], [disque(40, 40, 24), '#5a2f14', 1], [disque(40, 40, 22), '#8a4a22', 1], ...lanterneGuet(23.4, 16.4, 1.66, ACIER)],
  // la ronde de nuit : la lune, la lanterne, et trois étoiles pour les trois recrues
  ronde: () => [[disque(40, 36, 28), ACIER[0]], [demi(40, 36, 28), ACIER[1], 1], [disque(40, 36, 23), '#27406b', 1], ['M31 17.4A20 20 0 1 0 58.6 44A17.6 17.6 0 0 1 31 17.4Z', '#ffe9a8', 1], ...lanterneGuet(35, 14.6, 1.22, CUIVRE),
    ['M12 57C22 65 58 65 68 57L70.6 67.4C60 76.4 20 76.4 9.4 67.4Z', '#b8342a'], ['M40 63C52 63 62.6 61.4 68 57L70.6 67.4C64 73 52 74.2 40 74.2Z', '#8c2019', 1],
    [`${branches(23, 66.6, 5, 5.6, 2.5)}${branches(40, 68.6, 5, 5.6, 2.5)}${branches(57, 66.6, 5, 5.6, 2.5)}`, '#ffe08a', 1]],
  // un bras droit, au sens propre
  bras_droit: () => [[disque(40, 45, 28), OR_[0]], [demi(40, 45, 28), OR_[1], 1], [disque(40, 45, 22.8), '#7a231c', 1], [demi(40, 45, 22.8), '#5e1712', 1],
    ['M40.4 4.4C46 12 50.6 15.4 49.6 22C48.6 27.6 45 30 40 30S31.4 27.6 30.4 22C29.6 17.8 33 16 34.4 11.8C35.6 13.8 36.6 14.8 37.4 14.8C39.8 12 40.8 8.2 40.4 4.4Z', '#ff9d2e'], ['M40.4 15C43.2 19 45.2 20.8 44.6 24C44.2 27 42.4 28.2 40 28.2S35.8 27 35.4 24C35 21.6 37.2 20.6 38.2 18.2C39.6 19 40.4 17.2 40.4 15Z', '#fff0b0', 1],
    ['M35.8 27.6H44.2V38H35.8Z', '#8f5529'], ['M28.6 39C28.6 35.4 31.2 34.8 33 34.8H47C50.2 34.8 51.8 36.6 51.8 39.4V47.8C51.8 51.2 49.8 53 49.8 54.8H31.4C31.4 53 28.6 51.2 28.6 47.8Z', ACIER[0]], ['M41.8 34.8H47C50.2 34.8 51.8 36.6 51.8 39.4V47.8C51.8 51.2 49.8 53 49.8 54.8H41.8Z', ACIER[1], 1],
    ['M29.2 39.8H44.6V41.2H29.2ZM29.2 44.6H44.6V46H29.2ZM44.6 35.8H46V50H44.6Z', '#4a5a6c', 1], ['M29.4 54.8H51.8L55.4 68.6C46 73.4 34.8 73.4 25.6 68.6Z', ACIER[0]], ['M41.8 54.8H51.8L55.4 68.6C51.2 70.8 46.6 72 41.8 72.2Z', ACIER[1], 1], ['M28.6 58.2H52.6L53.8 62.2H27.6Z', OR_[0], 1]],
  // l'étoile d'or, la lanterne qu'on emmène, et une lettre scellée : on parle au nom des autres
  emissaire: () => [['M11 55.6H69V71.4H11Z', '#fbf0d6'], ['M40 55.6H69V71.4H40Z', '#e6d3a4', 1], ['M17.6 61.2H29V62.8H17.6ZM17.6 65.6H27V67.2H17.6ZM51 61.2H62.4V62.8H51ZM53 65.6H62.4V67.2H53Z', '#a07a4c', 1],
    ['M7.4 53H13.4C15 53 15.6 54.4 15.6 56V71C15.6 72.8 15 74 13.4 74H7.4C5.8 74 5.2 72.8 5.2 71V56C5.2 54.4 5.8 53 7.4 53ZM66.6 53H72.6C74.2 53 74.8 54.4 74.8 56V71C74.8 72.8 74.2 74 72.6 74H66.6C65 74 64.4 72.8 64.4 71V56C64.4 54.4 65 53 66.6 53Z', '#d8bf8a'],
    [branches(40, 33, 8, 30, 21.4), OR_[0]], [branches(40, 33, 8, 30, 21.4, -90, 9), OR_[1], 1], [disque(40, 33, 19), '#8a5a16', 1], [disque(40, 33, 17), '#24506e', 1], [demi(40, 33, 17), '#183a54', 1], ...lanterneGuet(28, 16, 1.2, ['#fff3cd', '#e3b04b']),
    [disque(40, 67, 7.6), '#c8402f'], [demi(40, 67, 7.6), '#96241a', 1], [disque(40, 67, 4.4), '#e0604b', 1]],
};
/** Un bout de rempart : 'chene' (des troncs taillés en pointe) ou 'pierre' (des blocs et des créneaux). */
export const mur = (quoi) => svg(48, quoi === 'pierre'
  ? couches(E, [['M3 13H12V19H19V13H29V19H36V13H45V44H3Z', '#b9c0c6'], ['M3 38H45V44H3ZM36 13H45V38H41V19H36Z', '#8d979f', 1], ['M3 25.2H45V27H3ZM3 34.4H45V36.2H3ZM15 19H16.8V25.2H15ZM31 19H32.8V25.2H31ZM8.6 27H10.4V34.4H8.6ZM23 27H24.8V34.4H23ZM37.4 27H39.2V34.4H37.4ZM15 36.2H16.8V44H15ZM31 36.2H32.8V44H31Z', '#6d7780', 1]], 4)
  : couches(E, [['M3 44V14L8.2 6L13.4 14V44ZM13.4 44V11L18.6 3L23.8 11V44ZM23.8 44V14L29 6L34.2 14V44ZM34.2 44V11L39.4 3L44.6 11V44Z', '#c98a4e'], ['M8.2 6L13.4 14V44H9.6V14ZM18.6 3L23.8 11V44H20V11ZM29 6L34.2 14V44H30.4V14ZM39.4 3L44.6 11V44H40.8V11Z', '#9a5f2f', 1], ['M3 21H44.6V25H3ZM3 33.6H44.6V37.6H3Z', '#7d4a22', 1]], 4));
/** L'insigne d'un grade (son id dans core/grades.js) ; sans grade connu, sa place vide : on ne montre pas ce qu'on n'a pas encore vu. */
export const insigne = (grade) => svg(80, INSIGNES[grade] ? couches(E, INSIGNES[grade](), 6) : `<circle cx="40" cy="40" r="25" fill="rgba(122,82,38,.13)" stroke="#9c7a4e" stroke-width="2.6" stroke-dasharray="6.4 5.68" stroke-linecap="round"/><path d="M40 28.4A3.6 3.6 0 1 0 40 35.6A3.6 3.6 0 1 0 40 28.4ZM37.8 38H42.2L44 52H36Z" fill="#9c7a4e" opacity=".55"/>`);

// ───────────── Effets posés sur soi ou sur la cible ─────────────
/** `bon` : l'effet aide celui qui le porte (cercle doré, sinon rouge). */
export const EFFETS = {
  etourdi: { nom: 'Étourdi', d: [['M12 2.6L13.8 7.2L18.8 7.6L15 10.8L16.2 15.6L12 13L7.8 15.6L9 10.8L5.2 7.6L10.2 7.2Z', '#ffe07a'], ['M3 17C7 21.6 17 21.6 21 17L19.4 15.6C16 19 8 19 4.6 15.6Z', '#fff3cf']] },
  racine: { nom: 'Immobilisé', d: [['M10.6 2H13.4L13.6 11C17 11 19 13 20.6 17.4L17.8 18.4C17 15.6 15.6 14.4 13.8 14.4L14.4 22H9.6L10.2 14.4C8.4 14.4 7 15.6 6.2 18.4L3.4 17.4C5 13 7 11 10.4 11Z', '#c99a5e']] },
  ralenti: { nom: 'Ralenti', d: [['M4 4.6H8L12 9.4L16 4.6H20L12 14Z', '#bfe6ff'], ['M4 11.6H8L12 16.4L16 11.6H20L12 21Z', '#7fc4f0']] },
  saigne: { nom: 'Saignement', d: [[goutte(12, 14.8, 6.6), '#ff4660'], ['M9 12C8 14.4 8 16 9.4 17.8C7.8 17.4 7 16 7 14.8C7.4 13.6 8.2 12.6 9 12Z', '#ffd3d8', 1]] },
  brule: { nom: 'Brûlure', d: [['M12 1.6C16 7 20 9.6 19 15.4C18.2 20 15.4 22 12 22S5.8 20 5 15.4C4.4 12 7.2 10.6 8.2 7C9.2 8.8 9.8 9.6 10.6 9.6C12 7.4 12 4.6 12 1.6Z', '#ff7a26'], ['M12.4 10C15 13.4 16.4 14.6 16 17C15.6 19.4 13.8 20.4 12 20.4S8.4 19.4 8 17C7.8 15 11.4 13.6 12.4 10Z', '#ffe08a', 1]] },
  poison: { nom: 'Poison', d: [['M8.4 2.6H15.6V5.4H14.4V9C18.6 10.6 20.4 13.4 20.4 16.4C20.4 20 17.4 21.6 12 21.6S3.6 20 3.6 16.4C3.6 13.4 5.4 10.6 9.6 9V5.4H8.4Z', '#e9f5d9'], ['M5.4 14.4C8 12.8 10 15.8 13 14.6C15 13.8 17 13.6 18.6 14.6C19.6 19 17 20 12 20S4.6 19 5.4 14.4Z', '#8fd63a', 1]] },
  marque: { nom: 'Marqué', d: [['M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2Z', '#fff3e0'], ['M12 5A7 7 0 1 0 12 19A7 7 0 1 0 12 5Z', '#e2432f', 1], ['M12 8.4A3.6 3.6 0 1 0 12 15.6A3.6 3.6 0 1 0 12 8.4Z', '#fff3e0', 1]] },
  gele: { nom: 'Gelé', d: [['M6 5L13 1.6L19 5.6L20 18L14 22.4L4.6 20Z', '#d4f7ff'], ['M13 1.6L19 5.6L20 18L14 22.4L13.4 9Z', '#7fc9ea', 1]] },
  bouclier: { nom: 'Protection', bon: true, d: [['M12 2.2C14.4 4.2 17.4 4.9 20.6 4.7C21.4 13 19 18.6 12 22.2C5 18.6 2.6 13 3.4 4.7C6.6 4.9 9.6 4.2 12 2.2Z', '#e9f8ff'], ['M12 5.6C13.8 7 15.8 7.5 18 7.5C18.2 13 16.4 16.8 12 19.4Z', '#6fc0ef', 1]] },
  mur: { nom: 'Mur d’acier', bon: true, d: [['M3 5C5 3.6 7 3.6 9 5V20C7 21.6 5 21.6 3 20ZM15 5C17 3.6 19 3.6 21 5V20C19 21.6 17 21.6 15 20Z', '#9fb0c0'], ['M7.6 4C10 2 14 2 16.4 4V20.6C14 22.6 10 22.6 7.6 20.6Z', '#f2f7fb']] },
  elan: { nom: 'Élan', bon: true, d: [['M3 5L12 12L3 19ZM12 5L21 12L12 19Z', '#ffd45e']] },
  rage: { nom: 'Force', bon: true, d: [['M12 1.6L15 9H22L16.4 13.4L18.6 21.6L12 16.8L5.4 21.6L7.6 13.4L2 9H9Z', '#ffb24a']] },
  soin: { nom: 'Soin', bon: true, d: [['M9 3H15V9H21V15H15V21H9V15H3V9H9Z', '#a5e26a']] },
  autre: { nom: 'Effet', d: [['M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3Z', '#d9cfe6']] },
};
export const iconeEffet = (type) => svg(24, couches('#17120d', (EFFETS[type] || EFFETS.autre).d, 2.6));

// ───────────── Glyphes à l'encre : talents, voies, journal ─────────────
/** Un seul ton (currentColor), dans un carré de 32. */
export const GLYPHES = {
  epee: 'M24.6 3L29 3L29 7.4L14.6 21.8L17 24.2L15 26.2L11.8 23L7.4 27.4C6.4 28.6 3.4 25.6 4.6 24.6L9 20.2L5.8 17L7.8 15L10.2 17.4Z',
  bouclier: 'M16 2.6C19.4 5.4 23.4 6.4 28 6.2C29 17.4 25.4 25 16 29.6C6.6 25 3 17.4 4 6.2C8.6 6.4 12.6 5.4 16 2.6ZM16 8C13.6 9.8 11 10.6 8 10.8C8 17.4 10.4 21.8 16 25Z',
  coeur: 'M16 28C6 20 2 14.6 3 9.4C4 4 11 2.6 16 8.6C21 2.6 28 4 29 9.4C30 14.6 26 20 16 28Z',
  botte: 'M10 3H20L19.4 15.4C23 17 28 18.6 28.4 22.4C28.6 24.2 28 25 26 25H8.4C7.4 21.6 8 18 9.6 14.6ZM8.4 26.6H27.8V29H8.4Z',
  oeil: 'M2 16C6.4 8.8 11 6 16 6S25.6 8.8 30 16C25.6 23.2 21 26 16 26S6.4 23.2 2 16ZM16 9.6A6.4 6.4 0 1 0 16 22.4A6.4 6.4 0 1 0 16 9.6ZM16 13A3 3 0 1 1 16 19A3 3 0 1 1 16 13Z',
  sablier: 'M7 2.6H25V6H23.4C23.4 11 20 13.4 18.2 16C20 18.6 23.4 21 23.4 26H25V29.4H7V26H8.6C8.6 21 12 18.6 13.8 16C12 13.4 8.6 11 8.6 6H7ZM11.6 6C11.8 8.6 13.4 10.4 16 12.6C18.6 10.4 20.2 8.6 20.4 6Z',
  goutte: 'M16 2C18.6 9 25.4 13 25.4 20A9.4 9.4 0 0 1 6.6 20C6.6 13 13.4 9 16 2ZM11 18.6C10.4 22 12 24.6 14.8 25.4C12.8 23.6 12 21.4 12.4 18.4Z',
  flamme: 'M16 1C22 8.6 27.4 13 26 21C24.8 27.4 20.8 30 16 30S7.2 27.4 6 21C5 16 9 14 10.6 9C12 11.4 13 12.6 14 12.6C16 9.4 16 5.4 16 1ZM16.4 16C15.4 20 12 20.6 12.4 23.6C12.8 26 14.4 27 16 27S19.4 26 19.8 23.6C20 21 18.4 19.4 16.4 16Z',
  flocon: 'M14.8 2H17.2V6.4L20.6 4L22 6L17.2 9.6V13.9L20.9 11.8L21.6 5.8L24 6.2L23.6 10.3L27.4 8.1L28.6 10.2L24.8 12.4L28.6 14.1L27.6 16.3L22.1 13.9L18.4 16L22.1 18.1L27.6 15.7L28.6 17.9L24.8 19.6L28.6 21.8L27.4 23.9L23.6 21.7L24 25.8L21.6 26.2L20.9 20.2L17.2 18.1V22.4L22 26L20.6 28L17.2 25.6V30H14.8V25.6L11.4 28L10 26L14.8 22.4V18.1L11.1 20.2L10.4 26.2L8 25.8L8.4 21.7L4.6 23.9L3.4 21.8L7.2 19.6L3.4 17.9L4.4 15.7L9.9 18.1L13.6 16L9.9 13.9L4.4 16.3L3.4 14.1L7.2 12.4L3.4 10.2L4.6 8.1L8.4 10.3L8 6.2L10.4 5.8L11.1 11.8L14.8 13.9V9.6L10 6L11.4 4L14.8 6.4Z',
  fleche: 'M29.4 2.6L27.4 12.6L23.8 9L12.4 20.4L13.6 24.4L8 30L6.8 25.2L2 24L7.6 18.4L11.6 19.6L23 8.2L19.4 4.6Z',
  cible: 'M14.6 1H17.4V4.2A12 12 0 0 1 27.8 14.6H31V17.4H27.8A12 12 0 0 1 17.4 27.8V31H14.6V27.8A12 12 0 0 1 4.2 17.4H1V14.6H4.2A12 12 0 0 1 14.6 4.2ZM16 7A9 9 0 1 0 16 25A9 9 0 1 0 16 7ZM16 12.6A3.4 3.4 0 1 1 16 19.4A3.4 3.4 0 1 1 16 12.6Z',
  piege: 'M2 13C5 5 27 5 30 13L27 20L24.4 13.4L21.8 20.6L18.8 12.6L16 20.6L13.2 12.6L10.2 20.6L7.6 13.4L5 20ZM3 22H29L26.6 27H5.4Z',
  etoile: 'M16 2L19.6 11.4L29.6 12L21.8 18.4L24.4 28L16 22.6L7.6 28L10.2 18.4L2.4 12L12.4 11.4Z',
  poing: 'M8 10.4C8 7.6 12 7.6 12.2 10V8C12.4 5.4 16.4 5.4 16.6 8V8.4C16.8 6 20.8 6 21 8.6V10C21.4 8 25 8.4 25 11V19C25 25 21.6 29 16 29S7 25.4 7 20V15.6C7 13.4 8 12.6 10 12.6H16.6C18.6 12.6 18.6 15.6 16.6 15.6H13C13 17.6 14 18.6 16 19L15.4 21C12 20.6 10.4 18.4 10.4 15.6H10Z',
  sang: 'M4 27C12 22 22 12 29 2C27 14 20 24 9 28.6ZM5 8L12 4.6L9.4 12.4ZM22 22C23 25 26 26 26 28.6A4 4 0 0 1 18 28.6C18 26 21 25 22 22Z',
  tourbillon: 'M16 3A13 13 0 0 1 29 16H25A9 9 0 0 0 11 8.6L13.4 11.4L4 13L5.6 3.6L8.4 6A13 13 0 0 1 16 3ZM16 29A13 13 0 0 1 3 16H7A9 9 0 0 0 21 23.4L18.6 20.6L28 19L26.4 28.4L23.6 26A13 13 0 0 1 16 29Z',
  plume: 'M29 3C17 3 8 10 7 20L3 29L5.4 30L9.4 22.6C20 23 28 16 29 3ZM24 8C18 11 13 15.6 10 20.6C12 13.6 17 9.6 24 8Z',
  chaine: 'M12 3A7 7 0 0 1 18.6 12.4L15.4 11.4A4 4 0 1 0 11 13.8L12 17A7 7 0 0 1 12 3ZM20 29A7 7 0 0 1 13.4 19.6L16.6 20.6A4 4 0 1 0 21 18.2L20 15A7 7 0 0 1 20 29ZM11.4 9.4L22.6 20.6L20.6 22.6L9.4 11.4Z',
  brume: 'M4 10C8 6 12 14 17 10S25 6 28 9V12.4C24 9.4 21 17 16 13.6S8 10.4 4 13.6ZM4 17.4C8 13.4 12 21.4 17 17.4S25 13.4 28 16.4V19.8C24 16.8 21 24.4 16 21S8 17.8 4 21ZM8 25C12 22 15 28 20 25V28C16 31 12 25.6 8 28.4Z',
  eclair: 'M18.6 1.6L5 18.4H14L11.6 30.4L27 12.6H17.4Z',
  feuille: 'M28 3C14 3 5 9 5 19C5 21.6 5.8 23.8 7 25.4L3.6 29L5.6 31L9 27.2C19 32 29 22 28 3ZM22 9.6C16 14 11.6 18.6 9 24C9.4 17.4 14 12 22 9.6Z',
  anneau: 'M16 8A11 11 0 1 0 16 30A11 11 0 1 0 16 8ZM16 12A7 7 0 1 1 16 26A7 7 0 1 1 16 12ZM11.6 1.6H20.4L22.4 5L16 10L9.6 5Z',
  crane: 'M16 2.6C24 2.6 28.6 8 28 15C27.6 18.6 26 20.4 24 21.6V26C24 28.6 8 28.6 8 26V21.6C6 20.4 4.4 18.6 4 15C3.4 8 8 2.6 16 2.6ZM10.6 12A3.6 3.6 0 1 0 10.6 19.2A3.6 3.6 0 1 0 10.6 12ZM21.4 12A3.6 3.6 0 1 0 21.4 19.2A3.6 3.6 0 1 0 21.4 12ZM16 18L18 22H14Z',
  mur: 'M2.6 5H12.4V11H2.6ZM14 5H29.4V11H14ZM2.6 12.6H18V18.6H2.6ZM19.6 12.6H29.4V18.6H19.6ZM2.6 20.2H10V26.2H2.6ZM11.6 20.2H22V26.2H11.6ZM23.6 20.2H29.4V26.2H23.6Z',
  livre: 'M3 6C8 3.6 13 4.2 16 6.6C19 4.2 24 3.6 29 6V25.4C24 23.2 19 23.8 16 26.4C13 23.8 8 23.2 3 25.4ZM6 8.6V21.4C9 20.8 12 21 14.6 22.2V8.8C12 7.6 9 7.6 6 8.6Z',
  couronne: 'M3 8L9.6 13.6L16 3L22.4 13.6L29 8L26.4 23H5.6ZM6 25H26V28.6H6Z',
};
export const glyphe = (nom) => svg(32, `<path d="${GLYPHES[nom] || GLYPHES.etoile}" fill="currentColor" fill-rule="evenodd"/>`);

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
