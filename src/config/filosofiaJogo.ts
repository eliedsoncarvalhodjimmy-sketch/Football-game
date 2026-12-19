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

/** Cargos do staff técnico que têm estilo. */
export const CARGOS_COM_ESTILO = ['treinador_assistente', 'treinador_sub21', 'treinador_sub18'];

export function afinidadeEstilo(clube: string | undefined, perfil: string): number {
  const A = FILOSOFIA_JOGO.afinidade;
  if (!clube || clube === perfil) return clube ? A.mesmo : 1;
  return FAMILIAS_ESTILO.some((f) => f.includes(clube) && f.includes(perfil)) ? A.proximo : A.distante;
}
