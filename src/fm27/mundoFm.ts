// Prompt 13, Bloco 2: jogadores do FM27 no mundo — plantel principal (2.2), candidatos à academia (2.3), contratos,
// estatutos e empréstimos. Os clubes sem dados do FM27 ficam com os plantéis gerados.
import { ATRIBUTOS, OCULTOS, N_ATR, N_OCU } from '../config/atributos.ts';
import { IDX_POS, N_POS, POSICOES, VIZINHANCA, PAPEIS_DA_POSICAO, type Posicao } from '../config/papeis.ts';
import { N_PAPEIS } from '../config/papeis.ts';
import { PLANTEL_FM, ACADEMIA_FM, ESTATUTO_FM_LISTADO, CONTRATO_ESTIMADO } from '../config/fm27.ts';
import { ESTATUTOS } from '../config/contratosJogador.ts';
import { MARCA_FM, type PlayerStore } from '../players/store.ts';
import { definirBascosReais } from '../mercado/politicaClube.ts';
import { Rng } from '../core/rng.ts';
import { fimDeEpoca } from '../economia/contratos.ts';
import type { World } from '../engine/world.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';

const PES = ['direito', 'esquerdo', 'ambos'];
const diaDe = (iso: string) => Math.round(new Date(`${iso}T00:00:00Z`).getTime() / 86400000);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Estado da importação no mundo (só no modo fm27 com packs-fm27/). */
export interface EstadoFm27 {
  assinatura: string;
  /** 1 = o clube tem jogadores do FM27 (não se geram nem afinam plantéis). */
  comDados: Uint8Array;
  /** Secundários (e principais que descem) de cada clube, à espera da academia (2.3). */
  secundarios: Map<number, number[]>;
  /** Principais excedentes com 21 anos ou menos que descem ao sub-21 (2.2). */
  descemSub21: Set<number>;
  /** Contratos e empréstimos a aplicar quando o mercado existir. */
  contratos: { j: number; dono: number; inicio: number; estatuto: number; listado: boolean }[];
  /** Relatório: clubes com o plantel principal ajustado. */
  ajustes: { clube: number; antes: number; completados: number; desceram: number; excedentes: number }[];
}

/** Grupo de posições da academia (3 GR, 6 defesas, 6 médios, 3 avançados). */
export const GRUPO_ACADEMIA: Record<string, string> = { GR: 'GR', DC: 'DEF', DD: 'DEF', DE: 'DEF', ALD: 'DEF', ALE: 'DEF', MDC: 'MED', MC: 'MED', MO: 'MED', ED: 'AVA', EE: 'AVA', PL: 'AVA' };

export function linhaDoFm(r: Record<string, string>): boolean { return !!r.fm_uid; }

/** Cria os jogadores das linhas do FM27 (players.csv do overlay). Os principais entram no plantel; os outros ficam à espera da academia. */
export function carregarJogadoresFm(w: World, st: PlayerStore, linhas: Record<string, string>[], dia: number, assinatura: string): EstadoFm27 {
  const est: EstadoFm27 = { assinatura, comDados: new Uint8Array(w.clubes.length), secundarios: new Map(), descemSub21: new Set(), contratos: [], ajustes: [] };
  const idxClube = new Map(w.clubes.map((c, i) => [c.id, i])), bascos: string[] = [];
  for (const r of linhas) {
    const c = idxClube.get(r.clube);
    if (c === undefined) continue;
    est.comDados[c] = 1;
    const i = st.novo(r.id, r.nome, r.pais_formacao);
    // Outra nacionalidade (18/12/2026): a do país do clube, senão uma da mesma confederação, senão a primeira.
    const outras = (r.pais2 ?? '').split(';').filter(Boolean);
    if (outras.length) {
      const pc = w.clubes[c].pais, conf = CONFEDERACAO_PAIS[pc];
      st.pais2[i] = st.codigoPais(outras.find((p) => p === pc) ?? outras.find((p) => CONFEDERACAO_PAIS[p] === conf) ?? outras[0]) + 1;
    }
    st.nasc[i] = diaDe(r.data_nascimento);
    st.clube[i] = c;
    const pos = r.posicao as Posicao;
    st.posNat[i] = IDX_POS[pos];
    st.pe[i] = Math.max(0, PES.indexOf(r.pe));
    ATRIBUTOS.forEach((a, k) => { st.atr[i * N_ATR + k] = clamp(Number(r[a.id]) || 1, 1, 20); });
    OCULTOS.forEach((o, k) => { st.ocu[i * N_OCU + k] = clamp(Number(r[o.id]) || 10, 1, 20); });
    st.peEsq[i] = clamp(Number(r.pe_esquerdo) || 1, 1, 20);
    st.peDir[i] = clamp(Number(r.pe_direito) || 1, 1, 20);
    // Familiaridade: natural 20, secundárias do FM 16, vizinhas como no gerador, resto baixa (semente = id).
    const rng = Rng.de(0, 'fam-fm27', r.id);
    const gr = pos === 'GR';
    for (let p = 0; p < N_POS; p++) st.fam[i * N_POS + p] = gr || POSICOES[p] === 'GR' ? 1 : rng.int(1, 8);
    for (const [p, [a, b]] of Object.entries(VIZINHANCA[pos] ?? {})) st.fam[i * N_POS + IDX_POS[p as Posicao]] = rng.int(a, b);
    for (const p of (r.secundarias ?? '').split(';').filter(Boolean)) if (p in IDX_POS) st.fam[i * N_POS + IDX_POS[p as Posicao]] = 16;
    st.fam[i * N_POS + st.posNat[i]] = 20;
    st.origem[i] = 1;
    st.recalcular(i);
    // Papel preferido: o de maior adequação entre os da posição natural.
    let mp = PAPEIS_DA_POSICAO[pos][0], mv = -1;
    for (const p of PAPEIS_DA_POSICAO[pos]) { const v = st.adeq[i * N_PAPEIS + p]; if (v > mv) { mv = v; mp = p; } }
    st.papelPref[i] = mp;
    st.pot[i] = Math.max(st.ovrNat(i), Number(r.potencial) || 0);
    st.intEstimada[i] = 2;
    // Contrato: salário anual e fim; os estimados preenchem-se com as fórmulas do jogo depois da economia.
    let m = 0;
    for (const k of (r.marcas ?? '').split(';').filter(Boolean)) m |= MARCA_FM[k as keyof typeof MARCA_FM] ?? 0;
    st.marcaFm[i] = m;
    if (m & MARCA_FM.basco) bascos.push(r.id);
    st.salario[i] = Number(r.salario) || 0;
    // Calendário único (Agosto–Maio): um contrato real que acaba a meio da época (ex.: Dezembro, ano civil) estende-se
    // até 30/06; os contratos só acabam na passagem de época (DECISIONS).
    const fc = r.contrato_fim ? diaDe(r.contrato_fim) : 0;
    const mes = fc ? new Date(fc * 864e5).getUTCMonth() : 0;
    st.fimContrato[i] = fc && (mes >= 8 || mes <= 4) ? fimDeEpoca(w, -1, fc, 1) : fc;
    st.valorRef[i] = Number(r.valor) || 0;
    const dono = r.emprestado_de ? idxClube.get(r.emprestado_de) ?? -1 : -1;
    est.contratos.push({ j: i, dono, inicio: r.contrato_inicio ? diaDe(r.contrato_inicio) : dia, estatuto: Math.max(0, ESTATUTOS.indexOf(r.estatuto as (typeof ESTATUTOS)[number])), listado: ESTATUTO_FM_LISTADO.includes(r.estatuto_fm) });
    if (r.equipa === 'principal') w.plantel[c].push(i);
    else { const a = est.secundarios.get(c) ?? []; a.push(i); est.secundarios.set(c, a); }
  }
  definirBascosReais(bascos);
  ajustarPlantelPrincipal(w, st, est, dia);
  return est;
}

const pontuacao = (st: PlayerStore, j: number, p: { ovr: number; pot: number }) => p.ovr * st.ovrNat(j) + p.pot * st.pot[j];

/** 2.2: menos de 22 → completa com os melhores secundários de 19+; mais de 35 → os piores com 21 ou menos descem ao sub-21, os outros ficam listados. */
function ajustarPlantelPrincipal(w: World, st: PlayerStore, est: EstadoFm27, dia: number) {
  const P = PLANTEL_FM;
  for (let c = 0; c < w.clubes.length; c++) {
    if (!est.comDados[c]) continue;
    const pl = w.plantel[c];
    const antes = pl.length;
    let completados = 0, desceram = 0, excedentes = 0;
    if (pl.length < P.minimo) {
      const sec = est.secundarios.get(c) ?? [];
      const cand = sec.filter((j) => st.idade(j, dia) >= P.idade_completar).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      for (const j of cand) {
        if (pl.length >= P.minimo) break;
        pl.push(j); sec.splice(sec.indexOf(j), 1); completados++;
      }
    } else if (pl.length > P.maximo) {
      let n = pl.length - P.maximo;
      const jovens = pl.filter((j) => st.idade(j, dia) < P.idade_descer + 1).sort((a, b) => pontuacao(st, a, ACADEMIA_FM.pontuacao.sub21) - pontuacao(st, b, ACADEMIA_FM.pontuacao.sub21));
      const sec = est.secundarios.get(c) ?? [];
      est.secundarios.set(c, sec);
      for (const j of jovens.slice(0, n)) { pl.splice(pl.indexOf(j), 1); sec.push(j); est.descemSub21.add(j); desceram++; }
      n -= desceram;
      // Os restantes excedentes (os de menor OVR) ficam no plantel, listados para empréstimo ou venda.
      for (const j of [...pl].sort((a, b) => st.ovrNat(a) - st.ovrNat(b)).slice(0, n)) { st.marcaFm[j] |= MARCA_FM.excedente; excedentes++; }
    }
    if (completados || desceram || excedentes) est.ajustes.push({ clube: c, antes, completados, desceram, excedentes });
  }
}

/** Depois de criados a economia e o mercado: estatutos, chegada, listados, empréstimos e contratos estimados. */
export function aplicarContratosFm(w: World, est: EstadoFm27, dia: number) {
  const st = w.jogadores!, mk = w.mercado;
  if (!mk) return;
  const k = mk.contratos;
  k.garantir(st.cap);
  for (const x of est.contratos) {
    const j = x.j, c = st.clube[j];
    if (c < 0) continue;
    k.estatuto[j] = x.estatuto;
    k.chegada[j] = Math.min(dia, x.inicio);
    if (x.listado || st.marcaFm[j] & MARCA_FM.excedente || (st.marcaFm[j] & MARCA_FM.reserva && st.idade(j, dia) >= 18)) k.listado[j] = 1;
    if (x.dono >= 0 && x.dono !== c) k.emprestimo.set(j, { dono: x.dono, ate: fimDeEpoca(w, c, dia, 1), salarioReceptor: 1, opcao: 0, obrigacao: false, minutos: 0 });
    // Contrato em falta: 1 a 3 anos pela idade (as promessas 3); salário em falta pela fórmula do jogo (a economia já o
    // deu aos do plantel principal; aos outros, o salário de mercado).
    if (st.marcaFm[j] & MARCA_FM.contrato_estimado || !st.fimContrato[j]) {
      const anos = ESTATUTOS[x.estatuto] === 'promessa' ? CONTRATO_ESTIMADO.promessa : CONTRATO_ESTIMADO.anos(st.idade(j, dia));
      st.fimContrato[j] = fimDeEpoca(w, c, dia, anos);
    }
    if (!st.salario[j] && st.marcaFm[j] & MARCA_FM.salario_estimado) st.salario[j] = Math.round(mk.salarioMercado(j, c, dia) / 1000) * 1000;
  }
}
