"""Prompt 34: etiquetas dos 804 rostos antigos na escala do pacote 2 (tom de pele 1-6, cabelo, cor, barba, idade).
O tom sai da cor de pele já medida no índice (testa e maçãs, longe da barba e das sombras): luminosidade menos meio croma, porque
os pacotes antigos são menos saturados do que o novo; limites conferidos à vista contra os rostos novos, que trazem o tom marcado.
O resto vem de etiquetas-antigos.txt. Uso: python3 scripts/rostos/medir-pacote2.py  →  scripts/rostos/etiquetas-antigos.json"""
import json, math, os
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI))
CABELO = dict(A='afro', K='crespo_curto', C='caracois', L='curto_liso', O='ondulado', F='franja', T='trancas', D='dreads', R='rapado', X='careca', G='comprido', E='entradas', M='moicano')
BARBA = ['sem', 'por_fazer', 'bigode', 'pera', 'cheia', 'comprida']
LIMITES = [(80, 1), (70, 2), (58, 3), (44, 4), (33, 5), (-99, 6)]
# A cor medida apanhou a sombra do cabelo (a pele é clara).
TOM_A_VISTA = {571: 2, 688: 2}
# Tatuagem no pescoço (vista a olho) e caras zangadas: não vão para jogadores conhecidos.
MARCA = {*range(96, 112), *range(336, 352), *range(436, 452), *range(670, 688), 238, 574, 582}
def lab(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c]
    m = [(.4124, .3576, .1805, .9505), (.2126, .7152, .0722, 1), (.0193, .1192, .9505, 1.089)]
    x, y, z = [(lambda v: v ** (1 / 3) if v > .008856 else 7.787 * v + 16 / 116)((a * c[0] + b * c[1] + d * c[2]) / n) for a, b, d, n in m]
    return 116 * y - 16, 500 * (x - y), 200 * (y - z)
def tom(h):
    l, a, b = lab(h); s = l - .5 * (math.hypot(a, b) - 22); return next(t for lim, t in LIMITES if s >= lim)
def cor(h, marcas):
    if 'g' in marcas: return 'grisalho'
    if 'd' in marcas: return 'descolorado'
    if 'f' in marcas: return 'cor_fantasia'
    if not h: return 'preto'
    r, g, b = [int(h[i:i + 2], 16) for i in (1, 3, 5)]; l = .3 * r + .59 * g + .11 * b
    if r - b > 70 and r > 120 and l < 150 and r - g > 55: return 'ruivo'
    if l >= 125: return 'louro'
    return 'castanho' if r - b > 22 and l > 38 else 'preto'
if __name__ == '__main__':
    R = json.load(open(f'{RAIZ}/src/players/rostosIlustrados.json'))['rostos']
    cod = [x for l in open(f'{AQUI}/etiquetas-antigos.txt') if l[0] != '#' for x in l.split()[1:]]; assert len(cod) == len(R)
    out = [dict(id=f'r{i:03d}', tom=TOM_A_VISTA.get(i) or tom(r[1]), cabelo=CABELO[c[0]], cor=cor(r[2], c[4:]), barba=BARBA[int(c[1])], idade=int(c[2:4]), oculos='o' in c[4:], asia='a' in c[4:], marca=i in MARCA) for i, (r, c) in enumerate(zip(R, cod))]
    open(f'{AQUI}/etiquetas-antigos.json', 'w').write('[\n' + ',\n'.join(json.dumps(x) for x in out) + '\n]\n')
    from collections import Counter
    print(Counter(x['tom'] for x in out), Counter(x['cor'] for x in out))
