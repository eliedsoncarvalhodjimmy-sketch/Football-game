// Edições do Editor de base de dados (DECISIONS 273). Uso pessoal: só no modo fm27, a partir de
// packs-fm27/_fm27/edicoes.json (feito por scripts/edicoes-importar.ts); no modo gerado o registo fica vazio.
// Guardadas por fm_uid (jogador, staff), por id_clube_folhas (clube) e por nome normalizado (staff_por_nome).
// Aplicado por agora: fotos dos jogadores (pelo id fm<uid>), fotos e nomes dos treinadores (pelo nome, porque mudam de
// clube e podem ser criados ou escolhidos no jogo).

export type EntradaEdicao = Record<string, unknown> & { foto?: string; nome?: string; nome_original?: string };
export interface IndiceEdicoes {
  versao: 1;
  jogador: Record<string, EntradaEdicao>; staff: Record<string, EntradaEdicao>; clube: Record<string, EntradaEdicao>;
  staffPorNome: Record<string, EntradaEdicao>; importado: string[];
  /** Jogadores novos (DECISIONS 274): linha de players.csv, pacote e escalão de entrada. */
  novos?: Record<string, { pacote: string; escalao: string; linha: Record<string, string | number>; nome: string; foto?: string } & Record<string, unknown>>;
}

/** Nome normalizado: sem acentos, minúsculas, só letras, números e espaços simples. */
export const chaveNome = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

let jog = new Map<string, string>();
let porNome = new Map<string, string>();
let escaloes = new Map<string, string>();

export function definirFotosEditadas(ind: IndiceEdicoes | null | undefined) {
  jog = new Map(); porNome = new Map(); escaloes = new Map();
  if (!ind) return;
  for (const [uid, e] of Object.entries(ind.jogador ?? {})) if (e.foto) jog.set(`fm${uid}`, `/${e.foto}`);
  for (const [uid, n] of Object.entries(ind.novos ?? {})) { if (n.foto) jog.set(`fm${uid}`, `/${n.foto}`); if (n.escalao) escaloes.set(`fm${uid}`, n.escalao); }
  for (const e of Object.values(ind.staffPorNome ?? {})) if (e.foto && e.nome) porNome.set(chaveNome(e.nome), `/${e.foto}`);
  // As fotos por fm_uid ganham às por nome (o nome final, depois de uma mudança de nome).
  for (const e of Object.values(ind.staff ?? {})) { const n = e.nome ?? e.nome_original; if (e.foto && n) porNome.set(chaveNome(n), `/${e.foto}`); }
}

import { fotosGaleria } from '../editor/runtime.ts';
export const fotoJogador = (id: string): string | null => fotosGaleria.get(id) ?? jog.get(id) ?? null;
export const fotoPorNome = (nome: string | null | undefined): string | null => (nome ? porNome.get(chaveNome(nome)) ?? null : null);
/** Escalão de entrada de um jogador novo do editor ('sub18', 'sub21') ou null. */
export const escalaoEditado = (id: string): string | null => escaloes.get(id) ?? null;
