// Atractividade de um clube para o jogador (Prompt 18, Bloco 3; DECISIONS 285): peso continental (Champions > Liga Europa
// > Conference, ou o equivalente noutras confederações), preferência de região e montra para os jovens. Só números; a
// lógica está em src/mercado/atractividade.ts e entra na decisão do jogador (src/mercado/decisaoJogador.ts).
import CONT from './premios_continentais.json';

/** Prompt 20, Bloco 4.6: o peso de cada competição vem de premios_continentais.json (UCL 1 · UEL 0,55 · UECL 0,35 ·
 *  Libertadores 0,45 · ACL Elite 0,3); os play-offs de acesso valem esta fracção do da competição. */
const PO = 0.8;
const PESO = CONT.peso_competicao as Record<string, number>;

export const ATRACTIVIDADE = {
  /** Peso de cada competição continental em que o clube está apurado (1 = Champions). */
  competicao: { ...PESO, UCL_PO: PO * PESO.UCL, UEL_PO: PO * PESO.UEL, UECL_PO: PO * PESO.UECL } as Record<string, number>,
  /** Sem apuramento conhecido: a vaga provável pela posição de reputação na liga vale x do peso da competição. */
  provavel: 0.6,
  /** Peso da parcela "europa" na decisão (× prestígio da decisão do jogador). */
  peso_europa: 0.5,
  /** Factor por idade (até à idade x, factor y): os jovens pesam mais a Europa, os veteranos menos. */
  europa_idade: [[21, 1.3], [25, 1.1], [29, 1], [31, 0.6], [99, 0.3]] as [number, number][],
  /** E sobe com a ambição: × (1 + x × (ambição − 10)). */
  europa_ambicao: 0.05,
  /** Região: ir de fora da Europa para a Europa (até à idade x, parcela y). */
  ir_europa: [[21, 1.1], [25, 0.8], [29, 0.4], [31, 0.15], [99, 0]] as [number, number][],
  /** Sair da Europa: muito negativo até aos 29 anos (um relevante só sai por dinheiro excepcional); fraco depois dos 31. */
  sair_europa: [[25, -3.0], [29, -2.8], [31, -0.8], [33, -0.25], [99, 0]] as [number, number][],
  /** Mudar entre regiões fora da Europa até à idade x: parcela y (o caminho natural é a Europa). */
  entre_fora_idade: 27,
  entre_fora: -0.4,
  /** Estrelas (OVR ≥ x, ≤ 31 anos) a sair da Europa: penalização extra. */
  estrela_ovr: 82,
  /** Relatório e testes: jogador relevante (titular de uma 1.ª divisão média) para medir quem sai da Europa; abaixo disto
   *  são jogadores de carreira de ligas menores, que saem por salário para o Brasil, México, EUA ou Japão (realista). */
  relevante_ovr: 65,
  /** Idem para jovens: jovem de potencial (≤ 23 anos) com potencial ≥ x. */
  relevante_pot: 70,
  estrela_extra: -0.6,
  /** A MLS atrai veteranos (estilo de vida) a partir da idade x. */
  mls_veterano_idade: 30,
  mls_veterano: 0.35,
  /** Regresso a casa (região da confederação do país do jogador) a partir da idade x. */
  regresso_idade: 31,
  regresso: 0.4,
  /** Montra: jovens (≤ idade, potencial ≥ OVR + margem) pesam quanto a liga vende a ligas mais fortes (força ≥ + dif) nos
   *  últimos x dias: vendas por clube ÷ ref, até 1; parcela = peso × (montra do destino − montra de agora). */
  montra_idade: 23,
  montra_margem: 5,
  montra_dias: 730,
  montra_forca_dif: 5,
  montra_ref: 0.4,
  montra_peso: 0.8,
  /** Aliciamento de juniores (academia): a preferência de região conta x pontos de reputação na atracção da família.
   *  Com 10, a Arábia Saudita chegava a 6,8 títulos asiáticos em 10 (regressão de 6 sementes). */
  aliciamento_regiao: 3,
  /** Perder a Europa (queda ≥ x no peso continental entre épocas): descontentamento extra dos melhores do plantel. */
  perda_europa_queda: 0.4,
  perda_europa_top: 5,
  /** 18 → 30 com a lista de inscrição (DECISIONS 289): com 18 o efeito ficava abaixo do ruído da simulação. */
  perda_europa_descontentamento: 35,
};

/** Metas dos fluxos (Prompt 18, PARAGEM D, fixadas com o utilizador; DECISIONS 285). Medidas em 5 épocas, semente 2026. */
export const METAS_FLUXOS = {
  /** Jovens (≤ 23) que saem da América do Sul para outra região: fracção mínima para a Europa (aprovado 60%; descido com o utilizador). */
  sul_jovens_europa: 0.55,
  /** Jovens de potencial (≤ 23, pot ≥ relevante_pot) de fora da Europa que mudam de região: fracção mínima para a Europa. */
  potencial_europa: 0.55,
  /** Transferências intercontinentais: fracção mínima com destino europeu. */
  intercontinental_europa: 0.35,
  /** Saídas relevantes (OVR ≥ relevante_ovr) da Europa com ≥ 28 anos: fracção mínima. No fm27 o Brasil e a MLS compram na
   *  Europa jogadores de 22–27 anos por 3 a 30× o salário (aceite como realista na Paragem D). */
  saida_veteranos: { gerado: 0.5, fm27: 0.3 } as Record<string, number>,
  /** Estrelas (OVR ≥ 84, ≤ 29 anos) que saem da Europa: máximo. */
  estrelas_max: 1,
  /** Pedidos de saída dos 5 melhores em Outubro: quem perdeu a Europa pede pelo menos x vezes mais do que quem manteve a
   *  Champions (aprovado 1,5×; descido com o utilizador). */
  perda_vs_manteve: 1.4,
};

/** Estatuto de um clube para jogadores e treinadores (02/01/2027, pedido do utilizador): a reputação menos `por_ponto` por cada ponto
 *  de força desportiva da liga abaixo de `liga` (a mais fraca das cinco principais), até `maximo`. Decide se uma mudança é subir ou descer. */
export const ESTATUTO = { liga: 76, por_ponto: 1.3, maximo: 15 };
