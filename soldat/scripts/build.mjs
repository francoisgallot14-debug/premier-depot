// Fabrication du jeu en un seul fichier hors ligne : dist/petit-soldat.html (s'ouvre directement, sans serveur).
// Le balisage vient d'index.html (entre les marqueurs), le style de src/ui/style.css, le script de src/main.js
// et three.js regroupés par esbuild. Échoue si quelque chose devait être chargé depuis le réseau.
import { build, transform } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(RACINE, 'dist');
const LIMITE = 1.2 * 1024 * 1024;   // taille visée, polices comprises
const RESUME = 'Petit Soldat est un jeu d’action en 3D pour téléphone, jouable hors ligne. '
  + 'On dirige un petit soldat avec un joystick dans une forêt peuplée de loups, on touche un loup pour l’attaquer '
  + 'et on lance quatre sorts : Tourbillon, Bouclier, Charge et Entaille. '
  + 'Le style est celui d’un dessin animé : forêt bleu-vert, rais de lumière dorée, tunique rouge et casque d’acier.';

// 1. Script : un seul bloc minifié, sans module ni chargement
const js = await build({
  entryPoints: [join(RACINE, 'src', 'main.js')],
  bundle: true, format: 'iife', minify: true, target: ['es2020'], platform: 'browser',
  legalComments: 'none', write: false, logLevel: 'warning', metafile: true,
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').trim();   // une balise fermante couperait le script

// 2. Style : polices de assets/fonts/ intégrées en base64
let fontes = 0;
const source = readFileSync(join(RACINE, 'src', 'ui', 'style.css'), 'utf8')
  .replace(/url\((['"]?)\.\.\/\.\.\/assets\/fonts\/([\w.-]+\.woff2)\1\)/g, (_, _q, nom) => {
    fontes++;
    return `url(data:font/woff2;base64,${readFileSync(join(RACINE, 'assets', 'fonts', nom)).toString('base64')})`;
  });
const css = (await transform(source, { loader: 'css', minify: true })).code.trim();
if (fontes === 0) throw new Error('style.css : polices de assets/fonts/ introuvables');

// 3. Balisage partagé avec index.html
const m = readFileSync(join(RACINE, 'index.html'), 'utf8').match(/<!-- balisage:debut -->([\s\S]*?)<!-- balisage:fin -->/);
if (!m) throw new Error('index.html : marqueurs « balisage:debut / balisage:fin » introuvables');
const balisage = m[1].trim();

// 4. Rien ne doit partir sur le réseau
const interdits = [
  [css, /@import|url\(\s*(?!['"]?(?:data:|#))/i, 'style : ressource externe (@import ou url)'],
  [balisage, /<(?:script|link|img|iframe|source|video|audio|object|embed)\b|\b(?:src|srcset|href)\s*=/i, 'index.html : élément qui charge un fichier'],
  [script, /\bimport\s*\(|\bimportScripts\s*\(|\bnew\s+(?:WebSocket|EventSource|XMLHttpRequest|Worker|SharedWorker)\b|\bsendBeacon\b|\bserviceWorker\b/, 'script : chargement à l’exécution'],
  [script, /\bfetch\s*\(/, 'script : fetch'],
  [script, /["'`](?:https?:)?\/\/(?!www\.w3\.org\/)[\w.-]+\.\w+\/[^"'`]*\.(?:js|css|png|jpe?g|webp|svg|woff2?|glb|gltf|json|wasm)\b/i, 'script : adresse externe'],
];
for (const [texte, motif, quoi] of interdits) {
  const t = texte.match(motif);
  if (t) throw new Error(`${quoi} — « ${texte.slice(Math.max(0, t.index - 40), t.index + 80)} »`);
}

const page = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Petit Soldat</title>
<meta name="claude:search" content="Jeu d’action 3D à la troisième personne, hors ligne, pour téléphone. On dirige un petit soldat avec une épée et un bouclier dans une forêt pleine de loups : joystick, cible, attaque automatique et barre de sorts. Style dessin animé, en français.">
<meta name="claude:search" content="${RESUME}">
<meta name="description" content="Jeu d’action en 3D pour téléphone : un petit soldat, une forêt et des loups. Hors ligne.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#16271f">
<meta name="color-scheme" content="dark">
<meta name="mobile-web-app-capable" content="yes">
<style>${css}</style>
</head>
<body>
${balisage}
<script>${script}</script>
</body>
</html>
`;
mkdirSync(DIST, { recursive: true });
writeFileSync(join(DIST, 'petit-soldat.html'), page);
const n = Buffer.byteLength(page), ko = (x) => (x / 1024).toFixed(1);
console.log(`dist/petit-soldat.html  ${ko(n)} Ko (script ${ko(script.length)} Ko, style ${ko(css.length)} Ko dont ${fontes} polices)`);
if (n > LIMITE) { console.error(`Trop gros : la limite est ${ko(LIMITE)} Ko.`); process.exit(1); }
