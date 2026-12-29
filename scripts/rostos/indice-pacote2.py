"""Prompt 34: junta as etiquetas dos rostos novos (etiquetas-pacote2.csv), as dos antigos (etiquetas-antigos.json) e as famílias de quase
iguais (quase-iguais.json) em src/players/rostosPacote2.json, o índice que o jogo lê. Sem nomes nem ids de jogadores."""
import csv, json, os
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(os.path.dirname(AQUI))
E = list(csv.DictReader(open(f'{AQUI}/etiquetas-pacote2.csv'))); A = json.load(open(f'{AQUI}/etiquetas-antigos.json'))
novos = [[e['id'], 'j' if e['papel'] == 'jogador' else 's', e['perfil'], int(e['tom_pele_1a6']), e['cabelo'], e['cor_cabelo'], e['barba'], int(e['idade_aparente']), e['extras'], 1 if e['reservado_para_jogador'] == 'sim' else 0] for e in E]
antigos = [[a['tom'], a['cabelo'], a['cor'], a['barba'], a['idade'], 1 if a['oculos'] else 0, 1 if a['asia'] else 0] for a in A]
L = lambda l: '[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in l) + '\n]'
open(f'{RAIZ}/src/players/rostosPacote2.json', 'w').write('{"novos":' + L(novos) + ',\n"antigos":' + L(antigos) + ',\n"familias":' + json.dumps(json.load(open(f'{AQUI}/quase-iguais.json')), separators=(',', ':')) + '}\n')
print(len(novos), len(antigos), os.path.getsize(f'{RAIZ}/src/players/rostosPacote2.json'))
