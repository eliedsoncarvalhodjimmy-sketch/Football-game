# Corpo próprio dos jogadores (Anexo E1.2, caminho B): esqueleto Mixamo (mesmos nomes de ossos das animações) com as
# proporções da tabela E1.4 (H = 1,80 m) e um corpo esculpido por volumes (músculos como elipsóides e cones
# arredondados, unidos suavemente), extraído com marching cubes. Os pesos da pele vêm da distância aos ossos vizinhos
# do volume dono de cada ponto. A saída tem o formato de extrair.py, para o converter-corpo.mjs fazer os LOD e o GLB.
# Uso: python3 -I scripts/corpo/esculpir.py <saida.json> [passo_m=0.005] [pasta-do-scikit-image]
# Pose de ligação em T: Y para cima, de frente para +Z, a esquerda do jogador em +X.
import sys, json
if len(sys.argv) > 3: sys.path.insert(0, sys.argv[3])
import numpy as np
from skimage.measure import marching_cubes

H = 1.80
# Articulações (m). Comprimentos da tabela E1.4: coxa 0,44, canela 0,44, braço 0,31, antebraço 0,26, mão 0,19,
# pé 0,27, pescoço 0,09, cabeça 0,23; ombros 0,47 de largura (deltóides incluídos), ancas 0,34.
J = {
  'Hips': (0, 1.000, 0.000), 'Spine': (0, 1.100, 0.002), 'Spine1': (0, 1.200, -0.004), 'Spine2': (0, 1.300, -0.012),
  'Neck': (0, 1.480, -0.030), 'Head': (0, 1.570, -0.018), 'HeadTop_End': (0, 1.800, 0.020),
  'LeftShoulder': (0.045, 1.430, -0.030), 'LeftArm': (0.160, 1.420, -0.045), 'LeftForeArm': (0.470, 1.420, -0.045),
  'LeftHand': (0.730, 1.420, -0.045), 'LeftHandEnd': (0.920, 1.415, -0.045),
  'LeftUpLeg': (0.088, 0.965, 0.000), 'LeftLeg': (0.088, 0.525, 0.006), 'LeftFoot': (0.088, 0.085, -0.020),
  'LeftToeBase': (0.088, 0.020, 0.120), 'LeftToe_End': (0.088, 0.015, 0.215),
}
for k in list(J):
  if k.startswith('Left'): x, y, z = J[k]; J['Right' + k[4:]] = (-x, y, z)
PAI = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop_End': 'Head'}
for s in ('Left', 'Right'):
  PAI.update({s + 'Shoulder': 'Spine2', s + 'Arm': s + 'Shoulder', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'HandEnd': s + 'Hand',
              s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg', s + 'ToeBase': s + 'Foot', s + 'Toe_End': s + 'ToeBase'})
# Segmento de cada osso (da articulação à do filho), para os pesos.
SEG = {'Hips': ('Hips', 'Spine'), 'Spine': ('Spine', 'Spine1'), 'Spine1': ('Spine1', 'Spine2'), 'Spine2': ('Spine2', 'Neck'),
       'Neck': ('Neck', 'Head'), 'Head': ('Head', 'HeadTop_End')}
for s in ('Left', 'Right'):
  SEG.update({s + 'Shoulder': (s + 'Shoulder', s + 'Arm'), s + 'Arm': (s + 'Arm', s + 'ForeArm'), s + 'ForeArm': (s + 'ForeArm', s + 'Hand'),
              s + 'Hand': (s + 'Hand', s + 'HandEnd'), s + 'UpLeg': (s + 'UpLeg', s + 'Leg'), s + 'Leg': (s + 'Leg', s + 'Foot'),
              s + 'Foot': (s + 'Foot', s + 'ToeBase'), s + 'ToeBase': (s + 'ToeBase', s + 'Toe_End')})
V = lambda *a: np.array(a, dtype=np.float32)

def cone(p, a, b, r1, r2):
  # Cone arredondado (iq): esferas r1 em a e r2 em b ligadas pela tangente.
  a, b = V(*a), V(*b); ba = b - a; l2 = float(ba @ ba); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
  pa = p - a; y = pa @ ba; z = y - l2; xv = pa * l2 - y[..., None] * ba; x2 = np.einsum('...i,...i', xv, xv); y2 = y * y * l2; z2 = z * z * l2
  k = np.sign(rr) * rr * rr * x2
  d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2,
      np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1))
  return d
def elip(p, c, r):
  q = (p - V(*c)) / V(*r); k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q / V(*r), axis=-1)
  return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)
def smin(a, b, k):
  h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

# Volumes: (tipo, parâmetros, osso dono, suavidade). Os de nome Left* repetem-se espelhados.
L = 'Left'
P = [
  # tronco
  ('e', ((0, 1.290, -0.008), (0.148, 0.165, 0.102)), 'Spine2', 0.04),     # caixa torácica
  ('e', ((0.064, 1.330, 0.046), (0.078, 0.050, 0.028)), 'Spine2', 0.03),  # peitoral
  ('e', ((0, 1.300, -0.050), (0.158, 0.120, 0.065)), 'Spine2', 0.04),     # dorsais (costas em V)
  ('e', ((0, 1.150, 0.002), (0.134, 0.125, 0.094)), 'Spine1', 0.05),      # abdómen
  ('e', ((0, 1.015, -0.004), (0.143, 0.095, 0.100)), 'Hips', 0.05),       # bacia
  ('e', ((0.062, 0.975, -0.055), (0.075, 0.080, 0.060)), 'Hips', 0.03),   # glúteo
  ('c', ((0, 1.490, -0.042), (0.130, 1.445, -0.050), 0.054, 0.038), 'Spine2', 0.035),  # trapézio
  ('e', ((0.172, 1.412, -0.045), (0.066, 0.060, 0.060)), L + 'Arm', 0.03),            # deltóide
  # pescoço e cabeça
  ('c', ((0, 1.430, -0.030), (0, 1.600, -0.014), 0.064, 0.056), 'Neck', 0.03),
  ('e', ((0, 1.690, 0.000), (0.077, 0.103, 0.097)), 'Head', 0.02),        # crânio
  ('e', ((0, 1.630, 0.026), (0.063, 0.068, 0.070)), 'Head', 0.03),        # maxilar e cara
  ('e', ((0, 1.598, 0.060), (0.030, 0.024, 0.030)), 'Head', 0.015),       # queixo
  ('e', ((0, 1.658, 0.090), (0.011, 0.022, 0.016)), 'Head', 0.012),       # nariz
  ('e', ((0.030, 1.688, 0.080), (0.026, 0.010, 0.016)), 'Head', 0.01),    # arcada da sobrancelha
  ('e', ((0.077, 1.668, -0.004), (0.011, 0.028, 0.018)), 'Head', 0.008),  # orelha
  # braço
  ('c', ((0.160, 1.420, -0.045), (0.470, 1.420, -0.045), 0.047, 0.035), L + 'Arm', 0.02),
  ('e', ((0.310, 1.426, -0.024), (0.095, 0.039, 0.040)), L + 'Arm', 0.02),   # bíceps
  ('e', ((0.290, 1.420, -0.074), (0.105, 0.040, 0.034)), L + 'Arm', 0.02),   # tríceps
  ('c', ((0.470, 1.420, -0.045), (0.725, 1.420, -0.045), 0.038, 0.025), L + 'ForeArm', 0.02),
  ('e', ((0.535, 1.424, -0.045), (0.080, 0.040, 0.042)), L + 'ForeArm', 0.02),
  # mão: palma, dedos juntos e polegar
  ('e', ((0.780, 1.418, -0.045), (0.052, 0.017, 0.037)), L + 'Hand', 0.012),
  ('e', ((0.850, 1.416, -0.045), (0.044, 0.011, 0.034)), L + 'Hand', 0.012),
  ('c', ((0.745, 1.412, -0.012), (0.800, 1.408, 0.018), 0.012, 0.009), L + 'Hand', 0.008),
  # perna
  ('c', ((0.088, 0.965, 0.000), (0.088, 0.525, 0.006), 0.082, 0.049), L + 'UpLeg', 0.03),
  ('e', ((0.092, 0.735, 0.030), (0.066, 0.200, 0.058)), L + 'UpLeg', 0.03),  # quadríceps
  ('e', ((0.088, 0.760, -0.034), (0.060, 0.180, 0.050)), L + 'UpLeg', 0.03), # isquiotibiais
  ('e', ((0.050, 0.860, 0.000), (0.042, 0.120, 0.050)), L + 'UpLeg', 0.03),  # adutores
  ('e', ((0.088, 0.530, 0.012), (0.050, 0.052, 0.050)), L + 'Leg', 0.02),    # joelho
  ('c', ((0.088, 0.525, 0.006), (0.088, 0.090, -0.020), 0.048, 0.031), L + 'Leg', 0.02),
  ('e', ((0.090, 0.385, -0.028), (0.052, 0.110, 0.048)), L + 'Leg', 0.025),  # gémeos
  # pé (com a chuteira): calcanhar, peito do pé e biqueira
  ('e', ((0.088, 0.045, -0.032), (0.036, 0.045, 0.042)), L + 'Foot', 0.02),
  ('c', ((0.088, 0.070, 0.000), (0.088, 0.030, 0.165), 0.040, 0.030), L + 'Foot', 0.02),
  # calções (largos até acima do joelho) e camisola um pouco solta
  ('c', ((0.090, 0.960, 0.000), (0.094, 0.640, 0.006), 0.095, 0.074), L + 'UpLeg', 0.04),
  ('e', ((0, 1.190, -0.006), (0.150, 0.165, 0.106)), 'Spine1', 0.05),
]
def expandir(P):
  out = []
  for t, a, dono, k in P:
    out.append((t, a, dono, k))
    if dono.startswith('Left') or (t == 'e' and a[0][0] > 0) or (t == 'c' and (a[0][0] > 0 or a[1][0] > 0)):
      if t == 'e': (c, r) = a; b = ((-c[0], c[1], c[2]), r)
      else: (p0, p1, r1, r2) = a; b = ((-p0[0], p0[1], p0[2]), (-p1[0], p1[1], p1[2]), r1, r2)
      out.append((t, b, dono.replace('Left', 'Right') if dono.startswith('Left') else dono, k))
  return out
PP = expandir(P)
def prim(p, q):
  t, a, _, _ = q
  return elip(p, *a) if t == 'e' else cone(p, *a)
def campo(p):
  d = None
  for q in PP:
    di = prim(p, q)
    d = di if d is None else smin(d, di, q[3])
  return np.maximum(d, -p[..., 1])  # sola plana (nada abaixo do chão)

saida = sys.argv[1]; passo = float(sys.argv[2]) if len(sys.argv) > 2 else 0.005
xs = np.arange(-0.97, 0.97 + 1e-9, passo, dtype=np.float32); ys = np.arange(-0.01, 1.83, passo, dtype=np.float32); zs = np.arange(-0.17, 0.27, passo, dtype=np.float32)
G = np.empty((len(xs), len(ys), len(zs)), dtype=np.float32)
for i, x in enumerate(xs):  # fatia a fatia (memória)
  Y, Z = np.meshgrid(ys, zs, indexing='ij'); p = np.stack([np.full_like(Y, x), Y, Z], -1)
  G[i] = campo(p)
v, f, n, _ = marching_cubes(G, 0.0, spacing=(passo, passo, passo))
v = v + V(xs[0], ys[0], zs[0]); n = -n
n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
print('vértices', len(v), 'triângulos', len(f))
# Pesos: o volume mais perto de cada vértice dá o osso dono; candidatos = dono, pai e filhos; peso ∝ 1/d⁴ ao segmento.
dist = np.stack([prim(v, q) for q in PP], 1); dono = np.array([PP[i][2] for i in np.argmin(dist, 1)])
def dseg(p, a, b):
  a, b = V(*J[a]), V(*J[b]); ba = b - a; t = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(p - (a + t[:, None] * ba), axis=1)
OSSOS = list(SEG)
D = {o: dseg(v, *SEG[o]) for o in OSSOS}
FILHOS = {o: [c for c in OSSOS if PAI.get(c) == o] for o in OSSOS}
IX = {o: k for k, o in enumerate(OSSOS)}
Wm = np.zeros((len(v), len(OSSOS)), dtype=np.float32)
for i in range(len(v)):
  o = dono[i]; cand = [o] + ([PAI[o]] if o in PAI and PAI[o] in SEG else []) + FILHOS[o]
  ds = np.array([D[c][i] for c in cand]); w = 1.0 / np.maximum(ds, 0.01) ** 4
  w[0] *= 1.5; w /= w.sum()
  for c, x in zip(cand, w): Wm[i, IX[c]] = x
# Ombro: no topo (deltóide e trapézio) os pesos seguem a posição ao longo do eixo do braço — do tronco para a
# clavícula e da clavícula para o braço, em gradiente —, para que ao baixar o braço o topo do ombro rode aos poucos
# e não faça uma dobra onde o deltóide encontra o trapézio. Na axila (por baixo do braço) ficam os pesos de cima.
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
ax = np.abs(v[:, 0]); topo = sstep(1.36, 1.43, v[:, 1]) * (1 - sstep(1.50, 1.56, v[:, 1])) * sstep(0.06, 0.10, ax) * (1 - sstep(0.27, 0.31, ax))
braco = sstep(0.13, 0.25, ax); clav = sstep(0.05, 0.14, ax) * (1 - braco); tronco = 1 - braco - clav
for lado, sx in (('Left', 1), ('Right', -1)):
  m = topo * (np.sign(v[:, 0]) == sx)
  alvo = np.zeros_like(Wm); alvo[:, IX['Spine2']] = tronco; alvo[:, IX[lado + 'Shoulder']] = clav; alvo[:, IX[lado + 'Arm']] = braco
  Wm = Wm * (1 - m[:, None]) + alvo * m[:, None]
# Suaviza os pesos pela malha (média com os vizinhos, 10 passagens): tira os vincos nas articulações (ombro, anca).
viz = [[] for _ in range(len(v))]
for a, b, c in f: viz[a] += [b, c]; viz[b] += [a, c]; viz[c] += [a, b]
ii = np.repeat(np.arange(len(v)), [len(x) for x in viz]); jj = np.concatenate([np.array(x, dtype=np.int64) for x in viz])
grau = np.bincount(ii, minlength=len(v)).astype(np.float32)[:, None]
for _ in range(10):
  m = np.zeros_like(Wm); np.add.at(m, ii, Wm[jj]); Wm = 0.5 * Wm + 0.5 * m / np.maximum(grau, 1)
pesos = []
for i in range(len(v)):
  ordem = np.argsort(-Wm[i])[:4]; w = Wm[i, ordem]; w = w / w.sum()
  pesos.append([[OSSOS[k], float(x)] for k, x in zip(ordem, w) if x > 0.02])
ossos = []
for o in list(J):
  x, y, z = J[o]
  ossos.append({'nome': o, 'pai': PAI.get(o, 'Scene'), 'm': [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x * 100, y * 100, z * 100, 1]})
json.dump({'ossos': ossos, 'malhas': [{'nome': 'Corpo', 'pos': v.astype(float).round(5).ravel().tolist(), 'nor': n.astype(float).round(4).ravel().tolist(),
          'uv': [0.0] * (2 * len(v)), 'pesos': pesos, 'tri': f.ravel().tolist()}]}, open(saida, 'w'))
print('ok', saida)
