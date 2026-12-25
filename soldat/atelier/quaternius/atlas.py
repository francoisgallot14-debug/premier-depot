# Étape 2 : compose les trois grandes images du jeu (appelé par banque.mjs, qui donne le plan dans un fichier JSON).
#   detail  : ce que la main du peintre ajoute à une couleur unie (plis, usure, traits du visage). 1 = couleur telle quelle.
#   masque  : à quelle zone appartient chaque point (rouge, vert, bleu : zones 1, 2, 3 ; noir : zone 0). La couleur vient du jeu.
#   normale : le relief fin.
# python3 -I atlas.py plan.json
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
PLAN = json.load(open(sys.argv[1])); ICI = os.path.dirname(os.path.abspath(__file__)); N = PLAN['taille']; FORCE = PLAN['force']
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - 0.055)
def lit(nom, t=None):
    im = Image.open(os.path.join(ICI, 'sources', nom + '.webp')).convert('RGB')
    if t: im = im.resize(t if isinstance(t, tuple) else (t, t), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255
def flou(a, r):
    n = int(r * 3 + 1); k = np.exp(-0.5 * (np.arange(-n, n + 1) / r) ** 2).astype(np.float32); k /= k.sum()
    for axe in (0, 1): bord = [(0, 0)] * a.ndim; bord[axe] = (n, n); b = np.pad(a, bord, 'edge'); a = sum(k[i] * np.take(b, range(i, i + a.shape[axe]), axe) for i in range(2 * n + 1))
    return a
lum = lambda a: a @ np.array([0.3, 0.55, 0.15], np.float32)
doux = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

detail = np.ones((N, N, 3), np.float32); masque = np.zeros((N, N, 3), np.float32); normale = np.zeros((N, N, 3), np.float32); normale[:] = (0.5, 0.5, 1)
def pose(x, y, d, m, n):
    h, l = d.shape[:2]; detail[y:y + h, x:x + l] = d if d.ndim == 3 else d[..., None]; masque[y:y + h, x:x + l] = m; normale[y:y + h, x:x + l] = n

# ───────── Tenues : chaque matière d'origine est reconnue à ses trois teintes, puis ramenée à une couleur neutre ─────────
# (zone, repères : la couleur moyenne dans les trois versions de la tenue)
MATIERES = {
    'rodeur': [
        (0, [[38, 68, 23, 19, 17, 16, 30, 22, 5], [67, 91, 37, 36, 29, 27, 54, 37, 13]]),                 # étoffe claire
        (1, [[7, 27, 12, 13, 16, 14, 90, 82, 65], [12, 33, 16, 20, 20, 18, 105, 92, 75], [25, 51, 26, 37, 33, 29, 139, 117, 96]]),   # étoffe sombre
        (1, [[78, 49, 27, 35, 34, 31, 70, 57, 8]]),                                                         # basques matelassées
        (2, [[95, 66, 38, 48, 40, 32, 58, 42, 25], [85, 55, 30, 42, 34, 28, 45, 32, 20], [112, 79, 48, 63, 53, 40, 73, 55, 33], [59, 37, 20, 28, 24, 21, 29, 22, 13]]),   # cuir
    ],
    'paysan': [
        (0, [[143, 134, 105, 55, 42, 28, 37, 47, 46]]),                                                     # toile de la tunique
        (0, [[81, 53, 21, 55, 53, 33, 31, 42, 45], [108, 75, 34, 82, 74, 47, 56, 55, 46]]),                 # corsage
        (0, [[37, 25, 10, 26, 21, 16, 124, 98, 74], [31, 18, 9, 27, 20, 15, 114, 87, 64], [45, 30, 13, 34, 27, 20, 135, 107, 79], [58, 40, 18, 45, 35, 26, 155, 125, 93]]),   # braies
        (1, [[155, 153, 129, 155, 153, 129, 80, 59, 39]]),                                                  # chemise blanche
        (1, [[56, 41, 36, 27, 18, 15, 26, 17, 15]]),                                                        # sous-manches
        (1, [[86, 67, 37, 56, 46, 29, 55, 38, 21]]),                                                        # tige des bottes
        (2, [[32, 19, 9, 27, 20, 15, 62, 34, 13], [57, 37, 16, 47, 37, 25, 54, 32, 15], [34, 20, 9, 30, 22, 14, 28, 21, 14], [50, 32, 17, 39, 31, 23, 82, 51, 24]]),   # cuir
    ],
}
def tenue(nom, x, y, t):
    A = [lit(nom + v) for v in ('', '_2', '_3')]; orm = lit(nom + '_orm'); F = np.concatenate(A, 2) ** 0.8
    groupes = MATIERES[nom]; D = []
    for _, reperes in groupes: D.append(np.min([((F - (np.array(r, np.float32) / 255) ** 0.8) ** 2).sum(2) for r in reperes], 0))
    q = np.argmin(D, 0); metal = orm[..., 2] > 0.45; T = lin(A[0]); d = np.zeros_like(T); poids = np.zeros(T.shape[:2] + (4,), np.float32)
    for i in range(len(groupes) + 1):
        ici = metal if i == len(groupes) else (q == i) & ~metal; zone = 3 if i == len(groupes) else groupes[i][0]
        if not ici.any(): continue
        moyenne = np.median(T[ici], 0); r = T / moyenne; g = (T @ np.float32([.3, .55, .15])) / (moyenne @ np.float32([.3, .55, .15]))
        d[ici] = (r * 0.35 + g[..., None] * 0.65)[ici]; poids[..., zone] += ici
    poids = flou(poids, 0.7 * T.shape[0] / 1024); d *= (0.45 + 0.55 * orm[..., :1] ** 1.3)   # creux assombris
    d = np.clip(d, 0.12, FORCE) ** 0.85
    red = lambda a: np.asarray(np.stack([Image.fromarray(a[..., k].astype(np.float32), 'F').resize((t, t), Image.LANCZOS) for k in range(a.shape[2])], 2)) if t != a.shape[0] else a
    pose(x, y, red(d), red(poids[..., 1:4]), lit(nom + '_normale', t))
for nom, (x, y, t) in PLAN['tenues'].items(): tenue(nom, x, y, t)

# ───────── Peau : les morceaux utiles, rangés côte à côte. Zone 1 : rides, 2 : crâne, 3 : barbe (peintes par banque.mjs) ─────────
def peau(nom, morceaux, zones):
    T = lin(lit(nom)); n = lit(nom + '_normale'); t = T.shape[0]; ref = np.median(np.concatenate([T[int(max(v0, 0) * t):int(v1 * t), int(max(u0, 0) * t):int(u1 * t)].reshape(-1, 3) for (u0, v0, u1, v1, x, y, l, h, cle) in morceaux if not cle or 'visage' in cle]), 0)
    for (u0, v0, u1, v1, x, y, l, h, cle) in morceaux:
        def prend(a): return np.stack([np.asarray(Image.fromarray(np.pad(a[..., k], 16, 'edge'), 'F').resize((l, h), Image.BICUBIC, box=(u0 * t + 16, v0 * t + 16, u1 * t + 16, v1 * t + 16))) for k in range(3)], 2)
        d = prend(T) / ref; m = np.zeros((h, l, 3), np.float32)
        if cle:   # visage et crâne : zones peintes selon la place du point sur la tête ; le crâne gris et l'ombre de barbe redeviennent neutres
            m = np.frombuffer(open(zones[cle], 'rb').read(), np.uint8).reshape(h, l, 3).astype(np.float32) / 255
            for k in (1, 2):
                w = m[..., k:k + 1]
                if w.max() > 0.5: moyenne = (d * w).sum((0, 1)) / w.sum(); d = d * (1 - w) + (d / moyenne) * w
        g = lum(d)[..., None]; pose(x, y, np.clip(g + (d - g) * 0.9, 0.15, FORCE), m, prend(n))
for nom, morceaux in PLAN['peaux'].items(): peau(nom, morceaux, PLAN['zones'])

# ───────── Cheveux et œil ─────────
for nom, (x, y, t) in PLAN['cheveux'].items():
    T = lum(lin(lit(nom, t))); d = np.clip(T / np.median(T), 0.1, FORCE) ** 0.9
    m = np.frombuffer(open(PLAN['marques'][nom], 'rb').read(), np.uint8).reshape(t, t, 3).astype(np.float32) / 255   # la place libre du masque reçoit les marques du visage
    pose(x, y, d, m, lit(nom + '_normale', t))
x, y, t = PLAN['oeil']; o = lin(lit('oeil', t)); yy, xx = np.mgrid[0:t, 0:t] / t; r = np.hypot(xx - 0.5, yy - 0.495)
iris = doux(r, 0.115, 0.095) * doux(r, 0.028, 0.045); pupille = doux(r, 0.045, 0.03); reflet = doux(np.hypot(xx - 0.468, yy - 0.455), 0.036, 0.02)
d = np.where((iris > 0.5)[..., None], (lum(o) / 0.05)[..., None], o / np.array([0.62, 0.6, 0.55])); d = np.clip(d, 0.1, 1.6); blanc = np.clip(1 - 0.35 * doux(np.abs(yy - 0.5), 0.1, 0.3), 0, 1)[..., None]
d = np.where((r < 0.115)[..., None], np.clip(0.55 + 1.1 * doux(yy, 0.44, 0.6) + 0.35 * np.sin(np.arctan2(yy - 0.5, xx - 0.5) * 22) * doux(r, 0.05, 0.09), 0.2, 2)[..., None] * (1 - 0.6 * doux(r, 0.085, 0.112))[..., None], blanc)
pose(x, y, d, np.stack([iris * (1 - reflet), pupille * (1 - reflet), reflet], 2), np.broadcast_to(np.float32([0.5, 0.5, 1]), (t, t, 3)))

# ───────── Matières faites à la main ─────────
alea = np.random.default_rng(7)
def bruit(h, l, cy, cx): return np.asarray(Image.fromarray(alea.random((max(2, cy), max(2, cx))).astype(np.float32), 'F').resize((l, h), Image.BICUBIC))
def nuage(h, l, c): return (bruit(h, l, c, c * l // h) + 0.5 * bruit(h, l, c * 2, 2 * c * l // h) + 0.25 * bruit(h, l, c * 4, 4 * c * l // h)) / 1.75
def relief(a, force): dy, dx = np.gradient(a); n = np.stack([-dx * force, dy * force, np.ones_like(a)], 2); return n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5
def dessin(l, h, f, s=4):
    im = Image.new('L', (l * s, h * s), 0); f(ImageDraw.Draw(im), s); return np.asarray(im.resize((l, h), Image.LANCZOS)).astype(np.float32) / 255
def flamme(d, s, cx, cy, r, v=255):
    """La flamme de la Veilleuse : une goutte à trois langues au-dessus d'une coupe."""
    t = np.linspace(0, 1, 40); g = []
    for u in t: g.append((-np.sin(u * np.pi) ** 0.8 * (0.62 - 0.35 * u) + 0.25 * u ** 2 * np.sin(u * 5), 0.72 - 1.75 * u))
    dr = [(-a * 0.95 + 0.34 * np.sin(b * 2.2 + 1) * (0.72 - b) * 0.18, b) for a, b in g]
    d.polygon([((cx + a * r) * s, (cy + b * r) * s) for a, b in g + dr[::-1]], fill=v)
    d.polygon([((cx + a * r * 0.42 + 0.03 * r) * s, (cy + (b * 0.5 + 0.34) * r) * s) for a, b in g + dr[::-1]], fill=0)
    for k in (-1, 1): d.polygon([((cx + k * a * r) * s, (cy + b * r) * s) for a, b in [(0.42, 0.45), (0.86, -0.12), (0.78, -0.62), (1.12, -0.2), (1.02, 0.28), (0.62, 0.72)]], fill=v)
    d.polygon([((cx + a * r) * s, (cy + b * r) * s) for a, b in [(-0.85, 0.84), (0.85, 0.84), (0.5, 1.1), (0.16, 1.14), (0.16, 1.42), (-0.16, 1.42), (-0.16, 1.14), (-0.5, 1.1)]], fill=v)

def cape(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; u = xx / l; v = yy / h; tours = 0.35 * bruit(h, l, 4, 5)
    plis = np.sin((u * 7.5 + tours) * 2 * np.pi) * 0.6 + np.sin((u * 13 + tours * 1.7 + 0.3) * 2 * np.pi) * 0.4; ampleur = doux(v, 0.02, 0.5)
    creux = plis * (0.25 + 0.75 * ampleur); d = 1 + 0.2 * creux + 0.22 * (nuage(h, l, 7) - 0.5) + 0.05 * (alea.random((h, l)) - 0.5); d *= 1 - 0.28 * doux(v, 0.72, 1)
    bord = dessin(l, h, lambda D, s: (D.rectangle([0, 0, l * s, h * s], fill=255), D.rectangle([13 * s, 0, (l - 13) * s, (h - 40) * s], fill=0)))
    motif = dessin(l, h, lambda D, s: ([D.polygon([((x + a) * s, (h - 20 + b) * s) for a, b in ((-9, 0), (0, -11), (9, 0), (0, 11))], fill=255) for x in range(12, l, 27)], D.rectangle([0, (h - 38) * s, l * s, (h - 35) * s], fill=255), D.rectangle([0, (h - 6) * s, l * s, (h - 3) * s], fill=255)))
    emb = dessin(l, h, lambda D, s: (D.ellipse([(l / 2 - 62) * s, (h * 0.43 - 62) * s, (l / 2 + 62) * s, (h * 0.43 + 62) * s], outline=255, width=5 * s), flamme(D, s, l / 2, h * 0.43 - 5, 34)))
    z1 = np.clip(bord - motif, 0, 1); z2 = np.clip(emb + motif * bord, 0, 1); cousu = np.maximum(z1, z2)
    return d * (1 + 0.1 * cousu), np.stack([z1, z2, z1 * 0], 2), relief(creux * 2.2 + flou(cousu, 1) * 1.6 + 0.25 * bruit(h, l, h // 3, l // 3), 0.55)
def robe(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; u = xx / l; v = yy / h; plis = np.sin((u * 9 + 0.3 * bruit(h, l, 3, 6)) * 2 * np.pi) * doux(v, 0.0, 0.35)
    d = 1 + 0.2 * plis + 0.2 * (nuage(h, l, 7) - 0.5); d *= 1 - 0.25 * doux(v, 0.7, 1)
    def g(D, s):
        D.rectangle([0, (h - 34) * s, l * s, (h - 30) * s], fill=255); D.rectangle([0, (h - 7) * s, l * s, h * s], fill=255)
        for x in range(0, l, 32): D.arc([(x + 2) * s, (h - 30) * s, (x + 30) * s, (h - 4) * s], 180, 360, fill=255, width=3 * s); flamme(D, s, x + 16, h - 17, 6)
    z = dessin(l, h, g); bande = (yy > h - 34) * 1.0
    return d, np.stack([np.clip(bande - z, 0, 1), z, z * 0], 2), relief(plis * 2 + flou(z, 0.8) * 1.4, 0.55)
def plaque(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; b = np.minimum(np.minimum(xx, l - 1 - xx), np.minimum(yy, h - 1 - yy)); ray = dessin(l, h, lambda D, s: [D.line([(x * s, y * s), ((x + a) * s, (y + c) * s)], fill=255, width=s) for x, y, a, c in zip(alea.integers(0, l, 42), alea.integers(0, h, 42), alea.integers(-34, 34, 42), alea.integers(-34, 34, 42))])
    liseré = 1 - doux(b, 13, 15); clous = dessin(l, h, lambda D, s: [D.ellipse([(x - 3.4) * s, (y - 3.4) * s, (x + 3.4) * s, (y + 3.4) * s], fill=255) for k in range(24, l - 16, 26) for x, y in ((k, 7), (k, h - 8), (7, k * h / l), (l - 8, k * h / l))])
    d = 1 + 0.3 * (nuage(h, l, 6) - 0.5) + 0.2 * ray - 0.35 * (doux(b, 12, 15) - doux(b, 16, 24)) + 0.18 * doux(b, 6, 0) + 0.3 * clous
    return d, np.stack([liseré, liseré * 0, liseré * 0], 2), relief(3 * liseré + flou(clous, 0.8) * 4 - ray * 0.6 + 2 * nuage(h, l, 5), 0.5)
def cuir(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; b = np.minimum(np.minimum(xx, l - 1 - xx), np.minimum(yy, h - 1 - yy)); points = dessin(l, h, lambda D, s: [D.line([(x * s, y * s), ((x + a) * s, (y + c) * s)], fill=255, width=2 * s) for k in range(12, max(l, h) - 8, 10) for x, y, a, c in ((k, 9, 6, 0), (k, h - 10, 6, 0), (9, k, 0, 6), (l - 10, k, 0, 6))])
    grain = nuage(h, l, 20); d = 1 + 0.45 * (nuage(h, l, 5) - 0.5) + 0.25 * (grain - 0.5) + 0.35 * doux(b, 6, 0) - 0.3 * (doux(b, 6, 9) - doux(b, 11, 16)) + 0.3 * points
    return d, np.stack([points, points * 0, points * 0], 2), relief(3 * grain + 2 * points + 2 * doux(b, 6, 10), 0.6)
def fourrure(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; v = yy / h; m = bruit(h, l, 5, l // 5) + 0.6 * bruit(h, l, 10, l // 2); d = 0.55 + 0.55 * m * (0.6 + 0.6 * v) + 0.25 * v
    return d, np.zeros((h, l, 3), np.float32), relief(3 * m, 0.6)
def bois(l, h):
    yy, xx = np.mgrid[0:h, 0:l]; m = bruit(h, l, 9, l // 3) * 0.7 + bruit(h, l, 5, 5) * 0.6; veine = np.abs(np.sin((xx / l * 3 + 0.8 * bruit(h, l, 6, 3)) * 6.28)); d = 0.72 + 0.35 * m + 0.2 * veine - 0.25 * (veine < 0.12)
    return d, np.zeros((h, l, 3), np.float32), relief(2.4 * m + 1.5 * veine, 0.5)
def fer(l, h):
    m = bruit(h, l, 60, 2); return 0.88 + 0.24 * m + 0.12 * bruit(h, l, 5, 5), np.zeros((h, l, 3), np.float32), relief(0.8 * m, 0.4)
def aplats(l, h):
    m = nuage(h, l, 6); return 1 + 0.16 * (m - 0.5), np.zeros((h, l, 3), np.float32), relief(m, 0.3)
def plumes(l, h):
    """Une plume debout : la hampe au milieu, les barbes en biais."""
    yy, xx = np.mgrid[0:h, 0:l]; u = np.abs(xx / l - 0.5) * 2; b = np.sin((yy / h * 26 + u * 7 + 0.6 * bruit(h, l, 8, 3)) * 6.28); hampe = 1 - doux(u, 0.04, 0.12)
    return 0.92 + 0.14 * b + 0.2 * u + 0.3 * hampe, np.stack([hampe * 0.7, u * 0, u * 0], 2), relief(b * 0.8 + 3 * hampe, 0.5)
for nom, (x, y, l, h) in PLAN['faits'].items():
    d, m, n = {'cape': cape, 'robe': robe, 'plaque': plaque, 'cuir': cuir, 'fourrure': fourrure, 'bois': bois, 'fer': fer, 'aplats': aplats, 'plumes': plumes}[nom](l, h); pose(x, y, np.clip(d, 0.1, FORCE), np.clip(m, 0, 1), n)

def ecrit(a, nom, q): f = os.path.join(PLAN['sortie'], nom + '.webp'); Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=6); print(nom, os.path.getsize(f) // 1024, 'Ko')
ecrit(srgb(detail / FORCE), 'detail', PLAN['qualite'][0]); ecrit(masque, 'masque', PLAN['qualite'][1]); ecrit(normale, 'normale', PLAN['qualite'][2])
