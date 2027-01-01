// Balanço (24/12/2026, pedido do utilizador): receitas e despesas por rubrica, com os prémios por competição, subtotal,
// impostos e total. Lido do livro de transacções do clube do utilizador: a semana anterior e o total da época (Finanças);
// a 10 de Junho, depois do imposto, o balanço da época fica guardado no histórico (Escritório).
import type { Transaccao } from '../club/store.ts';

export interface LinhaBalanco { id: string; nome: string; semana: number; epoca: number; sub?: boolean }
export interface Balanco {
  receitas: LinhaBalanco[];
  despesas: LinhaBalanco[];
  totalReceitas: [number, number];
  totalDespesas: [number, number];
  subtotal: [number, number];
  impostos: [number, number];
  total: [number, number];
}
/** Balanço guardado no fecho do ano económico (10 de Junho). */
export interface BalancoAnual { epoca: string; dia: number; linhas: { id: string; nome: string; valor: number; sub?: boolean; tipo: 'receita' | 'despesa' }[]; receitas: number; despesas: number; impostos: number; total: number;
  /** 01/01/2027: caixa e dívida no fecho, e capital posto pelos accionistas na época (fora do resultado). */ caixa?: number; divida?: number; capital?: number }

const RECEITAS: [string, string][] = [
  ['bilhetes_epoca', 'Bilhetes de época'], ['quotas', 'Quotas de sócios'], ['bilheteira', 'Bilheteira (avulsos)'], ['hospitalidade', 'Hospitalidade'], ['tv', 'Direitos de transmissão (TV)'], ['comercial', 'Patrocínios, camisolas e comercial'],
  ['transferencias', 'Transferências de jogadores'], ['venda_futura', '% Venda de Jogador'], ['premios', 'Prémios de competição'], ['outras', 'Outras receitas'],
];
const SEM_TEXTO = 'Outros prémios';
/** A parte dos direitos de TV que depende da classificação: nas contas é TV, no balanço é um prémio da liga (01/01/2027). */
export const textoClassificacao = (liga: string, pos: number) => `${liga} (${pos}.º lugar)`;
export const ehPremioClassificacao = (t: Pick<Transaccao, 'cat' | 'texto'>) => t.cat === 'tv' && /\(\d+\.º lugar\)$/.test(t.texto);
export const epocaExercicio = (ano: number) => `${ano}/${String((ano + 1) % 100).padStart(2, '0')}`;
/** Onde começa, no livro, o ano económico em curso (gravações antigas: o início da época). */
export const inicioBalanco = (s: { inicioExercicio: number; inicioLivro: number }) => (s.inicioExercicio >= 0 ? s.inicioExercicio : s.inicioLivro);
/** «Prémios» é só um título quando há linhas por competição. */
export const premiosAbertos = (l: readonly { id: string }[]) => l.some((x) => x.id.startsWith('premios:'));
const DESPESAS: [string, string][] = [
  ['salarios', 'Salários dos jogadores'], ['bonus', 'Prémios de jogo e de títulos aos jogadores'], ['staff', 'Treinador e equipa técnica'], ['encargos', 'Encargos sociais (Segurança Social)'],
  ['outros_salarios', 'Outros salários (administração, comercial, loja)'], ['aquisicoes', 'Aquisições de jogadores'], ['agentes', 'Agentes e intermediários'],
  ['manutencao', 'Manutenção do estádio e instalações'], ['obras', 'Obras'], ['operacionais', 'Custos operacionais'],
  ['viagens', 'Viagens e alojamento'], ['juros', 'Juros'], ['multas', 'Multas'], ['indemnizacoes', 'Indemnizações'],
];

/** Balanço de dois períodos do livro: a semana [s0, s1) e a época (transacções com seq > `inicioSeq`). */
export function balanco(livro: readonly Transaccao[], inicioSeq: number, s0: number, s1: number): Balanco {
  const ep = livro.filter((t) => t.seq > inicioSeq).map((t) => (ehPremioClassificacao(t) ? { ...t, cat: 'premios' as const } : t)), sem = ep.filter((t) => t.dia >= s0 && t.dia < s1);
  const soma = (l: readonly Transaccao[], cat: string, texto?: string) => l.reduce((a, t) => a + (t.cat === cat && (texto === undefined || (t.texto || SEM_TEXTO) === texto) ? t.valor : 0), 0);
  const r = (x: number) => Math.round(x);
  const receitas: LinhaBalanco[] = [];
  for (const [id, nome] of RECEITAS) {
    receitas.push({ id, nome, semana: r(soma(sem, id)), epoca: r(soma(ep, id)) });
    // Prémios por competição e percentagens de venda por jogador.
    if (id !== 'premios' && id !== 'venda_futura') continue;
    const partes = [...new Set(ep.filter((t) => t.cat === id).map((t) => t.texto || SEM_TEXTO))];
    for (const x of partes.sort((a, b) => soma(ep, id, b) - soma(ep, id, a))) receitas.push({ id: `${id}:${x}`, nome: x, semana: r(soma(sem, id, x)), epoca: r(soma(ep, id, x)), sub: true });
  }
  const despesas: LinhaBalanco[] = [];
  for (const [id, nome] of DESPESAS) {
    despesas.push({ id, nome, semana: r(-soma(sem, id)), epoca: r(-soma(ep, id)) });
    // Prompt 37: os custos operacionais por parte (funcionamento, dia de jogo, comercial e marketing).
    if (id !== 'operacionais') continue;
    const partes = [...new Set(ep.filter((t) => t.cat === id && t.texto).map((t) => t.texto))].sort((a, b) => soma(ep, id, a) - soma(ep, id, b));
    for (const x of partes) despesas.push({ id: `${id}:${x}`, nome: x, semana: r(-soma(sem, id, x)), epoca: r(-soma(ep, id, x)), sub: true });
  }
  const tot = (l: LinhaBalanco[]): [number, number] => [l.filter((x) => !x.sub).reduce((a, x) => a + x.semana, 0), l.filter((x) => !x.sub).reduce((a, x) => a + x.epoca, 0)];
  const tr = tot(receitas), td = tot(despesas);
  const sub: [number, number] = [tr[0] - td[0], tr[1] - td[1]];
  const imp: [number, number] = [r(-soma(sem, 'impostos')), r(-soma(ep, 'impostos'))];
  return { receitas, despesas, totalReceitas: tr, totalDespesas: td, subtotal: sub, impostos: imp, total: [sub[0] - imp[0], sub[1] - imp[1]] };
}

/** O balanço da época para guardar no histórico (só as linhas com valor). */
export function balancoAnual(b: Balanco, epoca: string, dia: number): BalancoAnual {
  const linhas = [
    ...b.receitas.filter((x) => x.epoca || (x.id === 'premios' && premiosAbertos(b.receitas.filter((y) => y.epoca)))).map((x) => ({ id: x.id, nome: x.nome, valor: x.epoca, sub: x.sub, tipo: 'receita' as const })),
    ...b.despesas.filter((x) => x.epoca).map((x) => ({ id: x.id, nome: x.nome, valor: x.epoca, ...(x.sub ? { sub: true } : {}), tipo: 'despesa' as const })),
  ];
  return { epoca, dia, linhas, receitas: b.totalReceitas[1], despesas: b.totalDespesas[1], impostos: b.impostos[1], total: b.total[1] };
}
