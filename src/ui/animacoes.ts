// Animações dos jogadores no campo 3D (cilindros articulados): o pacote "Soccer Game Pack" do utilizador (Mixamo),
// convertido por scripts/animacoes/converter.mjs em posições de 19 articulações por clip (public/anim/anims.json).
// Só desenho: o motor decide onde cada jogador está, para onde olha e o que faz (os eventos de cada tick); aqui
// escolhe-se a animação — corrida pela velocidade e direcção em relação ao corpo, e uma animação de acção por evento
// (remate, passe, cabeceamento, desarme, defesa do GR, lançamento) — com transição suave entre elas.

import { aplicarPosesAlvo, poseConducao } from './posesAlvo.ts';

/** Índices das articulações no ficheiro (ordem do conversor). */
export const J = {
  anca: 0, peito: 1, pescoco: 2, cabeca: 3, topo: 4,
  ombroE: 5, cotoveloE: 6, maoE: 7, ombroD: 8, cotoveloD: 9, maoD: 10,
  ancaE: 11, joelhoE: 12, peE: 13, dedoE: 14, ancaD: 15, joelhoD: 16, peD: 17, dedoD: 18,
} as const;
const NJ = 19;

interface Clip { n: number; dur: number; dados: Float32Array }
export interface BancoAnimacoes { fps: number; clips: Map<string, Clip> }

/** Lê public/anim/anims.json (Int16 em mm → Float32 em m). Sem ficheiro ou com erro: null (ficam os cilindros simples). */
export async function carregarAnimacoes(baseUrl = ''): Promise<BancoAnimacoes | null> {
  try {
    const r = await fetch(`${baseUrl}anim/anims.json`);
    if (!r.ok) return null;
    const d = (await r.json()) as { fps: number; juntas: string[]; clips: Record<string, { n: number; dur: number; dados: string }> };
    if (d.juntas.length !== NJ) return null;
    const clips = new Map<string, Clip>();
    for (const [nome, c] of Object.entries(d.clips)) {
      const bin = atob(c.dados), i16 = new Int16Array(bin.length / 2);
      for (let i = 0; i < i16.length; i++) i16[i] = (bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) << 16 >> 16;
      const f = new Float32Array(i16.length);
      for (let i = 0; i < f.length; i++) f[i] = i16[i] / 1000;
      clips.set(nome, { n: c.n, dur: c.dur, dados: f });
    }
    // Poses-alvo do Anexo E1.6/E1.7 (src/ui/posesAlvo.ts): os clips são corrigidos uma vez, aqui.
    aplicarPosesAlvo(clips, d.fps);
    return { fps: d.fps, clips };
  } catch { return null; }
}

/** Pose de um clip no instante t (s): 19 × (x, y, z) em m, interpolada entre imagens. */
function amostrar(b: BancoAnimacoes, nome: string, t: number, ciclo: boolean, out: Float32Array) {
  const c = b.clips.get(nome);
  if (!c) return false;
  let u = t * b.fps;
  const ult = c.n - 1;
  u = ciclo ? ((u % ult) + ult) % ult : Math.max(0, Math.min(ult, u));
  const i0 = Math.floor(u), i1 = Math.min(ult, i0 + 1), f = u - i0, d = c.dados;
  const a = i0 * NJ * 3, z = i1 * NJ * 3;
  for (let k = 0; k < NJ * 3; k++) out[k] = d[a + k] + (d[z + k] - d[a + k]) * f;
  return true;
}

/** Acção (animação de uma vez) por evento do motor. `inicio`: onde começa o clip (s), para o toque na bola coincidir
 *  com o evento (a preparação do gesto fica antes); `dur`: quanto tempo se mostra. */
interface Accao { clip: string; inicio: number; dur: number }
/** Instante (s do clip) em que o pé chega à bola, medido nos clips (DECISIONS 247/248). */
export const CONTACTO: Record<string, number> = { kick_soccerball: 0.15, kick_soccerball_2: 0.15, strike_foward_jog: 0.45, soccer_penalty_kick: 0.75, receive_soccerball: 0.35 };
// Inícios medidos nos clips (o instante em que o pé vai mais à frente ou a cabeça mais abaixo, menos ~0,2 s).
const ACCOES: Record<string, Accao> = {
  // Contacto medido nos clips (DECISIONS 247): o pé passa pela bola aos 0,15 s (passes), 0,45 s (remate em corrida),
  // 0,75 s (penálti), 0,35 s (recepção); o clip começa ~0,1 s antes, para se ver o pé a chegar à bola.
  passe: { clip: 'kick_soccerball', inicio: 0.05, dur: 0.5 },
  passe_longo: { clip: 'kick_soccerball_2', inicio: 0.05, dur: 0.45 },
  remate: { clip: 'strike_foward_jog', inicio: 0.35, dur: 0.8 },
  remate_parado: { clip: 'kick_soccerball_2', inicio: 0.05, dur: 0.6 },
  penalti: { clip: 'soccer_penalty_kick', inicio: 0.65, dur: 0.85 },
  cabeca: { clip: 'header_soccerball', inicio: 0.45, dur: 0.9 },
  recepcao: { clip: 'receive_soccerball', inicio: 0.28, dur: 0.6 },
  desarme: { clip: 'soccer_tackle', inicio: 0.75, dur: 1.5 },
  falta_sofrida: { clip: 'soccer_trip', inicio: 0.25, dur: 1.4 },
  lancamento: { clip: 'throw_in', inicio: 0.5, dur: 1.4 },
  gr_mergulho: { clip: 'goalkeeper_diving_save', inicio: 0.95, dur: 1.7 },
  gr_agarra: { clip: 'goalkeeper_catch', inicio: 0.4, dur: 1.0 },
  // Defesa alta com uma mão (E1.7): salto com o braço esticado; o ponto mais alto é aos 1,4 s do clip.
  gr_alta: { clip: 'goalkeeper_catch_3', inicio: 1.0, dur: 1.0 },
  gr_passe: { clip: 'goalkeeper_pass', inicio: 0.15, dur: 0.6 },
  gr_pontape: { clip: 'goalkeeper_drop_kick', inicio: 1.75, dur: 0.9 },
};
/** Velocidade natural de cada corrida do pacote (m/s, medida pelos pés no chão): o ritmo do clip segue a velocidade
 *  real do jogador (um sprint de 8 m/s corre o clip ~3× mais depressa). */
const VEL_CLIP: Record<string, number> = {
  jog_forward: 2.44, jog_forward_diagonal: 2.46, jog_forward_diagonal_2: 2.14, jog_strafe_left: 2.93, jog_strafe_right: 2.37,
  jog_backward: 2.17, jog_backward_diagonal: 2.13, jog_backward_diagonal_2: 2.56, goalkeeper_sidestep: 2.22, goalkeeper_sidestep_2: 2.37,
};
const PARADO_MS = 0.6, MISTURA_S = 0.18;

/** Estado de animação de um jogador. `vf`/`vl`: velocidade suavizada; `cand`/`tCand`: corrida candidata e há quanto
 *  tempo se mantém (só se troca quando é estável); `misturaS`: duração da transição em curso. */
interface Estado { base: string; tBase: number; acc: Accao | null; tAcc: number; ant: Float32Array; tMistura: number; misturaS: number; vf: number; vl: number; cand: string; tCand: number }
/** Suavização da velocidade (s), tempo mínimo de uma corrida candidata antes de trocar (s) e transições (s). */
const SUAVE_V_S = 0.3, ESTAVEL_S = 0.22, MISTURA_CORRIDA_S = 0.3;

/** Animações de todos os jogadores: escolhe e avança a animação de cada um e devolve a pose (no referencial do jogador). */
export class Animador {
  private est = new Map<string, Estado>();
  private tmp = new Float32Array(NJ * 3);
  private tmp2 = new Float32Array(NJ * 3);
  private tmp3 = new Float32Array(NJ * 3);
  private ultimoTick = -1;
  constructor(private b: BancoAnimacoes) {}

  /** Recomeça (corte entre lances, replay: o tempo do jogo andou para trás ou saltou). */
  reiniciar() { this.est.clear(); this.ultimoTick = -1; }

  /** Eventos do tick → acções. `gr`: ids dos guarda-redes; `repAnt`: a reposição na fotografia anterior. */
  eventos(tick: number, ev: { tipo: string; jogador?: string; outro?: string; subtipo?: string }[], gr: Set<string>, repAnt: string | null, vel: (id: string) => number, longe: (id: string) => boolean, alta: (id: string) => boolean = () => false) {
    if (tick === this.ultimoTick) return;
    this.ultimoTick = tick;
    for (const e of ev) {
      const j = e.jogador;
      if (!j) continue;
      let a: Accao | null = null;
      if (e.tipo === 'preparacao' && !(e.subtipo ?? '').startsWith('REMATAR')) {
        // Armar o passe (DECISIONS 248): o gesto começa já, para o pé chegar à bola quando ela parte (fim da preparação).
        const [tipo, ts] = (e.subtipo ?? '').split(':'), t = Number(ts ?? 0.1);
        const b = gr.has(j) ? (repAnt ? ACCOES.gr_pontape : ACCOES.gr_passe) : /LONGO|FLANCO|CRUZAMENTO|ALIVIAR|_AR/.test(tipo) ? ACCOES.passe_longo : ACCOES.passe;
        const c = CONTACTO[b.clip];
        if (c !== undefined) { const inicio = Math.max(0, c - t); a = { clip: b.clip, inicio, dur: b.inicio + b.dur - inicio }; }
      } else if (e.tipo === 'passe' || e.tipo === 'cruzamento' || e.tipo === 'alivio') {
        // Se já está a armar este passe, o gesto continua (o toque é a meio dele).
        const s = this.est.get(j);
        if (s?.acc && (s.acc.clip === ACCOES.passe.clip || s.acc.clip === ACCOES.passe_longo.clip) && s.tAcc < s.acc.dur) continue;
        a = repAnt === 'lancamento' ? ACCOES.lancamento : gr.has(j) ? (repAnt ? ACCOES.gr_pontape : ACCOES.gr_passe)
          : e.subtipo === 'PASSE_LONGO' || e.subtipo === 'MUDANCA_FLANCO' || e.subtipo === 'CRUZAMENTO' || e.tipo !== 'passe' ? ACCOES.passe_longo : ACCOES.passe;
      } else if (e.tipo === 'preparacao') {
        // Armar o remate (DECISIONS 243/247): o gesto começa antes, para o pé chegar à bola quando ela parte (contacto
        // medido: 0,45 s no remate em corrida, 0,15 s no parado); mostra-se a preparação toda.
        const t = Number((e.subtipo ?? '').split(':')[1] ?? 0.3), b = vel(j) > 2.5 ? ACCOES.remate : ACCOES.remate_parado;
        const contacto = b === ACCOES.remate ? 0.45 : 0.15, inicio = Math.max(0, contacto - t);
        a = { clip: b.clip, inicio, dur: b.dur + Math.max(0, b.inicio - inicio) };
      } else if (e.tipo === 'remate') {
        // Se já está a armar este remate, o gesto continua (não recomeça no toque).
        const s = this.est.get(j);
        if (s?.acc && e.subtipo !== 'CABECA' && e.subtipo !== 'PENALTI' && (s.acc.clip === ACCOES.remate.clip || s.acc.clip === ACCOES.remate_parado.clip) && s.tAcc < s.acc.dur) continue;
        a = e.subtipo === 'CABECA' ? ACCOES.cabeca : e.subtipo === 'PENALTI' ? ACCOES.penalti : vel(j) > 2.5 ? ACCOES.remate : ACCOES.remate_parado;
      }
      else if (e.tipo === 'cabeceamento') a = ACCOES.cabeca;
      // Amago de remate: o gesto do remate começa e é cortado antes do toque (DECISIONS 245).
      else if (e.tipo === 'finta' && e.subtipo === 'FAKE_REMATE') a = { clip: ACCOES.remate_parado.clip, inicio: 0, dur: 0.32 };
      else if (e.tipo === 'recepcao' && vel(j) < 3) { const s = this.est.get(j); if (s?.acc?.clip === ACCOES.recepcao.clip && s.tAcc < s.acc.dur) continue; a = ACCOES.recepcao; }
      else if (e.tipo === 'desarme' || e.tipo === 'falta') { a = ACCOES.desarme; if (e.tipo === 'falta' && e.outro) this.iniciar(e.outro, ACCOES.falta_sofrida); }
      else if (e.tipo === 'defesa') a = longe(j) ? ACCOES.gr_mergulho : alta(j) ? ACCOES.gr_alta : ACCOES.gr_agarra;
      if (a) this.iniciar(j, a);
    }
  }

  /**
   * Recepção antecipada (DECISIONS 248): a bola chega daqui a `t` s — o gesto começa já, para o pé a encontrar no
   * contacto do clip. Só uma vez por passe.
   */
  receber(id: string, t: number) {
    const s = this.est.get(id), a = ACCOES.recepcao, c = CONTACTO[a.clip];
    if (s?.acc?.clip === a.clip && s.tAcc < s.acc.dur) return;
    const inicio = Math.max(0, c - t);
    this.iniciar(id, { clip: a.clip, inicio, dur: a.inicio + a.dur - inicio });
  }
  /** Acção em curso de um jogador (clip e tempo dentro da acção). */
  accao(id: string): { clip: string; tAcc: number; inicio: number } | null { const s = this.est.get(id); return s?.acc ? { clip: s.acc.clip, tAcc: s.tAcc, inicio: s.acc.inicio } : null; }
  /** Pontas dos pés (E, D: x lado, z frente, m) num instante de um clip — onde o pé toca a bola. */
  pontasNoClip(clip: string, t: number): [[number, number], [number, number]] | null {
    const out = new Float32Array(NJ * 3);
    if (!amostrar(this.b, clip, t, false, out)) return null;
    return [[out[3 * J.dedoE], out[3 * J.dedoE + 2]], [out[3 * J.dedoD], out[3 * J.dedoD + 2]]];
  }

  private iniciar(id: string, a: Accao) {
    const s = this.est.get(id);
    if (!s) { this.est.set(id, novoEstado('offensive_idle', a)); return; }
    this.congelar(s, MISTURA_S);
    s.acc = a; s.tAcc = 0;
  }
  /** Guarda a pose actual (já misturada, se houver uma transição a meio) para misturar com a seguinte. */
  private congelar(s: Estado, dur: number) {
    this.poseBruta(s, this.tmp3);
    if (s.tMistura > 0) { const w = s.tMistura / s.misturaS; for (let k = 0; k < this.tmp3.length; k++) this.tmp3[k] = this.tmp3[k] * (1 - w) + s.ant[k] * w; }
    s.ant.set(this.tmp3); s.tMistura = dur; s.misturaS = dur;
  }

  private poseBruta(s: Estado, out: Float32Array) {
    if (s.acc) amostrar(this.b, s.acc.clip, s.acc.inicio + s.tAcc, false, out);
    else amostrar(this.b, s.base, s.tBase, true, out);
  }

  /**
   * Avança `dt` (s de jogo) e devolve a pose do jogador. `vf`/`vl`: velocidade (m/s) para a frente e para a esquerda,
   * no referencial do corpo; `gr`: guarda-redes; `comBola`: leva a bola (condução em corrida baixa, E1.6 pose 3).
   */
  pose(id: string, dt: number, vf: number, vl: number, gr: boolean, comBola = false): Float32Array {
    let s = this.est.get(id);
    if (!s) { s = novoEstado(escolherBase(vf, vl, Math.hypot(vf, vl), gr, null), null); s.vf = vf; s.vl = vl; this.est.set(id, s); }
    // Velocidade suavizada: a posição do motor muda a 10 Hz e oscila; sem isto a corrida trocava aos solavancos.
    const a = 1 - Math.exp(-dt / SUAVE_V_S);
    s.vf += (vf - s.vf) * a; s.vl += (vl - s.vl) * a;
    const v = Math.hypot(s.vf, s.vl);
    // Corrida candidata (com histerese entre parado e a correr); só se troca quando se mantém ESTAVEL_S.
    const cand = escolherBase(s.vf, s.vl, v, gr, s.base);
    if (cand !== s.cand) { s.cand = cand; s.tCand = 0; } else s.tCand += dt;
    if (s.acc && s.tAcc >= s.acc.dur) { this.congelar(s, MISTURA_S); s.acc = null; }
    if (!s.acc && s.cand !== s.base && s.tCand >= ESTAVEL_S) {
      this.congelar(s, MISTURA_CORRIDA_S);
      // Mantém a fase da passada (as pernas não saltam de posição ao mudar de direcção).
      const dA = this.b.clips.get(s.base)?.dur ?? 1, dN = this.b.clips.get(s.cand)?.dur ?? 1;
      if (VEL_CLIP[s.base] && VEL_CLIP[s.cand]) s.tBase = ((s.tBase / dA) % 1) * dN;
      s.base = s.cand;
    }
    const ritmo = VEL_CLIP[s.base] ? Math.max(0.5, Math.min(3.2, v / VEL_CLIP[s.base])) : 1;
    s.tBase += dt * ritmo;
    if (s.acc) s.tAcc += dt;
    this.poseBruta(s, this.tmp);
    // Condução: a postura sobe aos poucos com a velocidade (de 1,5 a 3,5 m/s) e não mexe nos gestos.
    if (comBola && !s.acc && VEL_CLIP[s.base]) poseConducao(this.tmp, Math.max(0, Math.min(1, (v - 1.5) / 2)));
    if (s.tMistura > 0) {
      s.tMistura = Math.max(0, s.tMistura - dt);
      // Transição suave (ease in-out) entre a pose guardada e a actual.
      const u = 1 - s.tMistura / s.misturaS, w = 1 - u * u * (3 - 2 * u);
      for (let k = 0; k < this.tmp.length; k++) this.tmp2[k] = this.tmp[k] * (1 - w) + s.ant[k] * w;
      return this.tmp2;
    }
    return this.tmp;
  }
}

function novoEstado(base: string, acc: Accao | null): Estado {
  return { base, tBase: 0, acc, tAcc: 0, ant: new Float32Array(NJ * 3), tMistura: 0, misturaS: MISTURA_S, vf: 0, vl: 0, cand: base, tCand: 0 };
}

/** Corrida/parado pela velocidade e direcção em relação ao corpo (8 direcções, como no pacote). */
function escolherBase(vf: number, vl: number, v: number, gr: boolean, actual: string | null): string {
  // Histerese: parado começa a correr acima de 0,9 m/s e quem corre só pára abaixo de 0,45 m/s.
  const parado = actual !== null && !VEL_CLIP[actual];
  if (v < (parado ? 0.9 : actual === null ? PARADO_MS : 0.45)) return gr ? 'goalkeeper_idle' : 'offensive_idle';
  if (gr && v < 3 && Math.abs(vl) > Math.abs(vf)) return vl > 0 ? 'goalkeeper_sidestep' : 'goalkeeper_sidestep_2';
  // Direcções medidas nos clips: "diagonal" = frente-direita, "diagonal_2" = frente-esquerda; atrás, ao contrário.
  const a = Math.atan2(vl, vf) * (180 / Math.PI); // 0 = frente, 90 = esquerda
  if (a > -22.5 && a <= 22.5) return 'jog_forward';
  if (a > 22.5 && a <= 67.5) return 'jog_forward_diagonal_2';
  if (a < -22.5 && a >= -67.5) return 'jog_forward_diagonal';
  if (a > 67.5 && a <= 112.5) return 'jog_strafe_left';
  if (a < -67.5 && a >= -112.5) return 'jog_strafe_right';
  if (a > 112.5 && a <= 157.5) return 'jog_backward_diagonal_2';
  if (a < -112.5 && a >= -157.5) return 'jog_backward_diagonal';
  return 'jog_backward';
}
