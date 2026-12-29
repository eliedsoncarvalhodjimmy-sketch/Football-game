"""Prompt 34 §6: famílias de rostos quase iguais (mesmo desenho com outra luz, barba ou tom), por correlação da imagem em cinzento.
≥ 0,965 (conferido à vista) = mesma família; duas caras da mesma família nunca ficam no mesmo plantel.
Uso: python3 scripts/rostos/quase-iguais.py  →  scripts/rostos/quase-iguais.json  {id: id do primeiro da família}, só famílias com 2+."""
import csv, json, os
import numpy as np
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI)); LIMITE = .965
ids = [f'r{i:03d}' for i in range(804)] + [e['id'] for e in csv.DictReader(open(f'{RAIZ}/scripts/rostos/etiquetas-pacote2.csv'))]
def ler(i):
    im = Image.open(f"{RAIZ}/public/{'rostos' if i[0] == 'r' else 'rostos2'}/{i}.webp").convert('L'); w, h = im.size
    if w == h: im = im.crop((int(w * .083), 0, int(w * .917), h))
    return np.asarray(im.resize((40, 48), Image.LANCZOS), float)
A = [ler(i) for i in ids]
def m(s):
    M = np.array([np.roll(a, s, (0, 1))[4:44, 4:36].ravel() for a in A]); M -= M.mean(1, keepdims=True); return M / np.linalg.norm(M, axis=1, keepdims=True)
B = m((0, 0)); C = np.maximum.reduce([m(s) @ B.T for s in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0)]]); C = np.maximum(C, C.T)
pai = list(range(len(ids)))
def raiz(i):
    while pai[i] != i: i = pai[i]
    return i
for i, j in zip(*np.where(np.triu(C, 1) >= LIMITE)):
    a, b = raiz(i), raiz(j)
    if a != b: pai[max(a, b)] = min(a, b)
f = {}
for i in range(len(ids)): f.setdefault(raiz(i), []).append(ids[i])
out = {x: ids[k] for k, v in f.items() if len(v) > 1 for x in v}
json.dump(out, open(f'{AQUI}/quase-iguais.json', 'w')); print(len(out), 'rostos em', len(set(out.values())), 'famílias; maior:', max(map(len, f.values())))
