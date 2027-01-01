// Treinadores (um por clube nesta fase; o mercado de treinadores chega no Prompt 3).
import type { AtributoTreinador } from '../config/treinadores.ts';
import type { Instrucoes } from '../config/tacticas.ts';

/** Contas de uma passagem (31/12/2026, src/coaches/registo.ts). `r`: jogos, vitórias, empates, derrotas, golos marcados e
 *  sofridos, 1.º e último dia com jogo; ausente = ainda não dirigiu nenhum jogo contado. */
export interface ContasTreinador { r?: number[] }
/** Passagem por um clube; `tit`: títulos ganhos no jogo (competição, época, calendário), escritos no fecho da época. */
export interface EtapaClube extends ContasTreinador { clube: number; desde: number; ate?: number; saida?: string; tit?: [string, number, string][] }
/** Passagem por uma selecção (código FIFA); sem `desde` = já lá estava no arranque do mundo e a data não se conhece. */
export interface EtapaSelecao extends ContasTreinador { selecao: string; desde?: number; ate?: number; tit?: [string, number][] }

export interface Treinador {
  id: string;
  nome: string;
  pais: string;
  clube: number;
  perfil: string;
  /** Os 7 atributos que o motor lê (1–20), tirados dos 22 da ficha (World.fichas; src/staff/ligacao.ts). */
  atributos: Record<AtributoTreinador, number>;
  /** Autoridade (1–20) no balneário; sem ela (gravações antigas), a gestão de pessoas. */
  autoridade?: number;
  /** Formação preferida e alternativas (por ordem). */
  formacoes: string[];
  instrucoes: Instrucoes;
  /** Papéis preferidos por lugar da formação preferida (substituem os da formação). */
  papeis: Record<number, string>;
  origem: 'gerado' | 'real' | 'manual';
  /** Campos com dados reais na importação (editor: os outros ficam "a confirmar" num treinador real). */
  confirmados?: string[];
  /** Conhecimento táctico por fase (1–20), quando guardado; senão deriva-se de `atributos.tactica` (src/coaches/ct.ts). */
  ct?: Partial<Record<import('../engine/match2d/tipos.ts').Fase, number>>;
  // ---- Mercado de treinadores (Prompt 3, Bloco C) ----
  idade?: number;
  /** Reputação 1–100 (evolui com os resultados). */
  reputacao?: number;
  /** Contrato: salário anual (€), fim (dia), cláusula de rescisão (€). */
  salario?: number;
  contratoFim?: number;
  /** Contrato real (importação do FM27, DECISIONS 263): substitui o salário e o fim gerados na preparação do contrato. */
  contratoReal?: { salario?: number; fim?: number };
  clausula?: number;
  /** Últimas épocas: quanto ficou acima (ou abaixo) do esperado; dia em que pediu para sair; até quando o utilizador o pode
   *  trocar sem indemnização (01/01/2027, src/coaches/assedio.ts). */
  epocas?: number[];
  querSair?: number;
  provisorioAte?: number;
  /** Pedidos do contrato: orçamento de transferências (fracção da receita), reforços (nº), autonomia (0–1). */
  pedidos?: { orcamento: number; reforcos: number; autonomia: number };
  /** Moral do treinador (0–100) e se já entrou em conflito público. */
  moral?: number;
  conflito?: boolean;
  /** Livre, empregado ou reformado; clubes por onde passou. */
  estado?: 'livre' | 'empregado' | 'reformado';
  carreira?: EtapaClube[];
  /** Passagens por selecções (à parte: `carreira` são só clubes). */
  selecoes?: EtapaSelecao[];
  /** Seleccionador desta selecção (código FIFA), com clube = -1 (mundo das selecções, 15/12/2026). */
  selecao?: string;
  /** Versão da calibração do nível dos seleccionadores reais (NIVEL_REAL_TREINADOR.versao, 26/12/2026). */
  nivelReal?: number;
  /** Ex-jogador (id do jogador que se reformou e passou a treinador: a mesma pessoa; DECISIONS 278). */
  exJogador?: string;
  /** Promovido do staff deste clube a treinador principal (conhece o plantel: src/equipa/entrosamento.ts). */
  daCasa?: number;
}
