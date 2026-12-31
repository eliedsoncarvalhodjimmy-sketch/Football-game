// Filosofia de jogo do clube (19/12/2026, pedido do utilizador): cada clube tem um dos estilos tácticos; as contratações de
// treinadores (principal, assistente, Sub-21 e Sub-18) seguem-na, mas o clube e o treinador podem mudar de estilo.

/** Estilos próximos entre si (partilham a ideia de jogo): um treinador de um estilo próximo encaixa razoavelmente. */
export const FAMILIAS_ESTILO: string[][] = [
  ['tiki_taka', 'futebol_total'],
  ['gegenpressen', 'futebol_total'],
  ['gegenpressen', 'contra_ataque'],
  ['pelas_alas', 'jogo_direto'],
  ['pelas_alas', 'futebol_total'],
  ['contra_ataque', 'bloco_medio_baixo'],
  ['bloco_medio_baixo', 'catenaccio'],
];

export const FILOSOFIA_JOGO = {
  /** Compatibilidade treinador–clube = afinidade do estilo × (peso do perfil no arquétipo)^peso_arquetipo. */
  afinidade: { mesmo: 1.7, proximo: 1.15, distante: 0.7 },
  peso_arquetipo: 0.35,
  /** O clube (IA) adopta o estilo do treinador principal: ao fim de `anos` com ele, confiança ≥ `confianca`, com `prob` por ano;
   *  com dono novo, com `prob_dono_novo`. */
  clube_adopta: { anos: 2, confianca: 65, prob: 0.5, prob_dono_novo: 0.5 },
  /** O treinador principal adapta-se ao estilo do clube: por ano no clube, probabilidade = adaptabilidade × isto (máx. 0,4). */
  treinador_adapta: { por_adaptabilidade: 0.02, maximo: 0.4 },
  /** Staff técnico (assistente, Sub-21, Sub-18): bónus em níveis na escolha de quem tem o estilo do clube; ao gerar um
   *  treinador para o clube, fica com o estilo dele com esta probabilidade. */
  staff_bonus_niveis: 3,
  staff_mesmo_estilo: 0.75,
};

/** Cargos do staff com estilo/filosofia (25/12/2026: também o chefe de desenvolvimento juvenil, que define a da formação). */
export const CARGOS_COM_ESTILO = ['treinador_assistente', 'treinador_sub21', 'treinador_sub18', 'chefe_juvenil'];

/** Proximidade entre dois estilos: o mesmo, da mesma família ou distantes. */
export type Encaixe = 'mesmo' | 'proximo' | 'distante';
export function encaixeEstilo(a: string | undefined, b: string | undefined): Encaixe {
  if (a && a === b) return 'mesmo';
  return a && b && FAMILIAS_ESTILO.some((f) => f.includes(a) && f.includes(b)) ? 'proximo' : 'distante';
}

export function afinidadeEstilo(clube: string | undefined, perfil: string): number {
  return clube ? FILOSOFIA_JOGO.afinidade[encaixeEstilo(clube, perfil)] : 1;
}

/** Obrigar o staff a seguir a filosofia do clube (31/12/2026, pedido do utilizador): do treinador principal ao chefe de
 *  desenvolvimento juvenil, cada um responde pela personalidade e pela distância entre as ideias dele e as do clube. */
export const IMPOR_FILOSOFIA = {
  /** Abertura (−2…2) = base + encaixe + adaptabilidade, profissionalismo e lealdade (por ponto acima de 10) + idade (por ano acima
   *  de 45) + anos de casa (até 5) + insistência (por ordem anterior recusada: cansa). O treinador principal junta a relação
   *  com o presidente (capital 0–100) e a autoridade dele. */
  base: -0.1,
  encaixe: { mesmo: 9, proximo: 0.7, distante: -0.35 },
  por_adaptabilidade: 0.09, por_profissionalismo: 0.04, por_lealdade: 0.03, por_temperamento: 0.03,
  por_idade: -0.015, idade_base: 45, por_ano_casa: 0.05, anos_casa_max: 5, insistencia: -0.35,
  capital: 0.7, autoridade: -0.05, conflito: -0.6,
  /** P(aceita) = σ(2a − 0,5); P(recusa) = σ(−2a − 0,5); o resto aceita em parte. */
  inclinacao: 2, corte: 0.5,
  /** Semanas para mudar de ideias: por distância, ± por ponto de adaptabilidade; em parte demora mais. */
  semanas: { proximo: 6, distante: 14, por_adaptabilidade: 0.6, minimo: 3, em_parte: 1.35 },
  /** Moral do treinador (0–100) que se perde, e capital, autoridade e conflito da relação com ele. */
  moral: { aceita: 3, parcial: 6, recusa: 12 },
  relacao: { capital: { aceita: 4, parcial: 7, recusa: 10 }, autoridade: { aceita: 6, parcial: 3, recusa: 0 }, conflito: { aceita: 2, parcial: 6, recusa: 14 } },
  /** Dias até se poder voltar a dar a ordem. */
  intervalo_dias: 60,
  /** Rótulos da disponibilidade antes da ordem, pela abertura. */
  rotulos: [[0.45, 'Disponível', 'bom'], [-0.1, 'Hesitante', 'aviso'], [-99, 'Resistente', 'mau']] as [number, string, string][],
};
