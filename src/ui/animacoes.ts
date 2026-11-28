// Animações dos jogadores no campo 3D (cilindros articulados): o pacote "Soccer Game Pack" do utilizador (Mixamo),
// convertido por scripts/animacoes/converter.mjs em posições de 19 articulações por clip (public/anim/anims.json).
// Só desenho: o motor decide onde cada jogador está, para onde olha e o que faz (os eventos de cada tick); aqui
// escolhe-se a animação — corrida pela velocidade e direcção em relação ao corpo, e uma animação de acção por evento
// (remate, passe, cabeceamento, desarme, defesa do GR, lançamento) — com transição suave entre elas.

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
// Inícios medidos nos clips (o instante em que o pé vai mais à frente ou a cabeça mais abaixo, menos ~0,2 s).
const ACCOES: Record<string, Accao> = {
  passe: { clip: 'kick_soccerball', inicio: 0, dur: 0.5 },
  passe_longo: { clip: 'kick_soccerball_2', inicio: 0.12, dur: 0.45 },
  remate: { clip: 'strike_foward_jog', inicio: 0.35, dur: 0.8 },
  remate_parado: { clip: 'kick_soccerball_2', inicio: 0.12, dur: 0.6 },
  penalti: { clip: 'soccer_penalty_kick', inicio: 0.62, dur: 0.85 },
  cabeca: { clip: 'header_soccerball', inicio: 0.45, dur: 0.9 },
  recepcao: { clip: 'receive_soccerball', inicio: 0.2, dur: 0.6 },
  desarme: { clip: 'soccer_tackle', inicio: 0.75, dur: 1.5 },
  falta_sofrida: { clip: 'soccer_trip', inicio: 0.25, dur: 1.4 },
  lancamento: { clip: 'throw_in', inicio: 0.5, dur: 1.4 },
  gr_mergulho: { clip: 'goalkeeper_diving_save', inicio: 0.95, dur: 1.7 },
  gr_agarra: { clip: 'goalkeeper_catch', inicio: 0.4, dur: 1.0 },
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

interface Estado { base: string; tBase: number; acc: Accao | null; tAcc: number; ant: Float32Array; tMistura: number }

/** Animações de todos os jogadores: escolhe e avança a animação de cada um e devolve a pose (no referencial do jogador). */
export class Animador {
  private est = new Map<string, Estado>();
  private tmp = new Float32Array(NJ * 3);
  private tmp2 = new Float32Array(NJ * 3);
  private ultimoTick = -1;
  constructor(private b: BancoAnimacoes) {}

  /** Recomeça (corte entre lances, replay: o tempo do jogo andou para trás ou saltou). */
  reiniciar() { this.est.clear(); this.ultimoTick = -1; }

  /** Eventos do tick → acções. `gr`: ids dos guarda-redes; `repAnt`: a reposição na fotografia anterior. */
  eventos(tick: number, ev: { tipo: string; jogador?: string; outro?: string; subtipo?: string }[], gr: Set<string>, repAnt: string | null, vel: (id: string) => number, longe: (id: string) => boolean) {
    if (tick === this.ultimoTick) return;
    this.ultimoTick = tick;
    for (const e of ev) {
      const j = e.jogador;
      if (!j) continue;
      let a: Accao | null = null;
      if (e.tipo === 'passe' || e.tipo === 'cruzamento' || e.tipo === 'alivio') {
        a = repAnt === 'lancamento' ? ACCOES.lancamento : gr.has(j) ? (repAnt ? ACCOES.gr_pontape : ACCOES.gr_passe)
          : e.subtipo === 'PASSE_LONGO' || e.subtipo === 'MUDANCA_FLANCO' || e.subtipo === 'CRUZAMENTO' || e.tipo !== 'passe' ? ACCOES.passe_longo : ACCOES.passe;
      } else if (e.tipo === 'remate') a = e.subtipo === 'CABECA' ? ACCOES.cabeca : e.subtipo === 'PENALTI' ? ACCOES.penalti : vel(j) > 2.5 ? ACCOES.remate : ACCOES.remate_parado;
      else if (e.tipo === 'cabeceamento') a = ACCOES.cabeca;
      else if (e.tipo === 'recepcao' && vel(j) < 3) a = ACCOES.recepcao;
      else if (e.tipo === 'desarme' || e.tipo === 'falta') { a = ACCOES.desarme; if (e.tipo === 'falta' && e.outro) this.iniciar(e.outro, ACCOES.falta_sofrida); }
      else if (e.tipo === 'defesa') a = longe(j) ? ACCOES.gr_mergulho : ACCOES.gr_agarra;
      if (a) this.iniciar(j, a);
    }
  }

  private iniciar(id: string, a: Accao) {
    const s = this.est.get(id);
    if (!s) { this.est.set(id, { base: 'offensive_idle', tBase: 0, acc: a, tAcc: 0, ant: new Float32Array(NJ * 3), tMistura: 0 }); return; }
    this.congelar(s);
    s.acc = a; s.tAcc = 0;
  }
  /** Guarda a pose actual para misturar com a seguinte (transição de MISTURA_S). */
  private congelar(s: Estado) { this.poseBruta(s, s.ant); s.tMistura = MISTURA_S; }

  private poseBruta(s: Estado, out: Float32Array) {
    if (s.acc) amostrar(this.b, s.acc.clip, s.acc.inicio + s.tAcc, false, out);
    else amostrar(this.b, s.base, s.tBase, true, out);
  }

  /**
   * Avança `dt` (s de jogo) e devolve a pose do jogador. `vf`/`vl`: velocidade (m/s) para a frente e para a esquerda,
   * no referencial do corpo; `gr`: guarda-redes.
   */
  pose(id: string, dt: number, vf: number, vl: number, gr: boolean): Float32Array {
    let s = this.est.get(id);
    const v = Math.hypot(vf, vl);
    const base = escolherBase(vf, vl, v, gr);
    if (!s) { s = { base, tBase: 0, acc: null, tAcc: 0, ant: new Float32Array(NJ * 3), tMistura: 0 }; this.est.set(id, s); }
    if (s.acc && s.tAcc >= s.acc.dur) { this.congelar(s); s.acc = null; }
    if (!s.acc && base !== s.base) { this.congelar(s); s.base = base; }
    const ritmo = VEL_CLIP[base] ? Math.max(0.5, Math.min(3.2, v / VEL_CLIP[base])) : 1;
    s.tBase += dt * ritmo;
    if (s.acc) s.tAcc += dt;
    this.poseBruta(s, this.tmp);
    if (s.tMistura > 0) {
      s.tMistura = Math.max(0, s.tMistura - dt);
      const w = s.tMistura / MISTURA_S;
      for (let k = 0; k < this.tmp.length; k++) this.tmp2[k] = this.tmp[k] * (1 - w) + s.ant[k] * w;
      return this.tmp2;
    }
    return this.tmp;
  }
}

/** Corrida/parado pela velocidade e direcção em relação ao corpo (8 direcções, como no pacote). */
function escolherBase(vf: number, vl: number, v: number, gr: boolean): string {
  if (v < PARADO_MS) return gr ? 'goalkeeper_idle' : 'offensive_idle';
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
