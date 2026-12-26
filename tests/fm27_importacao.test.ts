// Prompt 13, Bloco 2: importador do FM27, plantéis, academia, empréstimos e gravações.
// A parte sintética corre sempre; a do mundo real só com a importação feita (packs-fm27/, uso pessoal) e no modo fm27.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados, type Dados } from '../src/data/load.ts';
import { importarFm27, assinatura } from '../src/fm27/importador.ts';
import { parseCsv, toCsv } from '../src/data/csv.ts';
import { fontePacotes, temImportacaoFm27, RAIZ_REPO } from '../src/data/fonteNode.ts';
import { construirMundo, diaInicioMundo } from '../src/engine/world.ts';
import { MAXIMO_JUVENIL } from '../src/config/academia.ts';
import { DATA_SOURCE, ACADEMIA_FM, PLANTEL_FM } from '../src/config/fm27.ts';
import { MARCA_FM } from '../src/players/store.ts';
import { avisoOrigem } from '../src/jogo/sessao.ts';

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

describe('Prompt 13, Bloco 2 — importador (dados sintéticos)', () => {
  it('clubes reais por liga e reputação, jogadores ligados pelo mapa, empréstimos, nacionalidades e estimativas', async () => {
    const d = await dadosBase();
    const nPor1 = d.pacotes.find((p) => p.manifest.id === 'por')!.ligas[0].formato.equipas;
    const cabClubes = ['id_clube_folhas', 'nome', 'id_liga', 'cidade', 'estadio_nome', 'estadio_capacidade', 'reputacao_1a100', 'cores', 'rivais', 'base_adeptos', 'tipo_dono', 'dono', 'arquetipo', 'caixa_inicial_eur', 'divida_inicial_eur', 'patrocinio_contrato', 'clube_fm27'];
    const clubes = Array.from({ length: nPor1 }, (_, k) => [`POR1-${k}`, `Clube ${k}`, 'POR1', 'Cidade', 'Estádio', '20000', String(50 + k), 'Vermelho e branco', k === 0 ? 'Clube 1' : '', '100000', 'Família local', 'Dono', 'Formador e Clube-vendedor', '1000000', '0', '500000 | 2027', `FM ${k}`]);
    const mapa = [['liga', 'id_clube_folhas', 'nome_no_jogo', 'clube_fm27', 'estado'], ...clubes.map((c) => ['POR1', c[0], c[1], c[16], 'automática'])];
    const jog = [
      jogador(1, 'FM 3'),
      jogador(2, 'FM 3', { emprestado: 'true', clube_dono: 'FM 5' }),
      jogador(3, 'FM 3', { emprestado: 'true', clube_dono: 'Clube de Fora' }),
      jogador(4, 'FM 3', { nacionalidade: 'id 25', salario_semanal: '', contrato_fim: '', valor_transferencia: '' }),
      jogador(5, 'FM 3', { equipa: 'secundária (sub-23 / juniores)', data_nascimento: '2010-01-01' }),
      jogador(6, 'Clube que não existe'),
    ];
    const txtJ = toCsv(CAB, jog), txtM = toCsv(mapa[0], mapa.slice(1)), txtC = toCsv(cabClubes, clubes);
    const { ficheiros, relatorio: r } = importarFm27(txtJ, txtM, txtC, d.pacotes, '2026-07-01');
    const cl = parseCsv(ficheiros['por/clubes.csv']);
    // Por reputação: o de maior reputação é o primeiro id do pacote (como nos gerados).
    expect(cl[0].id).toBe('por_001');
    expect(cl[0].nome).toBe(`Clube ${nPor1 - 1}`);
    expect(cl.filter((c) => c.liga === 'POR1').length).toBe(nPor1);
    const pl = parseCsv(ficheiros['por/players.csv']);
    expect(pl.length).toBe(5);
    expect(r.jogadores.ignorados).toBe(1);
    const porUid = new Map(pl.map((x) => [x.fm_uid, x]));
    const idDe = (nome: string) => cl.find((c) => c.nome === nome)!.id;
    expect(porUid.get('2')!.emprestado_de).toBe(idDe('Clube 5'));
    expect(porUid.get('3')!.emprestado_de).toMatch(/^ext_/);
    expect(r.emprestimos).toMatchObject({ total: 2, donoNoJogo: 1, donoExterno: 1, externosCriados: 1 });
    expect(parseCsv(ficheiros['_fm27/externos.csv'])[0].nome).toBe('Clube de Fora');
    const p4 = porUid.get('4')!;
    expect(p4.pais_formacao).toBe('POR');
    expect(p4.marcas.split(';').sort()).toEqual(['contrato_estimado', 'nacionalidade_por_confirmar', 'salario_estimado', 'valor_estimado']);
    expect(porUid.get('1')!.salario).toBe(String(10000 * 52));
    expect(porUid.get('5')!.equipa).toBe('secundaria');
    expect(parseCsv(ficheiros['por/arquetipos.csv'])[0].arquetipo).toBe('formador');
    expect(parseCsv(ficheiros['por/donos.csv'])[0].tipo).toBe('familia');
    expect(parseCsv(ficheiros['por/rivalidades.csv']).length).toBe(1);
    expect(r.assinatura).toBe(assinatura([txtJ, txtM, txtC]));
    expect(assinatura([txtJ + ' ', txtM, txtC])).not.toBe(r.assinatura);
  });

  it('gravações: recusa outra origem de dados ou outra assinatura do FM27', async () => {
    const d = await dadosBase();
    const ass = d.fm27?.assinatura ?? '';
    expect(avisoOrigem({ fonte: DATA_SOURCE, assinaturaFm27: ass }, { ...d, fm27: d.fm27 })).toBeNull();
    expect(avisoOrigem({ fonte: DATA_SOURCE === 'fm27' ? 'gerado' : 'fm27', assinaturaFm27: ass }, d)).toMatch(/dados/);
    expect(avisoOrigem({ fonte: DATA_SOURCE, assinaturaFm27: 'outra' }, { ...d, fm27: { assinatura: 'actual', externos: [] } })).toMatch(/assinatura|versão/);
  });
});

const comImportacao = DATA_SOURCE === 'fm27' && temImportacaoFm27();
describe.skipIf(!comImportacao)('Prompt 13, Bloco 2 — mundo com os dados do FM27', () => {
  it('clubes reais, plantéis, academia e empréstimos cumprem as regras', async () => {
    const d = await carregarDados(fontePacotes());
    const w = construirMundo(d, { semente: 2026, modo: 'teste' });
    const st = w.jogadores!, ac = w.academia!, fm = w.fm27!, dia = diaInicioMundo();
    const activos = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0);
    // Sem clubes fictícios, excepto os 4 lugares da AFR1 que as folhas não têm.
    const ficticios = activos.filter((c) => w.clubes[c].origem !== 'real');
    expect(ficticios.every((c) => w.clubes[c].liga === 'AFR1')).toBe(true);
    expect(ficticios.length).toBe(4);
    // Nenhum jogador em dois plantéis (principal, escalões, reserva).
    const visto = new Uint8Array(st.n);
    let dup = 0;
    w.plantel.forEach((pl, c) => { for (const j of pl) if (st.clube[j] === c) { if (visto[j]) dup++; visto[j] = 1; } });
    for (const L of [ac.sub18, ac.sub21, ac.reserva]) for (const a of L) for (const j of a) { if (visto[j]) dup++; visto[j] = 1; }
    expect(dup).toBe(0);
    for (const c of activos) {
      if (!fm.comDados[c]) continue;
      const n = w.plantel[c].length;
      expect(n).toBeGreaterThanOrEqual(Math.min(PLANTEL_FM.minimo, n)); // completa até 22 quando há secundários de 19+
      const excedentes = w.plantel[c].filter((j) => st.marcaFm[j] & MARCA_FM.excedente).length;
      if (n > PLANTEL_FM.maximo) expect(excedentes).toBe(n - PLANTEL_FM.maximo);
      for (const L of [ac.sub18[c], ac.sub21[c]]) {
        expect(L.length).toBeLessThanOrEqual(MAXIMO_JUVENIL);
        expect(L.length).toBeGreaterThanOrEqual(ACADEMIA_FM.minimo);
        // Gerados nunca acima da mediana dos reais do escalão.
        const reais = L.filter((j) => st.origem[j] === 1).map((j) => st.ovrNat(j)).sort((a, b) => a - b);
        if (reais.length) for (const j of L) if (st.marcaFm[j] & MARCA_FM.gerado) expect(st.ovrNat(j)).toBeLessThanOrEqual(reais[Math.floor(reais.length * 0.5)]);
      }
      for (const j of ac.sub18[c]) expect(st.idade(j, dia)).toBeLessThan(19);
    }
    expect(w.mercado!.contratos.emprestimo.size).toBeGreaterThan(2500);
    for (const [j, em] of w.mercado!.contratos.emprestimo) expect(em.dono).not.toBe(st.clube[j]);
    expect(w.assinaturaFm27).toBe(d.fm27!.assinatura);
  }, 120_000);
});
