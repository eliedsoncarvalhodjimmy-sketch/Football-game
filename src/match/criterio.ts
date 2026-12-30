// Critérios do treinador no onze, no banco e nas substituições (25/12/2026; números em src/config/criterioTreinador.ts).
// Funções puras: só leitura do estado, sem sorteios.
import { BANCO as B, CHAMADA as CH, CRITERIO_ONZE as K, SUBSTITUICOES as S } from '../config/criterioTreinador.ts';
import { ESTATUTOS } from '../config/contratosJogador.ts';
import { MINUTOS } from '../config/minutos.ts';
import { AUTORES } from '../config/motor.ts';
import { revelacao } from './autores.ts';
import { POSICOES } from '../config/papeis.ts';
import { sobemPorAposta } from '../balneario/apostas.ts';
import type { PlayerStore } from '../players/store.ts';
import type { World } from '../engine/world.ts';

const lim = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
const TITULAR = ESTATUTOS.indexOf('titular');

export const sector = (pos: string): 'G' | 'D' | 'M' | 'A' => (pos === 'GR' ? 'G' : ['DC', 'DD', 'DE', 'ALD', 'ALE'].includes(pos) ? 'D' : ['MDC', 'MC', 'MO'].includes(pos) ? 'M' : 'A');

/** Peso de cada jogador na escolha do onze (≈1): forma, moral, promessas e continuidade. */
export function pesoTreinador(w: World, importancia = 0.7): (j: number) => number {
  const st = w.jogadores!, m = w.mercado, C = K.continuidade;
  return (j) => {
    let soma = 0, n = 0;
    for (let k = 0; k < 5; k++) { const x = st.forma[j * 5 + k]; if (x) { soma += x / 10; n++; } }
    let v = 1 + (n ? lim((soma / n - K.forma.referencia) * K.forma.por_ponto, K.forma.limite) : 0) + lim((st.moral[j] - K.moral.referencia) * K.moral.por_ponto, K.moral.limite);
    if (m && j < m.contratos.cap) {
      if (m.contratos.estatuto[j] === TITULAR) v += K.titular;
      if (j < m.minutos.cap && m.minutos.defice[j] >= MINUTOS.defice_moral) v += K.promessa;
      if (m.contratos.listado[j] >= 2) v -= K.quer_sair;
    }
    if (st.eJogos[j] >= C.jogos && st.eTitular[j] >= C.minimo * st.eJogos[j]) v += C.valor * importancia;
    v += AUTORES.revelacao.onze * revelacao(w, j);
    return v;
  };
}

/** Juniores na convocatória de um jogo: os que faltam para a completar e os que o presidente pediu (30/12/2026; clube do utilizador). */
export function chamados(w: World, c: number, dia: number, plantel: number[], menor = false): number[] {
  const r = porFalta(w, c, dia, plantel, menor);
  if (c === w.motor?.clubeUtilizador) for (const j of sobemPorAposta(w, c, dia, plantel)) if (!r.includes(j)) r.push(j);
  return r;
}

/** Jovens do Sub-21 e do Sub-18 chamados para completar a equipa principal num jogo (vazio quando ela chega). */
function porFalta(w: World, c: number, dia: number, plantel: number[], menor: boolean): number[] {
  const st = w.jogadores!, ac = w.academia;
  if (!ac) return [];
  const apto = (j: number) => st.clube[j] === c && st.indisponivelAte[j] <= dia && st.suspensao[j] === 0 && st.selecaoAte[j] < dia && st.feriasAte[j] <= dia && st.esforco[j] !== dia;
  const sec = (j: number) => sector(POSICOES[st.posNat[j]]);
  const n: Record<string, number> = { G: 0, D: 0, M: 0, A: 0 };
  let total = 0;
  for (const j of plantel) if (apto(j)) { n[sec(j)]++; total++; }
  if (total >= CH.total && n.G >= CH.minimos.G && n.D >= CH.minimos.D && n.M >= CH.minimos.M && n.A >= CH.minimos.A) return menor ? jovensParaTaca(w, c, dia, plantel, ac.sub21[c] ?? [], apto) : [];
  const dentro = new Set(plantel), r: number[] = [];
  const cand = ac.jovens(c).filter((j) => apto(j) && !dentro.has(j) && st.idade(j, dia) >= CH.idade_min).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  const junta = (j: number) => { r.push(j); n[sec(j)]++; total++; };
  for (const j of cand) if (n[sec(j)] < CH.minimos[sec(j)]) junta(j);
  for (const j of cand) { if (total >= CH.total) break; if (sec(j) !== 'G' && !r.includes(j)) junta(j); }
  return r;
}

/** Taças e jogos menores (Prompt 32, 5): os melhores Sub-21 que já chegam ao nível do plantel juntam-se à convocatória. */
function jovensParaTaca(w: World, c: number, dia: number, plantel: number[], sub21: readonly number[], apto: (j: number) => boolean): number[] {
  const st = w.jogadores!, dentro = new Set(plantel), ref = plantel.filter(apto).map((j) => st.ovrNat(j)).sort((a, b) => b - a)[10] ?? 99;
  return sub21.filter((j) => apto(j) && !dentro.has(j) && st.idade(j, dia) >= CH.idade_min && st.ovrNat(j) >= ref - CH.taca.margem).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, CH.taca.maximo);
}

/** Banco: um guarda-redes, os mínimos por sector, um jovem promissor e os melhores que sobram (por OVR). */
export function escolherBanco(st: PlayerStore, livres: number[], piorTitular: number, dia: number, certos: readonly number[] = []): number[] {
  const pos = (j: number) => sector(POSICOES[st.posNat[j]]);
  const ord = [...livres].sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b), r = new Set<number>();
  const junta = (g: string, n: number) => { for (const j of ord) { if (n <= 0 || r.size >= B.lugares) return; if (!r.has(j) && pos(j) === g) { r.add(j); n--; } } };
  junta('G', B.gr);
  // Quem o treinador se comprometeu a usar tem lugar (30/12/2026).
  for (const j of certos) if (livres.includes(j)) r.add(j);
  for (const g of ['D', 'M', 'A']) junta(g, B.minimos[g]);
  const jovem = ord.find((j) => pos(j) !== 'G' && st.idade(j, dia) <= B.jovem_idade && st.pot[j] >= piorTitular + B.jovem_margem);
  if (jovem !== undefined && r.size < B.lugares) r.add(jovem);
  for (const j of ord) { if (r.size >= B.lugares) break; if (pos(j) !== 'G') r.add(j); }
  return ord.filter((j) => r.has(j));
}

export type Situacao = 'normal' | 'atacar' | 'fechar' | 'decidido';
/** O que o resultado pede ao treinador neste minuto (dif = golos marcados − sofridos). */
export function situacao(dif: number, minuto: number): Situacao {
  if (dif >= S.decidido || dif <= -S.decidido_perder) return 'decidido';
  if (dif < 0 && minuto >= S.minuto_atacar) return 'atacar';
  if (dif === 1 && minuto >= S.minuto_fechar) return 'fechar';
  return 'normal';
}
/** Troca de sector que o resultado pede: a perder, um avançado por um médio; a ganhar por um, um médio por um avançado. */
export const troca = (s: Situacao): { entra: 'A' | 'M'; sai: 'A' | 'M' } | null => (s === 'atacar' ? { entra: 'A', sai: 'M' } : s === 'fechar' ? { entra: 'M', sai: 'A' } : null);
export const maxTrocas = (s: Situacao) => (s === 'atacar' ? S.atacar : s === 'fechar' ? S.fechar : 0);
