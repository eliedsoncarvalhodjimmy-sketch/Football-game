# Pack "FM27 Photorealistic Faces" (uso pessoal; DECISIONS — rostos FM27): lê o AssetBundle do Unity, fica só com as caras
# masculinas, grava cada uma em WebP 256×256 e mede o tom de pele (bochechas), a cor do cabelo e o detalhe (para separar
# os retratos fotográficos das renderizações 3D antigas). Tudo vai para data/fm27/rostos-fm27/ (fora do repositório).
# Uso (o pack é de terceiros: correr com python -I e com o UnityPy de um venv):
#   python -I scripts/rostos/pack-fm27.py <portraits_assets_all.bundle> <saida> [qualidade]
import sys, os, json, UnityPy
from PIL import Image, ImageFilter, ImageStat

bundle, saida = sys.argv[1], sys.argv[2]
q = int(sys.argv[3]) if len(sys.argv) > 3 else 75
# Parte k de n (para correr em paralelo): só grava as imagens i com i % n == k; as medidas vão para medidas-k.json.
k, n = (int(x) for x in sys.argv[4].split('/')) if len(sys.argv) > 4 else (0, 1)
os.makedirs(os.path.join(saida, 'p'), exist_ok=True)
FUNDO = (232, 234, 237, 255)
env = UnityPy.load(bundle)
texs = []
for o in env.objects:
    if o.type.name != 'Texture2D': continue
    d = o.read()
    if d.m_Name.startswith('portrait_male-'): texs.append((d.m_Name, o))
texs.sort(key=lambda t: [int(x) for x in t[0].split('-')[1:]])

def mediana(im, caixa):
    px = [p for p in im.crop(caixa).get_flattened_data() if p[3] > 200]
    if not px: return None
    return tuple(sorted(c[k] for c in px)[len(px) // 2] for k in range(3))

hexa = lambda c: '#%02x%02x%02x' % c if c else ''
linhas = []
for i, (nome, o) in enumerate(texs):
    if i % n != k: continue
    im = o.read().image.convert('RGBA')
    if im.size != (256, 256): im = im.resize((256, 256), Image.LANCZOS)
    # Bochechas (abaixo dos olhos) e o topo do cabelo.
    pe = [mediana(im, b) for b in [(84, 160, 106, 182), (150, 160, 172, 182)]]
    pe = [c for c in pe if c]
    pele = tuple(sorted(c[k] for c in pe)[len(pe) // 2] for k in range(3)) if pe else None
    cab = mediana(im, (100, 18, 156, 48))
    # Detalhe: desvio das arestas na cara (as renderizações 3D são lisas).
    det = ImageStat.Stat(im.convert('L').crop((80, 110, 176, 210)).filter(ImageFilter.FIND_EDGES)).stddev[0]
    # Fundo liso (sem transparência: metade do tamanho e sem as franjas do recorte).
    liso = Image.new('RGBA', im.size, FUNDO); liso.alpha_composite(im)
    liso.convert('RGB').save(os.path.join(saida, 'p', f'{i:04d}.webp'), 'WEBP', quality=q, method=6)
    a, b, c, dd, e = [int(x) for x in nome.split('-')[1:]]
    linhas.append({'i': i, 'nome': nome, 'grupo': a, 'tom': b, 'penteado': c, 'corCabelo': dd, 'barba': e, 'pele': hexa(pele), 'cabelo': hexa(cab), 'detalhe': round(det, 2)})
json.dump({'versao': 1, 'qualidade': q, 'rostos': linhas}, open(os.path.join(saida, f'medidas-{k}.json' if n > 1 else 'medidas.json'), 'w'))
print(len(linhas), 'rostos')
