import { publicoClube, type Pub, type PublicoClube } from './vistaPublico.ts';
import { vistaFilosofia, type VistaFilosofia } from './vistasA4.ts';
import { olharDe, principaisStaff, valoresStaff, vistaQuadro, type LinhaQuadro, type Par, type ValoresStaff } from './vistaFichaStaff.ts';
// Ficha de qualquer clube (aberta das Competições) e o calendário do clube do utilizador (botão ao lado da gravação).
// Só leitura: nada aqui muda o estado do motor. Num clube que não é o do utilizador, os jogadores vêm com o nevoeiro do
// scouting (OVR e potencial em intervalo), como no Mercado.
import { restricoesMercado } from '../club/proibicao.ts';
import type { World } from '../engine/world.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { vistaPalmares, type VistaPalmares } from '../historico/palmares.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { CALENDARIO } from '../config/calendario.ts';
import { POSICOES } from '../config/papeis.ts';
import { NOME_CARGO } from '../config/staff.ts';
import { ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { valorMercado } from '../mercado/valor.ts';
import { linhaMercado, type LinhaMercado } from './vistasA3.ts';
import { ATRIBUTOS_DD, NOME_ATR_DD, NOME_ARQ_PRESIDENTE } from '../config/direccao.ts';

const DIA_MS = 864e5;
const anoDe = (dia: number) => new Date(dia * DIA_MS).getUTCFullYear();

export interface JogoClube {
  dia: number; comp: string; compNome: string; tipo: TipoJogoCal; casa: boolean;
  adv: string; advId: string; advCores: [string, string]; res: string; resultado: '' | 'V' | 'E' | 'D';
  /** Público do jogo já jogado (Prompt 35). */
  pub?: Pub | null;
  /** Ronda futura (taça, continentais) ainda sem sorteio: o clube joga-a se continuar em prova. */
  porSortear?: boolean;
}
export type TipoJogoCal = 'liga' | 'taca' | 'ucl' | 'uel' | 'uecl' | 'cont' | 'amig';

export interface VistaClube {
  id: string; nome: string; cores: [string, string]; pais: string; cidade: string; estadio: string; capacidade: number;
  reputacao: number; meu: boolean;
  liga: { id: string; nome: string; pos: number | null; equipas: number } | null;
  treinador: { id: string; nome: string; idade: number; estilo: string; formacao: string; val: ValoresStaff } | null;
  /** Filosofia de jogo do clube (19/12/2026): estilo actual (id e nome) e as opções. */
  filosofia: { id: string; nome: string; opcoes: { id: string; nome: string }[] } | null;
  saude: string; valorPlantel: number; idadeMedia: number;
  /** Prompt 29: títulos reais e os ganhos no jogo. */
  palmares: VistaPalmares;
  forma: ('V' | 'E' | 'D')[];
  /** Público dos jogos em casa da época (Prompt 35). */
  publico: PublicoClube | null;
  ultimos: JogoClube[]; proximos: JogoClube[];
  plantel: { principal: LinhaMercado[]; sub21: LinhaMercado[]; sub18: LinhaMercado[] };
  staff: { id: string; cargo: string; nome: string; idade: number; val: ValoresStaff; filosofia?: VistaFilosofia }[];
  /** Prompt 30: quadro alargado (gente do clube sem ser titular do cargo). */
  quadro: LinhaQuadro[];
  /** Prompt 16 A: direcção (presidente, director desportivo e histórico). */
  direccao: VistaDireccao;
  /** Proibição de contratar e restrição do fair play (18/12/2026). */
  restricoes: string[];
}

export interface VistaDireccao {
  presidente: { nome: string; idade: number; perfil: string; reputacao: number; desde: number; origem: string } | null;
  dd: { id: string; nome: string; idade: number; val: ValoresStaff; reputacao: number; desde: number; origem: string; atributos: [string, Par][] } | null;
  historico: { dia: number; texto: string }[];
}

export function vistaDireccao(w: World, c: number, meu = c): VistaDireccao {
  const olhar = olharDe(w, meu);
  const dr = w.economia?.direccao;
  const p = dr?.presidente(c), d = dr?.dd(c);
  return {
    presidente: p ? { nome: p.nome, idade: p.idade, perfil: p.arquetipo ? NOME_ARQ_PRESIDENTE[p.arquetipo] : 'Tu (modo Dono)', reputacao: p.reputacao, desde: p.desde, origem: p.origem } : null,
    dd: d ? { id: d.id, nome: d.nome, idade: d.idade, val: valoresStaff(w, olhar, d.id, c), reputacao: d.reputacao, desde: d.desde, origem: d.origem, atributos: principaisStaff(w, olhar, d.id, c) } : null,
    historico: [...(dr?.historico.get(c) ?? [])].reverse().slice(0, 12),
  };
}

export interface VistaCalendario {
  hoje: number; inicio: number; fim: number;
  jogos: JogoClube[];
  /** Dias (absolutos) com a janela de transferências do clube aberta. */
  janela: number[];
  /** Dias das selecções (janelas FIFA e torneios de Verão) e o que se joga em cada um (ícone do globo). */
  paragens: number[];
  selecoes: Record<number, string>;
  janelaAgora: { aberta: boolean; dias: number };
}

/** Nome da competição no calendário (as fases a eliminar das continentais com o nome da prova). */
export function nomeCompCal(t: Temporada, comp: string): string {
  const c = t.comps.find((x) => x.id === comp);
  if (c) return c.nome;
  const m = /^(.*)_(pe|ko)$/.exec(comp), cont = m ? t.continentais.get(m[1]) : undefined;
  return cont ? `${cont.nome} · ${m![2] === 'pe' ? 'play-off' : 'eliminatórias'}` : comp;
}

export function tipoDe(t: Temporada, comp: string): TipoJogoCal {
  // 22/12/2026: as fases a eliminar das continentais (`<id>_pe`, `<id>_ko`) não estão em `t.comps` e caíam em «LIGA».
  const base = comp.replace(/_(pe|ko)$/, '');
  const c = t.comps.find((x) => x.id === comp) ?? t.comps.find((x) => x.id === base);
  if (!c && t.continentais.has(base)) return base.startsWith('UECL') ? 'uecl' : base.startsWith('UEL') ? 'uel' : base.startsWith('UCL') ? 'ucl' : 'cont';
  if (!c) return 'liga';
  if (c.tipo === 'taca' || (c.tipo === 'supertaca' && comp !== 'UESC')) return 'taca';
  if (c.tipo === 'supertaca') return 'ucl';
  if (c.tipo !== 'continental') return 'liga';
  return base.startsWith('UECL') ? 'uecl' : base.startsWith('UEL') ? 'uel' : base.startsWith('UCL') ? 'ucl' : 'cont';
}

/** Jogos de um clube na época: os jogados e os já marcados (sem sortear nada). */
export function jogosDoClube(w: World, t: Temporada, c: number): JogoClube[] {
  const meus: JogoR[] = t.jogos.filter((j) => j.casa === c || j.fora === c);
  const vistos = new Set(meus);
  for (let s = t.semana; s < CALENDARIO.semanas_por_epoca; s++) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) {
    if ((j.casa === c || j.fora === c) && !j.r && !vistos.has(j)) { meus.push(j); vistos.add(j); }
  }
  return meus.map((j): JogoClube => {
    const casa = j.casa === c, adv = casa ? j.fora : j.casa;
    const gm = j.r ? (casa ? j.r.gc : j.r.gf) : 0, gs = j.r ? (casa ? j.r.gf : j.r.gc) : 0;
    const resultado: JogoClube['resultado'] = !j.r ? '' : gm > gs ? 'V' : gm < gs ? 'D' : j.r.pen ? ((casa ? j.r.pen[0] > j.r.pen[1] : j.r.pen[1] > j.r.pen[0]) ? 'V' : 'D') : 'E';
    return {
      dia: j.diaAbs ?? t.base + j.semana * 7 + j.dia, comp: j.comp, compNome: nomeCompCal(t, j.comp), tipo: tipoDe(t, j.comp), casa,
      adv: w.clubes[adv].nome, advId: w.clubes[adv].id, advCores: w.clubes[adv].cores,
      res: j.r ? `${gm}–${gs}${j.r.pen ? ` (g.p.)` : ''}` : '', resultado, pub: j.r ? j.pub ?? null : null,
    };
  }).concat(rondasPorSortear(t, c, meus)).sort((a, b) => a.dia - b.dia);
}

/** Taça e continentais (16/12/2026): as rondas seguintes aparecem no calendário enquanto o clube está em prova, com o
 *  adversário por sortear (no 1.º dia possível da ranhura). */
function rondasPorSortear(t: Temporada, c: number, marcados: JogoR[]): JogoClube[] {
  const out: JogoClube[] = [];
  for (const cp of t.comps) for (const r of cp.rondasFuturas?.(c) ?? []) {
    if (r.semana < t.semana || marcados.some((j) => j.semana === r.semana && (j.comp === cp.id || j.comp.startsWith(`${cp.id}_`)))) continue;
    out.push({ dia: t.base + r.semana * 7 + (r.dias[0] ?? 2), comp: cp.id, compNome: `${cp.nome} · ${r.final ? 'final' : `${r.ronda + 1}.ª eliminatória`}`, tipo: tipoDe(t, cp.id), casa: true,
      adv: 'Por sortear', advId: '', advCores: ['#3a3f4b', '#8a93a3'], res: '', resultado: '', porSortear: true });
  }
  // Fase de liga UEFA antes do sorteio (Agosto): as 8 jornadas, com adversário por sortear.
  for (const f of t.faseLigaPorSortear(c)) f.semanas.forEach((s, k) => {
    if (s < t.semana) return;
    out.push({ dia: t.base + s * 7 + f.dia, comp: f.id, compNome: `${f.nome} · ${k + 1}.ª jornada`, tipo: f.id.startsWith('UECL') ? 'uecl' : f.id.startsWith('UEL') ? 'uel' : 'ucl', casa: true,
      adv: 'Por sortear', advId: '', advCores: ['#3a3f4b', '#8a93a3'], res: '', resultado: '', porSortear: true });
  });
  return out;
}

export function vistaClube(w: World, cUtil: number, c: number, dia: number, t: Temporada | null, registos: RegistoEpoca[] = []): VistaClube {
  const st = w.jogadores!, k = w.clubes[c], e = w.economia, ac = w.academia;
  const meu = c === cUtil, olhar = olharDe(w, cUtil);
  const linha = (j: number): LinhaMercado => {
    const l = linhaMercado(w, cUtil, j, dia);
    if (meu) { const o = st.ovrNat(j); l.ovr = [o, o]; l.conh = 100; }
    // Só o que fez por este clube (29/12/2026).
    const nc = w.passagens?.noClube(j, c); l.jogos = nc?.jogos ?? 0; l.golos = nc?.golos ?? 0; l.assist = nc?.assist ?? 0;
    return l;
  };
  const ordem = (a: LinhaMercado, b: LinhaMercado) => POSICOES.indexOf(a.pos as (typeof POSICOES)[number]) - POSICOES.indexOf(b.pos as (typeof POSICOES)[number]) || b.ovr[0] + b.ovr[1] - a.ovr[0] - a.ovr[1];
  const doClube = (l: number[] | undefined) => (l ?? []).filter((j) => st.clube[j] === c);
  const principal = doClube(w.plantel[c]);
  const jogos = t ? jogosDoClube(w, t, c) : [];
  const jogados = jogos.filter((x) => x.resultado);
  const li = w.liga[c];
  let liga: VistaClube['liga'] = null;
  if (li >= 0) {
    const regras = w.ligas[li].regras;
    const comp = t?.ligas.get(regras.id);
    const pos = comp ? comp.classificacaoActual().findIndex((x) => x.clube === c) : -1;
    const comecou = jogados.some((x) => x.comp === regras.id);
    liga = { id: regras.id, nome: regras.nome, pos: comecou && pos >= 0 && comp instanceof CompLiga ? pos + 1 : null, equipas: w.ligas[li].clubes.length };
  }
  const tr = w.motor?.treinadores[c];
  const pacote = w.pacotes.find((p) => p.manifest.pais === k.pais);
  const saude = e ? e.calcularSaude(c) : 0;
  return {
    id: k.id, nome: k.nome, cores: k.cores, pais: pacote?.manifest.nome ?? k.pais, cidade: k.cidade, estadio: k.estadio, capacidade: k.capacidade,
    reputacao: Math.round(w.reputacao[c]), meu, liga,
    treinador: tr ? { id: tr.id, val: valoresStaff(w, olhar, tr.id, c, tr.reputacao), nome: tr.nome, idade: tr.idade ?? 50, estilo: ESTILO_POR_ID[tr.perfil as IdEstilo]?.nome ?? tr.perfil, formacao: tr.formacoes[0] ?? '' } : null,
    filosofia: e?.ia?.estilo?.[c] ? { id: e.ia.estilo[c], nome: ESTILO_POR_ID[e.ia.estilo[c] as IdEstilo]?.nome ?? e.ia.estilo[c], opcoes: Object.values(ESTILO_POR_ID).map((x) => ({ id: x.id, nome: x.nome })) } : null,
    saude: saude === 2 ? 'Crise' : saude === 1 ? 'Apertada' : 'Saudável',
    valorPlantel: principal.reduce((s, j) => s + valorMercado(w, j, dia, e?.inflacao ?? 1), 0),
    idadeMedia: principal.length ? Math.round((principal.reduce((s, j) => s + st.idade(j, dia), 0) / principal.length) * 10) / 10 : 0,
    publico: publicoClube(w, c, meu),
    forma: jogados.slice(-5).map((x) => x.resultado as 'V' | 'E' | 'D'),
    ultimos: jogados.slice(-5).reverse(), proximos: jogos.filter((x) => !x.resultado && !x.porSortear).slice(0, 5),
    plantel: {
      principal: principal.map(linha).sort(ordem),
      sub21: doClube(ac?.sub21[c]).map(linha).sort(ordem),
      sub18: doClube(ac?.sub18[c]).map(linha).sort(ordem),
    },
    staff: (e?.staff.porClube[c] ?? []).map((m) => ({ id: m.id, cargo: NOME_CARGO[m.cargo] ?? m.cargo, nome: m.nome, idade: m.idade, val: valoresStaff(w, olhar, m.id, c), filosofia: vistaFilosofia(w, c, m.estilo?.estilo, m.estilo?.esquema) })),
    quadro: e ? vistaQuadro(w, c, cUtil) : [],
    direccao: vistaDireccao(w, c, cUtil),
    restricoes: restricoesMercado(w, c),
    palmares: vistaPalmares(w, c, registos, t),
  };
}

export function vistaCalendario(w: World, c: number, dia: number, t: Temporada | null): VistaCalendario {
  const inicio = t ? t.base : dia, fim = inicio + CALENDARIO.semanas_por_epoca * 7 - 1;
  const m = w.mercado;
  const janela: number[] = [];
  if (m) for (let d = inicio; d <= fim; d++) if (m.janelaAberta(c, d)) janela.push(d);
  const selecoes = Object.fromEntries(w.selecoes?.diasSelecoes(inicio, fim + 31) ?? []) as Record<number, string>;
  const paragens = Object.keys(selecoes).map(Number);
  const aberta = m ? m.janelaAberta(c, dia) : false;
  let d = dia;
  while (m && m.janelaAberta(c, d + 1) === aberta && d - dia < 400) d++;
  const jogos = t ? jogosDoClube(w, t, c) : [];
  // Amigáveis da pré-temporada (15/12/2026): no calendário, com o resultado quando já se jogaram.
  if (w.pretemporada?.c === c) for (const p of w.pretemporada.planos.values()) for (const a of p.amigaveis) {
    if (a.dia < inicio || a.dia > fim) continue;
    const k = w.clubes[a.adv], r = a.resultado;
    jogos.push({ dia: a.dia, comp: 'amigavel', compNome: a.local === 'neutro' ? 'Amigável (digressão)' : 'Amigável', tipo: 'amig', casa: a.local !== 'fora', adv: k.nome, advId: k.id, advCores: k.cores,
      res: r ? `${r.gm}–${r.gs}` : '', resultado: !r ? '' : r.gm > r.gs ? 'V' : r.gm < r.gs ? 'D' : 'E', pub: r ? a.pub ?? null : null });
  }
  jogos.sort((x, y) => x.dia - y.dia);
  return { hoje: dia, inicio, fim, jogos, janela, paragens, selecoes, janelaAgora: { aberta, dias: d + 1 - dia } };
}

/** Ano da data (para os rótulos). */
export const anoDia = anoDe;
