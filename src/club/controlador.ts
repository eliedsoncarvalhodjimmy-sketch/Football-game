// Controlador do clube (Prompt 3): cada clube é controlado pela IA ou pelo utilizador.
// A economia chama o controlador para as decisões; o controlo manual (UI) chega no Prompt 5,
// que só tem de implementar esta interface (ex.: devolvendo as escolhas feitas no ecrã).
import { DESVIOS } from '../config/desvios.ts';
import { FINANCAS_INICIAIS as F, CONTRATOS as K } from '../config/economia.ts';
import { decidirObraIA, type ObraIA } from '../economia/infra23Motor.ts';
import { CORTES_CRISE } from '../config/divida.ts';
import { INFRA, OBRAS_IA, TIPOS_INFRA, CUSTO_INFRA_RIQUEZA, type TipoInfra } from '../config/infraestruturas.ts';
import { indiceRiqueza } from '../economia/contratos.ts';
import type { World } from '../engine/world.ts';
import type { Economia } from '../economia/motorEconomico.ts';
import { N_INFRA, receitaJogadores } from './store.ts';
import { correntesPrevistos, custosPrevistos } from '../economia/custos37.ts';
import { N37, P as P37 } from '../economia/p37.ts';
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
  obra(w: World, e: Economia, c: number, dia: number): ObraIA | null;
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

/** Despesas que não contam como custo corrente fixo: os próprios salários, os investimentos e o imposto sobre o lucro. */
const FORA_DO_CORRENTE = new Set(['salarios', 'aquisicoes', 'obras', 'impostos', 'indemnizacoes', 'multas']);

/** Prompt 37: os desta época já se sabem na abertura; contam em vez dos da última. */
const PREVISTOS_37 = new Set(['operacionais', 'outros_salarios', 'encargos']);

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
    const alvo = Math.min(arrisca ? Math.min(massa, limite + 0.05) : Math.min(massa, limite - 0.03), this.salariosSustentaveis(e, c) + (arrisca ? F.salarios_sustentaveis.risco : 0));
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

  /** Fracção da receita corrente que sobra para salários depois dos outros custos correntes (25/12/2026): os da última época fechada e, na
   *  1.ª época ou com uma regra de custos que mudou (Prompt 37), os previstos. */
  salariosSustentaveis(e: Economia, c: number): number {
    const S = F.salarios_sustentaveis, b = e.clubes.balancos[c]?.at(-1);
    const receita = b ? b.receita - receitaJogadores(b.receitas) : e.clubes.p37[c * N37 + P37.BASE];
    if (receita <= 0) return Infinity;
    let fixos = 0;
    if (!b) fixos = correntesPrevistos(e, c);
    else {
      for (const r in b.despesas) if (!FORA_DO_CORRENTE.has(r) && !PREVISTOS_37.has(r)) fixos += b.despesas[r];
      const q = custosPrevistos(e, c);
      fixos += q.funcionamento + q.comercial + q.diaDeJogo + q.antigos + q.outros + q.encargos;
    }
    return Math.max(S.minimo, 1 - fixos / receita - S.margem);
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

  /** Prompt 23: obras das instalações por blocos (renovar a condição baixa primeiro; melhorar o melhor ganho por euro) e do
   *  Departamento de Scouting. Os projectos do estádio decidem-se no fecho da época (infra23Motor). */
  obra(w: World, e: Economia, c: number, dia: number): ObraIA | null {
    return decidirObraIA(e, c, dia);
  }
}

export const IA = new ControladorIA();
