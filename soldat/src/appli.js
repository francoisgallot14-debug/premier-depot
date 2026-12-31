// L'application Android (android/, voir docs/ANDROID.md) pose window.Appli avant d'ouvrir la page. Dans un navigateur il n'y a rien, et tout passe par lui.
//   Appli.lis(cle) · pose(cle, texte) · efface(cle)   ce que le téléphone garde ; pose rend false s'il est plein
//   Appli.copie(texte) · colle()                      le presse-papiers

const A = globalThis.Appli;
/** L'application, ou null dans un navigateur. */
export const appli = A && typeof A.pose === 'function' ? A : null;

const COFFRE = appli && {
  getItem: (cle) => appli.lis(cle) ?? null,
  setItem(cle, texte) { if (!appli.pose(cle, String(texte))) throw new Error('le téléphone refuse'); },
  removeItem(cle) { appli.efface(cle); },
};
/** Là où vont les parties : le même visage que localStorage. */
export const coffre = () => COFFRE || localStorage;

// L'application n'a pas droit au presse-papiers du navigateur : on lui donne le sien, sous le même nom.
if (appli) {
  try {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (t) => { if (!appli.copie(String(t))) throw new Error('le téléphone refuse'); }, readText: async () => appli.colle() || '' },
    });
  } catch { /* tant pis : on copiera à la main */ }
}
