// Fase 6 do motor 2D (docs/tactics/MOTOR_2D.md, secção 13): o jogo do utilizador no modo detalhado corre no motor 2D
// táctico. Este módulo liga os dois mundos:
//   - Lado (o onze escolhido, com ratings e modificadores) → equipa do Motor2D (atributos reais do plantel, condição,
//     posição e papel de cada lugar, estilo do treinador);
//   - registo do Motor2D → resumo do jogo (golos, marcadores, assistências, remates, cartões, minutos) que o registo de
//     estatísticas da época (registarLado) usa em vez do sorteio do modo rápido.
// Os modificadores do modo rápido (moral, forma, treinador, forma da época, correcção da deriva) e a vantagem de jogar
// em casa entram como um factor sobre os atributos: a força relativa das equipas é a mesma nos dois modos.
import { ORIENTACOES } from '../config/balneario.ts';
import { SUBSTITUICOES } from '../config/criterioTreinador.ts';
import { maxTrocas, situacao, troca } from './criterio.ts';
import { modificadorCasa, N23 } from '../economia/infra23.ts';
import { ctClube } from '../staff/efeitos.ts';
import { staff2D } from './staffJogo.ts';
import { ATRIBUTOS, N_ATR, OCULTOS, N_OCU } from '../config/atributos.ts';
import { MARCADORES, type TipoMarcador } from '../config/accoes.ts';
import { PAPEIS, POSICOES } from '../config/papeis.ts';
import { ESTILOS_2D, type Estilo2D } from '../config/match2d/estilos.ts';
import { AJUSTE_GOLOS, JOGO_2D, TREINADOR_2D, FILME_2D, TACTICA_JOGO, SALTAR_2D } from '../config/match2d/fase6.ts';
import { numerosDoClube } from '../players/numeros.ts';
import { AUTORES, RAPIDO } from '../config/motor.ts';
import { revelacao } from './autores.ts';
import { Rng } from '../core/rng.ts';
import { Notas2D, golo as autoriaGolo } from './notas2d.ts';
import { Motor2D, type Config2D } from '../engine/match2d/Motor2D.ts';
import { SUBS_CARGA } from '../config/rotacao.ts';
import { cargaEm, efeitoJogador, factorAtributo } from './carga.ts';
import { EFEITO_CARGA } from '../config/cargaFisica.ts';
import type { JogadorBase2D, Evento2D } from '../engine/match2d/tipos.ts';
import type { World } from '../engine/world.ts';
import { extraDeSaida, minutosMax, planoSubstituicoes, probLesaoJogo, xgJogo, type Lado } from './rapido.ts';

const TICKS_90 = 54000;

/** O que o jogo 2D deixa para a época (por lado: 0 = casa, 1 = fora). Os jogadores vão pelo índice no PlayerStore. */
export interface Resumo2D {
  golos: [number, number];
  xg: [number, number];
  remates: [number, number];
  marcadores: [number[], number[]];
  assistencias: [number[], number[]];
  rematesPor: [[number, number][], [number, number][]];
  amarelos: [number[], number[]];
  vermelhos: [number[], number[]];
  /** Minutos jogados pelos titulares (quem sai ou é expulso joga até esse minuto). */
  minutos: [[number, number][], [number, number][]];
  /** 17/12/2026 (centro de jogo). Gravações antigas não têm estes campos. Suplentes que entraram (jogador, lugar, minutos),
   *  lesionados no jogo, notas finais de quem jogou, lances para o ecrã e as estatísticas finais. */
  entradas?: [[number, number, number][], [number, number, number][]];
  lesoes?: [number[], number[]];
  notas?: [[number, number][], [number, number][]];
  lances?: Lance2D[];
  estat?: EstatJogo2D;
  /** Mudanças tácticas dos treinadores durante o jogo (18/12/2026). */
  tacticas?: { e: 0 | 1; min: number; de: string; para: string; motivo: string }[];
  /** Penáltis defendidos por cada equipa no tempo normal (Prompt 31). */
  defendidos?: [number, number];
}

/** Um lance do jogo para o ecrã: golo (a = assistência), autogolo, cartões, substituição (j entra, a sai), lesão. */
export interface Lance2D { min: number; e: 0 | 1; tipo: 'golo' | 'autogolo' | 'amarelo' | 'segundo_amarelo' | 'vermelho' | 'sub' | 'lesao'; j: number; a?: number; penalti?: boolean; /** Golo nascido de um canto ou livre perto da baliza (Prompt 31). */ bp?: 'canto' | 'livre' }

/** Estatísticas de equipa (casa, fora) num momento do jogo. Posse em %. */
export interface EstatJogo2D { posse: [number, number]; remates: [number, number]; aBaliza: [number, number]; xg: [number, number]; cantos: [number, number];
  faltas: [number, number]; amarelos: [number, number]; vermelhos: [number, number]; passes: [number, number]; certos: [number, number]; foras: [number, number] }

/** Configuração completa do jogo do utilizador: os suplentes e o risco de lesão de cada jogador (por 90 minutos). */
export interface ConfigJogo2D extends Config2D { bancos?: [JogadorBase2D[], JogadorBase2D[]]; pLesao?: Record<string, number>;
  /** Adaptabilidade (1–20) do treinador de cada equipa, para as mudanças tácticas durante o jogo (18/12/2026). */
  adaptabilidade?: [number, number];
  /** Golos esperados do jogo inteiro pelo modelo rápido calibrado (19/12/2026): base do «Saltar para o fim». */
  xgEsperado?: [number, number];
  /** Prompt 32: por titular, pontos a mais na prioridade de saída (sempre; e com o jogo ganho depois dos 60) e limite de minutos. */
  saida?: Record<string, [number, number, number]>;
  /** Suplentes que o treinador se comprometeu a usar (30/12/2026): entram primeiro, por equipa. */
  entram?: [string[], string[]] }

/** Filme do jogo para o centro de jogo (enviado aos pedaços enquanto o dia corre). */
export interface PessoaFilme { id: string; nome: string; numero: number; pos: string }
export interface CabecalhoFilme { equipas: [{ nome: string; formacao: string; jogadores: PessoaFilme[]; banco: PessoaFilme[] }, { nome: string; formacao: string; jogadores: PessoaFilme[]; banco: PessoaFilme[] }] }
/** Acontecimento do motor (tick, tipo, equipa, quem, o outro, subtipo). No golo: o outro é a assistência e o subtipo
 *  AUTOGOLO ou PENALTI. */
export type EventoFilme = [number, string, 0 | 1, string, string, string];
export interface PedacoFilme {
  /** Primeiro segundo deste pedaço e posições a cada segundo: 22 lugares (casa 0–10, fora 11–21) e a bola, x e y em dm
   *  (-32768 = fora de campo). */
  desde: number; pos: Int16Array;
  eventos: EventoFilme[];
  /** Estatísticas e notas ao fim de cada minuto deste pedaço. */
  estat: { min: number; e: EstatJogo2D; notas: [string, number][] }[];
  fim: boolean;
}

/** Factor de força de um lado: os modificadores do modo rápido, a força relativa ao adversário (amplificada: no motor 2D
 *  a diferença de atributos sozinha pesa menos do que no modo rápido) e, para a equipa da casa, a vantagem de casa. */
export function factorForca(lado: Lado, outro: Lado, casa: boolean, neutro: boolean): number {
  const base = lado.ratings.forcaAtaque + lado.ratings.forcaDefesa;
  const efectiva = lado.forcaAtaque + lado.forcaDefesa, adv = outro.forcaAtaque + outro.forcaDefesa;
  // A carga física (Prompt 32) entra jogador a jogador, nos atributos: sai daqui para não contar duas vezes.
  const mods = base > 0 ? efectiva / base - (lado.parcelas?.carga ?? 0) : 1;
  const f = 1 + (mods - 1) * JOGO_2D.peso_modificadores;
  const relativa = adv > 0 ? Math.pow((2 * efectiva) / (efectiva + adv), JOGO_2D.amplificacao) : 1;
  return f * relativa * (casa && !neutro ? 1 + JOGO_2D.vantagem_casa : 1);
}

/** Estilo 2D do treinador do clube (o perfil é um dos 8 estilos; senão, o neutro). */
export function estilo2D(w: World, c: number): Estilo2D {
  const p = w.motor!.treinadores[c]?.perfil;
  return p && p in ESTILOS_2D && p !== 'neutro' ? (p as Estilo2D) : 'neutro';
}

/** Factor dos golos de uma equipa no motor 2D: esperados ÷ o que ela lá costuma criar (AJUSTE_GOLOS). */
export function factorGolos(estilo: string, contra: string, esperado: number): number {
  const A = AJUSTE_GOLOS, x = Math.max(0.2, esperado);
  return Math.max(A.limites[0], Math.min(A.limites[1], x ** (1 - A.expoente) / Math.exp(A.base + (A.ataque[estilo] ?? 0) + (A.contra[contra] ?? 0))));
}

/** CT do treinador do clube por fase (src/coaches/ct.ts); sem treinador, a equipa aplica o estilo por inteiro. */
export const ct2D = (w: World, c: number) => ctClube(w, c);

/** Jogador do Motor2D (atributos com o factor do jogo, ocultos, pés, condição) num lugar com posição e papel. */
function jogadorBase2D(w: World, j: number, factor: number, dia: number, numero: number, pos: string, papel: string, lado: Lado): JogadorBase2D {
  const st = w.jogadores!;
  const attrs: Record<string, number> = {}, ida = lado.viagem?.ida, efeito = efeitoJogador(st, j, dia, ida), condicao = cargaEm(st, j, dia, ida).c / 100;
  for (let a = 0; a < N_ATR; a++) {
    const id = ATRIBUTOS[a].id, f = factor * factorAtributo(id, efeito), F = JOGO_2D.finalizacao, x = st.atr[j * N_ATR + a];
    attrs[id] = Math.max(1, Math.min(JOGO_2D.atributo_max, (JOGO_2D.atributos_finalizacao.includes(id) ? F.base + F.por_ponto * x + (pos === 'PL' ? F.ponta : 0) : x) * f));
  }
  // Revelação da época (29/12/2026): quem marca mais do que os atributos dizem.
  const rv = revelacao(w, j);
  if (rv) for (const [id, x] of Object.entries(AUTORES.revelacao.atributos)) attrs[id] = Math.min(JOGO_2D.atributo_max, attrs[id] + rv * x);
  // Ocultos (pressão, consistência, jogos importantes, …) e pés: as acções do 2D lêem-nos como os outros motores.
  const ocultos: Record<string, number> = {};
  for (let o = 0; o < N_OCU; o++) ocultos[OCULTOS[o].id] = st.ocu[j * N_OCU + o];
  return { id: `j${j}`, nome: st.nomes[j], numero, pos, papel, attrs, ocultos, peFraco: Math.min(st.peEsq[j], st.peDir[j]), peForte: Math.max(st.peEsq[j], st.peDir[j]),
    condicao: Math.max(EFEITO_CARGA.minimo_2d, Math.min(1, condicao)) };
}

/** Números das camisolas do clube (17/12/2026); sem clube ou sem número, o lugar na ficha de jogo. */
function numeros2D(w: World, lado: Lado): (j: number, k: number) => number {
  const m = lado.clube >= 0 && w.jogadores ? numerosDoClube(w, lado.clube) : null;
  return (j, k) => m?.get(j) || k;
}

/** Equipa do Motor2D a partir de um lado preparado. */
export function equipa2D(w: World, lado: Lado, factor: number, dia: number): JogadorBase2D[] {
  const onze = lado.escolha.onze, num = numeros2D(w, lado);
  return onze.jogadores.map((j, k) => jogadorBase2D(w, j, factor, dia, num(j, k + 1), onze.formacao.lugares[k].pos, PAPEIS[onze.papeis[k]].id, lado));
}

/** Suplentes do Motor2D (posição natural; ao entrar ficam com o lugar, a posição e o papel de quem sai). */
function banco2D(w: World, lado: Lado, factor: number, dia: number): JogadorBase2D[] {
  const st = w.jogadores!, num = numeros2D(w, lado);
  return lado.escolha.banco.map((j, k) => ({ ...jogadorBase2D(w, j, factor, dia, num(j, 12 + k), POSICOES[st.posNat[j]], 'nenhum', lado), ...(st.idade(j, dia) <= SUBSTITUICOES.idade_jovem ? { jovem: true } : {}) }));
}

/** Marcadores de bolas paradas fixados pelo utilizador no seu clube (ids do Motor2D); os outros clubes: o melhor pela acção. */
function marcadores2D(w: World, c: number) {
  const r: Partial<Record<TipoMarcador, string>> = {};
  for (const t of Object.keys(MARCADORES) as TipoMarcador[]) { const j = w.motor!.marcadorFixo(c, t); if (j !== undefined) r[t] = `j${j}`; }
  return Object.keys(r).length ? r : undefined;
}

/** Configuração do jogo 2D (determinística: a mesma configuração dá sempre o mesmo jogo). */
export function configJogo2D(w: World, casa: Lado, fora: Lado, neutro: boolean, dia: number, semente: string): ConfigJogo2D {
  const nome = (c: number) => w.clubes[c].nome;
  const e23 = w.economia, mc = !neutro && e23 && casa.clube < e23.clubes.n ? modificadorCasa(e23.clubes.p23, casa.clube * N23) : 1;
  // Prompt 23: relvado, estado do estádio e pista mexem pouco na vantagem de casa (metade do efeito no modo rápido).
  const fc = factorForca(casa, fora, true, neutro) * (1 + (mc * (neutro ? 1 : casa.ambiente ?? 1) - 1) / 2), ff = factorForca(fora, casa, false, neutro);
  const bancos: [JogadorBase2D[], JogadorBase2D[]] = [banco2D(w, casa, fc, dia), banco2D(w, fora, ff, dia)];
  const pLesao: Record<string, number> = {}, saida: Record<string, [number, number, number]> = {};
  for (const [lado, banco] of [[casa, bancos[0]], [fora, bancos[1]]] as const) {
    for (const j of lado.escolha.onze.jogadores) pLesao[`j${j}`] = probLesaoJogo(w, j, lado.clube, dia, lado.viagem?.ida).p;
    for (const b of banco) pLesao[b.id] = probLesaoJogo(w, idx(b.id), lado.clube, dia, lado.viagem?.ida).p;
    // Prompt 32, 4.4: quem convém tirar primeiro e quem tem minutos limitados.
    const x = extraDeSaida(w.jogadores!, lado, dia);
    for (const j of lado.escolha.onze.jogadores) { const m = minutosMax(w.jogadores!, lado, j); saida[`j${j}`] = [x(j, 0, 0) / 100, x(j, 9, 90) / 100, m]; }
  }
  const entram = [casa, fora].map((l) => (l.escolha.entram ?? []).map((j) => `j${j}`)) as [string[], string[]];
  const esperado = xgJogo(w, casa, fora, neutro, Rng.de(0, 'xg2d', semente)).map((x) => Math.round(x * 1000) / 1000) as [number, number];
  const [ec, ef] = [estilo2D(w, casa.clube), estilo2D(w, fora.clube)];
  return {
    semente, bancos, pLesao, saida, ...(entram[0].length || entram[1].length ? { entram } : {}), xgEsperado: esperado, adaptabilidade: [w.motor!.treinadores[casa.clube]?.atributos.adaptabilidade ?? 10, w.motor!.treinadores[fora.clube]?.atributos.adaptabilidade ?? 10],
    equipas: [
      { nome: nome(casa.clube), formacao: casa.escolha.onze.formacao.id, estilo: ec, golos: factorGolos(ec, ef, esperado[0]), ct: ct2D(w, casa.clube), staff: staff2D(casa.staff, ct2D(w, casa.clube)), jogadores: equipa2D(w, casa, fc, dia), marcadores: marcadores2D(w, casa.clube) },
      { nome: nome(fora.clube), formacao: fora.escolha.onze.formacao.id, estilo: ef, golos: factorGolos(ef, ec, esperado[1]), ct: ct2D(w, fora.clube), staff: staff2D(fora.staff, ct2D(w, fora.clube)), jogadores: equipa2D(w, fora, ff, dia), marcadores: marcadores2D(w, fora.clube) },
    ],
  };
}

const idx = (id: string | undefined) => (id && id.startsWith('j') ? Number(id.slice(1)) : -1);

/** Resumo a partir do registo de eventos (marcadores, assistências, remates, cartões, minutos). */
export function resumir(registo: Evento2D[], estat: { golos: [number, number]; xg: [number, number]; remates: [number, number] }, titulares?: [number[], number[]]): Resumo2D {
  const r: Resumo2D = { golos: [estat.golos[0], estat.golos[1]], xg: [estat.xg[0], estat.xg[1]], remates: [estat.remates[0], estat.remates[1]],
    marcadores: [[], []], assistencias: [[], []], rematesPor: [[], []], amarelos: [[], []], vermelhos: [[], []], minutos: [[], []] };
  const equipaDe = new Map<number, 0 | 1>();
  const remates: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  const expulsoAos = new Map<number, number>();
  for (let i = 0; i < registo.length; i++) {
    const x = registo[i], j = idx(x.jogador);
    if (j >= 0 && (x.tipo === 'passe' || x.tipo === 'recepcao' || x.tipo === 'remate')) equipaDe.set(j, x.equipa);
    if (x.tipo === 'remate' && j >= 0) remates[x.equipa].set(j, (remates[x.equipa].get(j) ?? 0) + 1);
    if (x.tipo === 'golo') {
      // Autogolo: quem tocou por último é da outra equipa — não há marcador.
      if (j < 0 || (equipaDe.get(j) ?? x.equipa) !== x.equipa) continue;
      r.marcadores[x.equipa].push(j);
      // Assistência: o último passe de um colega para o marcador, sem toque adversário pelo meio (até 15 s antes).
      for (let k = i - 1; k >= 0 && x.tick - registo[k].tick <= 150; k--) {
        const y = registo[k];
        if (y.equipa !== x.equipa && (y.tipo === 'intercepcao' || y.tipo === 'desarme' || y.tipo === 'recepcao')) break;
        if (y.tipo === 'passe' || y.tipo === 'cruzamento') {
          if (idx(y.outro) === j || (y.tipo === 'cruzamento' && idx(y.jogador) !== j)) { const a = idx(y.jogador); if (a >= 0 && a !== j) r.assistencias[x.equipa].push(a); }
          break;
        }
      }
    }
    if (x.tipo === 'cartao' && j >= 0) {
      if (x.subtipo === 'AMARELO' || x.subtipo === 'SEGUNDO_AMARELO') r.amarelos[x.equipa].push(j);
    }
    if (x.tipo === 'expulsao' && j >= 0) { r.vermelhos[x.equipa].push(j); expulsoAos.set(j, Math.round(x.tick / 600)); }
  }
  for (const e of [0, 1] as const) {
    r.rematesPor[e] = [...remates[e].entries()];
    for (const j of titulares?.[e] ?? []) r.minutos[e].push([j, expulsoAos.get(j) ?? 90]);
  }
  return r;
}

const FORA = -32768;
const EVENTOS_FILME = new Set(['passe', 'cruzamento', 'remate', 'golo', 'poste', 'defesa', 'desarme', 'intercepcao', 'falta', 'fora_de_jogo', 'cartao', 'penalti', 'expulsao',
  'substituicao', 'lesao', 'drible', 'cabeceamento', 'bloqueio', 'alivio', 'intervalo']);

function estatAgora(x: Motor2D['estado']['estat']): EstatJogo2D {
  const p = x.posse[0] + x.posse[1], par = (a: [number, number]) => [a[0], a[1]] as [number, number];
  const posse0 = p > 0 ? Math.round((100 * x.posse[0]) / p) : 50;
  return { posse: [posse0, 100 - posse0], remates: par(x.remates), aBaliza: par(x.aBaliza), xg: [Math.round(x.xg[0] * 100) / 100, Math.round(x.xg[1] * 100) / 100], cantos: par(x.cantos),
    faltas: par(x.faltas), amarelos: par(x.amarelos), vermelhos: par(x.vermelhos), passes: par(x.passes), certos: par(x.certos), foras: par(x.forasDeJogo) };
}

const pessoa = (p: JogadorBase2D): PessoaFilme => ({ id: p.id, nome: p.nome, numero: p.numero, pos: p.pos });
const grupo = (pos: string) => (pos === 'GR' ? 'G' : ['DC', 'DD', 'DE', 'ALD', 'ALE'].includes(pos) ? 'D' : ['MDC', 'MC', 'MO'].includes(pos) ? 'M' : 'A');

/**
 * O jogo do utilizador por inteiro (17/12/2026, centro de jogo): o motor 2D com o treinador a mexer (substituições dos
 * mais cansados entre os minutos de RAPIDO.minuto_sub, lesões sorteadas minuto a minuto e trocadas se houver
 * substituições), notas ao vivo e, se pedido, o filme aos pedaços. Tudo determinístico pela configuração.
 */
export function jogarCompleto(cfg: ConfigJogo2D, emitir?: { cabecalho(c: CabecalhoFilme): void; pedaco(p: PedacoFilme): void }): Resumo2D {
  const jg = iniciarJogoCompleto(cfg, emitir);
  jg.avancar(TICKS_90);
  return jg.resumo();
}

/** O mesmo jogo por blocos (19/12/2026): `avancar(n)` joga n ticks; quem conduz pode ceder a vez entre blocos (o worker
 *  ouve o «Saltar para o fim»). `terminarRapido()` acaba o que falta sem o motor 2D (golos pelo ritmo de xG, substituições
 *  planeadas): só quando o utilizador salta. Sem saltar, o resultado é exactamente o de `jogarCompleto`. */
export interface JogoCompleto { readonly acabou: boolean; readonly tick: number; avancar(n: number): void; terminarRapido(): void; resumo(): Resumo2D }

export function iniciarJogoCompleto(cfg: ConfigJogo2D, emitir?: { cabecalho(c: CabecalhoFilme): void; pedaco(p: PedacoFilme): void }): JogoCompleto {
  const m = new Motor2D(cfg), s = m.estado;
  const rng = Rng.de(0, 'treinador2d', cfg.semente ?? '');
  const notas = new Notas2D();
  const slots = cfg.equipas.map((q) => q.jogadores.map((p) => p.id));
  const posSlot = cfg.equipas.map((q) => q.jogadores.map((p) => p.pos));
  cfg.equipas.forEach((q, e) => q.jogadores.forEach((p) => notas.entrar(p.id, p.pos, e as 0 | 1)));
  const bancos = (cfg.bancos ?? [[], []]).map((b) => [...b]);
  const max = RAPIDO.substituicoes_max;
  const plano = bancos.map((b, e) => {
    const p = planoSubstituicoes(rng, b.length).sort((x, y) => x - y), n = Math.min(b.length, cfg.entram?.[e].length ?? 0), M = ORIENTACOES.aposta.minuto - ORIENTACOES.aposta.antecipa;
    for (let k = 0; k < n; k++) p[k] = Math.min(p[k] ?? M, M);
    return p;
  });
  /** O próximo suplente prometido que ainda está no banco. */
  const prometido = (e: number) => (cfg.entram?.[e].length ? bancos[e].find((p) => cfg.entram![e].includes(p.id)) : undefined);
  const feitas = [0, 0], pendentes: { e: 0 | 1; sai: string; lesao: boolean; /** Tick do pedido. */ em: number }[] = [];
  const lesionados = new Set<string>(), entrou = new Map<string, number>(), saiu = new Map<string, number>();
  const subs: { e: 0 | 1; min: number; sai: string; entra: string; lesao: boolean; lugar: number }[] = [];
  const emCampo = () => s.jogadores.map((j) => j.id);
  const T = TACTICA_JOGO, mudancas = [0, 0], jogadoresAntes = [11, 11], ja = [new Set<string>(), new Set<string>()];
  const tacticas: { e: 0 | 1; min: number; de: string; para: string; motivo: string }[] = [];
  const restam = (e: number) => plano[e].length - feitas[e] - pendentes.filter((x) => x.e === e).length > 0 || (feitas[e] + pendentes.filter((x) => x.e === e).length < max && bancos[e].length > pendentes.filter((x) => x.e === e).length);
  // 25/12/2026: as substituições seguem o resultado (src/match/criterio.ts): quem sai e quem entra.
  const trocas = [{} as Record<string, number>, {} as Record<string, number>];
  const situ = (e: number) => situacao(s.estat.golos[e] - s.estat.golos[1 - e], s.tick / 600);
  const trocaDe = (e: number) => { const x = situ(e), tr = (trocas[e][x] ?? 0) < maxTrocas(x) ? troca(x) : null; return tr && bancos[e].some((p) => grupo(p.pos) === tr.entra) ? tr : null; };
  const maisCansado = <P extends { pos: string; condicao: number }>(e: number, js: P[]): P | undefined => {
    const S = SUBS_CARGA.poupar, k = s.estat.golos[e] - s.estat.golos[1 - e] >= S.diferenca && s.tick / 600 >= S.minuto ? 1 : 0, v = (x: P) => x.condicao - (cfg.saida?.[(x as unknown as { id: string }).id]?.[k] ?? 0);
    const o = [...js].sort((a, b) => v(a) - v(b)), pr = prometido(e);
    if (pr) return o.find((j) => j.pos === pr.pos) ?? o.find((j) => grupo(j.pos) === grupo(pr.pos)) ?? o[0];
    const tr = trocaDe(e);
    return (tr && o.find((j) => grupo(j.pos) === tr.sai)) || o[0];
  };
  const escolher = (e: number, pos: string, lesao = false) => {
    const b = bancos[e];
    const pr = pos !== 'GR' ? prometido(e) : undefined;
    if (pr && (!lesao || grupo(pr.pos) === grupo(pos))) return b.splice(b.indexOf(pr), 1)[0];
    if (!lesao && pos !== 'GR') {
      const tr = trocaDe(e), x = situ(e);
      if (tr && tr.sai === grupo(pos)) { trocas[e][x] = (trocas[e][x] ?? 0) + 1; return b.splice(b.findIndex((p) => grupo(p.pos) === tr.entra), 1)[0]; }
      const jv = x === 'decidido' ? b.findIndex((p) => p.jovem && grupo(p.pos) === grupo(pos)) : -1;
      if (jv >= 0) return b.splice(jv, 1)[0];
    }
    let k = pos === 'GR' ? b.findIndex((x) => x.pos === 'GR') : b.findIndex((x) => x.pos === pos);
    if (k < 0 && pos !== 'GR') k = b.findIndex((x) => x.pos !== 'GR' && grupo(x.pos) === grupo(pos));
    if (k < 0 && pos !== 'GR') k = b.findIndex((x) => x.pos !== 'GR');
    return k < 0 ? null : b.splice(k, 1)[0];
  };
  // Filme
  const passo = FILME_2D.passo_ticks, pedacoTicks = FILME_2D.pedaco_minutos * 600;
  if (emitir) emitir.cabecalho({ equipas: cfg.equipas.map((q, e) => ({ nome: q.nome, formacao: q.formacao, jogadores: q.jogadores.map(pessoa), banco: (cfg.bancos?.[e] ?? []).map(pessoa) })) as CabecalhoFilme['equipas'] });
  let pos: number[] = [], evs: EventoFilme[] = [], est: PedacoFilme['estat'] = [], desde = 0, lidoFilme = 0, penaltiFilme = -1;
  const porId = new Map<string, number>();
  const fotografar = () => {
    porId.clear();
    for (let e = 0; e < 2; e++) slots[e].forEach((id, k) => porId.set(id, e * 11 + k));
    const f = new Array(44).fill(FORA);
    for (const j of s.jogadores) { const k = porId.get(j.id); if (k !== undefined) { f[2 * k] = Math.round(j.p.x * 10); f[2 * k + 1] = Math.round(j.p.y * 10); } }
    pos.push(...f, Math.round(s.bola.p.x * 10), Math.round(s.bola.p.y * 10));
  };
  let t = 0;
  const passoTick = () => {
    m.passo();
    notas.ler(m.registo, emCampo);
    // Substituições pendentes: só com a bola parada (e nunca num penálti). Excepção (01/01/2027): quem o treinador prometeu lançar não
    // espera mais de `antecipa` minutos por uma paragem, desde que não saia quem tem a bola.
    const parada = !!s.reposicao && s.reposicao.tipo !== 'penalti';
    const jaChega = (x: (typeof pendentes)[number]) => !s.reposicao && !x.lesao && s.tick - x.em >= 600 * ORIENTACOES.aposta.antecipa && s.bola.dono !== x.sai && !!prometido(x.e);
    if (pendentes.length && (parada || pendentes.some(jaChega))) {
      for (const x of pendentes.splice(0)) {
        if (!parada && !jaChega(x)) { pendentes.push(x); continue; }
        const k = slots[x.e].indexOf(x.sai);
        if (k < 0 || !s.jogadores.some((j) => j.id === x.sai)) continue;
        const b = escolher(x.e, posSlot[x.e][k], x.lesao);
        if (!b) { if (x.lesao) m.lesao(x.sai, true); continue; }
        if (!m.substituir(x.sai, b)) continue;
        const min = Math.min(90, Math.floor(s.tick / 600) + 1);
        slots[x.e][k] = b.id; feitas[x.e]++;
        notas.entrar(b.id, posSlot[x.e][k], x.e); entrou.set(b.id, min); saiu.set(x.sai, min);
        subs.push({ e: x.e, min, sai: x.sai, entra: b.id, lesao: x.lesao, lugar: k });
      }
    }
    if (s.tick % 600 === 0) {
      const minuto = s.tick / 600;
      // Lesões (sorteio minuto a minuto pelo risco por 90 minutos).
      for (const j of [...s.jogadores]) {
        if (lesionados.has(j.id) || !rng.chance((cfg.pLesao?.[j.id] ?? 0) / 90)) continue;
        lesionados.add(j.id);
        const e = j.equipa, troca = minuto < 90 && feitas[e] + pendentes.filter((x) => x.e === e).length < max && bancos[e].length > pendentes.filter((x) => x.e === e).length;
        m.lesao(j.id, !troca);
        if (troca) pendentes.push({ e, sai: j.id, lesao: true, em: s.tick });
      }
      // Mudanças tácticas (18/12/2026): expulsão, a perder tarde (atacar) ou a ganhar tarde (fechar), pelo perfil do treinador.
      if (minuto < 90) for (const e of [0, 1] as const) {
        if (mudancas[e] >= T.max_mudancas) continue;
        const eq = s.equipas[e], emJogo = s.jogadores.filter((j) => j.equipa === e).length, dif = s.estat.golos[e] - s.estat.golos[1 - e];
        const estilo = cfg.equipas[e].estilo, ofens = T.estilos_ofensivos.includes(estilo), defens = T.estilos_defensivos.includes(estilo);
        // Conhecimento táctico (Prompt 31): quem sabe mais percebe mais cedo que o plano não está a resultar.
        const rev = cfg.equipas[e].staff?.revisao ?? 0;
        const p = T.prob_minuto * (cfg.adaptabilidade?.[e] ?? 10) / 20;
        let nova: string | undefined, motivo = '';
        if (emJogo < 11 && emJogo < jogadoresAntes[e]) { nova = dif > 0 && minuto >= T.minuto_defender ? T.fechar.defensivo : T.com_dez[eq.formacao]; motivo = 'INFERIORIDADE'; }
        else if (dif < 0 && minuto >= T.minuto_atacar + rev && rng.chance(p * (ofens ? T.perfil : 1))) { nova = T.atacar[eq.formacao]; motivo = 'ATACAR'; }
        else if (dif > 0 && dif <= 2 && minuto >= T.minuto_defender + rev && !ja[e].has('FECHAR') && rng.chance(p * (defens ? T.perfil : 1))) { nova = defens ? T.fechar.defensivo : T.fechar.outros; motivo = 'FECHAR'; }
        jogadoresAntes[e] = emJogo;
        if (!nova || nova === eq.formacao || ja[e].has(motivo + nova)) continue;
        const antes = eq.formacao, ids = m.reorganizar(e, nova);
        mudancas[e]++; ja[e].add(motivo); ja[e].add(motivo + nova);
        tacticas.push({ e, min: minuto, de: antes, para: nova, motivo });
        if (emitir) evs.push([s.tick, 'tactica', e, '', motivo, `${nova}|${ids.join(',')}`]);
      }
      // Minutos limitados (Prompt 32: regresso de lesão ou pedido do presidente): sai no seu limite, se houver banco.
      if (cfg.saida && minuto < 90) for (const j of [...s.jogadores]) {
        if (minuto < (cfg.saida[j.id]?.[2] ?? 90) || entrou.has(j.id) || pendentes.some((x) => x.sai === j.id) || !restam(j.equipa)) continue;
        if (bancos[j.equipa].length > pendentes.filter((x) => x.e === j.equipa).length) {
          pendentes.push({ e: j.equipa, sai: j.id, lesao: false, em: s.tick });
          // O guarda-redes não dá o lugar a um suplente prometido: gasta a troca seguinte, e não a dele (02/01/2027).
          if (j.pos === 'GR' && prometido(j.equipa)) plano[j.equipa].splice(bancos[j.equipa].filter((p) => cfg.entram![j.equipa].includes(p.id)).length, 1);
          else plano[j.equipa].shift();
        }
      }
      // Substituições planeadas: o jogador de campo mais cansado (sem os já pedidos).
      for (const e of [0, 1] as const) {
        while (plano[e].length && plano[e][0] <= minuto && restam(e)) {
          plano[e].shift();
          const ja = new Set(pendentes.map((x) => x.sai));
          const c = maisCansado(e, s.jogadores.filter((j) => j.equipa === e && j.pos !== 'GR' && !ja.has(j.id) && !entrou.has(j.id)));
          if (c && bancos[e].length > pendentes.filter((x) => x.e === e).length) pendentes.push({ e, sai: c.id, lesao: false, em: s.tick });
        }
      }
    }
    if (emitir) {
      if (s.tick % passo === 0) fotografar();
      for (; lidoFilme < m.registo.length; lidoFilme++) {
        const x = m.registo[lidoFilme];
        if (!EVENTOS_FILME.has(x.tipo)) continue;
        if (x.tipo === 'remate') penaltiFilme = x.subtipo === 'PENALTI' ? x.tick + SALTAR_2D.penalti_ticks : -1;
        // Golo: o outro é quem assistiu; o subtipo diz se foi autogolo ou de penálti.
        if (x.tipo === 'golo') { const g = autoriaGolo(m.registo, lidoFilme); evs.push([x.tick, 'golo', x.equipa, x.jogador ?? '', g.assistencia ?? '', g.autogolo ? 'AUTOGOLO' : x.tick <= penaltiFilme ? 'PENALTI' : '']); }
        else evs.push([x.tick, x.tipo, x.equipa, x.jogador ?? '', x.outro ?? '', x.subtipo ?? '']);
      }
      if (s.tick % 600 === 0) est.push({ min: s.tick / 600, e: estatAgora(s.estat), notas: [...notas.nota].map(([id, n]) => [id, Math.round(n * 10) / 10] as [string, number]) });
      if (s.tick % pedacoTicks === 0 || t === TICKS_90 - 1) {
        emitir.pedaco({ desde, pos: Int16Array.from(pos), eventos: evs, estat: est, fim: t === TICKS_90 - 1 });
        desde = s.tick / passo; pos = []; evs = []; est = [];
      }
    }
  };
  /** Saltar (19/12/2026): o resto do jogo sem o motor 2D. Golos: Poisson pelo ritmo de xG (o do jogo até aqui, misturado
   *  com o esperado pela força das equipas em campo), marcadores pelo peso da posição; as substituições planeadas
   *  fazem-se no minuto previsto. Determinístico pela semente da configuração e pelo tick em que se saltou. */
  const terminarRapido = () => {
    if (t >= TICKS_90) return;
    const R = SALTAR_2D, rr = Rng.de(0, 'saltar2d', cfg.semente ?? '', t);
    const resto = (TICKS_90 - t) / TICKS_90, jogado = Math.max(R.minimo_jogado, t / TICKS_90);
    // Base (19/12/2026): os golos esperados do modelo rápido calibrado (o dos outros jogos), com um tecto; com menos de
    // onze em campo, proporcional aos que restam. O ritmo do próprio jogo pesa mais quanto mais se jogou.
    const emCampoE = (e: number) => s.jogadores.filter((j) => j.equipa === e).length;
    const esperado = (e: number) => Math.min(R.xg_max, cfg.xgEsperado?.[e] ?? R.golos_base) * Math.pow(emCampoE(e) / Math.max(1, emCampoE(1 - e)), R.expoente_inferioridade);
    const peso = Math.min(R.peso_jogo_max, t / TICKS_90);
    const lam = [0, 1].map((e) => resto * ((1 - peso) * esperado(e) + peso * Math.min(R.xg_max, s.estat.xg[e] / jogado)));
    // Acontecimentos que faltam, por minuto: substituições planeadas e golos.
    const evts: { tick: number; e: 0 | 1; golo: boolean }[] = [];
    for (const e of [0, 1] as const) {
      const n = rr.poisson(lam[e]);
      for (let k = 0; k < n; k++) evts.push({ tick: rr.int(t + 1, TICKS_90 - 1), e, golo: true });
      for (const minuto of plano[e]) if (minuto * 600 > t) evts.push({ tick: minuto * 600, e, golo: false });
    }
    evts.sort((a, b) => a.tick - b.tick || a.e - b.e || Number(a.golo) - Number(b.golo));
    const novos: Evento2D[] = [];
    const pesoPos = (pos: string) => R.peso_marcador[pos] ?? R.peso_marcador_outros;
    for (const x of evts) {
      s.tick = x.tick;
      const js = s.jogadores.filter((j) => j.equipa === x.e);
      if (!x.golo) {
        if (!restam(x.e)) continue;
        const c = maisCansado(x.e, js.filter((j) => j.pos !== 'GR' && !entrou.has(j.id)));
        if (!c) continue;
        // O motor reaproveita o objecto de quem sai para quem entra: guardar o id antes de substituir.
        const sai = c.id, k = slots[x.e].indexOf(sai), b = k >= 0 ? escolher(x.e, posSlot[x.e][k]) : null;
        if (!b || !m.substituir(sai, b)) continue;
        const min = Math.min(90, Math.floor(x.tick / 600) + 1);
        slots[x.e][k] = b.id; feitas[x.e]++;
        notas.entrar(b.id, posSlot[x.e][k], x.e); entrou.set(b.id, min); saiu.set(sai, min);
        subs.push({ e: x.e, min, sai, entra: b.id, lesao: false, lugar: k });
        if (emitir) evs.push([x.tick, 'substituicao', x.e, b.id, sai, '']);
        continue;
      }
      let tot = 0; for (const j of js) tot += pesoPos(j.pos);
      let r = rr.next() * tot, marc = js[js.length - 1];
      for (const j of js) { r -= pesoPos(j.pos); if (r <= 0) { marc = j; break; } }
      const outros = js.filter((j) => j !== marc && j.pos !== 'GR');
      const ass = outros.length && rr.chance(R.prob_assistencia) ? outros[rr.int(0, outros.length - 1)] : null;
      const xg = R.xg_golo;
      if (ass) novos.push({ tick: x.tick - 20, tipo: 'passe', equipa: x.e, jogador: ass.id, outro: marc.id, x: ass.p.x, y: ass.p.y });
      novos.push({ tick: x.tick - 5, tipo: 'remate', equipa: x.e, jogador: marc.id, x: marc.p.x, y: marc.p.y, previsto: xg });
      novos.push({ tick: x.tick, tipo: 'golo', equipa: x.e, jogador: marc.id, x: marc.p.x, y: marc.p.y });
      m.registo.push(...novos.splice(0));
      s.estat.golos[x.e]++; s.estat.remates[x.e]++; s.estat.aBaliza[x.e]++; s.estat.xg[x.e] += xg;
      if (emitir) evs.push([x.tick, 'golo', x.e, marc.id, ass?.id ?? '', '']);
    }
    // Restantes remates e xG esperados (sem golo), para as estatísticas finais não ficarem paradas.
    for (const e of [0, 1] as const) { s.estat.remates[e] += Math.round(lam[e] / R.xg_por_remate); s.estat.aBaliza[e] += Math.round(R.a_baliza * lam[e] / R.xg_por_remate); s.estat.xg[e] += lam[e] * R.xg_sem_golo; }
    // O resto das estatísticas (19/12/2026): o ritmo do jogo até aqui misturado com o de um jogo típico do motor, pelo
    // tempo que falta. A posse segue a do jogo (ou a força relativa, se mal começou).
    const E = s.estat as unknown as Record<string, [number, number]>;
    const xgT = (cfg.xgEsperado?.[0] ?? 1) + (cfg.xgEsperado?.[1] ?? 1);
    for (const e of [0, 1] as const) {
      const domina = Math.max(R.posse_limites[0], Math.min(R.posse_limites[1], 0.5 + R.posse_por_xg * ((cfg.xgEsperado?.[e] ?? 1) / Math.max(0.1, xgT) - 0.5)));
      for (const [k, tipico] of Object.entries(R.tipico)) {
        if (!E[k]) continue;
        const ritmo = (1 - peso) * tipico * (k === 'passes' || k === 'certos' ? 2 * domina : 1) + peso * (E[k][e] / jogado);
        E[k][e] += Math.round(resto * ritmo);
      }
    }
    E.certos[0] = Math.min(E.certos[0], E.passes[0]); E.certos[1] = Math.min(E.certos[1], E.passes[1]);
    { const p = E.posse[0] + E.posse[1], f0 = p > 0 && peso > 0 ? E.posse[0] / p : 0.5, d0 = 0.5 + R.posse_por_xg * ((cfg.xgEsperado?.[0] ?? 1) / Math.max(0.1, xgT) - 0.5);
      const alvo = (1 - peso) * Math.max(R.posse_limites[0], Math.min(R.posse_limites[1], d0)) + peso * f0, add = (TICKS_90 - t);
      E.posse[0] += Math.round(add * alvo); E.posse[1] += Math.round(add * (1 - alvo)); }
    // Amarelos que faltam: pelo ritmo típico, a jogadores em campo pesados pela posição (nunca um segundo amarelo aqui).
    for (const e of [0, 1] as const) {
      const n = rr.poisson(resto * R.amarelos_90);
      for (let k = 0; k < n; k++) {
        const js = s.jogadores.filter((j) => j.equipa === e && !j.amarelos);
        if (!js.length) break;
        let tot = 0; for (const j of js) tot += R.peso_cartao[j.pos] ?? 1;
        let r = rr.next() * tot, alvo = js[js.length - 1];
        for (const j of js) { r -= R.peso_cartao[j.pos] ?? 1; if (r <= 0) { alvo = j; break; } }
        const tk = rr.int(t + 1, TICKS_90 - 1);
        alvo.amarelos = (alvo.amarelos ?? 0) + 1; E.amarelos[e]++; E.faltas[e]++;
        m.registo.push({ tick: tk, tipo: 'cartao', equipa: e, jogador: alvo.id, x: alvo.p.x, y: alvo.p.y, subtipo: 'AMARELO' });
        if (emitir) evs.push([tk, 'cartao', e, alvo.id, '', 'AMARELO']);
      }
    }
    if (emitir) evs.sort((a, b) => a[0] - b[0]);
    s.tick = TICKS_90;
    notas.ler(m.registo, emCampo);
    t = TICKS_90;
    if (emitir) {
      est.push({ min: 90, e: estatAgora(s.estat), notas: [...notas.nota].map(([id, n]) => [id, Math.round(n * 10) / 10] as [string, number]) });
      emitir.pedaco({ desde, pos: Int16Array.from(pos), eventos: evs, estat: est, fim: true });
      pos = []; evs = []; est = [];
    }
  };
  return {
    get acabou() { return t >= TICKS_90; },
    get tick() { return t; },
    avancar(n: number) { for (let k = 0; k < n && t < TICKS_90; k++, t++) passoTick(); },
    terminarRapido,
    resumo: () => resumoFinal(),
  };
  function resumoFinal(): Resumo2D {
  const tit = cfg.equipas.map((q) => q.jogadores.map((p) => idx(p.id))) as [number[], number[]];
  const r = resumir(m.registo, s.estat, tit);
  // Minutos: quem saiu joga até sair; quem entrou, desde que entrou (até ser expulso, se for).
  const expulso = new Map<string, number>();
  for (const x of m.registo) if (x.tipo === 'expulsao' && x.jogador) expulso.set(x.jogador, Math.round(x.tick / 600));
  r.minutos = tit.map((ids) => ids.map((j) => [j, saiu.get(`j${j}`) ?? expulso.get(`j${j}`) ?? 90] as [number, number])) as Resumo2D['minutos'];
  r.entradas = [[], []];
  for (const x of subs) {
    r.entradas[x.e].push([idx(x.entra), x.lugar, (saiu.get(x.entra) ?? expulso.get(x.entra) ?? 90) - x.min]);
  }
  r.lesoes = [[], []];
  for (const x of m.registo) if (x.tipo === 'lesao' && x.jogador) r.lesoes[x.equipa].push(idx(x.jogador));
  const jogou = new Map<string, number>();
  for (const e of [0, 1]) for (const [j, mins] of r.minutos[e]) jogou.set(`j${j}`, mins);
  for (const e of [0, 1]) for (const [j, , mins] of r.entradas[e]) jogou.set(`j${j}`, mins);
  const finais = notas.fechar(r.golos, jogou);
  r.notas = [[], []];
  const equipaDe = new Map<string, 0 | 1>();
  cfg.equipas.forEach((q, e) => q.jogadores.forEach((p) => equipaDe.set(p.id, e as 0 | 1)));
  for (const x of subs) equipaDe.set(x.entra, x.e);
  for (const [id, n] of finais) r.notas[equipaDe.get(id)!].push([idx(id), n]);
  // Lances para o ecrã.
  const L: Lance2D[] = [];
  const minDe = (tick: number) => Math.min(90, Math.floor(tick / 600) + 1);
  let penaltiAte = -1, bpAte = -1, bpDe: 0 | 1 = 0, bpTipo: 'canto' | 'livre' = 'canto';
  const defendidos: [number, number] = [0, 0];
  for (let i = 0; i < m.registo.length; i++) {
    const x = m.registo[i], j = idx(x.jogador);
    if (x.tipo === 'remate') penaltiAte = x.subtipo === 'PENALTI' ? x.tick + SALTAR_2D.penalti_ticks : -1;
    if (x.tipo === 'defesa' && x.tick <= penaltiAte) defendidos[x.equipa]++;
    if (x.tipo === 'reposicao') { bpAte = x.subtipo === 'canto' || (x.subtipo === 'livre' && Math.abs(x.x - 52.5) > 17.5) ? x.tick + SALTAR_2D.bola_parada_ticks : -1; bpDe = x.equipa; bpTipo = x.subtipo === 'livre' ? 'livre' : 'canto'; }
    if (x.tipo === 'golo') {
      const g = autoriaGolo(m.registo, i);
      L.push(g.autogolo ? { min: minDe(x.tick), e: x.equipa, tipo: 'autogolo', j } : { min: minDe(x.tick), e: x.equipa, tipo: 'golo', j, a: g.assistencia ? idx(g.assistencia) : undefined, penalti: x.tick <= penaltiAte || undefined, ...(x.tick <= bpAte && x.equipa === bpDe && x.tick > penaltiAte ? { bp: bpTipo } : {}) });
    } else if (x.tipo === 'cartao' && j >= 0) L.push({ min: minDe(x.tick), e: x.equipa, tipo: x.subtipo === 'SEGUNDO_AMARELO' ? 'segundo_amarelo' : x.subtipo === 'VERMELHO' ? 'vermelho' : 'amarelo', j });
    else if (x.tipo === 'substituicao') L.push({ min: minDe(x.tick), e: x.equipa, tipo: 'sub', j, a: idx(x.outro) });
    else if (x.tipo === 'lesao') L.push({ min: minDe(x.tick), e: x.equipa, tipo: 'lesao', j });
  }
  r.lances = L; r.defendidos = defendidos;
  r.estat = estatAgora(s.estat);
  if (tacticas.length) r.tacticas = tacticas;
  return r;
  }
}

/** Resumo completo (com os minutos dos titulares) de uma configuração jogada. */
export const jogarResumir = (cfg: ConfigJogo2D): Resumo2D => jogarCompleto(cfg);
