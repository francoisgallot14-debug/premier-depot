// Essai de bout en bout : ouvre dist/petit-soldat.html hors ligne dans Chromium et joue avec de VRAIS doigts.
//   npm run build && npm run smoke             toutes les parties, trois à la fois
//   node tests/smoke.mjs portrait              une seule (environ une minute), ou plusieurs : portrait zones
// Les parties sont dans tests/smoke/ ; leurs captures dans test-output/smoke/. Échoue à la moindre erreur de console,
// requête réseau ou étape manquée.
import { fork } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lance, PAGE, SORTIE } from './smoke/doigts.mjs';

/** Chaque partie : le fichier, la taille d'écran, et ses réglages. */
const PORTRAIT = { width: 390, height: 844 }, PAYSAGE = { width: 844, height: 390 };
export const PARTIES = {
  portrait: ['aventure', PORTRAIT, { classe: 'soldat', genre: 'Homme', nom: 'Aubert' }],
  paysage: ['aventure', PAYSAGE, { classe: 'rodeur', genre: 'Femme', nom: 'Ysolde' }],
  mage: ['aventure', PORTRAIT, { classe: 'mage', genre: 'Femme', nom: 'Mahaut' }],
  combat: ['combat', PORTRAIT, {}],
  'combat-paysage': ['combat', PAYSAGE, {}],
  attaque: ['attaque', PORTRAIT, {}],
  'attaque-paysage': ['attaque', PAYSAGE, {}],
  zones: ['zones', PORTRAIT, {}],
  moments: ['moments', PAYSAGE, {}],
  gestes: ['gestes', PORTRAIT, {}],
  'gestes-paysage': ['gestes', PAYSAGE, {}],
  vente: ['vente', PORTRAIT, {}],
  'vente-paysage': ['vente', PAYSAGE, {}],
  repas: ['repas', PORTRAIT, { classe: 'soldat' }],
  'repas-paysage': ['repas', PAYSAGE, { classe: 'mage' }],
  camp: ['camp', PORTRAIT, {}],
  'camp-paysage': ['camp', PAYSAGE, {}],
  solidite: ['solidite', { width: 360, height: 640 }, {}],        // un petit téléphone
};

const MOI = fileURLToPath(import.meta.url), voulues = process.argv.slice(2);
if (!existsSync(PAGE)) { console.error('dist/petit-soldat.html est absent : lancer « npm run build » d’abord.'); process.exit(1); }
for (const v of voulues) if (!PARTIES[v]) { console.error(`partie inconnue : ${v} (${Object.keys(PARTIES).join(', ')})`); process.exit(1); }
mkdirSync(SORTIE, { recursive: true });

if (voulues.length === 1) {
  const [fichier, ecran, reglages] = PARTIES[voulues[0]], { default: joue } = await import(`./smoke/${fichier}.mjs`);
  process.exit(await lance(voulues[0], ecran, (o) => joue(o, reglages)) ? 0 : 1);
}
const file = voulues.length ? voulues : Object.keys(PARTIES), ratees = [];
const t0 = Date.now();
await Promise.all(Array.from({ length: 3 }, async () => {
  while (file.length) {
    const nom = file.shift();
    if (await new Promise((r) => fork(MOI, [nom]).on('exit', r))) ratees.push(nom);
  }
}));
console.log(ratees.length ? `ÉCHEC : ${ratees.join(', ')}` : 'tout est bon', `(${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(ratees.length ? 1 : 0);
