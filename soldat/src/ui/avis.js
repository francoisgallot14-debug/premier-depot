// Un avis qui reste à l'écran tant qu'on n'a pas répondu, par-dessus tout le reste : partie qui n'est pas gardée, partie jouée ailleurs.
import { nb, propre, el, bouton, un, auToucher } from './menu.js';
import { veille } from './fantomes.js';

/** Met un texte dans le presse-papiers. Rend false si le téléphone refuse (champ : un cadre de texte visible, pour l'ancienne façon). */
export async function copieTexte(t, champ) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* refusé : on essaie l'ancienne façon */ }
  if (!champ) return false;
  champ.value = t;
  champ.focus({ preventScroll: true }); champ.select(); champ.setSelectionRange(0, t.length);
  try { return document.execCommand('copy'); } catch { return false; }
}

export function createAvis() {
  const e = el('section', 'avis', { role: 'alertdialog', 'aria-modal': 'true', hidden: '' }, `<div><h2></h2><div class="avis-texte"></div><p class="avis-note"></p><textarea readonly spellcheck="false" hidden aria-label="Le texte de ta partie"></textarea><div class="avis-choix"></div></div>`);
  const champ = un(e, 'textarea'), note = un(e, '.avis-note'), choix = un(e, '.avis-choix');
  let surRetour = null;
  function ferme() { e.hidden = true; champ.hidden = true; champ.value = ''; surRetour = null; }
  return {
    e, ferme,
    get ouvert() { return !e.hidden; },
    /**
     * @param {{ titre: string, lignes: string[], choix: { mot: string, fait: () => any, fort?: boolean }[], retour?: () => void }} o
     * Un choix referme l'avis, sauf si fait() rend true. retour : ce que fait le bouton « retour » du téléphone (absent : rien).
     */
    ouvre(o) {
      ferme();
      surRetour = o.retour || null;
      e.setAttribute('aria-label', o.titre);
      un(e, 'h2').textContent = o.titre;
      un(e, '.avis-texte').replaceChildren(...o.lignes.map((l) => el('p', '', {}, propre(l))));
      note.textContent = '';
      choix.replaceChildren(...o.choix.map(({ mot, fait, fort }) => auToucher(bouton(fort ? 'gros' : 'petit', mot, `<span>${propre(mot)}</span>`), () => { if (fait() !== true) ferme(); })));
      e.hidden = false;
      veille(e);
    },
    /** Copie ce texte ; si le téléphone refuse, le montre pour qu'on le copie à la main. */
    async copie(t) {
      champ.hidden = false;
      const ok = await copieTexte(t, champ);
      if (ok) champ.hidden = true; else { champ.focus({ preventScroll: true }); champ.select(); }
      note.textContent = ok ? 'C’est copié. Colle ce texte dans tes notes ou dans un message : il contient toute ta partie.'
        : `Ton téléphone refuse la copie automatique. Garde le doigt appuyé sur le texte, puis «${nb}Copier${nb}».`;
      return ok;
    },
    /** Bouton « retour ». true : l'avis était là (il se ferme si on peut répondre plus tard). */
    retour() { if (e.hidden) return false; const f = surRetour; if (f) { ferme(); f(); } return true; },
  };
}
