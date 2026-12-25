// Point d'entrée. Les règles sont dans core/, les images dans render/, les écrans dans ui/, et ce qui les relie dans jeu/.
import { demarre } from './jeu/demarrage.js';

demarre().catch((e) => {
  console.error(e);
  const ui = window.__jeu?.ui, attente = document.getElementById('accueil');
  if (ui) attente?.remove(); else if (attente) attente.querySelector('span').textContent = 'Le jeu n’a pas pu démarrer. Recharge la page.';      // sinon « Chargement… » resterait pour toujours
  window.__jeu?.ecrans?.titre.ferme();
  ui?.message('Le jeu n’a pas pu démarrer', 'Recharge la page. Si ça recommence, essaie avec un autre navigateur.', 0);
});
