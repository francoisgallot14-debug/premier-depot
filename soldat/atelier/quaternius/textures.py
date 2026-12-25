# Étape 1 bis : réduit les images d'origine. python3 -I textures.py <dossier des modèles téléchargés>
import glob, os, sys
from PIL import Image
ORIGINE, ICI = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
T = 'tenues/*/Textures/'; B = 'base/*/Base Characters/Textures/'; C = 'base/*/Hairstyles/Textures/'
def reduit(nom, motif, taille):
    im = Image.open(sorted(glob.glob(os.path.join(ORIGINE, motif)))[0]).convert('RGB').resize((taille, taille), Image.LANCZOS)
    f = os.path.join(ICI, 'sources', nom + '.webp'); im.save(f, quality=92, method=6); print(nom, os.path.getsize(f) // 1024, 'Ko')
for t, n in (('Ranger', 'rodeur'), ('Peasant', 'paysan')):
    for v in ('', '_2', '_3'): reduit(n + v, f'{T}{t}/T_{t}{v}_BaseColor.png', 1024)
    reduit(n + '_normale', f'{T}{t}/T_{t}_Normal.png', 1024); reduit(n + '_orm', f'{T}{t}/T_{t}_ORM.png', 1024)
for n, c, r in (('peau_homme', B + 'T_Superhero_Male_Ligh.png', B + 'Normals Unity*/T_Superhero_Male_Normal.png'), ('peau_femme', B + 'T_Superhero_Female_Light_BaseColor.png', B + 'Normals Unity*/T_Superhero_Female_Normal.png'), ('peau_main', T + 'Base/T_Regular_Male_Dark_BaseColor.png', T + 'Base/T_Regular_Male_Normal.png')):
    reduit(n, c, 1536); reduit(n + '_normale', r, 1536)
for i in (1, 2): reduit(f'cheveux{i}', f'{C}T_Hair_{i}_BaseColor.png', 1024); reduit(f'cheveux{i}_normale', f'{C}Normals*/T_Hair_{i}_Normal.png', 1024)
reduit('oeil', B + 'T_Eye_Brown.png', 256)
