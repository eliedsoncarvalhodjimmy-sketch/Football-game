# Extrai do X Bot.fbx (FBX 6.1, que o FBXLoader da three.js não lê) a malha, os pesos e a pose de ligação para JSON.
# Uso: python3 -I scripts/corpo/extrair.py '<pasta>/X Bot.fbx' xbot.json
import sys, json, struct; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fbx import ler, arr
ver, r = ler(sys.argv[1]); top = {n['n']: n for n in r}; objs = top['Objects']['c']
nm = lambda s: s.split('\x00')[0]
con = [(nm(c['p'][1]), nm(c['p'][2])) for c in top['Connections']['c']]
filhoDe = {}
for a, b in con: filhoDe.setdefault(b, []).append(a)
pai = {}
for a, b in con: pai.setdefault(a, b)
byname = {nm(o['p'][0]): o for o in objs if o['p']}
def kids(o): return {x['n']: x for x in o['c']}
# Matrizes de ligação (mundo) de todos os ossos, da BindPose.
bind = {}
for o in objs:
    if o['n'] == 'Pose':
        for pn in o['c']:
            if pn['n'] != 'PoseNode': continue
            k = kids(pn); bind[nm(k['Node']['p'][0])] = arr(k['Matrix'])
ossos = [nm(o['p'][0]) for o in objs if o['n'] == 'Model' and o['p'][1] == 'LimbNode']
out = {'ossos': [], 'malhas': []}
for b in ossos:
    out['ossos'].append({'nome': b.replace('mixamorig:', ''), 'pai': (pai.get(b) or '').replace('mixamorig:', ''), 'm': bind.get(b)})
for o in objs:
    if not (o['n'] == 'Model' and o['p'][1] == 'Mesh'): continue
    mn = nm(o['p'][0]); k = kids(o)
    V = arr(k['Vertices']); P = arr(k['PolygonVertexIndex'])
    ln = kids(k['LayerElementNormal']); N = arr(ln['Normals']); nmap = ln['MappingInformationType']['p'][0]
    lu = kids(k['LayerElementUV']); UV = arr(lu['UV']); UVI = arr(lu['UVIndex'])
    # pesos: Skin ligado à malha → clusters → osso
    pesos = [[] for _ in range(len(V) // 3)]
    skins = [s for s in filhoDe.get(mn, []) if s.startswith('Skin')]
    for s in skins:
        for cl in filhoDe.get(s, []):
            c = byname[cl]; kc = kids(c)
            osso = [x for x in filhoDe.get(cl, []) if x.startswith('mixamorig:')]
            if not osso or 'Indexes' not in kc: continue
            for i, w in zip(arr(kc['Indexes']), arr(kc['Weights'])): pesos[i].append((osso[0].replace('mixamorig:', ''), w))
    # cantos dos polígonos → vértices únicos; triângulos em leque
    vert = {}; pos = []; nor = []; uv = []; pv = []; tri = []
    poly = []; ci = 0
    for idx in P:
        last = idx < 0; vi = ~idx if last else idx
        n = N[3*ci:3*ci+3] if nmap == 'ByPolygonVertex' else N[3*vi:3*vi+3]
        u = UVI[ci]
        key = (vi, round(n[0], 3), round(n[1], 3), round(n[2], 3), u)
        if key not in vert:
            vert[key] = len(pos) // 3; pos += [x / 100 for x in V[3*vi:3*vi+3]]; nor += n; uv += [UV[2*u], 1 - UV[2*u+1]]; pv.append(vi)
        poly.append(vert[key]); ci += 1
        if last:
            for j in range(1, len(poly) - 1): tri += [poly[0], poly[j], poly[j+1]]
            poly = []
    out['malhas'].append({'nome': mn, 'pos': pos, 'nor': nor, 'uv': uv, 'pesos': [pesos[i] for i in pv], 'tri': tri})
    print(mn, len(pos)//3, 'vértices', len(tri)//3, 'triângulos', 'sem pesos:', sum(1 for i in pv if not pesos[i]))
json.dump(out, open(sys.argv[2], 'w'))
