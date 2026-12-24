// Objectivos por áreas (24/12/2026; regras em config/objectivosAreas.ts). Junta aos objectivos da reunião (liga, taça,
// prova continental, facturação, orçamentos, camisolas, sócios e obra) os das Categorias de base, do Financeiro e
// Comercial, dos Infraestruturais e do sucesso a médio e longo prazo. Cada objectivo tem um prazo (época final); o
// horizonte (curto 1 ano, médio 2–3, longo 4–5) conta-se desde a época que se planeia, por isso os de médio passam a
// curto na época seguinte. O presidente escolhe uma das opções (com realismo) e dá a cada área uma prioridade; a
// confiança do dono (Resumo) é a média do cumprimento pesada pelas prioridades. Determinístico.
import { AREAS, OBJ_AREAS as K, type Area, type HorizonteObj } from '../config/objectivosAreas.ts';
import { TIPOS_INFRA, type TipoInfra } from '../config/infraestruturas.ts';
import { N_INFRA } from '../club/store.ts';
import { valorMercado } from '../mercado/valor.ts';
import { NOME_CONT, FASES_CONT, type Realismo } from './objectivosCalc.ts';
import { anoEpoca, nivelNaProva, NOME_INFRA, type LinhaAvaliacao, type ObjectivosEpoca, type OpcaoLiga } from './objectivos.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { Escalao } from '../academia/ligasJuvenis.ts';

export type TipoObjArea = 'nomes_jovens' | 'vendas_formados' | 'sub21' | 'sub18' | 'formados_plantel' | 'nivel_infra' | 'capacidade' | 'lucro' | 'divida' | 'adeptos' | 'faturacao' | 'liga_lugar' | 'epocas_cont' | 'fase_cont';

/** Um objectivo de área: opções (da mais fácil à mais difícil), a recomendada, a escolhida, o prazo e o que se mediu. */
export interface ObjArea {
  id: string; area: Area; tipo: TipoObjArea;
  /** Época em que foi fixado e época final do prazo. */
  ano0: number; ate: number;
  opcoes: number[]; rec: number; escolha: number; real: Realismo[];
  /** Ponto de partida (dívida, adeptos) e alvo extra (instalação; liga do clube). */
  ref?: number; infra?: TipoInfra; liga?: string;
  /** Melhor valor medido no prazo (ou o último, nas posições da época) e as épocas já contadas. */
  melhor?: number; epocas?: number[];
}

const MENOR_MELHOR = new Set<TipoObjArea>(['sub21', 'sub18', 'liga_lugar']);
const ROT = (ano: number) => `${ano}/${String((ano + 1) % 100).padStart(2, '0')}`;
const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
const r100k = (x: number) => Math.max(0, Math.round(x / 1e5) * 1e5);

/** Horizonte de um objectivo na época `ano`: pelos anos que faltam (contando esta). */
export function horizonte(o: ObjArea, ano: number): HorizonteObj {
  const n = o.ate - ano + 1;
  return n <= K.anos.curto ? 'curto' : n <= K.anos.medio ? 'medio' : 'longo';
}

/** Realismo de cada opção face à recomendada. */
function realismos(n: number, rec: number): Realismo[] {
  return Array.from({ length: n }, (_, i) => (i < rec ? 'conservador' : i === rec ? 'realista' : i === rec + 1 ? 'ambicioso' : 'irrealista'));
}

function novo(area: Area, tipo: TipoObjArea, ano: number, anos: number, opcoes: number[], rec: number, extra: Partial<ObjArea> = {}): ObjArea {
  const ate = ano + anos - 1, id = `${tipo}${extra.infra ? `:${extra.infra}` : ''}@${ano}-${ate}`;
  return { id, area, tipo, ano0: ano, ate, opcoes, rec, escolha: rec, real: realismos(opcoes.length, rec), ...extra };
}

/** Texto do objectivo com a opção `v`. */
export function textoObjArea(o: ObjArea, v = o.opcoes[o.escolha]): string {
  const per = o.ano0 === o.ate ? '' : ` (até ${ROT(o.ate)})`;
  switch (o.tipo) {
    case 'nomes_jovens': return `Olheiros de jovens: pelo menos ${v} nomes novos na época${per}`;
    case 'vendas_formados': return o.ano0 === o.ate ? `Facturar ${M(v)} com a venda de jovens formados no clube` : `Facturar ${M(v)} com vendas de formados entre ${ROT(o.ano0)} e ${ROT(o.ate)}`;
    case 'sub21': case 'sub18': return `${o.tipo === 'sub21' ? 'Sub-21' : 'Sub-18'}: ${v === 1 ? 'ser campeão da liga' : `acabar nos ${v} primeiros`}`;
    case 'formados_plantel': return `Ter ${v} formados no clube no plantel principal${per}`;
    case 'nivel_infra': return `${NOME_INFRA[o.infra!]} ao nível ${v}${per}`;
    case 'capacidade': return `Estádio com ${Math.round(v).toLocaleString('pt-PT')} lugares${per}`;
    case 'lucro': return v <= 0 ? 'Fechar o ano económico (10 de Junho) sem prejuízo' : `Lucro de pelo menos ${M(v)} no fecho (10 de Junho)`;
    case 'divida': return `Reduzir a dívida em ${v}%${per}`;
    case 'adeptos': return `Base de adeptos +${v}%${per}`;
    case 'faturacao': return `Facturação acima de ${M(v)} numa época${per}`;
    case 'liga_lugar': return v === 1 ? `Ser campeão nacional${per}` : `Acabar a liga nos ${v} primeiros${per}`;
    case 'epocas_cont': return `Jogar as provas continentais em ${v} ${v === 1 ? 'época' : 'épocas'}${per}`;
    case 'fase_cont': return `Prova continental: ${NOME_CONT[FASES_CONT[v]].toLowerCase()}${per}`;
  }
}

/** Rótulo curto de uma opção (botões da reunião). */
export function rotuloOpcao(o: ObjArea, v: number): string {
  switch (o.tipo) {
    case 'vendas_formados': case 'lucro': case 'faturacao': return o.tipo === 'lucro' && v <= 0 ? 'Sem prejuízo' : M(v);
    case 'sub21': case 'sub18': case 'liga_lugar': return v === 1 ? 'Campeão' : `Top ${v}`;
    case 'divida': case 'adeptos': return `${o.tipo === 'adeptos' ? '+' : '−'}${v}%`;
    case 'capacidade': return Math.round(v).toLocaleString('pt-PT');
    case 'nivel_infra': return `Nível ${v}`;
    case 'fase_cont': return NOME_CONT[FASES_CONT[v]].replace(/^Chegar (à|aos|às) /, '').replace(/^Passar às /, '');
    default: return String(v);
  }
}

const arquetipo = (w: World, c: number) => w.economia?.ia?.arquetipo[c] ?? '';
const dividaDe = (w: World, c: number) => { const s = w.economia!.clubes; return s.dividaBanco[c] + s.dividaOutros[c]; };
function ligaJuvenil(w: World, c: number, esc: Escalao) { return w.academia?.ligas.ligas.find((L) => L.esc === esc && L.clubes.includes(c)); }
const formadosNoPlantel = (w: World, c: number) => { const m = w.mercado; return m ? m.plantel(c).filter((j) => m.contratos.formadoClube[j] === c).length : 0; };

/** Prioridades recomendadas (1–5 por área): pelo arquétipo do dono; sem provas continentais à vista, muito baixa. */
export function prioridadesRecomendadas(w: World, c: number, nivelLiga: number): number[] {
  const p = [...(K.prioridade_arquetipo[arquetipo(w, c)] ?? K.padrao)];
  if (nivelLiga > 1) p[AREAS.indexOf('continental')] = 5;
  return p;
}

/** Os objectivos de área da reunião da época `ano`: os que vêm de épocas anteriores (ainda no prazo) e os novos. */
export function objectivosAreas(w: World, c: number, dia: number, ano: number, base: { receita: number; esperada: number }, liga: OpcaoLiga[], ligaId: string, nivelLiga: number, anteriores: readonly ObjArea[]): ObjArea[] {
  const e = w.economia!, s = e.clubes, st = w.jogadores!;
  const out: ObjArea[] = anteriores.filter((o) => o.ate >= ano && o.ano0 < ano).map((o) => ({ ...o, epocas: o.epocas ? [...o.epocas] : undefined }));
  const tem = (tipo: TipoObjArea, h: HorizonteObj, infra?: TipoInfra) => out.some((o) => o.tipo === tipo && o.infra === infra && horizonte(o, ano) === h);
  const pôr = (o: ObjArea | null) => { if (o && !tem(o.tipo, horizonte(o, ano), o.infra)) out.push(o); };
  const B = K.base, F = K.financeiro;
  // Categorias de base.
  const nOlh = e.staff.membros(c, 'olheiro_jovens').length;
  if (nOlh) { const rec = nOlh * B.nomes_por_olheiro; pôr(novo('base', 'nomes_jovens', ano, 1, B.opcoes.map((f) => Math.max(1, Math.round(rec * f))), 1)); }
  const formadoClube = w.mercado?.contratos.formadoClube;
  const formados = formadoClube ? (w.mercado!.plantel(c).filter((j) => formadoClube[j] === c)) : [];
  const vFormados = formados.reduce((a, j) => a + valorMercado(w, j, dia), 0);
  const recV = vFormados * B.vendas_fraccao * (['formador', 'vendedor'].includes(arquetipo(w, c)) ? B.mult_formador : 1);
  if (recV >= B.minimo_vendas) {
    const ops = B.opcoes.map((f) => r100k(recV * f));
    pôr(novo('base', 'vendas_formados', ano, 1, ops, 1));
    pôr(novo('base', 'vendas_formados', ano, K.anos.medio, ops.map((x) => r100k(x * 2.5)), 1));
  }
  for (const esc of ['sub21', 'sub18'] as const) {
    const L = ligaJuvenil(w, c, esc);
    if (!L || L.clubes.length < 4) continue;
    const n = L.clubes.length, ac = w.academia!;
    const esp = [...L.clubes].sort((a, b) => ac.ligas.forca(b, esc, dia) - ac.ligas.forca(a, esc, dia) || a - b).indexOf(c) + 1;
    const ops = [...new Set([Math.ceil(n / 2), ...B.sub21_top.filter((x) => x < n)])].sort((a, b) => b - a);
    let rec = 0;
    ops.forEach((x, i) => { if (x >= esp) rec = i; });
    pôr(novo('base', esc, ano, 1, ops, rec));
  }
  const nf = formados.length;
  pôr(novo('base', 'formados_plantel', ano, K.anos.medio, [nf + 1, nf + 2, nf + 4], 1));
  pôr(novo('base', 'formados_plantel', ano, K.anos.longo, [nf + 2, nf + 4, nf + 6], 1));
  // Infraestruturais (a obra do ano é a da reunião).
  for (const t of ['academia', 'medico'] as const) {
    const nivel = s.infra[c * N_INFRA + TIPOS_INFRA.indexOf(t)];
    if (nivel < K.infra.nivel_max) pôr(novo('infra', 'nivel_infra', ano, K.anos.medio, [nivel + 1, Math.min(K.infra.nivel_max, nivel + 2)].filter((x, i, a) => a.indexOf(x) === i), 0, { infra: t }));
  }
  const cap = s.capacidade[c];
  if (cap > 0) pôr(novo('infra', 'capacidade', ano, K.anos.longo, K.infra.capacidade.map((f) => Math.round((cap * f) / 500) * 500), 0));
  // Financeiro e Comercial (facturação, orçamentos, camisolas e sócios são os da reunião).
  pôr(novo('financeiro', 'lucro', ano, 1, F.lucro.map((f) => r100k(base.receita * f)), 1));
  const div = dividaDe(w, c);
  if (div > 1e6) pôr(novo('financeiro', 'divida', ano, K.anos.medio, [...F.divida], 1, { ref: div }));
  pôr(novo('financeiro', 'adeptos', ano, K.anos.medio, [...F.adeptos], 1, { ref: s.adeptos[c] }));
  pôr(novo('financeiro', 'faturacao', ano, K.anos.longo, F.faturacao_longo.map((f) => r100k(base.receita * f)), 1));
  // Sucesso nacional (a liga e a taça da época são as da reunião).
  const alvos = [...new Set(liga.map((o) => o.alvo))].sort((a, b) => b - a);
  const recL = (folga: number) => { const i = alvos.findIndex((a) => a < base.esperada - folga); return i < 0 ? alvos.length - 1 : Math.max(0, i - 1); };
  if (alvos.length >= 2) {
    pôr(novo('nacional', 'liga_lugar', ano, K.anos.medio, alvos, recL(1), { liga: ligaId }));
    pôr(novo('nacional', 'liga_lugar', ano, K.anos.longo, alvos, recL(3), { liga: ligaId }));
  }
  // Sucesso continental (a prova da época é a da reunião).
  if (nivelLiga === 1) {
    const naEuropa = [...w.qualificados].some(([, q]) => q.some((x) => x.clube === c));
    pôr(novo('continental', 'epocas_cont', ano, K.anos.medio, [1, 2, 3], naEuropa ? 1 : 0));
    pôr(novo('continental', 'fase_cont', ano, K.anos.longo, [1, 3, 4, 6], naEuropa ? 1 : 0));
  }
  void st;
  return out;
}

/** Junta as escolhas do presidente (índice por id) aos objectivos da reunião. */
export function aplicarEscolhas(lista: readonly ObjArea[], escolhas: Record<string, number> | undefined): ObjArea[] {
  return lista.map((o) => { const k = escolhas?.[o.id]; return k !== undefined && Number.isInteger(k) && k >= 0 && k < o.opcoes.length ? { ...o, escolha: k } : { ...o }; });
}

/** Valor medido agora (sem o melhor do prazo). */
function medirAgora(w: World, c: number, o: ObjArea, dia: number, t: Temporada | undefined, ano: number): number | null {
  const e = w.economia!, s = e.clubes, m = w.mercado;
  const naJanela = (d: number) => { const a = anoEpoca(d); return a >= o.ano0 && a <= o.ate; };
  switch (o.tipo) {
    case 'nomes_jovens': {
      let n = 0;
      for (const mi of w.academia?.missoes.missoes ?? []) if (mi.clube === c) for (const x of mi.nomes) {
        const d = x.rel !== undefined ? mi.relatorios?.[x.rel] ?? mi.fim : mi.fim;
        if (naJanela(d)) n++;
      }
      return n;
    }
    case 'vendas_formados': {
      if (!m) return 0;
      let v = 0;
      for (const x of m.registo) if (x.de === c && x.para !== c && x.tipo !== 'emprestimo' && x.tipo !== 'pre_contrato' && m.contratos.formadoClube[x.jogador] === c && naJanela(x.dia)) v += x.fee;
      return v;
    }
    case 'sub21': case 'sub18': {
      if (ano !== o.ate) return null;
      const L = ligaJuvenil(w, c, o.tipo);
      return L ? w.academia!.ligas.classificacao(L).findIndex((x) => x.clube === c) + 1 || null : null;
    }
    case 'formados_plantel': return formadosNoPlantel(w, c);
    case 'nivel_infra': return s.infra[c * N_INFRA + TIPOS_INFRA.indexOf(o.infra!)];
    case 'capacidade': return s.capacidade[c];
    case 'lucro': {
      const b = s.balancosEpoca.find((x) => x.epoca === ROT(o.ate));
      if (b) return b.total;
      return ano === o.ate ? s.receitaEpoca(c) - s.despesaEpoca(c) : null;
    }
    case 'divida': return o.ref ? Math.round((1 - dividaDe(w, c) / o.ref) * 1000) / 10 : 0;
    case 'adeptos': return o.ref ? Math.round((s.adeptos[c] / o.ref - 1) * 1000) / 10 : 0;
    case 'faturacao': return s.receitaEpoca(c);
    case 'liga_lugar': {
      const L = t ? [...t.ligas.values()].find((l) => l.regras.id === o.liga) : undefined;
      if (!L || !L.terminada()) return null;
      return L.classificacaoActual().findIndex((x) => x.clube === c) + 1 || null;
    }
    case 'epocas_cont': case 'fase_cont': {
      let nivel = 0;
      for (const comp of t?.continentais.values() ?? []) nivel = Math.max(nivel, nivelNaProva(comp, c).nivel);
      return nivel;
    }
  }
}

/** Actualiza o melhor do prazo (corre todos os dias no gabinete, só para os objectivos ainda no prazo). */
export function actualizarAreas(w: World, c: number, lista: ObjArea[], dia: number, t: Temporada | undefined) {
  const ano = anoEpoca(dia);
  for (const o of lista) {
    if (ano < o.ano0 || ano > o.ate) continue;
    const v = medirAgora(w, c, o, dia, t, ano);
    if (v === null) continue;
    if (o.tipo === 'epocas_cont') { if (v >= 1 && t && !(o.epocas ??= []).includes(t.ano)) o.epocas.push(t.ano); continue; }
    if (o.tipo === 'sub21' || o.tipo === 'sub18' || o.tipo === 'lucro') { o.melhor = v; continue; }
    o.melhor = o.melhor === undefined ? v : MENOR_MELHOR.has(o.tipo) ? Math.min(o.melhor, v) : Math.max(o.melhor, v);
  }
}

export interface LinhaArea { id: string; area: Area; horizonte: HorizonteObj; objectivo: string; actual: string; estado: 'cumprido' | 'em curso' | 'falhado'; pct: number; ate: string }

/** Como vai um objectivo de área (no dia). */
export function avaliarArea(o: ObjArea, dia: number): LinhaArea {
  const ano = anoEpoca(dia), alvo = o.opcoes[o.escolha], menor = MENOR_MELHOR.has(o.tipo);
  const v = o.tipo === 'epocas_cont' ? (o.epocas?.length ?? 0) : o.melhor;
  const acabou = ano > o.ate;
  const ok = v !== undefined && (menor ? v > 0 && v <= alvo : v >= alvo);
  const estado = ok && (acabou || !['sub21', 'sub18', 'lucro'].includes(o.tipo)) ? 'cumprido' : acabou ? 'falhado' : 'em curso';
  const pct = v === undefined ? 0 : ok ? 100 : menor ? Math.max(0, 100 - (v - alvo) * 15) : alvo > 0 ? Math.max(0, Math.min(99, Math.round((100 * v) / alvo))) : v >= 0 ? 100 : 0;
  const actual = v === undefined ? '—' : ['vendas_formados', 'lucro', 'faturacao'].includes(o.tipo) ? M(v) : ['divida', 'adeptos'].includes(o.tipo) ? `${v >= 0 ? '+' : ''}${String(v).replace('.', ',')}%`
    : menor ? `${v}.º` : o.tipo === 'fase_cont' ? (v ? NOME_CONT[FASES_CONT[v]].replace(/^(Chegar (à|aos|às)|Passar às) /, '') : 'fora') : o.tipo === 'capacidade' ? Math.round(v).toLocaleString('pt-PT') : String(v);
  return { id: o.id, area: o.area, horizonte: horizonte(o, Math.min(ano, o.ate)), objectivo: textoObjArea(o), actual, estado, pct: estado === 'cumprido' ? 100 : Math.round(pct), ate: ROT(o.ate) };
}

/** Cumprimento (0–100) de uma linha da reunião (liga, taça, finanças, obra). */
const pctLinha = (l: LinhaAvaliacao) => (l.estado === 'cumprido' ? 100 : l.estado === 'falhado' ? 0 : 60);

/** Confiança do dono (Resumo): média do cumprimento por área (curto pesa mais) pesada pelas prioridades. */
export function confianca(prioridades: readonly number[], linhas: readonly LinhaAvaliacao[], areas: readonly LinhaArea[]): { total: number; porArea: Record<Area, number | null> } {
  const porArea = {} as Record<Area, number | null>;
  let soma = 0, pesos = 0;
  AREAS.forEach((a, i) => {
    let s = 0, p = 0;
    for (const l of linhas) if (l.area === a) { s += pctLinha(l) * K.peso_horizonte.curto; p += K.peso_horizonte.curto; }
    // Em curso não penaliza: conta como neutro (60) até ao fim do prazo, a não ser que já vá acima disso.
    for (const l of areas) if (l.area === a) { s += (l.estado === 'em curso' ? Math.max(60, l.pct) : l.pct) * K.peso_horizonte[l.horizonte]; p += K.peso_horizonte[l.horizonte]; }
    porArea[a] = p ? Math.round(s / p) : null;
    if (p) { const w = K.peso_prioridade[(prioridades[i] ?? 3) - 1]; soma += w * (s / p); pesos += w; }
  });
  return { total: pesos ? Math.round(soma / pesos) : 50, porArea };
}

/** Os objectivos de área em vigor: os da última época fixada. */
export function areasEmVigor(o: ObjectivosEpoca | undefined): ObjArea[] { return o?.areas ?? []; }
