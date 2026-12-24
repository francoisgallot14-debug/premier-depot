// Qualité automatique : on regarde le temps entre deux images par petites fenêtres. Si ça rame, on dessine
// avec moins de pixels, puis on passe en « Économie ». Si ça va bien longtemps, on remonte d'un cran, et on
// attend de plus en plus avant de réessayer un cran d'où on est redescendu : jamais d'aller-retour permanent.

/** Du plus beau au plus léger. `pixels` : part de la densité de pixels normale. */
export const NIVEAUX = [
  { qualite: 'belle', pixels: 1 },
  { qualite: 'belle', pixels: 0.85 },
  { qualite: 'belle', pixels: 0.7 },
  { qualite: 'economie', pixels: 1 },
  { qualite: 'economie', pixels: 0.8 },
  { qualite: 'economie', pixels: 0.65 },
];

const FENETRE = 1500;      // durée d'une mesure, en ms
const MIN_IMAGES = 16;
const LENT = 19.5;         // ms par image : en dessous de 51 images/s, à alléger si ça dure
const TRES_LENT = 27;      // en dessous de 37 images/s : on allège tout de suite
const FLUIDE = 17.7;
const REPOS = 14;          // images ignorées après un changement (le changement lui-même coûte un peu)
const ATTENTE = 10000;     // temps fluide demandé avant de remonter d'un cran
const RECHUTE = 12000;     // si ça rame de nouveau dans ce délai, le cran du dessus était trop lourd : on attend 3 fois plus
const ATTENTE_MAX = 900000;
const BRIDE = 120000;      // temps pendant lequel on laisse la belle image à un téléphone qui se limite tout seul

/**
 * @param {(niveau: {qualite:string, pixels:number}, index: number) => void} applique
 * @param {number} [depart] cran de départ (celui de la dernière partie)
 */
export function createAutoQuality(applique, depart = 0) {
  const mesures = new Float32Array(400);
  const attente = NIVEAUX.map(() => ATTENTE);
  let cran = Math.max(0, Math.min(NIVEAUX.length - 1, depart | 0));
  let n = 0, somme = 0, repos = REPOS, lents = 0, fluide = 0, depuisMontee = Infinity;
  let pire = cran;         // le cran le plus bas où il a fallu descendre
  let serie = null;        // descente en cours : {cran, moyenne} au départ
  let bride = 0;           // le téléphone limite lui-même le nombre d'images : inutile d'enlaidir
  let essaisBride = 0;     // et on le revérifie de plus en plus rarement

  function va(k) {
    cran = Math.max(0, Math.min(NIVEAUX.length - 1, k));
    pire = Math.max(pire, cran);
    repos = REPOS; lents = 0; fluide = 0;
    applique(NIVEAUX[cran], cran);
  }

  function juge(moyenne, calme) {
    if (bride > 0) { bride -= somme; return; }
    if (moyenne > LENT) {
      fluide = 0;
      lents++;
      if (moyenne < TRES_LENT && lents < 2) return;
      if (cran === NIVEAUX.length - 1) {
        // tout en bas et rien n'a changé (économie d'énergie à 30 images/s) : on rend la belle image
        if (serie && moyenne > serie.moyenne * 0.88) { bride = BRIDE * 4 ** essaisBride++; const c = serie.cran; serie = null; va(c); }
        return;
      }
      // quitter de nouveau un cran retrouvé, même bien plus tard (un combat plus lourd que la marche), rend plus patient
      if (cran < pire) attente[cran] = Math.min(attente[cran] * (depuisMontee < RECHUTE ? 3 : 2), ATTENTE_MAX);
      if (!serie) serie = { cran, moyenne };
      depuisMontee = Infinity;
      va(cran + (moyenne > 42 ? 2 : 1));
      return;
    }
    lents = 0;
    if (moyenne > FLUIDE) return;
    serie = null;
    fluide += somme;
    if (cran > 0 && calme && fluide >= attente[cran - 1]) { depuisMontee = 0; va(cran - 1); }
  }

  return {
    get level() { return cran; },
    /** Une image dessinée. ms : temps depuis la précédente ; calme : hors combat (on ne remonte que là). */
    frame(ms, calme = true) {
      if (ms > 1500 || ms <= 0) return;                // téléphone verrouillé, appel… : ne compte pas
      ms = Math.min(ms, 260);
      if (depuisMontee < Infinity) depuisMontee += ms;
      if (repos > 0) { repos--; return; }
      mesures[n++] = ms; somme += ms;
      if ((somme < FENETRE || (n < MIN_IMAGES && somme < 2 * FENETRE)) && n < mesures.length) return;
      // moyenne sans les 5 % d'images les plus longues (un accroc isolé n'est pas de la lenteur)
      const garde = mesures.subarray(0, n).sort(), m = Math.max(1, Math.floor(n * 0.95));
      let s = 0;
      for (let i = 0; i < m; i++) s += garde[i];
      juge(s / m, calme);
      n = 0; somme = 0;
    },
    /** À appeler après une pause : la mesure en cours est jetée. */
    skip() { n = 0; somme = 0; repos = REPOS; },
    apply() { va(cran); },
  };
}
