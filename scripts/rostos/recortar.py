# Recorta os rostos dos pacotes do utilizador (folhas em grelha) e mede o tom de pele e o cabelo de cada um.
# Uso: python3 -I scripts/rostos/recortar.py <pasta com as folhas .jpg (subpastas por pacote)> <repo>
# Grelhas (colunas × linhas de cada folha) em scripts/rostos/grelhas.json — revistas à vista (as detectadas
# automaticamente falhavam nas folhas 6×3 de 1920×1280 e nas 4×4 sem espaço entre rostos). Saída:
#   public/rostos/r<NNN>.webp (120×144, retrato), src/players/rostosIlustrados.json (índice para o jogo) e
#   scripts/rostos/rostos-detalhe.json (o índice com a folha de origem de cada rosto, para rever) e
#   assets/rostos-sementes/s<NNN>.webp (o rosto na resolução da folha: as sementes para variações e new gens).
import sys, json, glob, os
import numpy as np
from PIL import Image
origem, repo = sys.argv[1], sys.argv[2]
grelhas = json.load(open(f'{repo}/scripts/rostos/grelhas.json'))
# Rostos de veterano (cabelo/barba grisalhos, carecas mais velhos), marcados à vista na revisão das 804 imagens: a
# medição automática do grisalho confundia loiros platinados e molduras claras. Só vão para jogadores com 33+ anos.
VETERANOS = {194, 198, 205, 208, 252, 254, 258, 310, 316, 530, 536, 539, 553, 576, 588, 589, 590, 591, 592, 593, 594, 596, 603, 612, 707, 714, 720, 772, 778, 784}
TONS = ['#f7dfcf', '#f0c9ad', '#e4b48d', '#d29c70', '#b98055', '#93603c', '#6d4229', '#4b2c1b']  # TONS_PELE do jogo
tons = np.array([[int(h[i:i+2], 16) for i in (1, 3, 5)] for h in TONS], dtype=float)
dest = f'{repo}/public/rostos'; os.makedirs(dest, exist_ok=True)
sem_dir = f'{repo}/assets/rostos-sementes'; os.makedirs(sem_dir, exist_ok=True)
for f in glob.glob(f'{dest}/r*.webp'): os.remove(f)
ficheiros = {os.path.basename(p): p for p in glob.glob(f'{origem}/*/*.jpg')}
W_OUT, H_OUT = 120, 144

def hsv(a):
    a = a / 255.0; mx = a.max(axis=-1); mn = a.min(axis=-1); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.zeros_like(mx)
    m = d > 1e-6
    h = np.where(m & (mx == r), ((g - b) / np.maximum(d, 1e-6)) % 6, h)
    h = np.where(m & (mx == g), (b - r) / np.maximum(d, 1e-6) + 2, h)
    h = np.where(m & (mx == b), (r - g) / np.maximum(d, 1e-6) + 4, h)
    return h * 60, s, mx

def medir(img):
    a = np.asarray(img.convert('RGB')).astype(float); H, W, _ = a.shape
    # Pele: bochechas e testa (zona central), píxeis cor-de-pele (laranja/castanho, nem brancos nem traços pretos).
    z = a[int(.36*H):int(.62*H), int(.30*W):int(.70*W)].reshape(-1, 3)
    h, s, v = hsv(z)
    ok = (h < 50) & (s > .12) & (v > .16) & (v < .99)
    pele = np.median(z[ok], axis=0) if ok.sum() > 30 else np.median(z, axis=0)
    idx = int(np.argmin(((tons - pele) ** 2).sum(axis=1)))
    # Cabelo: o alto da cabeça; o que não é fundo (claro) nem pele.
    t = a[int(.04*H):int(.22*H), int(.28*W):int(.72*W)].reshape(-1, 3)
    fundo = t.min(axis=1) > 215
    dpele = np.sqrt(((t - pele) ** 2).sum(axis=1))
    cab = (~fundo) & (dpele > 45)
    frac = cab.sum() / len(t)
    if frac < 0.12: cabelo = None
    else: cabelo = np.median(t[cab], axis=0)
    return pele, idx, cabelo, frac

idx_json = []; k = 0
for g in grelhas:
    im = Image.open(ficheiros[g['folha']]).convert('RGB'); W, H = im.size
    cw, ch = W / g['cols'], H / g['rows']
    for j in range(g['rows']):
        for i in range(g['cols']):
            x0, y0 = i * cw, j * ch
            # Retrato 5:6: altura = min(alto da célula, 1,2 × largura); começa um pouco abaixo do topo da célula.
            hh = min(ch, cw * 1.2) * 0.97; ww = hh / 1.2
            cx = x0 + cw / 2; top = y0 + (ch - hh) * 0.25 + ch * 0.015
            caixa = (int(cx - ww / 2), int(top), int(cx + ww / 2), int(top + hh))
            # Semente: o rosto na resolução da folha (até 400×480), guardado para as variações e os new gens futuros.
            semente = im.crop(caixa); semente.thumbnail((400, 480), Image.LANCZOS)
            semente.save(f'{sem_dir}/s{k:03d}.webp', 'WEBP', quality=90, method=6)
            cel = im.crop(caixa).resize((W_OUT, H_OUT), Image.LANCZOS)
            pele, pi, cabelo, frac = medir(cel)
            nome = f'r{k:03d}.webp'; cel.save(f'{dest}/{nome}', 'WEBP', quality=78, method=6)
            hexc = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)
            idx_json.append({'id': k, 'ficheiro': nome, 'pacote': g['pacote'], 'folha': g['folha'], 'pele': pi, 'corPele': hexc(pele),
                             'cabelo': None if cabelo is None else hexc(cabelo), 'veterano': k in VETERANOS, 'careca': cabelo is None})
            k += 1
# Índice compacto para o jogo (importado pelo gerador de avatares; o Vite não deixa importar ficheiros de public/):
# [pele 0–7, cor da pele, cor do cabelo ou '' (careca), veterano 0/1, pacote 0 África / 1 Europa-latino / 2 nórdico].
PAC = {'africa': 0, 'euro_latino': 1, 'nordico': 2}
json.dump({'largura': W_OUT, 'altura': H_OUT, 'rostos': [[r['pele'], r['corPele'], r['cabelo'] or '', int(r['veterano']), PAC[r['pacote']]] for r in idx_json]},
          open(f'{repo}/src/players/rostosIlustrados.json', 'w'), separators=(',', ':'))
json.dump({'largura': W_OUT, 'altura': H_OUT, 'rostos': idx_json}, open(f'{repo}/scripts/rostos/rostos-detalhe.json', 'w'), ensure_ascii=False, indent=0)
tam = sum(os.path.getsize(f) for f in glob.glob(f'{dest}/r*.webp'))
print(k, 'rostos', round(tam / 1e6, 2), 'MB')
from collections import Counter
print('pele', sorted(Counter(r['pele'] for r in idx_json).items()), 'carecas', sum(r['careca'] for r in idx_json), 'veteranos', sum(r['veterano'] for r in idx_json))
