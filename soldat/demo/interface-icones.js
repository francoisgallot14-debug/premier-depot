// Planche des dessins de l'interface : sorts (en grand et à la taille du jeu), signes, portraits.
import * as icons from '../src/ui/icons.js';
document.getElementById('c').style.display = 'none';
const ui = document.getElementById('ui');
const style = '<style>body{background:linear-gradient(#5d9a63,#28503c)!important}#ui{position:absolute;inset:0;padding:12px;color:#fff;font:11px sans-serif}.r{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px}.r>div{flex:none}.r svg{display:block;width:100%;height:100%}.p{background:#efe0bb;color:#3a2312;padding:8px;border-radius:6px}</style>';
const case_ = (px, h) => `<div style="width:${px}px;height:${px}px">${h}</div>`;
const rang = (h, cls = '') => `<div class="r ${cls}">${h}</div>`;
const ids = Object.keys(icons.TEINTES), GRADES = ['recrue', 'garde', 'vigie', 'ronde', 'bras_droit', 'emissaire', 'pas_encore'], CAMP = ['peau', 'pieu', 'madrier', 'ferrure', 'lanterne', 'planter', 'batir', 'oeil'];
const planches = {
  sorts: () => rang(ids.map((i) => case_(124, icons.medaillonSort(i))).join('')) + rang(ids.map((i) => case_(56, icons.medaillonSort(i))).join('')),
  signes: () => rang(Object.keys(icons.ICONES).map((k) => case_(72, icons.icone(k))).join('')) + rang(Object.keys(icons.ICONES).map((k) => case_(28, icons.icone(k))).join(''))
    + rang(Object.keys(icons.EFFETS).map((k) => case_(44, icons.iconeEffet(k))).join('') + Object.keys(icons.EFFETS).map((k) => case_(20, icons.iconeEffet(k))).join('')) + rang(Object.keys(icons.GLYPHES).map((k) => case_(52, icons.glyphe(k))).join(''), 'p'),
  insignes: () => rang(GRADES.map((g) => case_(150, icons.insigne(g))).join(''), 'p') + rang(GRADES.map((g) => case_(40, icons.insigne(g))).join('') + CAMP.map((k) => case_(72, icons.icone(k))).join('') + CAMP.map((k) => case_(28, icons.icone(k))).join(''), 'p')
    + rang(GRADES.map((g) => case_(84, icons.insigne(g))).join('') + ['chene', 'pierre'].map((k) => case_(84, icons.mur(k)) + case_(40, icons.mur(k))).join('')),
  betes: () => rang(Object.keys(icons.BETES).map((k) => case_(118, icons.portraitMob(k))).join('')) + rang(Object.keys(icons.BETES).map((k) => case_(48, icons.portraitMob(k))).join('')),
};
window.__shots = Object.entries(planches).map(([name, f]) => ({ name, run: async () => { ui.innerHTML = style + f(); } }));
