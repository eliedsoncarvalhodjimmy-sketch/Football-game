// Vistas da carga física (Prompt 32, secção 6): "Calendário e carga" e a parte física da ficha do jogador. Só leitura: as previsões correm
// numa cópia das medidas físicas (src/match/previsao.ts).
import { LEITURA } from '../config/cargaFisica.ts';
import { AVISOS_CARGA } from '../config/profundidade.ts';
import { POSICOES } from '../config/papeis.ts';
import { TENDENCIA } from '../config/rotacao.ts';
import { ORIENTACOES } from '../config/balneario.ts';
import { NIVEIS_VIAGEM, NIVEIS_VIAGEM_IDS, type NivelViagem } from '../config/viagens.ts';
import { politicaRotacao, type TipoOrientacao } from '../balneario/orientacoes.ts';
import { avisosCarga, jogosAFimDaEpoca, jogosSeguidos, parteDaEpoca, profundidadeActual, riscoCarga, type NivelRisco } from '../match/avisosCarga.ts';
import { cargaEm, diaEmQue, limiteMinutos } from '../match/carga.ts';
import { tendenciaRodar } from '../match/onze.ts';
import { preverCalendario } from '../match/previsao.ts';
import { jogosPrevistos, prontos } from '../mercado/profundidade.ts';
import { custoViagem, nivelDaViagem } from '../viagens/clubes.ts';
import { nomePais } from '../viagens/geo.ts';
import { impedimento, promessaTreinador } from '../balneario/apostas.ts';
import type { OrientacaoDada } from '../match/motorMundo.ts';
import { minutosEpoca, type ResumoCarga } from '../match/registoCarga.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { World } from '../engine/world.ts';
import { nomeCompCal } from './vistasClube.ts';

interface Nome { id: string; nome: string }
interface ViagemVista { para: string; km: number; fusos: number; nivel: string }
export interface JogoCargaVista {
  dia: number; comp: string; adv: string; cores: [string, string]; casa: boolean; importancia: number; descanso: number | null; viagem: ViagemVista | null;
  /** Onze (previsto ou o que jogou) com a condição à entrada; média e alterações face ao jogo anterior. */
  onze: (Nome & { pos: string; c: number })[]; media: number; entra: Nome[]; sai: (Nome & { motivo?: string })[]; res: string; frases: string[];
}
export interface EpocaCargaVista { epoca: string; liga: string; linhas: { nome: string; jogos: number; minutos: number; km: number; lesoes: number }[]; clube: ResumoCarga['clube']; media: ResumoCarga['media'] }
export interface VistaCarga {
  hoje: number; dias: number; proximos: JogoCargaVista[]; feitos: JogoCargaVista[]; avisos: { chave: string; texto: string }[];
  profundidade: { pos: string; titular: string; alternativa: string; jovem: string; pronta: boolean }[];
  plantel: { jogos: number; necessarios: [number, number]; prontos: number; lista: (Nome & { pos: string; c: number })[] };
  orientacoes: OrientacaoVista[]; prioridades: { id: string; nome: string }[]; minutos: number[];
  treinador: { nome: string; tendencia: number }; politicas: { id: string; nome: string }[];
  viagem: { escolha: NivelViagem | 'auto'; efectivo: string; opcoes: { id: NivelViagem | 'auto'; nome: string; texto: string; custo: number | null }[] };
  epocas: EpocaCargaVista[]; actual: EpocaCargaVista | null;
}
export const DIAS_CALENDARIO = 30;

export interface OrientacaoVista { tipo: TipoOrientacao; texto: string; decisao: 'aceita' | 'parcial' | 'ignora'; jogador?: string; formacao?: string; alvo?: string; minutos?: number; motivo?: string; data: string;
  /** 30/12/2026: o que o treinador prometeu, o que já cumpriu e porque não joga agora. */ ordem?: boolean; umJogo?: boolean; promessa?: string; conta?: string; aviso?: string }
/** Orientações dadas ao treinador actual e a resposta dele (as recusadas também, com o motivo). */
export function listaOrientacoes(w: World, c: number, dia: number): OrientacaoVista[] {
  const st = w.jogadores!, m = w.motor!, t = m.treinadores[c], N = (j?: number) => st.nomes[j ?? -1] ?? '';
  const texto = (x: OrientacaoDada) => x.tipo === 'mais_forte' ? 'Jogar com a equipa mais forte' : x.tipo === 'rodar' ? 'Fazer rotação' : x.ordem ? 'Minutos constantes aos jovens da academia' : x.tipo === 'jogador' ? `Utilizar mais ${N(x.j)}` : x.tipo === 'poupar' ? `Poupar ${N(x.j)}` : x.tipo === 'limitar' ? `Limitar ${N(x.j)} a ${x.minutos} minutos` : x.tipo === 'jovens' ? 'Apostar mais nos jovens' : x.tipo === 'academia' ? 'Apostar nos jovens da academia'
    : x.tipo === 'prioridade' ? `Prioridade: ${ORIENTACOES.prioridades[x.alvo ?? ''] ?? ''}` : x.tipo === 'rotacao' ? `Rotação: ${(ORIENTACOES.politicas[x.alvo ?? ''] ?? '').toLowerCase()}` : `Jogar em ${x.formacao}`;
  const s = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const extra = (x: OrientacaoDada) => {
    if (x.tipo === 'mais_forte' || x.tipo === 'rodar') return { promessa: x.umJogo ? 'Só no próximo jogo oficial.' : 'Em todos os jogos oficiais, até retirares a ordem.', ...(x.tipo === 'rodar' && x.jogos ? { conta: `No último jogo: ${s(x.alteracoes ?? 0, 'alteração', 'alterações')} ao onze.` } : {}) };
    const grupo = x.tipo === 'jovens' || x.tipo === 'academia', promessa = promessaTreinador(w, c, x);
    if (!promessa) return {};
    const aviso = x.tipo === 'jogador' ? impedimento(w, c, dia, x.j!) : undefined, n = x.jogos ?? 0, tit = x.tit ?? 0, min = Math.round(x.min ?? 0).toLocaleString('pt-PT');
    const conta = !n ? 'Ainda não houve jogos desde o pedido.' : grupo ? `Em ${s(n, 'jogo', 'jogos')}: ${s(tit, 'titularidade', 'titularidades')} e ${min} minutos, somando todos.` : `Em ${s(n, 'jogo', 'jogos')} em que podia jogar: ${tit} a titular, ${(x.usados ?? 0) - tit} a sair do banco, ${min} minutos.`;
    return { promessa, conta, ...(aviso ? { aviso: `Agora ${aviso}.` } : {}) };
  };
  return m.orientacoes.filter((x) => x.treinador === t.id).map((x) => ({ tipo: x.tipo, decisao: x.decisao, data: new Date(x.dia * 864e5).toISOString().slice(0, 10).split('-').reverse().join('/'), texto: texto(x), ...extra(x), ...(x.ordem ? { ordem: true } : {}), ...(x.umJogo ? { umJogo: true } : {}),
    ...(x.j !== undefined ? { jogador: st.ids[x.j] } : {}), ...(x.formacao ? { formacao: x.formacao } : {}), ...(x.alvo ? { alvo: x.alvo } : {}), ...(x.minutos ? { minutos: x.minutos } : {}), ...(x.motivo ? { motivo: x.motivo } : {}) }));
}
const epocaTxt = (a: number) => `${a}/${String((a + 1) % 100).padStart(2, '0')}`;

export function vistaCarga(w: World, c: number, dia: number, t: Temporada | null | undefined): VistaCarga {
  const st = w.jogadores!, R = w.carga, nome = (j: number): Nome => ({ id: st.ids[j] ?? '', nome: st.nomes[j] ?? '—' }), clube = (k: number) => w.clubes[k];
  const ult = R?.jogos.at(-1);
  let ant = ult?.dia;
  const prev = t ? preverCalendario(w, t, c, dia, DIAS_CALENDARIO) : [];
  const proximos = prev.map((g): JogoCargaVista => {
    const casa = g.j.casa === c, adv = clube(casa ? g.j.fora : g.j.casa), v = g.ctx.viagem, d = ant === undefined ? null : g.dia - ant;
    ant = g.dia;
    return { dia: g.dia, comp: nomeCompCal(t!, g.j.comp), adv: adv.nome, cores: adv.cores, casa, importancia: Math.round(100 * (g.ctx.importancia ?? 0.7)), descanso: d,
      viagem: v ? { para: nomePais(v.para), km: Math.round(v.km), fusos: Math.round(v.fusos * 10) / 10, nivel: NIVEIS_VIAGEM[v.nivel].nome } : null,
      onze: g.onze.map((j, k) => ({ ...nome(j), pos: POSICOES[st.posNat[j]], c: g.condicao[k] })), media: g.media, entra: g.mudancas.entra.map(nome), sai: g.mudancas.sai.map(nome), res: '', frases: [] };
  });
  const feitos = (R?.jogos ?? []).slice(-10).reverse().map((g): JogoCargaVista => ({ dia: g.dia, comp: t ? nomeCompCal(t, g.comp) : g.comp, adv: clube(g.adv).nome, cores: clube(g.adv).cores, casa: g.casa, importancia: g.importancia, descanso: g.descanso >= 99 ? null : g.descanso,
    viagem: g.viagem ? { para: nomePais(g.viagem.para), km: g.viagem.km, fusos: Math.round(g.viagem.fusos * 10) / 10, nivel: NIVEIS_VIAGEM[g.viagem.nivel as NivelViagem]?.nome ?? '' } : null,
    onze: g.onze.map((j, k) => ({ ...nome(j), pos: POSICOES[st.posNat[j]], c: g.condicao[k] })), media: Math.round(g.condicao.reduce((a, b) => a + b, 0) / Math.max(1, g.condicao.length)),
    entra: g.mudancas.filter((m) => m.entra >= 0).map((m) => nome(m.entra)), sai: g.mudancas.map((m) => ({ ...nome(m.sai), motivo: m.motivo })), res: g.golos ? `${g.golos[0]}–${g.golos[1]}` : '', frases: g.frases }));
  const pf = profundidadeActual(w, c), jp = jogosPrevistos(w, c), pr = prontos(w, c, jp), T = w.motor!.treinadores[c];
  const onde = proximos.find((g) => g.viagem)?.viagem ?? null, m = w.motor!;
  const epoca = (r: ResumoCarga): EpocaCargaVista => ({ epoca: epocaTxt(r.epoca), liga: r.liga, linhas: r.linhas.map((l) => ({ nome: l.nome, jogos: l.jogos, minutos: l.minutos, km: Math.round(l.km), lesoes: l.lesoes })), clube: r.clube, media: r.media });
  return {
    hoje: dia, dias: DIAS_CALENDARIO, proximos, feitos,
    avisos: t && R ? avisosCarga(w, c, dia, t.base, proximos[0]?.dia ?? dia).map((a) => ({ chave: a.chave, texto: a.texto })) : [],
    profundidade: pf.map((p) => ({ pos: p.pos, titular: st.nomes[p.titular] ?? '—', alternativa: st.nomes[p.alternativa] ?? '—', jovem: st.nomes[p.jovem] ?? '—', pronta: p.pronta || p.jovem >= 0 })),
    plantel: { jogos: jp, necessarios: pr.faixa, prontos: pr.n, lista: (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).sort((a, b) => st.posNat[a] - st.posNat[b] || st.ovrNat(b) - st.ovrNat(a)).map((j) => ({ ...nome(j), pos: POSICOES[st.posNat[j]], c: Math.round(cargaEm(st, j, dia).c) })) },
    orientacoes: listaOrientacoes(w, c, dia), prioridades: Object.entries(ORIENTACOES.prioridades).map(([id, n]) => ({ id, nome: n })), minutos: ORIENTACOES.limitar.minutos,
    treinador: { nome: T.nome, tendencia: Math.round(Math.max(0, Math.min(100, tendenciaRodar(T, politicaRotacao(w, c))))) }, politicas: Object.keys(TENDENCIA.politica).map((id) => ({ id, nome: ORIENTACOES.politicas[id] })),
    viagem: { escolha: m.nivelViagem ?? 'auto', efectivo: NIVEIS_VIAGEM[nivelDaViagem(w, c, 0.7)].nome,
      opcoes: [{ id: 'auto', nome: 'O clube decide', texto: 'conforme a riqueza do clube e a importância do jogo', custo: null }, ...NIVEIS_VIAGEM_IDS.map((id) => ({ id, nome: NIVEIS_VIAGEM[id].nome, texto: NIVEIS_VIAGEM[id].texto, custo: Math.round(custoViagem(onde?.km ?? 5000, id)) }))] },
    epocas: (R?.epocas ?? []).map(epoca).reverse(), actual: actual(w, c),
  };
}

/** A época em curso do plantel, por minutos (a comparação com a liga fica para o fim da época). */
function actual(w: World, c: number): EpocaCargaVista | null {
  const st = w.jogadores!, js = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c && (st.eJogos[j] > 0 || st.eLesoes[j] > 0)).sort((a, b) => minutosEpoca(st, b) - minutosEpoca(st, a) || a - b);
  if (!js.length) return null;
  const z = { jogos: 0, minutos: 0, km: 0, lesoes: 0, alteracoes: 0 };
  return { epoca: epocaTxt(w.epoca), liga: '', linhas: js.map((j) => ({ nome: st.nomes[j], jogos: st.eJogos[j] + st.eSelJogos[j], minutos: minutosEpoca(st, j), km: Math.round(st.eKm[j]), lesoes: st.eLesoes[j] })), clube: z, media: z };
}

export interface CargaJogadorVista {
  hist: { d: number; c: number; f: number; r: number; min: number }[]; minutos: number; jogos: number; previstos: number; seguidos: number; limite: number;
  /** Dia em que volta a 95 (null: já lá está); risco no próximo jogo; viagens distantes das últimas semanas. */
  voltaA95: number | null; risco: { x: number; nivel: NivelRisco }; viagens: { dia: number; km: number; para: string; fusos: number }[]; km: number;
}
export function cargaJogador(w: World, j: number, dia: number, base: number | undefined): CargaJogadorVista {
  const st = w.jogadores!, R = w.carga, hist = (R?.hist.get(j) ?? []).map((x) => ({ ...x })), agora = cargaEm(st, j, dia), v = diaEmQue(st, j, dia, LEITURA.alvo);
  return { hist, minutos: hist.reduce((s, x) => s + x.min, 0), jogos: st.eJogos[j] + st.eSelJogos[j], previstos: base === undefined ? 0 : jogosAFimDaEpoca(w, j, parteDaEpoca(dia, base)), seguidos: jogosSeguidos(w, j), limite: limiteMinutos(st, j),
    voltaA95: agora.c >= LEITURA.alvo ? null : v, risco: riscoCarga(w, j, dia), viagens: [...(R?.viagens.get(j) ?? [])].reverse().map((x) => ({ ...x, km: Math.round(x.km), para: x.para === 'SEL' ? 'Selecção' : nomePais(x.para) })), km: Math.round(st.eKm[j]) };
}
export const LIMITE_JOGOS = AVISOS_CARGA.jogos_epoca;
