// Un seul endroit pour toute la page : les touchers qui ne doivent pas compter.
//
//   · Le clic fantôme. Tout répond quand le doigt se lève ; le navigateur envoie ensuite un « click » au même endroit de l'écran,
//     où un autre écran vient peut-être d'apparaître : il agirait sur un bouton que personne n'a touché. On le jette, où qu'il tombe.
//   · Le deuxième toucher d'un double toucher. Un écran qui s'ouvre n'écoute pas tout de suite (voir veille).

/** Là où le navigateur doit garder la main : poser le curseur, ouvrir le clavier. */
const SAISIE = 'input, textarea, select';
const GARDE = 450;               // un écran qui s'ouvre n'écoute pas les doigts pendant ce temps (ms)
const APRES = 700;               // un clic sans origine connue, si peu de temps après un doigt, vient de ce doigt (ms)

let pose = false;
/** À appeler par chaque interface ; ne s'installe qu'une fois. */
export function filtreFantomes() {
  if (pose) return;
  pose = true;
  let doigt = -1e9;
  const note = (e) => { if (e.pointerType === 'touch') doigt = e.timeStamp; };
  addEventListener('pointerdown', note, true);
  addEventListener('pointerup', note, true);
  // sur un bouton, on dit tout de suite au navigateur de ne rien inventer ; mais ce bouton a pu quitter la page entre-temps : d'où le filtre des clics
  addEventListener('touchend', (e) => { if (e.cancelable && e.target.closest?.('button')) e.preventDefault(); }, { capture: true, passive: false });
  addEventListener('click', (e) => {
    const duDoigt = e.pointerType === 'touch' || (e.pointerType !== 'mouse' && e.detail > 0 && e.timeStamp - doigt < APRES);
    if (!duDoigt || e.target.closest?.(SAISIE)) return;      // clavier, souris et lecteur d'écran passent
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
}

/** Cet écran vient de s'ouvrir : ses boutons ne prennent aucun doigt pendant un instant. */
export function veille(ecran, ms = GARDE) {
  clearTimeout(veilles.get(ecran));
  ecran.classList.add('a-peine-ouvert');                      // style.css : ses boutons laissent passer les doigts
  veilles.set(ecran, setTimeout(() => ecran.classList.remove('a-peine-ouvert'), ms));
}
const veilles = new WeakMap();
