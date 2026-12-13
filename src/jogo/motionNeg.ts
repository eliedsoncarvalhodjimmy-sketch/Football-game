// Prompt 18, Bloco 4: dados reais para os motion graphics das negociações (DECISIONS 286). Função pura sobre o mundo:
// lê a negociação do utilizador, a IA do clube do outro lado (estado do momento e relação, Bloco 1) e os rivais reais.
// Não depende da interface; a interface (`src/ui/motion/`) só desenha estes dados.
import type { World } from '../engine/world.ts';
import type { NegUtilizador } from '../mercado/mercadoUtilizador.ts';
import { avaliarClube } from '../mercado/mercadoUtilizador.ts';
import { valorMercado } from '../mercado/valor.ts';
import { POSICOES } from '../config/papeis.ts';
import { NEG_CLUBE } from '../config/negociacaoUtilizador.ts';
import { MOTION } from '../config/motion.ts';

export interface DadosMotionNeg {
  id: number; tipo: NegUtilizador['tipo']; fase: NegUtilizador['fase']; ronda: number;
  meu: { nome: string; cores: [string, string] };
  outro: { nome: string; cores: [string, string] } | null;
  jogador: { nome: string; pos: string; idade: number };
  /** Valor do negócio agora (acordo, pedido ou última oferta) e o valor de mercado. */
  valor: number; valorMercado: number;
  /** O que o outro lado pede agora (a contraproposta do clube). */
  pedido: number;
  /** Número de parcelas da última proposta (0 = à vista), % de venda futura e duração do contrato. */
  parcelas: number; vendaFutura: number; anos: number | null;
  /** Barra de interesse/humor do outro lado (0–100) e a resposta provável à última proposta. */
  interesse: number; resposta: string;
  /** Concorrência real: clubes da IA com negócio activo pelo mesmo jogador. */
  rivais: string[]; diasJanela: number | null;
  importante: boolean; grande: boolean;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function dadosMotionNeg(w: World, c: number, n: NegUtilizador, dia: number): DadosMotionNeg {
  const st = w.jogadores!, m = w.mercado!, e = w.economia!, mt = e.ia?.mente;
  const j = n.jogador, d = n.vendedor;
  const I = MOTION.interesse;
  const vm = valorMercado(w, j, dia, e.inflacao);
  const valor = n.acordo || n.ultimaClube?.valor || n.pedido || vm;
  // Interesse: o que a negociação real já mostra (tensão), mais a boa vontade entre os clubes e o estado do momento.
  let interesse = 100 - I.peso_tensao * n.tensao;
  if (d >= 0 && mt) {
    interesse += I.peso_relacao * mt.rel(d, c);
    mt.garantir(d + 1);
    interesse += I.peso_urgencia * (mt.urgencia[d] ?? 0) + I.peso_euforia * (mt.euforia[d] ?? 0);
  }
  interesse = Math.round(clamp(interesse, 0, 100));
  // Resposta provável à última proposta (a mesma avaliação que o clube usa).
  let resposta = 'À espera da primeira proposta';
  if (n.fase === 'clube' && n.ultimaClube) {
    const av = avaliarClube(n.pedido, n.ultimaClube, 0);
    const falta = (av.exigido - av.efectivo) / Math.max(1, av.exigido);
    resposta = av.ok ? 'Deve aceitar' : n.tensao + NEG_CLUBE.tensao_base + falta * NEG_CLUBE.tensao_por_falta >= 100 ? 'Pode romper à próxima' : falta > I.falta_dura ? 'Contraproposta dura' : 'Perto do acordo';
  } else if (n.fase === 'jogador') resposta = 'Termos do clube aceites; falta o jogador';
  else if (n.fase === 'registo' || n.fase === 'concluida') resposta = 'Acordo';
  // Rivais reais (negócios da IA pelo mesmo jogador) e dias até a janela fechar.
  const rivais = m.interessados(j).filter((x) => x.comprador !== c).map((x) => w.clubes[x.comprador].nome);
  const diasJanela = m.janelaAberta(c, dia) ? m.fimJanela(c, dia) - dia : null;
  // Importante / grande: valor face ao orçamento ou absoluto; jogador entre os melhores do plantel do utilizador.
  const orc = Math.max(1, e.clubes.orcTransferencias[c]);
  const ovr = st.ovrNat(j);
  const topMeu = m.plantel(c).map((x) => st.ovrNat(x)).sort((a, b) => b - a)[MOTION.importante.top_plantel - 1] ?? 0;
  const imp = MOTION.importante, gr = MOTION.grande;
  const compra = n.tipo === 'transferencia' || n.tipo === 'clausula';
  const importante = rivais.length > 0 || valor >= imp.valor_abs || (compra && valor >= imp.fraccao_orcamento * orc) || ovr >= topMeu;
  const grande = compra && (valor >= gr.valor_abs || valor >= gr.fraccao_orcamento * orc);
  const parc = NEG_CLUBE.parcelas.find((p) => p.id === (n.ultimaClube?.parcelas ?? 'vista'));
  const clube = (x: number) => ({ nome: w.clubes[x].nome, cores: w.clubes[x].cores as [string, string] });
  return {
    id: n.id, tipo: n.tipo, fase: n.fase, ronda: n.ronda,
    meu: clube(c), outro: d >= 0 ? clube(d) : null,
    jogador: { nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)) },
    valor, valorMercado: vm, pedido: n.pedido || valor,
    parcelas: parc?.n ?? 0, vendaFutura: n.ultimaClube?.vendaFutura ?? 0, anos: n.ultimaJogador?.anos ?? null,
    interesse, resposta, rivais, diasJanela, importante, grande,
  };
}
