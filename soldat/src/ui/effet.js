// Ce qu'un objet change pour de vrai, en deux mots : « Dégâts +8 % », « Vie +30 ». Les chiffres viennent de effetObjet() (core/niveaux.js).
import { nb } from './menu.js';

const signe = (v) => (v > 0 ? '+' : '−');
/** Une décimale tant que c'est tout petit : +0,8 %, puis +8 %. */
function part(v) {
  const p = Math.abs(v) * 100, t = p < 1.95 ? p.toFixed(1).replace(/\.0$/, '').replace('.', ',') : String(Math.round(p));
  return t === '0' ? '=' : `${signe(v)}${t}${nb}%`;
}
/** [{ nom, valeur, sens }] : sens vaut 1 (mieux), -1 (moins bien) ou 0. */
export function effetsDits({ degats, vie }) {
  const d = part(degats), v = vie ? `${signe(vie)}${Math.abs(vie)}` : '=';
  return [{ nom: 'Dégâts', valeur: d, sens: d === '=' ? 0 : Math.sign(degats) }, { nom: 'Vie', valeur: v, sens: Math.sign(vie) }];
}
