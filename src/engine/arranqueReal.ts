// Arranque realista da 1.ª época (config/arranqueReal.ts). Objecto simples (sem classe) para o estado gravado clonar.
import { ARRANQUE_REAL as A } from '../config/arranqueReal.ts';
import { PERFIS } from '../config/treinadores.ts';
import type { World } from './world.ts';
import type { Treinador } from '../coaches/store.ts';
import type { NivelConhecido } from '../coaches/ovr.ts';

/** Uma passagem real por um clube ou uma selecção. `ate` null: era a equipa actual quando o jogo começa. Números ou golos null: a fonte não os dá. */
export interface EtapaReal { equipa: string; selecao?: true; desde: number; ate: number | null; j: number | null; v: number | null; e: number | null; d: number | null; gm: number | null; gs: number | null; titulos?: [comp: string, anos: number[]][] }

export interface DadosArranque {
  data: string;
  epoca: number;
  ligas: Record<string, { clube: string; pts: number; j: number }[]>;
  treinadores: { clube: string; treinador: string; perfil: string; formacao: string }[];
  marcadores: { nome: string; clube: string; golos: number; j: number }[];
  /** Estilo e esquema por treinador real (pelo nome completo): clubes, livres e seleccionadores (19/12/2026). */
  estilos?: { treinador: string; perfil: string; formacao: string }[];
  /** Desde quando cada treinador real está no clube actual (nome normalizado → AAAA-MM-DD; 25/12/2026). */
  desde?: Record<string, string>;
  /** Nível (CA) e, nos grandes nomes, reputação dos treinadores reais de clube (nome normalizado; 26/12/2026). */
  niveis?: Record<string, NivelConhecido>;
  /** Carreira real antes do jogo, pelo nome normalizado (carreiras_treinadores.json; 31/12/2026). */
  carreiras?: Record<string, EtapaReal[]>;
  /** Escrito pela calibração: momento por clube e multiplicador por goleador ("nome|clube"). */
  calibracao?: { clubes: Record<string, number>; marcadores: Record<string, number> };
}

export interface ArranqueReal {
  epoca: number;
  diaRef: number;
  diaFim: number;
  /** Momento por índice de clube (só os listados). */
  momento: Map<number, number>;
  /** Multiplicador do peso de marcador por índice de jogador. */
  marcador: Map<number, number>;
  /** Momento mínimo dos gigantes na 1.ª época (falta nas gravações anteriores a 29/12/2026). */
  piso?: Map<number, number>;
}

const dia = (s: string) => Math.round(new Date(`${s}T00:00:00Z`).getTime() / 86400000);
export const normNome = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Liga os nomes do ficheiro aos clubes, treinadores e jogadores do mundo; ajusta o estilo e o esquema dos treinadores listados. */
export function iniciarArranqueReal(w: World, d: DadosArranque): ArranqueReal {
  const porNome = new Map<string, number>();
  w.clubes.forEach((c, i) => { if (w.liga[i] >= 0) porNome.set(normNome(c.nome), i); });
  const momento = new Map<number, number>(), marcador = new Map<number, number>();
  const cal = d.calibracao;
  for (const linhas of Object.values(d.ligas)) for (const l of linhas) {
    const c = porNome.get(normNome(l.clube));
    if (c !== undefined) momento.set(c, Math.max(-A.limite, Math.min(A.limite, cal?.clubes[l.clube] ?? 0)));
  }
  for (const tr of w.motor?.treinadores ?? []) if (tr) aplicarEstiloReal(tr);
  for (const t of d.treinadores) {
    const c = porNome.get(normNome(t.clube));
    const tr = c !== undefined ? w.motor?.treinadores[c] : undefined;
    if (!tr || !normNome(tr.nome).includes(normNome(t.treinador))) continue;
    darEstilo(tr, t.perfil, t.formacao);
  }
  const st = w.jogadores;
  if (st) for (const m of d.marcadores) {
    const c = porNome.get(normNome(m.clube));
    if (c === undefined) continue;
    const alvo = normNome(m.nome);
    const j = w.plantel[c].find((x) => normNome(st.nomes[x]).split(/[\s-]+/).includes(alvo) || normNome(st.nomes[x]) === alvo);
    if (j === undefined) continue;
    const k = cal?.marcadores[`${m.nome}|${m.clube}`] ?? 1 + A.marcador_por_golo_jogo * (m.golos / m.j);
    marcador.set(j, Math.max(A.marcador_min, Math.min(A.marcador_max, k)));
  }
  return { epoca: d.epoca, diaRef: dia(d.data || A.data_reserva), diaFim: dia(A.fim), momento, marcador, piso: pisoGigantes(w) };
}

/** Clubes de grande reputação com o melhor plantel da liga (ARRANQUE_REAL.gigantes). */
function pisoGigantes(w: World): Map<number, number> {
  const st = w.jogadores, G = A.gigantes, out = new Map<number, number>();
  if (!st) return out;
  const nivelDe = (c: number) => { const o = w.plantel[c].map((j) => st.ovrNat(j)).sort((a, b) => b - a).slice(0, G.top); return o.reduce((s, x) => s + x, 0) / Math.max(1, o.length); };
  const niveis = w.ligas.map((l) => l.clubes.map(nivelDe)), mundo = Math.max(...niveis.flat());
  w.ligas.forEach((l, k) => {
    const nivel = niveis[k], [max, segundo] = [...nivel].sort((a, b) => b - a), repMax = Math.max(...l.clubes.map((c) => w.reputacao[c]));
    const gigante = l.clubes.map((c, i) => w.reputacao[c] >= G.reputacao && nivel[i] >= max - G.margem);
    const resto = Math.max(0, ...nivel.filter((_, i) => !gigante[i]));
    l.clubes.forEach((c, i) => {
      if (!gigante[i]) return;
      const lider = nivel[i] === max && w.reputacao[c] === repMax, avanco = lider ? max - segundo : nivel[i] - resto;
      const p = G.piso + (lider ? G.extra : G.extra_outros) * Math.max(0, Math.min(1, 1 - avanco / G.vantagem));
      out.set(c, nivel[i] >= mundo - G.margem ? Math.max(p, G.mundial) : p);
    });
  });
  return out;
}

type ComEstilo = Pick<Treinador, 'perfil' | 'formacoes' | 'instrucoes' | 'papeis'>;
function darEstilo(tr: ComEstilo, perfil: string, formacao: string): boolean {
  const p = PERFIS.find((x) => x.id === perfil);
  if (!p) return false;
  tr.perfil = p.id;
  tr.formacoes = [formacao, ...p.formacoes.filter((f) => f !== formacao)];
  tr.instrucoes = { ...p.instrucoes };
  tr.papeis = { ...p.papeis };
  return true;
}

/** Estilos dos treinadores reais (ficheiro privado do arranque, só no fm27); vazio no modo gerado. */
let estilosReais = new Map<string, { perfil: string; formacao: string }>();
export function definirEstilosReais(l: DadosArranque['estilos'] | null | undefined) {
  estilosReais = new Map((l ?? []).map((x) => [normNome(x.treinador), { perfil: x.perfil, formacao: x.formacao }]));
}
/** Início de cada treinador real no clube (fm27); vazio no modo gerado. */
let desdeReais = new Map<string, number>();
export function definirDesdeReais(d: DadosArranque['desde'] | null | undefined) {
  desdeReais = new Map(Object.entries(d ?? {}).map(([n, x]) => [normNome(n), dia(x)]));
}
let niveisReais = new Map<string, NivelConhecido>();
export function definirNiveisReais(d: DadosArranque['niveis'] | null | undefined) {
  niveisReais = new Map(Object.entries(d ?? {}).map(([n, x]) => [normNome(n), x]));
}
let carreirasReais = new Map<string, EtapaReal[]>();
export function definirCarreirasReais(d: DadosArranque['carreiras'] | null | undefined) {
  carreirasReais = new Map(Object.entries(d ?? {}).map(([n, x]) => [normNome(n), x]));
}
export const carreiraReal = (nome: string): EtapaReal[] | undefined => carreirasReais.get(normNome(nome));
export const nivelReal = (nome: string): NivelConhecido | undefined => niveisReais.get(normNome(nome));
export const desdeReal = (nome: string): number | undefined => desdeReais.get(normNome(nome));

/** Dá a um treinador real o estilo da lista (pelo nome completo). Devolve se mudou. */
export function aplicarEstiloReal(tr: ComEstilo & { nome: string }): boolean {
  const e = estilosReais.get(normNome(tr.nome));
  return e ? darEstilo(tr, e.perfil, e.formacao) : false;
}

/** Peso do arranque real num dia (1 até à data do relatório, 0 depois do fim; 0 fora da 1.ª época). */
export function pesoArranque(w: World, dia: number): number {
  const a = w.arranqueReal;
  if (!a || (w.epocaPorGrupo.ago_mai ?? w.epoca) !== a.epoca) return 0;
  return dia <= a.diaRef ? 1 : Math.max(0, 1 - (dia - a.diaRef) / (a.diaFim - a.diaRef));
}
