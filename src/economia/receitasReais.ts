// Prompt 20, Bloco 1 (e anexo "nomes das âncoras"): âncoras de receita real, ligação aos clubes do jogo e classes dos
// clubes sem âncora. Puro: o motor (motorEconomico.ts) faz a calibração com a TV e a bilheteira projectadas.
import { RECEITAS_REAIS_CSV } from '../config/receitasReaisDados.ts';
import { RECEITAS_CLUBE as RC } from '../config/receitas.ts';

export interface Ancora {
  clube_id: string; pais: string; liga: string; nomes: string[]; moeda_original: string; ano_fiscal: string;
  receita_recorrente_original: number; cambio_medio_do_ano: number; receita_recorrente_eur: number;
  comercial_eur?: number; matchday_eur?: number; tv_eur?: number; fonte: string; confianca: string;
}

export const COLUNAS_ANCORAS = ['clube_id', 'pais', 'liga', 'nomes_aceites', 'moeda_original', 'ano_fiscal', 'receita_recorrente_original', 'cambio_medio_do_ano', 'receita_recorrente_eur', 'comercial_eur', 'matchday_eur', 'tv_eur', 'fonte', 'confianca'];

export function lerAncoras(csv = RECEITAS_REAIS_CSV): Ancora[] {
  const linhas = csv.trim().split(/\r?\n/);
  const cab = linhas[0].split(',');
  const num = (x?: string) => (x === undefined || x === '' ? undefined : Number(x));
  return linhas.slice(1).filter((l) => l.trim()).map((l) => {
    const v = l.split(',');
    const g = (k: string) => v[cab.indexOf(k)];
    return {
      clube_id: g('clube_id'), pais: g('pais'), liga: g('liga'), nomes: (g('nomes_aceites') ?? '').split('|').filter(Boolean),
      moeda_original: g('moeda_original'), ano_fiscal: g('ano_fiscal'), receita_recorrente_original: Number(g('receita_recorrente_original')),
      cambio_medio_do_ano: Number(g('cambio_medio_do_ano')), receita_recorrente_eur: Number(g('receita_recorrente_eur')),
      comercial_eur: num(g('comercial_eur')), matchday_eur: num(g('matchday_eur')), tv_eur: num(g('tv_eur')), fonte: g('fonte'), confianca: g('confianca'),
    };
  });
}

export function ancorasParaCsv(as: Ancora[]): string {
  const f = (x?: number) => (x === undefined ? '' : String(x));
  return [COLUNAS_ANCORAS.join(','), ...as.map((a) => [a.clube_id, a.pais, a.liga, a.nomes.join('|'), a.moeda_original, a.ano_fiscal, a.receita_recorrente_original, a.cambio_medio_do_ano, a.receita_recorrente_eur, f(a.comercial_eur), f(a.matchday_eur), f(a.tv_eur), a.fonte, a.confianca].join(','))].join('\n') + '\n';
}

// ---------------------------------------------------------------- nomes

/** Prefixos/sufixos sem significado (anexo, regra 1). */
const RUIDO = new Set(['fc', 'cf', 'sc', 'ac', 'sl', 'se', 'cr', 'vfb', 'afc', 'cfc', 'ssc', 'as', 'ss', 'us', 'club', 'clube']);
/** Abreviaturas comuns. */
const ABREV: Record<string, string> = { man: 'manchester', utd: 'united', munchen: 'munchen', munich: 'munchen', munique: 'munchen', atl: 'atletico', st: 'saint' };
/** Equipas B, reservas, sub-x e femininas não recebem âncora. */
const RESERVA = /\b(b|ii|iii|castilla|reservas?|sub ?\d+|u ?\d+|juniores|feminino|feminina|women|ladies|academy)\b/;

export function normalizarNome(nome: string): string {
  const s = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return s.split(' ').map((t) => ABREV[t] ?? t).filter((t) => t && !RUIDO.has(t)).join(' ');
}

export function ehReserva(nome: string): boolean {
  return RESERVA.test(nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' '));
}

// ---------------------------------------------------------------- classes (Bloco 1.4)

export const ORDEM_CLASSES = ['cauda', 'meio', 'topo', 'candidato', 'gigante'] as const;
export type Classe = (typeof ORDEM_CLASSES)[number];

/** Classe de cada clube de uma liga, pela ordem de reputação (reps: reputação dos clubes da liga). */
export function classesDaLiga(reps: number[]): Classe[] {
  const n = reps.length;
  const ordem = reps.map((r, i) => [r, i] as [number, number]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const out: Classe[] = new Array(n);
  ordem.forEach(([r, i], k) => {
    let cl: Classe = k < RC.candidatos ? 'candidato' : k < Math.ceil(n * RC.topo_fraccao) ? 'topo' : k >= n - Math.round(n * RC.cauda_fraccao) ? 'cauda' : 'meio';
    const lider = k === 0 && r >= RC.gigante_reputacao && (n < 2 || r - ordem[1][0] >= RC.gigante_vantagem);
    if (lider || r >= RC.gigante_absoluto) cl = 'gigante';
    out[i] = cl;
  });
  return out;
}

/** Classe cujo multiplicador está mais perto (em logaritmo) de um multiplicador implícito. */
export function classeImplicita(mult: number): Classe {
  let best: Classe = 'meio', d = Infinity;
  for (const c of ORDEM_CLASSES) { const x = Math.abs(Math.log(Math.max(1e-6, mult) / RC.classes[c])); if (x < d) { d = x; best = c; } }
  return best;
}

/** Alvos de receita recorrente (sem âncora) de uma liga: média × multiplicador da classe, normalizado para a média. */
export function alvosPorClasse(media: number, classes: Classe[]): number[] {
  const m = classes.map((c) => RC.classes[c]);
  const s = m.reduce((a, b) => a + b, 0) / Math.max(1, m.length);
  return m.map((x) => Math.max(RC.piso_fraccao_media * media, (media * x) / s));
}

// ---------------------------------------------------------------- ligação das âncoras

export interface ClubeParaLigar { idx: number; nome: string; pais: string; liga: string; reputacao: number; classe: Classe; mediaLiga: number }
export interface Ligacao { ancora: Ancora; clube: number | null; metodo: 'nome' | 'reputacao' | 'nenhum'; motivo: string; aConfirmar: boolean }

/**
 * Liga cada âncora a um clube (anexo ao Prompt 20): 1) pelo nome normalizado, com o país a bater e sem equipas B;
 * 2) as que sobram, por liga, pela ordem da receita real contra a ordem de reputação dos clubes ainda livres da liga,
 * só se a classe implícita da âncora for coerente com a classe do clube. Sem duplicados.
 */
export function ligarAncoras(ancoras: Ancora[], clubes: ClubeParaLigar[]): Ligacao[] {
  const usados = new Set<number>();
  const res = new Map<Ancora, Ligacao>();
  const porNome = new Map<string, ClubeParaLigar[]>();
  for (const c of clubes) {
    if (ehReserva(c.nome)) continue;
    const k = normalizarNome(c.nome);
    porNome.set(k, [...(porNome.get(k) ?? []), c]);
  }
  for (const a of ancoras) {
    const chaves = new Set([a.clube_id, ...a.nomes].map(normalizarNome));
    const cands = [...chaves].flatMap((k) => porNome.get(k) ?? []).filter((c) => c.pais === a.pais && !usados.has(c.idx));
    if (!cands.length) continue;
    // Vários com o mesmo nome no país: o da liga da âncora, depois o de maior reputação.
    cands.sort((x, y) => Number(y.liga === a.liga) - Number(x.liga === a.liga) || y.reputacao - x.reputacao || x.idx - y.idx);
    usados.add(cands[0].idx);
    res.set(a, { ancora: a, clube: cands[0].idx, metodo: 'nome', motivo: `nome "${cands[0].nome}"`, aConfirmar: false });
  }
  const ligas = [...new Set(ancoras.map((a) => a.liga))];
  for (const id of ligas) {
    const resto = ancoras.filter((a) => a.liga === id && !res.has(a)).sort((x, y) => y.receita_recorrente_eur - x.receita_recorrente_eur);
    const livres = clubes.filter((c) => c.liga === id && !usados.has(c.idx) && !ehReserva(c.nome)).sort((x, y) => y.reputacao - x.reputacao || x.idx - y.idx);
    // Os clubes da liga ligados pelo nome ocupam o seu lugar na ordem: a k-ésima âncora livre vai para o k-ésimo clube livre.
    resto.forEach((a, k) => {
      const c = livres[k];
      if (!c) { res.set(a, { ancora: a, clube: null, metodo: 'nenhum', motivo: `sem clube na liga ${id}`, aConfirmar: false }); return; }
      const ci = classeImplicita(a.receita_recorrente_eur / Math.max(1, c.mediaLiga));
      const passos = Math.abs(ORDEM_CLASSES.indexOf(ci) - ORDEM_CLASSES.indexOf(c.classe));
      if (passos > RC.coerencia_passos) {
        res.set(a, { ancora: a, clube: null, metodo: 'nenhum', motivo: `classe incoerente: âncora "${ci}", clube ${c.nome} "${c.classe}" (usa o Bloco 1.4)`, aConfirmar: false });
        return;
      }
      usados.add(c.idx);
      res.set(a, { ancora: a, clube: c.idx, metodo: 'reputacao', motivo: `${k + 1}.º livre por reputação em ${id} (classe ${c.classe}, âncora ${ci})`, aConfirmar: true });
    });
  }
  return ancoras.map((a) => res.get(a) ?? { ancora: a, clube: null, metodo: 'nenhum', motivo: 'sem clube', aConfirmar: false });
}
