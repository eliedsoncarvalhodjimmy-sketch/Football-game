"""Prompt 34: avatar de cada um dos principais jogadores (uso pessoal; a saída fica fora do repositório).
Entradas: a pasta do pacote (etiquetas.csv), data/fm27/principais_jogadores.csv, data/fm27/avatares_extra.csv (OVR 78+ fora do CSV, com a
aparência pública conhecida) e as fotos já escolhidas (packs-fm27/_fm27/edicoes.json). Ordem: foto > avatar_id > aparência.
Pela aparência: o mesmo tom (só 1 e 2 trocam entre si), depois cabelo, cor, barba e idade; Leste asiático só com Leste asiático; cada rosto
é usado uma vez só (assim nunca há dois iguais num plantel, nem depois de transferências). Uso:
  python3 scripts/rostos/avatares-principais.py   →  data/fm27/avatares.json (e packs-fm27/_fm27/avatares.json)"""
import csv, json, os
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ler = lambda f: list(csv.DictReader(open(f'{RAIZ}/{f}', encoding='utf-8-sig')))
ASIA = {'Japan', 'Korea Republic', 'South Korea', 'Korea, South', 'China', 'China PR', 'Korea DPR', 'Chinese Taipei', 'Hong Kong', 'Mongolia'}
GRUPO = [('curto_liso', 'ondulado', .3), ('curto_liso', 'entradas', .35), ('curto_liso', 'franja', .4), ('curto_liso', 'rapado', .5), ('ondulado', 'franja', .4), ('ondulado', 'caracois', .45), ('ondulado', 'comprido', .5),
         ('crespo_curto', 'afro', .45), ('crespo_curto', 'rapado', .4), ('crespo_curto', 'caracois', .5), ('dreads', 'trancas', .3), ('caracois', 'afro', .5), ('careca', 'rapado', .3), ('moicano', 'crespo_curto', .5), ('entradas', 'rapado', .4), ('entradas', 'ondulado', .45)]
D_CAB = {(a, b): d for a, b, d in GRUPO} | {(b, a): d for a, b, d in GRUPO}
D_COR = {frozenset(k): v for k, v in {('castanho', 'preto'): .4, ('castanho', 'louro'): .5, ('castanho', 'ruivo'): .5, ('louro', 'ruivo'): .5, ('louro', 'descolorado'): .15, ('grisalho', 'preto'): .8}.items()}
ORD = {'sem': 0, 'por_fazer': 1, 'bigode': 1.8, 'pera': 1.6, 'cheia': 2, 'comprida': 2.8}
PESO = dict(cabelo=40, cor=22, barba=14, idade=10)
def custo(p, r):
    t = int(p['tom_pele_1a6'])
    if r['tom'] != t and not {r['tom'], t} == {1, 2}: return None
    if (p['nacionalidade'] in ASIA) != r['asia'] or r['oculos']: return None
    di = abs(int(p['idade']) - r['idade'])
    return (PESO['cabelo'] * (0 if p['cabelo'] == r['cabelo'] else D_CAB.get((p['cabelo'], r['cabelo']), 1)) + PESO['cor'] * (0 if p['cor_cabelo'] == r['cor'] else D_COR.get(frozenset((p['cor_cabelo'], r['cor'])), 1))
            + PESO['barba'] * min(1, abs(ORD[p['barba']] - ORD[r['barba']]) / 1.5) + PESO['idade'] * min(1, di / 6) + (12 + di if di > 6 else 0) + (2 if r['tom'] != t else 0) + (30 if r.get('marca') else 0))
def hungaro(C):
    """Emparelhamento de custo mínimo (linhas ≤ colunas)."""
    n, m = len(C), len(C[0]); INF = 1e18; u = [0.] * (n + 1); v = [0.] * (m + 1); p = [0] * (m + 1); way = [0] * (m + 1)
    for i in range(1, n + 1):
        p[0] = i; j0 = 0; mn = [INF] * (m + 1); us = [False] * (m + 1)
        while True:
            us[j0] = True; i0 = p[j0]; d = INF; j1 = 0
            for j in range(1, m + 1):
                if not us[j]:
                    c = C[i0 - 1][j - 1] - u[i0] - v[j]
                    if c < mn[j]: mn[j] = c; way[j] = j0
                    if mn[j] < d: d = mn[j]; j1 = j
            for j in range(m + 1):
                if us[j]: u[p[j]] += d; v[j] -= d
                else: mn[j] -= d
            j0 = j1
            if p[j0] == 0: break
        while j0: p[j0] = p[way[j0]]; j0 = way[j0]
    return {p[j] - 1: j - 1 for j in range(1, m + 1) if p[j]}
if __name__ == '__main__':
    P = ler('data/fm27/principais_jogadores.csv'); X = ler('data/fm27/avatares_extra.csv') if os.path.exists(f'{RAIZ}/data/fm27/avatares_extra.csv') else []
    for p in P + X: p['idade'] = p['idade_fm27']
    ed = json.load(open(f'{RAIZ}/packs-fm27/_fm27/edicoes.json')); foto = {k for k, v in ed['jogador'].items() if v.get('foto')} | {k for k, v in ed.get('novos', {}).items() if v.get('foto')}
    nao = {l.split('#')[0].strip() for l in open(f'{RAIZ}/data/fm27/avatares_nao_trocar.txt')} if os.path.exists(f'{RAIZ}/data/fm27/avatares_nao_trocar.txt') else set()
    novos = [dict(id=e['id'], tom=int(e['tom_pele_1a6']), cabelo=e['cabelo'], cor=e['cor_cabelo'], barba=e['barba'], idade=int(e['idade_aparente']), oculos='oculos' in e['extras'], asia=e['perfil'] == 'asia_oriental',
                  livre=e['papel'] == 'jogador' and e['reservado_para_jogador'] != 'sim' and 'cara' not in e['extras']) for e in ler('scripts/rostos/etiquetas-pacote2.csv')]
    antigos = json.load(open(f'{RAIZ}/scripts/rostos/etiquetas-antigos.json')); fora = json.load(open(f'{RAIZ}/scripts/rostos/quase-iguais.json')) if os.path.exists(f'{RAIZ}/scripts/rostos/quase-iguais.json') else {}
    rostos = [r for r in novos if r['livre']] + antigos; fam = {}
    for r in rostos: fam.setdefault(fora.get(r['id'], r['id']), []).append(r)
    fam = list(fam.values())  # no máximo um rosto por família de quase iguais
    out, via = {}, {}
    for p in P + X:
        u = p['fm_uid']
        if u in foto: via[u] = 'foto'
        elif u in nao: via[u] = 'mantido'
        elif p.get('avatar_id'): out[u] = p['avatar_id']; via[u] = 'definido'
    falta = [p for p in P + X if p['fm_uid'] not in via]
    melhor = lambda p, f: min(((c, i) for i, r in enumerate(f) if (c := custo(p, r)) is not None), default=None)
    MM = [[melhor(p, f) for f in fam] for p in falta]; M = [[x and x[0] for x in l] for l in MM]; res = hungaro([[9999. if c is None else c for c in l] for l in M]); det = {}
    for i, p in enumerate(falta):
        r = fam[res[i]][MM[i][res[i]][1]] if MM[i][res[i]] else None
        out[p['fm_uid']] = r['id'] if r else 'silhueta'; via[p['fm_uid']] = 'aparencia' if r else 'silhueta'; det[p['fm_uid']] = dict(custo=M[i][res[i]] and round(M[i][res[i]], 1), rosto=r)
    reserv = {p['avatar_id']: p['fm_uid'] for p in P if p['avatar_id']}
    j = dict(versao=1, jogador=out, reservados=reserv, nomes={u: p['nome'] for p in P for u in [p['fm_uid']] if p['avatar_id']})
    for f in ('data/fm27/avatares.json', 'packs-fm27/_fm27/avatares.json'): open(f'{RAIZ}/{f}', 'w').write(json.dumps(j, ensure_ascii=False))
    json.dump(dict(via=via, detalhe=det), open(f'{RAIZ}/data/fm27/avatares_detalhe.json', 'w'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(Counter(via.values()))
    for p in sorted(falta, key=lambda p: -(det[p['fm_uid']]['custo'] or 0))[:30]:
        d = det[p['fm_uid']]; r = d['rosto'] or {}; print(d['custo'], p['nome'], p['idade'], p['cabelo'], p['cor_cabelo'], p['barba'], '=>', r.get('id'), r.get('idade'), r.get('cabelo'), r.get('cor'), r.get('barba'))
