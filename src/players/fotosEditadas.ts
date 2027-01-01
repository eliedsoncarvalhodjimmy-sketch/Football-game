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
  /** Treinadores livres acrescentados à mão (16/12/2026): entram no mercado de treinadores livres (só no modo fm27). */
  treinadoresLivres?: Record<string, TreinadorLivreEdicao>;
}
/** Atributos na escala 1–20 do FM (nomes de config/fm27.ts STAFF_FM.colunasSave, em português), CA e PA. */
export interface TreinadorLivreEdicao { nome: string; nascimento: string; nacionalidade: string; atributos: Record<string, number>; ca?: number; pa?: number; foto?: string }

/** Nome normalizado: sem acentos, minúsculas, só letras, números e espaços simples. */
export const chaveNome = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

let jog = new Map<string, string>();
/** Fotos cujo dono (id) já não existe no mundo (DECISIONS 276): ficam aqui, fora de qualquer ligação ou sorteio. */
let quarentena = new Map<string, string>();
/** Id de uma pessoa real do FM27 (fm<uid>). Os ids gerados pelo motor nunca têm esta forma. */
export const idReal = (id: string) => /^fm\d+$/.test(id);
let porNome = new Map<string, string>();
let escaloes = new Map<string, string>();
/** Altura e peso vindos do edicoes.json (jogadores novos e jogadores editados), por id fm<uid>. */
let fisico = new Map<string, { altura?: number; peso?: number }>();
let tLivres: [string, TreinadorLivreEdicao][] = [];
/** Treinadores livres das edições (id → dados), pela ordem do ficheiro. */
export const treinadoresLivresEdicoes = (): readonly [string, TreinadorLivreEdicao][] => tLivres;

export function definirFotosEditadas(ind: IndiceEdicoes | null | undefined) {
  jog = new Map(); porNome = new Map(); escaloes = new Map(); quarentena = new Map(); fisico = new Map(); tLivres = [];
  if (!ind) return;
  tLivres = Object.entries(ind.treinadoresLivres ?? {});
  for (const t of Object.values(ind.treinadoresLivres ?? {})) if (t.foto && t.nome) porNome.set(chaveNome(t.nome), `/${t.foto}`);
  const ligar = (uid: string, foto: string) => { const id = `fm${uid}`; if (idReal(id)) jog.set(id, `/${foto}`); else quarentena.set(id, `/${foto}`); };
  const corpo = (uid: string, e: Record<string, unknown>) => {
    const a = Number(e.altura_cm), p = Number(e.peso_kg);
    if (a > 0 || p > 0) fisico.set(`fm${uid}`, { ...(a > 0 ? { altura: a } : {}), ...(p > 0 ? { peso: p } : {}) });
  };
  for (const [uid, e] of Object.entries(ind.jogador ?? {})) { if (e.foto) ligar(uid, e.foto); corpo(uid, e); }
  for (const [uid, n] of Object.entries(ind.novos ?? {})) { if (n.foto) ligar(uid, n.foto); if (n.escalao) escaloes.set(`fm${uid}`, n.escalao); corpo(uid, n); }
  for (const e of Object.values(ind.staffPorNome ?? {})) if (e.foto && e.nome) porNome.set(chaveNome(e.nome), `/${e.foto}`);
  // As fotos por fm_uid ganham às por nome (o nome final, depois de uma mudança de nome).
  for (const e of Object.values(ind.staff ?? {})) { const n = e.nome ?? e.nome_original; if (e.foto && n) porNome.set(chaveNome(n), `/${e.foto}`); }
}

import { rostoParecido } from './rostosTreinadores.ts';
import { fotosGaleria } from '../editor/runtime.ts';
/** Foto de um jogador: só a ligada ao seu id exacto (nunca herdada, sorteada nem copiada; DECISIONS 276). */
export const fotoJogador = (id: string): string | null => fotosGaleria.get(id) ?? jog.get(id) ?? null;
/** Foto de um treinador ou staff carregada no editor: só a ligada ao id exacto dessa pessoa (DECISIONS 276/277). */
export const fotoPessoa = (alvo: 'treinador' | 'staff', id: string | undefined, exJogador?: string): string | null =>
  (id ? fotosGaleria.get(`${alvo}:${id}`) ?? null : null) ?? (exJogador ? fotoJogador(exJogador) : null);
/** Foto de um treinador/staff pelo nome (staff_por_nome): só para pessoas reais do FM27 (`origem === 'real'`), nunca para um
 *  gerado ou manual com o mesmo nome ou parecido (DECISIONS 276). Sem foto, um treinador conhecido leva o rosto parecido
 *  escolhido para ele (01/01/2027). */
export const fotoPorNome = (nome: string | null | undefined, origem: string | undefined): string | null =>
  (nome && origem === 'real' ? porNome.get(chaveNome(nome)) ?? rostoParecido(chaveNome(nome)) : null);
/** Põe em quarentena as fotos de jogadores cujo id já não existe no mundo. Devolve esses ids. */
export function quarentenaFotos(existe: (id: string) => boolean): string[] {
  const fora: string[] = [];
  for (const [id, f] of jog) if (!existe(id)) { jog.delete(id); quarentena.set(id, f); fora.push(id); }
  return fora;
}
export const fotosEmQuarentena = (): ReadonlyMap<string, string> => quarentena;
/** Todos os caminhos de fotos da camada de edições (para confirmar que nenhum entra num pool de rostos). */
export const caminhosFotosEditadas = (): Set<string> =>
  new Set([...jog.values(), ...porNome.values(), ...quarentena.values(), ...fotosGaleria.values()]);
/** Altura e peso do edicoes.json (só os campos que lá vêm), ou null. */
export const fisicoEdicoes = (id: string): { altura?: number; peso?: number } | null => fisico.get(id) ?? null;
/** Escalão de entrada de um jogador novo do editor ('sub18', 'sub21') ou null. */
export const escalaoEditado = (id: string): string | null => escaloes.get(id) ?? null;
