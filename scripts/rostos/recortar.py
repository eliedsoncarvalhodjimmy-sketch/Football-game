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
# Tipo de cabelo de cada rosto, marcado à vista (a medição pela cor falhava: o loiro confunde-se com a pele clara e as
# rastas com cabelo rapado). Por omissão "curto". Serve para desenhar o cabelo dos jogadores no campo 3D.
CABELO = {
 'careca': {196, 212, 219, 245, 248, 252, 256, 278, 310, 400, 509, 516, 524, 525, 536, 576, 590, 591, 592, 595, 603, 610, 637, 650, 778, 781},
 'rapado': {1, 19, 40, 50, 115, 121, 131, 144, 229, 262, 291, 292, 294, 303, 309, 533, 549, 570, 609, 636, 713, 721, 728, 783} | set(range(418, 436)),
 'volumoso': {0, 5, 15, 16, 20, 22, 23, 24, 29, 32, 38, 39, 43, 53, 56, 67, 73, 77, 134, 135, 153, 197, 201, 209, 210, 217, 223, 226, 255, 264, 277, 280,
   283, 295, 298, 311, 327, 336, 338, 342, 345, 346, 347, 349, 350, 391, 393, 395, 399, 403, 404, 406, 408, 438, 440, 442, 447, 449, 450, 456, 457,
   462, 463, 466, 467, 470, 472, 474, 480, 484, 485, 492, 493, 495, 497, 499, 500, 502, 503, 505, 519, 538, 544, 550, 554, 561, 564, 569, 580, 581,
   582, 583, 584, 586, 587, 596, 598, 606, 613, 630, 631, 647, 655, 669, 700, 702, 724, 725, 731, 732, 733, 734, 735, 740, 741, 742, 743, 747, 750,
   751, 756, 760, 764, 765, 767, 771, 780, 785},
 'rastas': {2, 4, 6, 9, 10, 12, 14, 33, 36, 41, 42, 44, 47, 48, 49, 51, 52, 55, 57, 60, 62, 65, 66, 68, 71, 72, 74, 75, 76, 78, 103, 113, 114, 119, 120,
   126, 129, 132, 143, 211, 214, 216, 218, 220, 222, 224, 227, 228, 230, 233, 234, 237, 239, 241, 244, 247, 250, 253, 254, 257, 290, 301, 302, 304, 508,
   514, 534, 585, 602, 608, 619, 620, 621, 622, 627, 628, 629, 634, 638, 639, 641, 642, 644, 648, 719, 776},
 'comprido': {195, 273, 289, 299, 319, 344, 402, 410, 436, 444, 490, 496, 501, 504, 529, 540, 543, 547, 548, 551, 552, 577, 597, 663, 754, 762, 779},
 'moicano': {3, 35, 59, 265, 281},
}
TIPOS_CABELO = ['careca', 'rapado', 'curto', 'volumoso', 'rastas', 'comprido', 'moicano']
def tipo_cabelo(k):
    for t, ids in CABELO.items():
        if k in ids: return t
    return 'curto'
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

def claro(px):
    # A cor de preenchimento do cabelo: a mediana da metade mais clara dos píxeis (sem os traços e as sombras do desenho).
    l = px @ np.array([0.3, 0.59, 0.11]); return np.median(px[l >= np.percentile(l, 50)], axis=0)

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
    else: cabelo = claro(t[cab])
    # Alternativa (loiros, cuja cor se confunde com a pele clara): a mediana do que não é fundo no alto da cabeça.
    alt = claro(t[~fundo]) if (~fundo).sum() > 30 else None
    return pele, idx, cabelo, frac, alt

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
            pele, pi, cabelo, frac, alt = medir(cel)
            tc = tipo_cabelo(k)
            if tc == 'careca': cabelo = None
            elif cabelo is None and alt is not None: cabelo = alt
            nome = f'r{k:03d}.webp'; cel.save(f'{dest}/{nome}', 'WEBP', quality=78, method=6)
            hexc = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c)
            idx_json.append({'id': k, 'ficheiro': nome, 'pacote': g['pacote'], 'folha': g['folha'], 'pele': pi, 'corPele': hexc(pele),
                             'cabelo': None if cabelo is None else hexc(cabelo), 'veterano': k in VETERANOS, 'tipoCabelo': tipo_cabelo(k), 'careca': tc == 'careca'})
            k += 1
# Índice compacto para o jogo (importado pelo gerador de avatares; o Vite não deixa importar ficheiros de public/):
# [pele 0–7, cor da pele, cor do cabelo ou '' (careca), veterano 0/1, pacote 0 África / 1 Europa-latino / 2 nórdico,
#  tipo de cabelo 0–6 = TIPOS_CABELO].
PAC = {'africa': 0, 'euro_latino': 1, 'nordico': 2}
json.dump({'largura': W_OUT, 'altura': H_OUT, 'rostos': [[r['pele'], r['corPele'], r['cabelo'] or '', int(r['veterano']), PAC[r['pacote']], TIPOS_CABELO.index(r['tipoCabelo'])] for r in idx_json]},
          open(f'{repo}/src/players/rostosIlustrados.json', 'w'), separators=(',', ':'))
json.dump({'largura': W_OUT, 'altura': H_OUT, 'rostos': idx_json}, open(f'{repo}/scripts/rostos/rostos-detalhe.json', 'w'), ensure_ascii=False, indent=0)
tam = sum(os.path.getsize(f) for f in glob.glob(f'{dest}/r*.webp'))
print(k, 'rostos', round(tam / 1e6, 2), 'MB')
from collections import Counter
print('pele', sorted(Counter(r['pele'] for r in idx_json).items()), 'carecas', sum(r['careca'] for r in idx_json), 'veteranos', sum(r['veterano'] for r in idx_json), Counter(r['tipoCabelo'] for r in idx_json))
