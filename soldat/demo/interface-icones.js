// Planche des dessins de l'interface, à 60 px, 72 px et en grand.
import * as icons from '../src/ui/icons.js';
document.getElementById('c').style.display = 'none';
const ui = document.getElementById('ui');
ui.innerHTML = `<style>body{background:linear-gradient(#5d9a63,#28503c)!important}#ui{position:absolute;inset:0;padding:14px;color:#fff}.r{display:flex;gap:14px;align-items:center;margin-bottom:14px}.r svg{flex:none}</style>`;
const ids = Object.keys(icons.TEINTES);
const rang = (px, f) => `<div class="r">${ids.map((i) => `<div style="width:${px}px;height:${px}px">${f(i)}</div>`).join('')}</div>`;
const autres = Object.keys(icons).filter((k) => /^icone|^portrait/.test(k));
const rang2 = (px) => `<div class="r">${autres.map((k) => `<div style="width:${px}px;height:${px}px">${icons[k]()}</div>`).join('')}</div>`;
ui.innerHTML += rang(200, icons.medaillonSort) + `<div class="r">${ids.map((i) => `<div style="width:60px;height:60px">${icons.medaillonSort(i)}</div>`).join('')}${ids.map((i) => `<div style="width:72px;height:72px">${icons.medaillonSort(i)}</div>`).join('')}</div>` + rang2(22) + rang2(110);
window.__shots = [{ name: 'planche', run: async () => {} }];
