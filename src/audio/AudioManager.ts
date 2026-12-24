// Prompt 10, Bloco 1: gestor de áudio único. Só ouve a interface (nunca o motor de simulação) e nunca lança erro —
// ficheiro em falta, sem suporte do navegador, ou contexto bloqueado é sempre silêncio. Web Audio API (AudioContext +
// GainNode por canal) para loops sem estalido; HTMLAudioElement só como alternativa se o Web Audio não existir. Em Node
// (testes) nenhum dos dois existe: a lógica de estado/volumes continua toda testável, a reprodução é um não-faz-nada.
import { AUDIO, CANAIS, type Canal } from '../config/audio.ts';
import { lerDefinicoes, gravarDefinicoes, type Armazenamento } from './persistencia.ts';
import { faixasGestao } from './playlist.ts';
import { CATALOGO_VAZIO, type Catalogo, type ContextoMusica, type IdCutscene, type DefinicoesAudio } from './tipos.ts';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Um som a tocar num canal (Web Audio): a sua fonte + o seu próprio ganho, para crossfade sem tocar no ganho do canal. */
interface Som { fonte: AudioBufferSourceNode | null; ganho: GainNode; terminou: boolean; inicioCtx: number;
  /** Em fluxo (AUDIO.canais_em_fluxo): o elemento <audio> e o nó que o liga ao Web Audio. */
  el?: HTMLAudioElement; no?: MediaElementAudioSourceNode }
/** O mesmo papel com o HTMLAudioElement como alternativa. */
interface SomHtml { el: HTMLAudioElement }

export class AudioManager {
  private def: DefinicoesAudio;
  private ctx: AudioContext | null = null;
  private mestre: GainNode | null = null;
  private ganhosCanal: Partial<Record<Canal, GainNode>> = {};
  private actuais: Partial<Record<Canal, Som>> = {};
  private actuaisHtml: Partial<Record<Canal, SomHtml>> = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private desbloqueado = false;
  private suspensoPeloUtilizador = false;
  /** O que está a tocar em cada canal agora (para saber se já está a tocar isto, e não voltar a trocar sem necessidade). */
  private ambienteAtual: string | null = null;
  private musicaContexto: ContextoMusica | null = null;
  private jaTocou = new Set<string>();

  constructor(
    private catalogo: Catalogo = CATALOGO_VAZIO,
    private arm?: Armazenamento,
  ) {
    this.def = lerDefinicoes(this.arm);
  }

  // ---------------------------------------------------------------- suporte e desbloqueio

  private get suportaWebAudio() {
    return typeof AudioContext !== 'undefined' || typeof (globalThis as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !== 'undefined';
  }
  private get suportaHtmlAudio() {
    return typeof Audio !== 'undefined';
  }

  /** Cria o AudioContext e os ganhos, se ainda não existirem (não precisa de gesto do utilizador; só o `resume()` precisa). */
  private garantirContexto() {
    if (this.ctx || !this.suportaWebAudio) return;
    const C = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!;
    this.ctx = new C();
    this.mestre = this.ctx.createGain();
    this.mestre.connect(this.ctx.destination);
    this.aplicarVolumeGeral();
    for (const c of CANAIS) {
      const g = this.ctx.createGain();
      g.connect(this.mestre);
      g.gain.value = this.def.volume[c];
      this.ganhosCanal[c] = g;
    }
  }

  /** Só arranca depois do primeiro toque (iOS/Android). Chamar num listener de gesto do utilizador; idempotente. */
  desbloquear() {
    if (this.desbloqueado) return;
    this.garantirContexto();
    if (this.ctx && this.ctx.state !== 'running' && !this.suspensoPeloUtilizador) void this.ctx.resume().catch(() => {});
    this.desbloqueado = true;
    if (!this.def.silenciado) for (const el of this.elementos()) void el.play().catch(() => {});
  }

  /** Liga os listeners de desbloqueio automático (primeiro toque) e de pausa/retoma em segundo plano. Chamar uma vez,
   *  no arranque da aplicação; não faz nada sem `document` (Node, testes). */
  ligarAutomatismos() {
    if (typeof document === 'undefined') return;
    const gestos: (keyof DocumentEventMap)[] = ['pointerdown', 'touchend', 'keydown'];
    const aoPrimeiroGesto = () => { this.desbloquear(); for (const g of gestos) document.removeEventListener(g, aoPrimeiroGesto); };
    for (const g of gestos) document.addEventListener(g, aoPrimeiroGesto, { once: false, passive: true });
    document.addEventListener('visibilitychange', () => this.aoVisibilidadeMudar());
    if (typeof window !== 'undefined') window.addEventListener('pageshow', () => this.aoVisibilidadeMudar());
  }

  private aoVisibilidadeMudar() {
    if (typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') { if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {}); for (const s of this.elementos()) s.pause(); }
    else if (this.desbloqueado) { if (this.ctx && !this.suspensoPeloUtilizador) void this.ctx.resume().catch(() => {}); if (!this.def.silenciado) for (const s of this.elementos()) void s.play().catch(() => {}); }
  }

  // ---------------------------------------------------------------- volumes e definições (Definições → ecrã "Som")

  definicoesActuais(): Readonly<DefinicoesAudio> { return this.def; }

  definirVolumeCanal(canal: Canal, v: number) {
    this.def.volume[canal] = clamp01(v);
    this.ganhosCanal[canal]?.gain.setTargetAtTime(this.def.volume[canal], this.ctx?.currentTime ?? 0, 0.01);
    this.gravar();
  }

  definirVolumeGeral(v: number) {
    this.def.geral = clamp01(v);
    this.aplicarVolumeGeral();
    this.gravar();
  }

  /** Silencia/retoma tudo de uma vez, sem perder os volumes por canal (retoma com os mesmos valores de antes). */
  silenciarTudo(sim: boolean) {
    this.def.silenciado = sim;
    this.aplicarVolumeGeral();
    for (const s of this.elementos()) { if (sim) s.pause(); else if (this.desbloqueado) void s.play().catch(() => {}); }
    this.gravar();
  }

  /** Elementos <audio> a tocar (alternativa HTML e canais em fluxo). */
  private elementos(): HTMLAudioElement[] {
    const out: HTMLAudioElement[] = [];
    for (const s of Object.values(this.actuaisHtml)) if (s) out.push(s.el);
    for (const s of Object.values(this.actuais)) if (s?.el) out.push(s.el);
    return out;
  }

  private aplicarVolumeGeral() {
    const v = this.def.silenciado ? 0 : this.def.geral;
    if (this.mestre) this.mestre.gain.setTargetAtTime(v, this.ctx?.currentTime ?? 0, 0.01);
    for (const s of Object.values(this.actuaisHtml)) if (s) s.el.volume = v;
  }

  private gravar() { gravarDefinicoes(this.def, this.arm); }

  // ---------------------------------------------------------------- catálogo e decodificação

  /** Troca o catálogo (Bloco 2: liga ao manifesto real quando carrega). */
  definirCatalogo(c: Catalogo) { this.catalogo = c; }

  private async decodificar(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    let p = this.buffers.get(url);
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => this.ctx!.decodeAudioData(b)).catch(() => null);
      this.buffers.set(url, p);
    }
    return p;
  }

  /** Decodifica antecipadamente um som (ex.: a cutscene do próximo dia europeu, Prompt 10 Bloco 5), para tocar sem
   *  atraso quando for preciso. Com tudo silenciado, ou sem ficheiro: não faz nada (nunca decodifica às escondas
   *  com o utilizador calado). */
  preDecodificar(id: string) {
    if (this.def.silenciado) return;
    const item = this.catalogo.obter(id);
    if (!item) return;
    this.garantirContexto();
    void this.decodificar(item.ficheiro);
  }

  /** Liberta os buffers decodificados destes ids (memória) quando já não vão voltar a tocar tão cedo (ex.: a
   *  cutscene europeia, depois de fechar). Decodifica-se de novo, do zero, se algum destes voltar a tocar. */
  libertarBuffers(ids: string[]) {
    for (const id of ids) { const item = this.catalogo.obter(id); if (item) this.buffers.delete(item.ficheiro); }
  }

  // ---------------------------------------------------------------- API pública (Bloco 3/4 ligam os eventos a isto)

  /** Ambiente (estádio, imprensa...). `null` desliga com crossfade. Ficheiro em falta: silêncio, sem aviso repetido. */
  definirAmbiente(id: string | null, volumeExtra = 1) {
    this.ambienteAtual = id;
    if (id === null) { this.pararCanal('ambiente'); return; }
    this.tocarNoCanal('ambiente', id, true, volumeExtra);
  }

  /** Música por contexto (menu/gestão/partida). A playlist de gestão (Bloco 4) decide a faixa; aqui só se troca de som. */
  definirMusica(contexto: ContextoMusica, idFaixa: string | null) {
    this.musicaContexto = contexto;
    if (!idFaixa) { this.pararCanal('musica'); return; }
    this.tocarNoCanal('musica', idFaixa, true);
  }

  /** Cutscene europeia (Champions ou Liga Europa, config `AUDIO.cutscenes`); música e ambiente baixam primeiro. Chama
   *  `aoAcabar` quando o áudio termina naturalmente, for cortado pelo fim da cutscene ou for saltado. Sem ficheiro
   *  (competição não mapeada ou ficheiro em falta): não toca nada e `aoAcabar` corre já, para a transição seguir normal. */
  tocarCutscene(id: IdCutscene, aoAcabar: () => void, volumeExtra = 1) {
    const catalogoId = AUDIO.cutscenes[id];
    const item = catalogoId ? this.catalogo.obter(catalogoId) : undefined;
    if (!item) { aoAcabar(); return; }
    this.cutsceneAoAcabar = aoAcabar;
    this.fadeCanal('musica', 0, AUDIO.fade.cutscene_entrada_ms);
    this.fadeCanal('ambiente', 0, AUDIO.fade.cutscene_entrada_ms);
    setTimeout(() => {
      this.tocarNoCanal('cutscene', catalogoId, false, volumeExtra, () => this.terminarCutscene());
    }, AUDIO.fade.cutscene_entrada_ms);
  }

  /** Prompt 11B: a Champions com vídeo traz o som no próprio <video>: aqui só se baixam a música e o ambiente antes
   *  (o `cutsceneFechou()` volta a subi-los no fim ou ao saltar). */
  abafarParaCutscene() {
    this.fadeCanal('musica', 0, AUDIO.fade.cutscene_entrada_ms);
    this.fadeCanal('ambiente', 0, AUDIO.fade.cutscene_entrada_ms);
  }

  /** Volume final (0–1) de um canal: geral × canal, 0 com tudo silenciado (Prompt 11B: o volume do <video>). */
  volumeEfectivo(canal: Canal): number { return this.def.silenciado ? 0 : this.def.geral * this.def.volume[canal]; }

  /** Prompt 11B: as faixas de gestão (`mus_gestao_N`) presentes no catálogo, por ordem numérica. */
  faixasGestao(): string[] { return faixasGestao(this.catalogo.ids?.() ?? []); }

  /** O utilizador saltou a cutscene (o fecho visual, de outro prompt, chama isto): corta o áudio com fade curto. */
  saltarCutscene() {
    this.fadeCanal('cutscene', 0, AUDIO.fade.cutscene_saida_ms);
    setTimeout(() => this.terminarCutscene(), AUDIO.fade.cutscene_saida_ms);
  }

  /** A cutscene visual (noutro prompt) fechou antes do áudio acabar: corta-o já, com fade curto. */
  cutsceneFechou() { this.saltarCutscene(); }

  private cutsceneAoAcabar: (() => void) | null = null;
  private terminarCutscene() {
    this.pararCanal('cutscene');
    // "Regressa ao fluxo normal desse dia (música de gestão com fade in)" — a música e o ambiente só tinham baixado
    // o volume (fadeCanal), não pararam: aqui sobem de volta ao volume escolhido pelo utilizador.
    this.fadeCanal('musica', this.def.volume.musica, AUDIO.fade.cutscene_corte_ms);
    this.fadeCanal('ambiente', this.def.volume.ambiente, AUDIO.fade.cutscene_corte_ms);
    const cb = this.cutsceneAoAcabar; this.cutsceneAoAcabar = null;
    cb?.();
  }

  /** Baixa (ou volta a subir) um canal com fade, sem parar o que lá está a tocar — ex.: a música durante uma
   *  partida ou a conferência de imprensa (ao voltar, a mesma faixa continua, só estava mais baixa). `paraZero`
   *  (por omissão) baixa a 0; `false` sobe de volta ao volume escolhido pelo utilizador para esse canal. */
  duckCanal(canal: Canal, ms: number, paraZero = true) {
    this.fadeCanal(canal, paraZero ? 0 : this.def.volume[canal], ms);
  }

  /** Há som para este id no catálogo? (Prompt 10, Bloco 3: ex. escolher `amb_estadio_vazio` só se existir). */
  existeSom(id: string): boolean { return !!this.catalogo.obter(id); }

  /** Toca uma faixa de música uma vez, sem o loop nativo do catálogo (a playlist de gestão, Bloco 4, decide repetir
   *  ou não); chama `aoAcabar` quando terminar. Ficheiro em falta: silêncio, `aoAcabar` chamado já (a playlist avança). */
  tocarFaixaMusica(id: string, aoAcabar: () => void) {
    this.musicaContexto = 'gestao';
    if (!this.catalogo.obter(id)) { aoAcabar(); return; }
    this.tocarNoCanal('musica', id, false, 1, aoAcabar);
  }

  // ---------------------------------------------------------------- cerimónia dos prémios (Prompt 27)

  /** Música da cerimónia (`cut_cerimonia`) em ciclo no canal das cutscenes; a música e o ambiente baixam primeiro.
   *  Sem ficheiro: silêncio (os sons sintetizados continuam a tocar, se houver Web Audio). */
  tocarCerimonia() {
    this.fadeCanal('musica', 0, AUDIO.fade.cutscene_entrada_ms);
    this.fadeCanal('ambiente', 0, AUDIO.fade.cutscene_entrada_ms);
    this.fadeCanal('cutscene', this.def.volume.cutscene, 10);
    if (this.catalogo.obter(AUDIO.cerimonia)) this.tocarNoCanal('cutscene', AUDIO.cerimonia, true);
  }

  /** Volume da música da cerimónia (fracção do volume do canal): baixa nos momentos de suspense. */
  volumeCerimonia(f: number, ms = 350) { this.fadeCanal('cutscene', this.def.volume.cutscene * clamp01(f), ms); }

  /** Pausa/retoma o som da cerimónia (o contexto inteiro: a cerimónia ocupa o ecrã todo). */
  pausarCerimonia(sim: boolean) {
    if (this.ctx) void (sim ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
    for (const el of this.elementos()) { if (sim) el.pause(); else if (!this.def.silenciado) void el.play().catch(() => {}); }
  }

  /** Fecho da cerimónia: corta a música e devolve a música de gestão e o ambiente. */
  pararCerimonia() { this.terminarCutscene(); }

  /** Sons sintetizados da cerimónia dos prémios (Prompt 27, como no protótipo): toque, rufar e aplausos. Vão para o
   *  mestre com o volume do canal das cutscenes, sem o abaixamento da música no suspense. Sem Web Audio: nada. */
  private sint: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  somCerimonia(k: 'tick' | 'rufar' | 'win' | 'gala' | null, dur: number) {
    this.pararSomCerimonia();
    if (!k || k === 'gala') return;
    try {
      this.garantirContexto();
      const ctx = this.ctx, m = this.mestre;
      if (!ctx || !m) return;
      const bus = ctx.createGain();
      bus.gain.value = this.def.volume.cutscene;
      bus.connect(m);
      this.sint = bus;
      const tom = (f: number, t: number, d: number, v: number, tipo: OscillatorType = 'sine') => {
        const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime + t;
        o.type = tipo; o.frequency.value = f;
        g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + Math.min(0.3, d / 4)); g.gain.exponentialRampToValueAtTime(0.001, n + d);
        o.connect(g).connect(bus); o.start(n); o.stop(n + d + 0.05);
      };
      const chiado = (t: number, d: number, v: number, f: number) => {
        if (!this.ruido) { this.ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const x = this.ruido.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
        const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.currentTime + t;
        s.buffer = this.ruido; s.loop = true; b.type = 'bandpass'; b.frequency.value = f;
        g.gain.setValueAtTime(0.001, n); g.gain.exponentialRampToValueAtTime(v, n + Math.min(0.15, d / 3)); g.gain.exponentialRampToValueAtTime(0.001, n + d);
        s.connect(b).connect(g).connect(bus); s.start(n); s.stop(n + d);
      };
      if (k === 'tick') { tom(523, 0, 0.7, 0.03); tom(784, 0.1, 0.9, 0.02); }
      if (k === 'rufar') { const D = Math.min(dur, 6); for (let t = 0; t < D; t += 0.075) chiado(t, 0.07, 0.04 + 0.25 * t / D, 180); tom(55, 0, D, 0.12, 'sawtooth'); }
      if (k === 'win') { [262, 330, 392, 523, 659].forEach((f, i) => tom(f, i * 0.1, 3, 0.09, 'sawtooth')); chiado(0.2, 5, 0.22, 1500); for (let t = 0.3; t < 4; t += 0.05) chiado(t + Math.random() * 0.04, 0.05, 0.08, 2500); }
    } catch { /* o som é opcional */ }
  }
  pararSomCerimonia() { try { this.sint?.disconnect(); } catch { /* já desligado */ } this.sint = null; }

  /** Pára tudo imediatamente (ex.: ao sair do jogo). */
  parar() { for (const c of CANAIS) this.pararCanal(c); }

  /** Já tocou esta cutscene/evento com esta chave nesta sessão? (ex.: "champions|2027-03-10"). Marca-a como vista. */
  marcarVisto(chave: string): boolean { const visto = this.jaTocou.has(chave); this.jaTocou.add(chave); return visto; }

  /** Tempo decorrido (segundos) do som a tocar num canal, pelo relógio do AudioContext (Prompt 11: relógio mestre da
   *  cutscene). `null` sem Web Audio ou sem nada a tocar nesse canal — quem chama usa então `performance.now()`. */
  tempoCanal(canal: Canal): number | null {
    const s = this.actuais[canal];
    return s && this.ctx ? this.ctx.currentTime - s.inicioCtx : null;
  }

  // ---------------------------------------------------------------- reprodução interna por canal

  private tocarNoCanal(canal: Canal, id: string, loop: boolean, volumeExtra = 1, aoAcabar?: () => void) {
    const item = this.catalogo.obter(id);
    if (!item) return; // silêncio, sem erro
    if (this.suportaWebAudio) void this.tocarWebAudio(canal, item.ficheiro, loop, item.volumeBase * volumeExtra, aoAcabar);
    else if (this.suportaHtmlAudio) this.tocarHtmlAudio(canal, item.ficheiro, loop, item.volumeBase * volumeExtra, aoAcabar);
    // Sem Web Audio nem <audio> (ex.: Node/testes): silêncio.
  }

  private async tocarWebAudio(canal: Canal, url: string, loop: boolean, volumeExtra: number, aoAcabar?: () => void) {
    this.garantirContexto();
    if (AUDIO.canais_em_fluxo.includes(canal) && this.suportaHtmlAudio && this.ctx?.createMediaElementSource) { this.tocarEmFluxo(canal, url, loop, volumeExtra, aoAcabar); return; }
    const buffer = await this.decodificar(url);
    const anterior = this.actuais[canal];
    const canalGain = this.ganhosCanal[canal];
    if (!buffer || !this.ctx || !canalGain) { if (anterior) this.desligarSom(anterior, AUDIO.fade.ambiente_crossfade_ms); delete this.actuais[canal]; return; }
    const fonte = this.ctx.createBufferSource();
    fonte.buffer = buffer; fonte.loop = loop;
    const ganho = this.ctx.createGain();
    ganho.gain.value = 0;
    fonte.connect(ganho).connect(canalGain);
    const dur = canal === 'cutscene' ? AUDIO.fade.cutscene_entrada_ms : canal === 'musica' ? AUDIO.fade.musica_crossfade_ms : AUDIO.fade.ambiente_crossfade_ms;
    const agora = this.ctx.currentTime;
    ganho.gain.linearRampToValueAtTime(volumeExtra, agora + dur / 1000);
    const som: Som = { fonte, ganho, terminou: false, inicioCtx: agora };
    fonte.start();
    if (!loop) fonte.onended = () => { som.terminou = true; if (this.actuais[canal] === som) delete this.actuais[canal]; aoAcabar?.(); };
    if (anterior) this.desligarSom(anterior, dur);
    this.actuais[canal] = som;
  }

  /** Canal em fluxo: o <audio> lê o ficheiro aos poucos e passa pelo ganho do som e do canal (crossfades iguais). */
  private tocarEmFluxo(canal: Canal, url: string, loop: boolean, volumeExtra: number, aoAcabar?: () => void) {
    const anterior = this.actuais[canal];
    const canalGain = this.ganhosCanal[canal];
    if (!this.ctx || !canalGain) return;
    const el = new Audio(url);
    el.loop = loop; el.preload = 'auto';
    let no: MediaElementAudioSourceNode;
    try { no = this.ctx.createMediaElementSource(el); } catch { return; }
    const ganho = this.ctx.createGain();
    ganho.gain.value = 0;
    no.connect(ganho).connect(canalGain);
    const dur = canal === 'musica' ? AUDIO.fade.musica_crossfade_ms : AUDIO.fade.ambiente_crossfade_ms;
    const agora = this.ctx.currentTime;
    ganho.gain.linearRampToValueAtTime(volumeExtra, agora + dur / 1000);
    const som: Som = { fonte: null, el, no, ganho, terminou: false, inicioCtx: agora };
    const acabou = () => { if (som.terminou) return; som.terminou = true; if (this.actuais[canal] === som) delete this.actuais[canal]; this.largarElemento(som); aoAcabar?.(); };
    if (!loop) el.onended = acabou;
    el.onerror = acabou; // ficheiro em falta: silêncio (a playlist avança)
    if (this.desbloqueado && !this.def.silenciado && document.visibilityState !== 'hidden') void el.play().catch(() => {});
    if (anterior) this.desligarSom(anterior, dur);
    this.actuais[canal] = som;
  }

  /** Solta o elemento <audio> e o seu nó (a memória do ficheiro vai com eles). */
  private largarElemento(s: Som) {
    if (!s.el) return;
    s.el.onended = null; s.el.onerror = null;
    try { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); } catch { /* já largado */ }
    try { s.no?.disconnect(); s.ganho.disconnect(); } catch { /* já desligado */ }
  }

  private desligarSom(s: Som, fadeMs: number) {
    if (!this.ctx) return;
    try { s.ganho.gain.linearRampToValueAtTime(0, this.ctx.currentTime + fadeMs / 1000); s.fonte?.stop(this.ctx.currentTime + fadeMs / 1000 + 0.02); } catch { /* já tinha acabado */ }
    if (s.el) { s.terminou = true; setTimeout(() => this.largarElemento(s), fadeMs + 50); }
  }

  private tocarHtmlAudio(canal: Canal, url: string, loop: boolean, volumeExtra: number, aoAcabar?: () => void) {
    const anterior = this.actuaisHtml[canal];
    const el = new Audio(url);
    el.loop = loop;
    el.volume = (this.def.silenciado ? 0 : this.def.geral) * this.def.volume[canal] * volumeExtra;
    if (!loop) el.onended = () => { if (this.actuaisHtml[canal]?.el === el) delete this.actuaisHtml[canal]; aoAcabar?.(); };
    if (this.desbloqueado && !this.def.silenciado) void el.play().catch(() => {});
    anterior?.el.pause();
    this.actuaisHtml[canal] = { el };
  }

  private pararCanal(canal: Canal) {
    const fadeMs = canal === 'cutscene' ? AUDIO.fade.cutscene_saida_ms : canal === 'musica' ? AUDIO.fade.musica_crossfade_ms : AUDIO.fade.ambiente_crossfade_ms;
    const s = this.actuais[canal]; if (s) { this.desligarSom(s, fadeMs); delete this.actuais[canal]; }
    const h = this.actuaisHtml[canal]; if (h) { h.el.pause(); delete this.actuaisHtml[canal]; }
  }

  private fadeCanal(canal: Canal, para: number, ms: number) {
    const g = this.ganhosCanal[canal]; if (g && this.ctx) g.gain.linearRampToValueAtTime(para, this.ctx.currentTime + ms / 1000);
    const h = this.actuaisHtml[canal]; if (h) h.el.volume = para;
  }
}
