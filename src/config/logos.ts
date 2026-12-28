// Prompt 14: logos dos clubes e das competições (pasta local logos/, fora do repositório; só no modo fm27).
// A pasta lê-se sempre por logos_mapa.csv (tipo, id, nome, ficheiro, estado): trocar o pacote não mexe no código.
export const LOGOS = {
  /** Pasta servida (relativa à base do sítio) e mapa. */
  pasta: 'logos',
  mapa: 'logos_mapa.csv',
  /** Competições cujo logo se procura em competicoes/<id>.webp mesmo sem linha no mapa (um mapa importado antigo não as tem). */
  por_convencao: ['UCL', 'UEL', 'UECL', 'CLI'],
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

/**
 * Prompt 15: escudos genéricos (clubes sem logo oficial; no modo gerado, todos). Seis modelos originais
 * (src/data/escudosModelos.ts) pintados com a cor principal e a secundária do clube e as iniciais.
 *  - modelo: md5(id das folhas, ou id do clube) mod `modelos` (o mesmo do mapa de referência genericos_mapa.csv);
 *  - cores sem informação ("(confirmar)" ou vazias): `padrao`;
 *  - texto a branco ou preto pelo contraste com a cor onde assenta (`texto_claro` / `texto_escuro`).
 */
export const ESCUDOS = {
  modelos: 6,
  padrao: ['#1F3A6B', '#FFFFFF'] as [string, string],
  /** Só uma cor conhecida e clara (branco, amarelo, celeste…): a segunda é este azul-escuro. */
  segunda_sobre_clara: '#14285A',
  /** Luminância relativa acima da qual uma cor conta como clara para a regra acima. */
  clara_acima: 0.4,
  texto_claro: '#FFFFFF',
  texto_escuro: '#111111', /** Contraste mínimo do texto sobre a cor do clube. */ contraste_min: 3,
  /** Proporção do desenho (viewBox 100 × 120). */
  altura_por_largura: 1.2,
};

/** Cores em texto (folhas, editor) → hex. As do mapa de referência dos escudos genéricos (genericos_mapa.csv) mandam. */
export const CORES_TEXTO: Record<string, string> = {
  branco: '#FFFFFF', vermelho: '#D01C1F', azul: '#1F4FB5', preto: '#111111', amarelo: '#F5D312', verde: '#1E8A3E', 'grená': '#7B1630',
  laranja: '#F07C16', 'azul-marinho': '#14285A', 'azul escuro': '#14285A', 'azul-escuro': '#14285A', roxo: '#5B2A86', dourado: '#D4A81C',
  ouro: '#D4A81C', 'azul-celeste': '#6CB4EE', 'azul-céu': '#6CB4EE', celeste: '#6CB4EE', 'lilás': '#B58BD6', rosa: '#E88AB5',
  cromado: '#C5CAD1',
  // Sem referência no mapa (mantêm os valores de antes).
  'azul-claro': '#7FB2E5', 'âmbar': '#FFB000', violeta: '#6A3AA0', cinzento: '#8A8D8F', marrom: '#6B3E1E', castanho: '#6B3E1E',
  'verde-claro': '#7AC143',
};
