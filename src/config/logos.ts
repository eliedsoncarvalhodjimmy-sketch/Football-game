// Prompt 14: logos dos clubes e das competições (pasta local logos/, fora do repositório; só no modo fm27).
// A pasta lê-se sempre por logos_mapa.csv (tipo, id, nome, ficheiro, estado): trocar o pacote não mexe no código.
export const LOGOS = {
  /** Pasta servida (relativa à base do sítio) e mapa. */
  pasta: 'logos',
  mapa: 'logos_mapa.csv',
  /** Tamanhos de apresentação (px): listas 24–48, ficha do clube até 128. */
  tamanho_lista: [24, 48] as [number, number],
  tamanho_ficha: 128,
  /** Abaixo disto o escudo genérico não leva iniciais (ficam ilegíveis). */
  iniciais_min_px: 16,
};

/** Escudo genérico: iniciais das palavras do nome, sem as palavras de forma jurídica ou de ligação. */
export const INICIAIS = {
  maximo: 3,
  ignorar: ['fc', 'cf', 'sc', 'ac', 'afc', 'cd', 'ud', 'sd', 'cs', 'ca', 'club', 'clube', 'sport', 'de', 'da', 'do', 'dos', 'das', 'del', 'la', 'le', 'les', 'el', 'the', 'of', 'y', 'e', 'and', '1.', 'fk', 'sk', 'nk', 'bk', 'if', 'ik', 'sv', 'vfb', 'vfl', 'tsg', 'ssc', 'us', 'as', 'rc', 'rcd'],
};
