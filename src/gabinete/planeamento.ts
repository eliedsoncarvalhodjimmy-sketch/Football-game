// Planeamento de Mercado (24/12/2026; regras em config/objectivosAreas.ts): a 30 de Junho, depois da reunião de
// objectivos, o chefe de recrutamento leva ao presidente o orçamento, as vendas propostas (incluindo formados, se há meta
// de vendas de formados) e as posições a contratar, cada uma com a prioridade que vem dos objectivos. O presidente
// aprova, altera ou retira; sem decisão em `prazo_dias`, fica o plano do chefe. Os clubes da IA já planeiam o mercado
// pelo arquétipo (planos de recrutamento). Determinístico.
import { OBJ_AREAS as K, AREAS } from '../config/objectivosAreas.ts';
import { NOME_POSICAO, POSICOES, type Posicao } from '../config/papeis.ts';
import { valorMercado } from '../mercado/valor.ts';
import { plantelUtil } from './recrutamento.ts';
import type { ObjectivosEpoca } from './objectivos.ts';
import type { World } from '../engine/world.ts';

export interface PosicaoPlano { pos: Posicao; n: number; idadeMax: number; valorMax: number; prioridade: number; fonte: string; perfil: string; retirada: boolean }
export interface VendaPlano { j: number; motivo: string; valor: number; formado: boolean; aprovada: boolean }
export interface PlanoMercado {
  ano: number; dia: number; decidido: number; modo: 'presidente' | 'automatico' | null;
  orcamento: { transferencias: number; folhaLivre: number; metaFormados: number };
  vendas: VendaPlano[];
  posicoes: PosicaoPlano[];
}
/** A decisão do presidente: posições (alteradas, retiradas ou novas) e as vendas aprovadas (índices). */
export interface EscolhaPlaneamento { posicoes: { pos: string; n: number; idadeMax: number; valorMax: number; retirada: boolean }[]; vendas: number[] }

const P = K.planeamento;
const MOTIVO_AREA: Record<string, (typeof AREAS)[number]> = { qualidade: 'nacional', profundidade: 'nacional', sucessao: 'base' };
const r100k = (x: number) => Math.max(0, Math.round(x / 1e5) * 1e5);

/** Dia do Planeamento de Mercado da época `ano`. */
export const diaPlaneamento = (ano: number) => Math.round(Date.UTC(ano, P.mes, P.dia) / 864e5);

/** O plano que o chefe de recrutamento leva à reunião (a partir dos objectivos fixados). */
export function proporPlaneamento(w: World, c: number, dia: number, o: ObjectivosEpoca): PlanoMercado {
  const e = w.economia!, s = e.clubes, st = w.jogadores!, m = w.mercado;
  const prio = o.prioridades ?? [...K.padrao];
  const plano = m?.recrutamento.porClube.get(c);
  const metaFormados = (o.areas ?? []).find((x) => x.tipo === 'vendas_formados' && x.ano0 === x.ate && x.ate === o.ano);
  const meta = metaFormados ? metaFormados.opcoes[metaFormados.escolha] : 0;
  const orc = Math.max(0, Math.round(s.orcTransferencias[c]));
  // Posições: as prioridades do plano de recrutamento, com a prioridade da área de onde vêm.
  const base = (plano?.prioridades ?? []).slice(0, P.max_posicoes).map((x) => {
    const area = MOTIVO_AREA[x.motivo] ?? 'nacional', p = prio[AREAS.indexOf(area)] ?? 3;
    return { pos: x.pos, n: 1, idadeMax: x.idade[1], valorMax: 0, prioridade: p, fonte: `${K.prioridade[p - 1]} · ${K.nome[area]}`, perfil: x.texto, retirada: false };
  });
  const pesos = base.map((x) => 6 - x.prioridade), soma = pesos.reduce((a, b) => a + b, 0) || 1;
  base.forEach((x, i) => { x.valorMax = r100k((orc * pesos[i]) / soma); });
  base.sort((a, b) => a.prioridade - b.prioridade);
  // Vendas: formados (se há meta de vendas de formados), veteranos em fim de contrato e excedentes.
  const pl = plantelUtil(w, c), onze = new Set([...pl].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11));
  const vendas: VendaPlano[] = [];
  const fc = m?.contratos.formadoClube;
  if (meta > 0 && fc) {
    let soma = 0;
    for (const j of pl.filter((j) => fc[j] === c && !onze.has(j)).sort((a, b) => valorMercado(w, b, dia) - valorMercado(w, a, dia))) {
      if (soma >= meta || vendas.length >= 2) break;
      const v = valorMercado(w, j, dia); soma += v;
      vendas.push({ j, motivo: 'Meta de vendas de formados (Categorias de base)', valor: v, formado: true, aprovada: true });
    }
  }
  for (const j of pl.filter((j) => !onze.has(j) && st.idade(j, dia) >= P.idade_venda && st.fimContrato[j] > 0 && st.fimContrato[j] - dia < 400).sort((a, b) => st.idade(b, dia) - st.idade(a, dia))) {
    if (vendas.length >= P.max_vendas) break;
    vendas.push({ j, motivo: `Fim de contrato em ${new Date(st.fimContrato[j] * 864e5).getUTCFullYear()}`, valor: valorMercado(w, j, dia), formado: !!fc && fc[j] === c, aprovada: true });
  }
  if (pl.length > 25) for (const j of pl.filter((j) => !onze.has(j) && !vendas.some((v) => v.j === j)).sort((a, b) => st.ovrNat(a) - st.ovrNat(b)).slice(0, pl.length - 25)) {
    if (vendas.length >= P.max_vendas) break;
    vendas.push({ j, motivo: 'Excedente no plantel', valor: valorMercado(w, j, dia), formado: !!fc && fc[j] === c, aprovada: false });
  }
  return { ano: o.ano, dia, decidido: 0, modo: null, orcamento: { transferencias: orc, folhaLivre: Math.max(0, Math.round(s.orcSalarios[c] - s.folha[c])), metaFormados: meta }, vendas, posicoes: base };
}

/** Valida e aplica a decisão: vendas aprovadas vão para a lista de transferências; as posições passam ao plano de
 *  recrutamento (as retiradas saem, as alteradas mudam a idade, as novas entram). */
export function aplicarPlaneamento(w: World, c: number, p: PlanoMercado, x: EscolhaPlaneamento, dia: number, modo: 'presidente' | 'automatico') {
  if (x.posicoes.length > P.max_posicoes + 3) throw new Error('Posições a mais.');
  for (const q of x.posicoes) {
    if (!(POSICOES as readonly string[]).includes(q.pos)) throw new Error('Posição inválida.');
    if (!(Number.isInteger(q.n) && q.n >= 1 && q.n <= 4 && q.idadeMax >= 16 && q.idadeMax <= 40 && q.valorMax >= 0)) throw new Error('Valores inválidos.');
  }
  for (const k of x.vendas) if (!Number.isInteger(k) || k < 0 || k >= p.vendas.length) throw new Error('Venda inválida.');
  const st = w.jogadores!, m = w.mercado;
  p.posicoes = x.posicoes.map((q) => {
    const ant = p.posicoes.find((y) => y.pos === q.pos);
    return { pos: q.pos as Posicao, n: q.n, idadeMax: q.idadeMax, valorMax: q.valorMax, prioridade: ant?.prioridade ?? 3, fonte: ant?.fonte ?? 'Pedida pelo presidente', perfil: ant?.perfil ?? '', retirada: q.retirada };
  });
  p.vendas.forEach((v, i) => { v.aprovada = x.vendas.includes(i); });
  p.decidido = dia; p.modo = modo;
  for (const v of p.vendas) if (v.aprovada && st.clube[v.j] === c && m && m.vendivelEm(v.j) <= dia) m.contratos.listado[v.j] = 1;
  const plano = m?.recrutamento.porClube.get(c);
  if (plano) {
    const novas = p.posicoes.filter((q) => !q.retirada).map((q) => {
      const ant = plano.prioridades.find((y) => y.pos === q.pos);
      const posN = (NOME_POSICAO[q.pos] ?? q.pos).toLowerCase();
      return ant ? { ...ant, idade: [ant.idade[0], Math.max(ant.idade[0], q.idadeMax)] as [number, number] }
        : { pos: q.pos, motivo: 'qualidade' as const, perfil: plano.perfil, horizonte: plano.horizonte, idade: [18, q.idadeMax] as [number, number], texto: `${posN}: pedida pelo presidente` };
    });
    plano.prioridades = novas;
  }
}

/** A proposta do chefe como escolha (o que fica sem decisão). */
export const escolhaDoChefe = (p: PlanoMercado): EscolhaPlaneamento => ({ posicoes: p.posicoes.map((q) => ({ pos: q.pos, n: q.n, idadeMax: q.idadeMax, valorMax: q.valorMax, retirada: q.retirada })), vendas: p.vendas.map((v, i) => (v.aprovada ? i : -1)).filter((i) => i >= 0) });
