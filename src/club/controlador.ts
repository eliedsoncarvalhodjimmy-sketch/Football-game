// Controlador do clube (Prompt 3): cada clube é controlado pela IA ou pelo utilizador.
// A economia chama o controlador para as decisões; o controlo manual (UI) chega no Prompt 5,
// que só tem de implementar esta interface (ex.: devolvendo as escolhas feitas no ecrã).
import { DESVIOS } from '../config/desvios.ts';
import { FINANCAS_INICIAIS as F, CONTRATOS as K } from '../config/economia.ts';
import { CORTES_CRISE } from '../config/divida.ts';
import { INFRA, OBRAS_IA, TIPOS_INFRA, CUSTO_INFRA_RIQUEZA, type TipoInfra } from '../config/infraestruturas.ts';
import { indiceRiqueza } from '../economia/contratos.ts';
import type { World } from '../engine/world.ts';
import type { Economia } from '../economia/motorEconomico.ts';
import { N_INFRA } from './store.ts';
import { massaAlvo, capacidadeAnual } from '../donos/dono.ts';
import { PARAMETROS, LIMITE_ORCAMENTOS } from '../config/arquetipos.ts';

export interface Orcamentos {
  salarios: number;
  transferencias: number;
  infra: number;
  staff: number;
}

export interface PedidoRenovacao {
  jogador: number;
  salario: number;
  /** Ordem do jogador no plantel por OVR (0 = melhor). */
  ordem: number;
  tamanhoPlantel: number;
  idade: number;
}

export interface ClubController {
  readonly tipo: 'ia' | 'utilizador';
  /** Pré-época: orçamentos da época, dada a receita prevista. */
  orcamentos(w: World, e: Economia, c: number, receitaPrevista: number): Orcamentos;
  /** Fim de contrato: renova ao salário de mercado (true) ou deixa sair (false). */
  renovar(w: World, e: Economia, c: number, p: PedidoRenovacao, folhaActual: number): boolean;
  /** Mensal: obra a lançar (tipo) ou null. */
  obra(w: World, e: Economia, c: number, dia: number): TipoInfra | null;
  /** Falta de caixa: por que ordem pedir dinheiro (o dono e o banco decidem se dão). */
  financiamento(w: World, e: Economia, c: number, defice: number): Financiamento[];
  /** Dívida acima de 2,5× a receita: o dono pede recuperação judicial? */
  pedirRecuperacao(w: World, e: Economia, c: number): boolean;
  /** Mercado (Prompt 4): resposta a uma oferta por um jogador do clube (a IA usa o preço pedido se omitido). */
  responderOferta?(w: World, e: Economia, c: number, p: { jogador: number; comprador: number; oferta: number; pedido: number }): 'aceitar' | 'recusar' | { contra: number };
  /** Mercado: jogadores que o clube põe à venda. */
  listarParaVenda?(w: World, e: Economia, c: number): number[];
}

export type Financiamento = 'capital_dono' | 'emprestimo_dono' | 'banco';

/** Custo e prazo da obra de um tipo a partir do nível actual. */
export function custoObra(tipo: TipoInfra, nivel: number, indice = 100): { custo: number; semanas: number } {
  const t = INFRA[tipo];
  return { custo: factorCustoInfra(indice) * t.base * Math.pow(t.crescimento, nivel), semanas: t.prazo_base + t.prazo_por_nivel * nivel };
}

export function factorCustoInfra(indice: number): number {
  return Math.max(CUSTO_INFRA_RIQUEZA.minimo, Math.pow(indice / 100, CUSTO_INFRA_RIQUEZA.expoente));
}

export class ControladorIA implements ClubController {
  readonly tipo = 'ia' as const;

  orcamentos(w: World, e: Economia, c: number, receita: number): Orcamentos {
    const s = e.clubes;
    const limite = e.limiteFairPlay(c);
    const reserva = (F.reserva_meses / 12) * receita;
    // O dono define a massa salarial alvo; só os de risco alto aceitam passar o limite do fair play (pesam o custo da sanção).
    const d = e.donos[c];
    const m = d ? massaAlvo(d) : { alvo: F.massa_salarial_alvo, arriscaFFP: false };
    // Arquétipo do clube: massa alvo, disposição de arriscar o balizador do fair play, peso das obras.
    const arq = e.ia?.arquetipo[c] ? PARAMETROS[e.ia.arquetipo[c]] : null;
    const massa = m.alvo + (arq?.massa ?? 0);
    let arrisca = m.arriscaFFP || !!arq?.arriscaFFP;
    // Prompt 18: desvios no endividamento (arriscar o fair play na euforia ou sob pressão; recuar numa crise) e nas obras.
    const mt = e.ia?.mente, dia = mt?.hoje ?? 0;
    let fObras = 1;
    if (mt && w.liga[c] >= 0) {
      const ctx = mt.contextos(c, dia);
      if (mt.decidir(c, 'endividar', dia, ctx, arrisca ? ['crise'] : ['euforia', 'pressao'], 0, arrisca ? 'recua no fair play e não se endivida mais' : 'arrisca o fair play para reforçar a equipa').desvia) arrisca = !arrisca;
      const relObras = ctx.euforia && !ctx.crise ? (['euforia'] as const) : (['crise'] as const);
      if (mt.decidir(c, 'obras', dia, ctx, relObras, 1, relObras[0] === 'euforia' ? 'acelera as obras' : 'adia as obras').desvia) fObras = relObras[0] === 'euforia' ? DESVIOS.efeito.obras_euforia : DESVIOS.efeito.obras_crise;
    }
    const alvo = arrisca ? Math.min(massa, limite + 0.05) : Math.min(massa, limite - 0.03);
    const amb = (d ? d.atributos.ambicao / 10 : 1) * (arq?.infra ?? 1);
    // Inércia: os orçamentos não variam mais de 25% por época, excepto em eventos (dono novo, subida, descida).
    const lim = (novo: number, antigo: number) => (!antigo || e.ia?.evento[c] ? novo : Math.max(antigo * (1 - LIMITE_ORCAMENTOS), Math.min(antigo * (1 + LIMITE_ORCAMENTOS), novo)));
    return {
      salarios: lim(alvo * receita, s.orcSalarios[c]),
      transferencias: Math.max(0, (s.caixa[c] - reserva) * F.transferencias_fraccao_caixa),
      infra: lim(F.orcamento_infra * receita * amb * fObras, s.orcInfra[c]),
      staff: e.custoStaffPrevisto(c, receita),
    };
  }

  renovar(w: World, e: Economia, c: number, p: PedidoRenovacao, folha: number): boolean {
    if (p.idade > K.idade_maxima_renovacao) return false;
    const melhores = e.clubes.emFaltaCaixa(c) ? CORTES_CRISE.renovar_melhores : K.renovar_sempre_melhores;
    if (p.ordem < melhores || p.tamanhoPlantel <= K.plantel_minimo) return true;
    return folha + p.salario <= e.clubes.orcSalarios[c];
  }

  financiamento(w: World, e: Economia, c: number): Financiamento[] {
    const d = e.donos[c];
    if (!d) return ['banco'];
    if (d.tipo === 'estado' || d.tipo === 'bilionario') return ['capital_dono', 'emprestimo_dono', 'banco'];
    if (d.tipo === 'familia' || d.tipo === 'multiclube') return ['emprestimo_dono', 'banco', 'capital_dono'];
    return ['banco', 'capital_dono', 'emprestimo_dono'];
  }

  /** A IA lista os jogadores das intenções de venda da sua filosofia (clube-vendedor, analítico em crise). */
  listarParaVenda(w: World, e: Economia, c: number): number[] {
    return (e.ia?.intencoes ?? []).filter((x) => x.clube === c).map((x) => x.jogador);
  }

  /** A IA pede recuperação judicial quando o dono não consegue cobrir a dívida (pouca capacidade ou pouca lealdade). */
  pedirRecuperacao(w: World, e: Economia, c: number): boolean {
    const d = e.donos[c];
    if (!d) return true;
    return capacidadeAnual(d) < 0.5 * e.clubes.divida(c) || d.atributos.lealdade < 12;
  }

  obra(w: World, e: Economia, c: number, dia: number): TipoInfra | null {
    const s = e.clubes;
    if (s.administracaoAte[c]) return null;
    let emCurso = 0;
    for (let k = 0; k < N_INFRA; k++) if (s.obraFim[c * N_INFRA + k] > dia) emCurso++;
    if (emCurso >= OBRAS_IA.simultaneas) return null;
    const receita = Math.max(1, s.receitaPrevista[c]);
    const reserva = (F.reserva_meses / 12) * receita;
    const tecto = Math.min(10, Math.floor(OBRAS_IA.folga_reputacao + (9 * w.reputacao[c]) / 100));
    let melhor: TipoInfra | null = null, mv = 0;
    TIPOS_INFRA.forEach((tipo, k) => {
      const nivel = s.infra[c * N_INFRA + k];
      if (nivel >= tecto || s.obraFim[c * N_INFRA + k] > dia) return;
      const { custo } = custoObra(tipo, nivel, indiceRiqueza(w, c));
      // Só com folga: caixa depois da obra acima da reserva, e custo dentro de 1,5 orçamentos anuais de infra.
      if (s.caixa[c] - custo < reserva || custo > 1.5 * Math.max(s.orcInfra[c], 1)) return;
      // Pontuação = ganho esperado × ambição / custo; a ambição (dono) entra no Bloco B (por agora a reputação).
      const v = (OBRAS_IA.ganho[tipo] * (0.5 + w.reputacao[c] / 100) * (tecto - nivel)) / custo;
      if (v > mv) { mv = v; melhor = tipo; }
    });
    return melhor;
  }
}

export const IA = new ControladorIA();
