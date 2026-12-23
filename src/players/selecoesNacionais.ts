// Selecções nacionais (DECISIONS 282): convocatória, seleccionador e staff de cada selecção.
// Calculadas a pedido a partir do mundo (não ficam no estado, não mudam a simulação nem os saves).
// Os jogadores são referências (índice, id e fm_uid quando o id é fm<uid>): nada se copia dos registos dos clubes.
// Seleccionadores reais e treinadores livres: só no modo fm27, a partir de packs-fm27/_fm27/ (privado; DECISIONS 280).
import { SELECOES_NACIONAIS, CONVOCATORIA as C, FONTE_CONVOCATORIA, type DefSelecao } from '../config/selecoesNacionais.ts';
import { IDX_POS } from '../config/papeis.ts';
import type { World } from '../engine/world.ts';

const A_CONFIRMAR = 'a confirmar';

/** Seleccionador de data/fm27/selecoes_fm27.json (só os campos que o jogo mostra). */
export interface SeleccionadorFm27 {
  nacao: string;
  nome: string | null;
  fm_uid: number | null;
  idade: number | null;
  nacionalidade: string | null;
  CA: number | null;
  PA: number | null;
  /** CA estimado (pacote privado, 21/12/2026) para os seleccionadores sem dados do save. */
  CA_estimado?: number | null;
  coincide_com_save: string;
  fonte: string;
}
/** Treinador livre da lista própria (DECISIONS 280). */
export interface TreinadorLivreFm27 { fm_uid: number; nome: string; idade: number | null; nacionalidade: string | null; CA: number | null; PA: number | null; nota_treinador: number | null }
export interface DadosSelecoesFm27 { seleccionadores: SeleccionadorFm27[]; treinadoresLivres: TreinadorLivreFm27[] }

let registo: DadosSelecoesFm27 | null = null;
/** Chamado ao construir o mundo; o modo gerado limpa o que um mundo anterior tenha deixado. */
export function definirSelecoesFm27(d: DadosSelecoesFm27 | null | undefined) { registo = d ?? null; }

/** Seleccionadores reais do pacote fm27 (vazio no modo gerado). */
export function seleccionadoresFm27(): SeleccionadorFm27[] { return registo?.seleccionadores ?? []; }

/** Lê o selecoes.json do pacote (formato de data/fm27/selecoes_fm27.json). */
export function lerSeleccionadoresFm27(txt: string): SeleccionadorFm27[] {
  const d = JSON.parse(txt) as { selecoes: Record<string, unknown>[] };
  return d.selecoes.map((s) => {
    const p = s.seleccionador && typeof s.seleccionador === 'object' ? s.seleccionador as Record<string, unknown> : null;
    const num = (v: unknown) => (typeof v === 'number' ? v : null);
    return {
      nacao: String(s.nacao),
      nome: (p?.nome as string) ?? (s.seleccionador_nome as string) ?? null,
      fm_uid: num(p?.fm_uid), idade: num(p?.idade), nacionalidade: (p?.nacionalidade as string) ?? null, CA: num(p?.CA), PA: num(p?.PA), CA_estimado: num(p?.CA_estimado),
      coincide_com_save: String(s.coincide_com_save ?? A_CONFIRMAR), fonte: String(s.fonte ?? ''),
    };
  });
}
/** Lê os treinadores do livres.json do pacote. */
export function lerTreinadoresLivresFm27(txt: string): TreinadorLivreFm27[] {
  const d = JSON.parse(txt) as { treinadores?: Record<string, unknown>[] };
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return (d.treinadores ?? []).map((t) => ({ fm_uid: Number(t.fm_uid), nome: String(t.nome), idade: num(t.idade), nacionalidade: (t.nacionalidade as string) ?? null, CA: num(t.CA), PA: num(t.PA), nota_treinador: num(t.nota_treinador) }));
}

export interface Convocado { j: number; id: string; fm_uid: number | null }
export interface SelecaoNacional extends DefSelecao {
  convocados: Convocado[];
  /** Menos convocados do que o tamanho da convocatória (o país tem poucos jogadores com clube no mundo). */
  incompleta: boolean;
  fonteConvocatoria: string;
  /** null = vaga assinalada. */
  seleccionador: { nome: string; fm_uid: number | null; idade: number | null; CA: number | null; PA: number | null; origem: string } | null;
  adjuntos: string;
  staff: string;
}

const uidDe = (id: string) => (/^fm\d+$/.test(id) ? Number(id.slice(2)) : null);

/** Convocatória: os 3 melhores GR e os 23 melhores de campo do país, com clube e idade mínima (OVR natural; empate pelo índice). */
function convocatoria(w: World, porPais: Map<string, number[]>, codigo: string): number[] {
  const st = w.jogadores!, a = porPais.get(codigo) ?? [];
  const gr = a.filter((j) => st.posNat[j] === IDX_POS.GR).slice(0, C.guarda_redes);
  const campo = a.filter((j) => st.posNat[j] !== IDX_POS.GR).slice(0, C.tamanho - gr.length);
  return [...gr, ...campo];
}

/** Todas as selecções (Mundial 2026 primeiro, depois as outras principais). Cada jogador está, no máximo, numa. */
export function construirSelecoes(w: World, dia: number): SelecaoNacional[] {
  const st = w.jogadores!;
  const porPais = new Map<string, number[]>();
  for (let j = 0; j < st.n; j++) {
    if (st.clube[j] < 0 || st.idade(j, dia) < C.idade_minima) continue;
    const p = st.paises[st.pais[j]];
    let a = porPais.get(p);
    if (!a) porPais.set(p, (a = []));
    a.push(j);
  }
  for (const a of porPais.values()) a.sort((x, y) => st.ovrNat(y) - st.ovrNat(x) || x - y);
  const sel = new Map((registo?.seleccionadores ?? []).map((s) => [s.nacao, s]));
  return SELECOES_NACIONAIS.map((d) => {
    const conv = convocatoria(w, porPais, d.codigo).map((j) => ({ j, id: st.ids[j], fm_uid: uidDe(st.ids[j]) }));
    const s = sel.get(d.nome);
    return {
      ...d,
      convocados: conv,
      incompleta: conv.length < C.tamanho,
      fonteConvocatoria: FONTE_CONVOCATORIA,
      seleccionador: s?.nome ? { nome: s.nome, fm_uid: s.fm_uid, idade: s.idade, CA: s.CA, PA: s.PA, origem: s.coincide_com_save } : null,
      adjuntos: A_CONFIRMAR,
      staff: A_CONFIRMAR,
    };
  });
}

/** Treinadores disponíveis para as selecções: os livres da lista própria (fm27), sem os seleccionadores já nomeados. */
export function treinadoresDisponiveis(): TreinadorLivreFm27[] {
  if (!registo) return [];
  const ocupados = new Set(registo.seleccionadores.map((s) => s.fm_uid).filter((u): u is number => u !== null));
  return registo.treinadoresLivres.filter((t) => !ocupados.has(t.fm_uid));
}
