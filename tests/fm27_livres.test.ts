// Livres do save FM27 (fecho da extração, DECISIONS 280): não entram na camada de jogo; ficam numa lista própria.
// Dados sintéticos: corre nos dois modos e não depende dos ficheiros privados.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados, type Dados } from '../src/data/load.ts';
import { importarFm27 } from '../src/fm27/importador.ts';
import { filtrarStaffLivre, jogadorLivre, lerLivresFm27 } from '../src/fm27/livres.ts';
import { parseCsv, toCsv } from '../src/data/csv.ts';
import { RAIZ_REPO } from '../src/data/fonteNode.ts';

const COLS = 'crossing,dribbling,finishing,heading,long_shots,marking,off_the_ball,passing,penalty_taking,tackling,vision,handling,aerial_reach,command_of_area,communication,kicking,throwing,anticipation,decisions,one_on_ones,positioning,reflexes,first_touch,technique,flair,corners,teamwork,work_rate,long_throws,eccentricity,rushing_out,punching,acceleration,free_kick_taking,strength,stamina,pace,jumping_reach,leadership,dirtiness,balance,bravery,consistency,aggression,agility,important_matches,injury_proneness,versatility,natural_fitness,determination,composure,concentration'.split(',');
const CAB = ['nome', 'data_nascimento', 'idade', 'nacionalidade', 'outras_nacionalidades', 'clube', 'liga_futceo', 'liga_real', 'liga_aproximada', 'posicao', 'posicoes_secundarias', 'pe_esquerdo', 'pe_direito', 'CA', 'PA', ...COLS, 'equipa', 'contrato_inicio', 'contrato_fim', 'salario_semanal', 'estatuto_plantel', 'emprestado', 'clube_dono', 'valor_transferencia', 'fm_uid'];

function jogador(uid: number, clube: string, extra: Record<string, string> = {}): string[] {
  const r: Record<string, string> = {
    nome: `Jogador ${uid}`, data_nascimento: '1998-05-01', idade: '28', nacionalidade: 'Portugal', clube, liga_futceo: 'POR1', posicao: 'MC',
    pe_esquerdo: '9', pe_direito: '20', CA: '120', PA: '130', equipa: 'principal', contrato_inicio: '2025-07-01', contrato_fim: '2028-06-30',
    salario_semanal: '10000', estatuto_plantel: 'regular_starter', emprestado: 'false', clube_dono: '', valor_transferencia: '5000000', fm_uid: String(uid),
  };
  for (const c of COLS) r[c] = '12';
  Object.assign(r, extra);
  return CAB.map((h) => r[h] ?? '');
}

let base: Dados | null = null;
const dadosBase = async () => (base ??= await carregarDados(new LocalFileSource(join(RAIZ_REPO, 'packs'))));

const LISTA = JSON.stringify({
  jogadores: [{ fm_uid: 7, nome: 'Livre Sete' }, { fm_uid: 8, nome: 'Livre Oito' }],
  treinadores: [{ fm_uid: 900, nome: 'Treinador Livre' }],
  staff: [{ fm_uid: 901, nome: 'Olheiro Livre', funcao: 'olheiro', funcao_deduzida: true }],
});

describe('livres do FM27 fora da camada de jogo', () => {
  it('jogadores sem clube ou na lista de livres são retirados; a lista própria vai para _fm27/livres.json', async () => {
    const d = await dadosBase();
    const nPor1 = d.pacotes.find((p) => p.manifest.id === 'por')!.ligas[0].formato.equipas;
    const cabClubes = ['id_clube_folhas', 'nome', 'id_liga', 'cidade', 'estadio_nome', 'estadio_capacidade', 'reputacao_1a100', 'cores', 'rivais', 'base_adeptos', 'tipo_dono', 'dono', 'arquetipo', 'caixa_inicial_eur', 'divida_inicial_eur', 'patrocinio_contrato', 'clube_fm27'];
    const clubes = Array.from({ length: nPor1 }, (_, k) => [`POR1-${k}`, `Clube ${k}`, 'POR1', 'Cidade', 'Estádio', '20000', String(50 + k), 'Vermelho e branco', '', '100000', 'Família local', 'Dono', 'Formador e Clube-vendedor', '1000000', '0', '500000 | 2027', `FM ${k}`]);
    const mapa = [['liga', 'id_clube_folhas', 'nome_no_jogo', 'clube_fm27', 'estado'], ...clubes.map((c) => ['POR1', c[0], c[1], c[16], 'automática'])];
    const jog = [jogador(1, 'FM 3'), jogador(2, 'FM 3'), jogador(7, 'FM 3'), jogador(9, '')];
    const args = [toCsv(CAB, jog), toCsv(mapa[0], mapa.slice(1)), toCsv(cabClubes, clubes), d.pacotes, '2026-07-01', [] as [string, string][], ''] as const;
    const sem = importarFm27(...args);
    const com = importarFm27(...args, LISTA);
    expect(parseCsv(sem.ficheiros['por/players.csv']).length).toBe(3); // sem lista: só sai o sem clube
    expect(sem.relatorio.livres.retirados).toEqual({ jogadores: 1, treinadores: 0, staff: 0 });
    expect(sem.ficheiros['_fm27/livres.json']).toBeUndefined();
    const pl = parseCsv(com.ficheiros['por/players.csv']);
    expect(pl.map((x) => x.fm_uid).sort()).toEqual(['1', '2']);
    expect(com.relatorio.livres.retirados.jogadores).toBe(2);
    expect(com.relatorio.livres.lista).toEqual({ jogadores: 2, treinadores: 1, staff: 1 });
    const lista = JSON.parse(com.ficheiros['_fm27/livres.json']);
    expect(lista.uso).toMatch(/consulta e mercado de livres/);
    expect(lista.staff[0].funcao_deduzida).toBe(true);
    // A assinatura (versão dos dados nos saves) não muda por haver lista de livres.
    expect(com.relatorio.assinatura).toBe(sem.relatorio.assinatura);
  });

  it('staff: sai quem está na lista de livres ou não tem clube, contado por tipo; sem livres o texto fica igual', () => {
    const cab = ['id_clube', 'clube_fm27', 'nome', 'funcao', 'equipa', 'CA', 'fm_uid'];
    const txt = toCsv(cab, [['C1', 'FM 1', 'A', 'treinador principal', 'principal', '120', '1'], ['C1', 'FM 1', 'B', 'treinador principal', 'principal', '110', '900'],
      ['C1', 'FM 1', 'C', 'olheiro', 'principal', '90', '901'], ['', '', 'D', 'fisioterapeuta', 'principal', '80', '5'], ['C2', 'FM 2', 'E', 'olheiro', 'principal', '70', '6'],
      // Clube do save que não está no jogo: não é livre (o conversor conta-o como "sem clube no jogo").
      ['', 'Clube Fora do Jogo', 'F', 'treinador', 'principal', '60', '7']]);
    const lista = lerLivresFm27(LISTA);
    const r = filtrarStaffLivre(txt, lista);
    expect(r.retirados).toEqual({ treinadores: 1, staff: 2 });
    expect(parseCsv(r.txt).map((x) => x.nome)).toEqual(['A', 'E', 'F']);
    const limpo = toCsv(cab, [['C1', 'FM 1', 'A', 'treinador principal', 'principal', '120', '1']]);
    expect(filtrarStaffLivre(limpo, lista).txt).toBe(limpo);
    expect(jogadorLivre({ clube: '', fm_uid: '3' }, new Set())).toBe(true);
    expect(jogadorLivre({ clube: 'X', fm_uid: '3' }, new Set(['3']))).toBe(true);
    expect(jogadorLivre({ clube: 'X', fm_uid: '4' }, new Set(['3']))).toBe(false);
  });
});
