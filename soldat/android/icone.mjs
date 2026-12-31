// L'icône de l'application : le petit soldat du jeu (src/ui/icons.js) devant la lueur du feu. À relancer seulement si on change le dessin.
//   node android/icone.mjs
// Android découpe l'image à sa façon (rond, carré…) : il montre les deux tiers du milieu, le dessin déborde donc exprès.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { portraitSoldat } from '../src/ui/icons.js';

const { chromium } = createRequire(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/x.js`)('playwright');
const DOSSIER = fileURLToPath(new URL('./res/mipmap-xxxhdpi/', import.meta.url)), COTE = 432;
const COL = 'M10 80C12 66 24 62 40 62C56 62 68 66 70 80Z';
const soldat = portraitSoldat().match(/<g clip-path="[^"]*">([\s\S]*)<\/g>\s*<radialGradient/)[1].replace(COL, COL.replace('Z', 'V130H10Z'));      // les épaules descendent jusqu'au bord
const IMAGES = {
  icone_fond: '<radialGradient id="f" cx=".5" cy=".46" r=".62"><stop stop-color="#ffd27a"/><stop offset=".3" stop-color="#e98f35"/><stop offset=".62" stop-color="#8f4524"/><stop offset="1" stop-color="#2a1c16"/></radialGradient><rect width="108" height="108" fill="url(#f)"/>',
  icone_dessin: `<g transform="translate(54 55.5) scale(.64) translate(-40 -41)">${soldat}</g>`,
};
const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: COTE, height: COTE } });
for (const [nom, dessin] of Object.entries(IMAGES)) {
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg viewBox="0 0 108 108" width="${COTE}" height="${COTE}">${dessin}</svg>`);
  await page.screenshot({ path: `${DOSSIER}${nom}.png`, omitBackground: true });
}
await nav.close();
