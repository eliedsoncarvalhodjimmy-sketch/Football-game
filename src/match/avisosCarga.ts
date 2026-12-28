// Avisos da carga do plantel (Prompt 32, secção 6). Só leitura; quem os envia (gabinete) trata de não repetir.
import { LEITURA } from '../config/cargaFisica.ts';
import { NOME_POSICAO, type Posicao } from '../config/papeis.ts';
import { AVISOS_CARGA as A } from '../config/profundidade.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { profundidadePorPosicao } from '../mercado/profundidade.ts';
import { cargaEm, cargaMuscular, diasDescanso, zonaRecaida } from './carga.ts';
import type { World } from '../engine/world.ts';

export type NivelRisco = 'verde' | 'amarelo' | 'vermelho';
export interface AvisoCarga { chave: 'seguidos' | 'jogos' | 'risco' | 'alternativa'; id: string; texto: string; jogadores: number[] }

/** Risco muscular se jogasse no dia `dia` (só a carga: sem propensão nem staff). */
export function riscoCarga(w: World, j: number, dia: number): { x: number; nivel: NivelRisco } {
  const st = w.jogadores!, x = cargaMuscular(cargaEm(st, j, dia), diasDescanso(st, j, dia), zonaRecaida(st, j, dia));
  return { x, nivel: x >= LEITURA.risco_vermelho ? 'vermelho' : x >= LEITURA.risco_amarelo ? 'amarelo' : 'verde' };
}

/** Jogos seguidos no onze com menos de `dias` dias entre eles, a contar do último jogo do clube para trás. */
export function jogosSeguidos(w: World, j: number): number {
  const g = w.carga?.jogos ?? [];
  let n = 0;
  for (let k = g.length - 1; k >= 0 && g[k].onze.includes(j) && (n === 0 || g[k + 1].dia - g[k].dia < A.dias); k--) n++;
  return n;
}

/** Jogos a que o jogador chega no fim da época a este ritmo (clube e selecção); 0 enquanto é cedo para o dizer. */
export function jogosAFimDaEpoca(w: World, j: number, parte: number): number {
  const st = w.jogadores!;
  return parte < A.parte ? 0 : Math.round((st.eJogos[j] + st.eSelJogos[j]) / Math.min(1, parte));
}
export const parteDaEpoca = (dia: number, base: number) => (dia - base) / A.epoca_dias;

/** Posições da formação do treinador com titular, alternativa e jovem. */
export function profundidadeActual(w: World, c: number) {
  const f = FORMACAO_POR_ID[w.motor!.treinadores[c].formacoes[0]];
  return f ? profundidadePorPosicao(w, c, f.lugares.map((l) => l.pos)) : [];
}

export function avisosCarga(w: World, c: number, dia: number, base: number, diaJogo = dia): AvisoCarga[] {
  const st = w.jogadores!, pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c), out: AvisoCarga[] = [], N = (js: number[]) => js.map((j) => st.nomes[j]).join(', ');
  const por = (f: (j: number) => number, min: number) => pl.map((j) => ({ j, v: f(j) })).filter((x) => x.v > min).sort((a, b) => b.v - a.v || a.j - b.j).slice(0, A.nomes);
  for (const { j, v } of por((x) => jogosSeguidos(w, x), A.seguidos)) out.push({ chave: 'seguidos', id: `seguidos:${j}`, jogadores: [j], texto: `${st.nomes[j]} foi titular em ${v} jogos seguidos com menos de ${A.dias} dias entre eles.` });
  const parte = parteDaEpoca(dia, base);
  for (const { j, v } of por((x) => jogosAFimDaEpoca(w, x, parte), A.jogos_epoca)) out.push({ chave: 'jogos', id: `jogos:${j}`, jogadores: [j], texto: `${st.nomes[j]} vai a caminho de ${v} jogos esta época (já fez ${st.eJogos[j] + st.eSelJogos[j]}).` });
  const habituais = new Set([...pl].sort((a, b) => st.eMinutos[b] - st.eMinutos[a] || a - b).slice(0, 11));
  const risco = pl.filter((j) => habituais.has(j) && st.indisponivelAte[j] <= dia && riscoCarga(w, j, diaJogo).nivel === 'vermelho').slice(0, A.nomes);
  if (risco.length) out.push({ chave: 'risco', id: `risco:${risco.join('-')}`, jogadores: risco, texto: `Risco vermelho de lesão muscular no próximo jogo: ${N(risco)}.` });
  const falta = [...new Set(profundidadeActual(w, c).filter((p) => p.titular >= 0 && !p.pronta && p.jovem < 0).map((p) => p.pos))] as Posicao[];
  if (falta.length) out.push({ chave: 'alternativa', id: `alternativa:${falta.join('-')}`, jogadores: [], texto: `Sem alternativa pronta: ${falta.map((p) => NOME_POSICAO[p].toLowerCase()).join(', ')}.` });
  return out;
}
