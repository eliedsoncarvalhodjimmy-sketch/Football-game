// Centro de jogo (17/12/2026, pedido do utilizador: "retirar a simulação gráfica… mostrar uma simulação como essa, mais
// fluída e rápida"). O jogo do utilizador joga-se uma só vez, no worker (motor 2D); o ecrã recebe o filme aos pedaços
// enquanto o dia corre (posições a cada segundo, acontecimentos, estatísticas e notas a cada minuto) e só o reproduz:
// nada se volta a simular na página. Painéis como num centro de jogo: marcador com marcadores e assistências, relato,
// mini-campo, estatísticas, lances (golos, cartões, lesões, substituições), equipas com notas, banco e outros jogos.
import { curtoPublico, textoPublico } from './publico.ts';
import type { InfoJogo2D, VistaJogo2D } from '../jogo/sessao.ts';
import type { CabecalhoFilme, EventoFilme, PedacoFilme, PessoaFilme, EstatJogo2D } from '../match/jogo2d.ts';
import type { AudioManager } from '../audio/AudioManager.ts';
import { AUDIO } from '../config/audio.ts';
import { CENTRO_JOGO } from '../config/match2d/fase6.ts';
import { FORMAS_2D } from '../config/match2d/formacoes.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { escudo } from './icones.ts';
import { actualizarMarcador, htmlMarcador, relogioTv, type DadosMarcador } from './marcadorTv.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Apelido para os painéis (o último nome; com partícula, os dois últimos). */
const apelido = (n: string) => { const p = n.trim().split(/\s+/); if (p.length < 2) return n; const u = p[p.length - 1], a = p[p.length - 2]; return /^(de|da|do|dos|van|von|di|del|le|el|al)$/i.test(a) ? `${a} ${u}` : u; };
const minuto = (tick: number) => Math.min(90, Math.floor(tick / 600) + 1);
const FORA = -32768;
const TICKS = 54000;

/** Contraste: texto escuro sobre cores claras. */
function textoSobre(cor: string) {
  const h = cor.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#111' : '#fff';
}

interface Lance { tick: number; e: 0 | 1; tipo: 'golo' | 'autogolo' | 'amarelo' | 'segundo_amarelo' | 'vermelho' | 'sub' | 'lesao' | 'tactica'; j: string; a?: string; penalti?: boolean; texto?: string }
const ICONE: Record<Lance['tipo'], string> = { golo: '⚽', autogolo: '⚽', amarelo: '🟨', segundo_amarelo: '🟨🟥', vermelho: '🟥', sub: '🔁', lesao: '✚', tactica: '📋' };
const MOTIVO: Record<string, string> = { INFERIORIDADE: 'reorganiza-se com menos um', ATACAR: 'arrisca para chegar ao golo', FECHAR: 'fecha-se para segurar o resultado' };

/** Relógio do jogo (segundos) com a pausa ao intervalo: `tick` é o do intervalo (null: ainda não chegou no filme) e `falta`
 *  os segundos reais de pausa por gastar. O relógio nunca passa do intervalo sem os gastar, seja qual for a velocidade. */
export function avancarRelogio(g: number, avanco: number, dt: number, maxG: number, tick: number | null, falta: number): { g: number; falta: number; parado: boolean } {
  const alvo = Math.min(maxG, g + avanco), gi = tick === null ? Infinity : tick / 10 - 1;
  if (falta <= 0 || alvo < gi) return { g: alvo, falta, parado: false };
  return { g: gi, falta: g >= gi ? falta - dt : falta, parado: true };
}

/** Ícones dos controlos (30/12/2026). */
const ic = (d: string) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const IC_PAUSA = ic('M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'), IC_TOCAR = ic('M8 5l11 7-11 7z'), IC_FIM = ic('M5 5l9 7-9 7zM15.5 5H18.500v14h-3z');

/** Abre o centro de jogo a partir da vista (um jogo já jogado: com o filme, se ainda estiver na sessão; sem ele, o final). */
export function abrirCentroJogo(v: VistaJogo2D, aoFechar: () => void, audio?: AudioManager): CentroJogo {
  const cab: CabecalhoFilme = v.filme?.cab ?? { equipas: v.config.equipas.map((q, e) => ({ nome: q.nome, formacao: q.formacao, jogadores: q.jogadores.map((p) => v.pessoas[p.id]), banco: ((v.config as { bancos?: { id: string }[][] }).bancos?.[e] ?? []).map((p) => v.pessoas[p.id]) })) as CabecalhoFilme['equipas'] };
  const c = new CentroJogo(v, cab, aoFechar, audio);
  if (v.filme) for (const p of v.filme.pedacos) c.receber(p);
  c.terminar(v, !v.filme);
  return c;
}

export class CentroJogo {
  readonly chave: string;
  private el: HTMLElement;
  private vivo = true;
  // Filme recebido
  private pedacos: { desde: number; pos: Int16Array }[] = [];
  private frames = 0;
  private eventos: EventoFilme[] = [];
  private estat: { min: number; e: EstatJogo2D; notas: Map<string, number> }[] = [];
  private recebeuFim = false;
  private vista: VistaJogo2D | null = null;
  // Reprodução
  private g = 0; // segundos de jogo no ecrã
  private vel: number = CENTRO_JOGO.velocidades[CENTRO_JOGO.velocidade_inicial];
  private pausa = false;
  private saltar = false;
  /** Pausa ao intervalo (28/12/2026): tick do intervalo no filme, segundos reais por gastar e se está agora parado nele. */
  private tickIntervalo: number | null = null;
  private faltaIntervalo: number = CENTRO_JOGO.intervalo_s;
  private noIntervalo = false;
  /** Sem o campo animado (18/12/2026) não há lances para ver devagar: o relógio corre sempre ao mesmo ritmo. */
  private lentos = false;
  /** Segundos de jogo dos lances (remates, penáltis, golos), por ordem, e o primeiro que ainda conta. */
  private lancesS: number[] = [];
  private iLance = 0;
  private ult = 0;
  private lido = 0;
  // Estado do jogo no ecrã
  private golos: [number, number] = [0, 0];
  private lances: Lance[] = [];
  private slots: string[][];
  /** Onze no campo de cada equipa: formação e ids por lugar ('' = vazio). */
  private campo: { formacao: string; ids: string[] }[];
  private fora = new Set<string>();
  private lesionados = new Set<string>();
  private entrou = new Map<string, number>();
  private saiu = new Map<string, number>();
  private amarelos = new Map<string, number>();
  private pessoas = new Map<string, PessoaFilme & { e: 0 | 1 }>();
  private relato = '';
  private relatoEq: 0 | 1 = 0;
  private cores: [string, string];
  /** Marcador no desenho da transmissão da prova (28/12/2026). */
  private tv: DadosMarcador;
  private sujo = true;
  private uMinPainel = -1;
  private timerTensao: ReturnType<typeof setTimeout> | null = null;
  private ambiente: { id: string; vol: number } | null = null;

  constructor(private info: InfoJogo2D, private cab: CabecalhoFilme, private aoFechar: () => void, private audio?: AudioManager, private aoSaltar?: () => void) {
    this.chave = info.chave;
    const c0 = info.cores[0][0], c1 = info.cores[1][0] === c0 ? info.cores[1][1] : info.cores[1][0];
    this.cores = [c0, c1];
    this.tv = { comp: info.comp, competicao: info.competicao, nomes: info.nomes, siglas: info.siglas, cores: info.cores, faixas: this.cores, primeiraMao: info.primeiraMao };
    this.slots = cab.equipas.map((q) => q.jogadores.map((p) => p.id));
    this.campo = cab.equipas.map((q) => ({ formacao: q.formacao, ids: q.jogadores.map((p) => p.id) }));
    cab.equipas.forEach((q, e) => { for (const p of [...q.jogadores, ...q.banco]) this.pessoas.set(p.id, { ...p, e: e as 0 | 1 }); });
    const el = (this.el = document.createElement('div'));
    el.className = 'centro-jogo';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${info.nomes[0]} contra ${info.nomes[1]}`);
    const vels = CENTRO_JOGO.velocidades;
    el.innerHTML = `<div class="cj-topo"><span>${esc(info.competicao)} · ${esc(info.data)}${info.pub ? `<small class="cj-pub">${info.estadio ? `${esc(info.estadio)} · ` : ''}${textoPublico(info.pub)}</small>` : ''}</span><button class="btn" id="cj-fechar" hidden>Fechar</button></div>
      <div class="cj-placar">
        <div class="cj-tv">${htmlMarcador(this.tv)}</div>
        <div class="cj-eq">${escudo(info.cores[0], 34)}<b>${esc(info.nomes[0])}</b><div class="cj-marc" id="cj-m0"></div></div>
        <div class="cj-eq dir">${escudo(info.cores[1], 34)}<b>${esc(info.nomes[1])}</b><div class="cj-marc" id="cj-m1"></div></div>
      </div>
      <div class="cj-ctrl">
        <div class="seg" id="cj-vel" role="group" aria-label="Velocidade">${vels.map((v, k) => `<button data-v="${v}" class="${k === CENTRO_JOGO.velocidade_inicial ? 'on' : ''}">${v}×</button>`).join('')}</div>
        <button class="btn cj-ic" id="cj-pausa" aria-label="Pausa" title="Pausa">${IC_PAUSA}</button><button class="btn" id="cj-fim">Saltar para o fim${IC_FIM}</button>
      </div>
      <div class="cj-relato" id="cj-relato" aria-live="polite"></div>
      <div class="cj-final" id="cj-final" hidden><b></b><button class="btn prim" id="cj-continuar">Continuar</button></div>
      <div class="cj-grelha">
        <section class="cj-painel cj-campo"><h3>Onzes</h3><div id="cj-onzes"></div></section>
        <section class="cj-painel"><h3>Estatísticas</h3><div id="cj-est"></div></section>
        <section class="cj-painel"><h3>Lances</h3><div id="cj-lances" class="cj-lista"></div></section>
        <section class="cj-painel"><h3>${esc(info.nomes[0])} <small>${esc(cab.equipas[0].formacao)}</small></h3><div id="cj-eq0" class="cj-lista"></div></section>
        <section class="cj-painel"><h3>${esc(info.nomes[1])} <small>${esc(cab.equipas[1].formacao)}</small></h3><div id="cj-eq1" class="cj-lista"></div></section>
        <section class="cj-painel"><h3>Banco</h3><div id="cj-banco" class="cj-lista"></div></section>
        <section class="cj-painel"><h3>Outros jogos</h3><div id="cj-outros" class="cj-lista"><p class="cj-vazio">A jogar…</p></div></section>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#cj-vel')!.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest('button'); if (!b) return;
      this.vel = Number(b.dataset.v);
      el.querySelectorAll('#cj-vel button').forEach((x) => x.classList.toggle('on', x === b));
    });
    el.querySelector('#cj-pausa')!.addEventListener('click', (ev) => {
      this.pausa = !this.pausa;
      const b = ev.currentTarget as HTMLElement, rot = this.pausa ? 'Continuar' : 'Pausa';
      b.innerHTML = this.pausa ? IC_TOCAR : IC_PAUSA; b.classList.toggle('on', this.pausa); b.setAttribute('aria-label', rot); b.title = rot;
    });
    el.querySelector('#cj-fim')!.addEventListener('click', (ev) => { this.saltar = true; if (!this.recebeuFim) this.aoSaltar?.(); const b = ev.currentTarget as HTMLButtonElement; b.disabled = true; b.textContent = 'A saltar…'; });
    const fechar = () => this.fechar();
    el.querySelector('#cj-continuar')!.addEventListener('click', fechar);
    el.querySelector('#cj-fechar')!.addEventListener('click', fechar);
    // Som ambiente do estádio (Prompt 10, Bloco 3), como no ecrã antigo.
    if (audio) {
      const id = info.lotacao < AUDIO.lotacao_vazia_abaixo && audio.existeSom('amb_estadio_vazio') ? 'amb_estadio_vazio' : 'amb_estadio_cheio';
      const vol = (id === 'amb_estadio_cheio' && info.lotacao < AUDIO.lotacao_vazia_abaixo ? 0.5 : 1) * (info.jogoImportante ? 1 + AUDIO.volume_extra_jogo_importante : 1);
      this.ambiente = { id, vol };
      audio.duckCanal('musica', AUDIO.fade.ambiente_crossfade_ms);
      audio.definirAmbiente(id, vol);
    }
    this.paineis();
    requestAnimationFrame((t) => this.ciclo(t));
  }

  /** Um pedaço do filme (chega enquanto o dia corre). */
  receber(p: PedacoFilme) {
    const pos = p.pos instanceof Int16Array ? p.pos : Int16Array.from(p.pos as ArrayLike<number>);
    this.pedacos.push({ desde: p.desde, pos });
    this.frames = p.desde + pos.length / 46;
    this.eventos.push(...p.eventos);
    const L = CENTRO_JOGO.lances;
    for (const x of p.eventos) if (x[1] === 'intervalo') this.tickIntervalo = x[0];
    for (const x of p.eventos) if ((L.tipos as readonly string[]).includes(x[1])) this.lancesS.push(x[0] / 10);
    for (const x of p.estat) this.estat.push({ min: x.min, e: x.e, notas: new Map(x.notas) });
    if (p.fim) this.recebeuFim = true;
  }

  /** O dia acabou: resultado final (prolongamento, penáltis), notas finais e os outros jogos. `jaFinal`: sem filme, vai
   *  directo ao fim. */
  terminar(v: VistaJogo2D, jaFinal = false) {
    this.vista = v;
    if (jaFinal || !this.frames) {
      // Sem filme (gravação carregada): o final a partir do resumo.
      this.recebeuFim = true;
      for (const l of v.resumo.lances ?? []) this.aplicarLance({ tick: (l.min - 1) * 600 + 300, e: l.e, tipo: l.tipo, j: `j${l.j}`, a: l.a !== undefined && l.a >= 0 ? `j${l.a}` : undefined, penalti: l.penalti });
      if (!v.resumo.lances) for (const e of [0, 1] as const) for (const j of v.resumo.marcadores[e]) this.lances.push({ tick: TICKS, e, tipo: 'golo', j: `j${j}` });
      this.golos = [v.resumo.golos[0], v.resumo.golos[1]];
      this.g = TICKS / 10;
      this.semFilme = true;
    }
    this.sujo = true;
  }
  private semFilme = false;

  private fechar() {
    if (!this.vivo) return;
    this.vivo = false;
    if (this.timerTensao) clearTimeout(this.timerTensao);
    this.audio?.definirAmbiente(null);
    this.audio?.duckCanal('musica', AUDIO.fade.musica_crossfade_ms, false);
    this.el.remove();
    this.aoFechar();
  }

  private nome(id?: string) { return id ? apelido(this.pessoas.get(id)?.nome ?? '') : ''; }

  private aplicarLance(l: Lance) {
    this.lances.push(l);
    if (l.tipo === 'golo' || l.tipo === 'autogolo') this.golos[l.e]++;
    if (l.tipo === 'sub') {
      const k = this.slots[l.e].indexOf(l.a!);
      if (k >= 0) this.slots[l.e][k] = l.j;
      const c = this.campo[l.e].ids.indexOf(l.a!);
      if (c >= 0) this.campo[l.e].ids[c] = l.j;
      this.entrou.set(l.j, minuto(l.tick)); this.saiu.set(l.a!, minuto(l.tick));
    }
    if (l.tipo === 'vermelho' || l.tipo === 'segundo_amarelo') this.fora.add(l.j);
    if (l.tipo === 'amarelo') this.amarelos.set(l.j, (this.amarelos.get(l.j) ?? 0) + 1);
    if (l.tipo === 'lesao') this.lesionados.add(l.j);
  }

  /** Texto do relato de um acontecimento (vazio: não muda a linha). */
  private texto(x: EventoFilme): string {
    const [, t, , j, o, s] = x, a = this.nome(j), b = this.nome(o);
    switch (t) {
      case 'passe': return b ? `${a} procura ${b}` : `${a} passa`;
      case 'cruzamento': return `${a} cruza para a área`;
      case 'alivio': return `${a} alivia`;
      case 'remate': return `${a} remata!`;
      case 'cabeceamento': return `${a} cabeceia`;
      case 'golo': return s === 'AUTOGOLO' ? `GOLO! Autogolo de ${a}` : `GOLO! ${a}${b ? ` (assistência de ${b})` : ''}`;
      case 'poste': return `Ao ferro! ${a}`;
      case 'defesa': return `Defesa de ${a}`;
      case 'bloqueio': return `${a} bloqueia o remate`;
      case 'desarme': return `${a} tira a bola a ${b}`;
      case 'intercepcao': return `${a} corta o passe`;
      case 'drible': return `${a} passa por ${b}`;
      case 'falta': return `Falta de ${a}${b ? ` sobre ${b}` : ''}`;
      case 'fora_de_jogo': return `Fora de jogo de ${a}`;
      case 'cartao': return s === 'AMARELO' ? `Cartão amarelo para ${a}` : `Expulso! ${a}`;
      case 'penalti': return `Penálti! Falta sobre ${a}`;
      case 'substituicao': return `Substituição: entra ${a}, sai ${b}`;
      case 'lesao': return `${a} está lesionado`;
      case 'intervalo': return 'Intervalo';
      case 'tactica': return `${this.info.nomes[x[2]]} passa a ${s.split('|')[0]}: ${MOTIVO[o] ?? 'muda a táctica'}`;
      default: return '';
    }
  }

  /** Acontecimentos até ao tick do ecrã: placar, lances, relato e som. */
  private avancarEventos(tick: number) {
    for (; this.lido < this.eventos.length && this.eventos[this.lido][0] <= tick; this.lido++) {
      const x = this.eventos[this.lido], [tk, t, e, j, o, s] = x;
      const tx = this.texto(x);
      if (tx) { this.relato = tx; this.relatoEq = e; }
      if (t === 'golo') {
        this.aplicarLance({ tick: tk, e, tipo: s === 'AUTOGOLO' ? 'autogolo' : 'golo', j, a: o || undefined, penalti: s === 'PENALTI' || undefined });
        if (this.audio && this.ambiente) {
          this.audio.definirAmbiente('amb_estadio_tensao', this.ambiente.vol);
          if (this.timerTensao) clearTimeout(this.timerTensao);
          const amb = this.ambiente;
          this.timerTensao = setTimeout(() => { if (this.vivo) this.audio!.definirAmbiente(amb.id, amb.vol); }, AUDIO.tensao_golo_ms);
        }
      } else if (t === 'cartao') this.aplicarLance({ tick: tk, e, tipo: s === 'SEGUNDO_AMARELO' ? 'segundo_amarelo' : s === 'VERMELHO' ? 'vermelho' : 'amarelo', j });
      else if (t === 'substituicao') this.aplicarLance({ tick: tk, e, tipo: 'sub', j, a: o });
      else if (t === 'lesao') this.aplicarLance({ tick: tk, e, tipo: 'lesao', j });
      else if (t === 'tactica') {
        const [f, ids] = s.split('|');
        this.campo[e] = { formacao: f, ids: ids.split(',') };
        this.lances.push({ tick: tk, e, tipo: 'tactica', j: '', texto: `${esc(this.info.siglas[e] || this.info.nomes[e])} passa a ${esc(f)} (${MOTIVO[o] ?? 'muda a táctica'})` });
      }
      else continue;
      this.sujo = true;
    }
  }

  private ultQuadro = 0;
  private ciclo(tm: number) {
    if (!this.vivo) return;
    if (this.ultQuadro && tm - this.ultQuadro < 1000 / CENTRO_JOGO.fps_max - 2) { requestAnimationFrame((t) => this.ciclo(t)); return; }
    this.ultQuadro = tm;
    const dt = this.ult ? Math.min(0.25, (tm - this.ult) / 1000) : 0; this.ult = tm;
    const maxG = Math.max(0, this.frames - 1);
    // «Saltar para o fim» (18/12/2026): não mostra lance a lance enquanto o resto do filme chega; espera pelo fim e salta.
    if (this.saltar && !this.semFilme && !this.recebeuFim) {
      const r = this.el.querySelector('#cj-relato') as HTMLElement;
      if (r.textContent !== 'A saltar para o fim…') r.textContent = 'A saltar para o fim…';
      requestAnimationFrame((t) => this.ciclo(t));
      return;
    }
    if (!this.semFilme) {
      if (this.saltar) { this.g = maxG; this.noIntervalo = false; }
      else if (!this.pausa) {
        this.noLance = this.emLance();
        const avanco = dt * (this.noLance ? CENTRO_JOGO.lances.segundos_por_segundo : CENTRO_JOGO.segundos_por_segundo) * this.vel;
        const x = avancarRelogio(this.g, avanco, dt, maxG, this.tickIntervalo, this.faltaIntervalo);
        this.g = x.g; this.faltaIntervalo = x.falta; this.noIntervalo = x.parado;
      }
    }
    // Saltar (19/12/2026): o resto do jogo vem sem posições (modelo rápido), por isso aplica os eventos todos até ao fim.
    const tick = this.semFilme || (this.saltar && this.recebeuFim) ? TICKS : Math.round((this.g + 1) * 10);
    if (!this.semFilme) this.avancarEventos(tick);
    const acabou = this.recebeuFim && (this.semFilme || this.g >= maxG);
    this.placar(tick, acabou);
    const min = Math.floor(tick / 600);
    if (this.sujo || min !== this.uMinPainel) { this.uMinPainel = min; this.sujo = false; this.paineis(tick, acabou); }
    if (acabou) this.mostrarFinal();
    requestAnimationFrame((t) => this.ciclo(t));
  }

  /** O ecrã está num lance (abranda): de `antes_s` antes a `depois_s` depois de um remate, penálti ou golo. */
  private emLance(): boolean {
    if (!this.lentos) return false;
    const L = CENTRO_JOGO.lances, a = this.lancesS;
    while (this.iLance < a.length && a[this.iLance] < this.g - L.depois_s) this.iLance++;
    return this.iLance < a.length && a[this.iLance] <= this.g + L.antes_s;
  }

  private noLance = false;
  private finalMostrado = false;
  private finalProvisorio = false;
  /** Final: com a vista (fim do dia), o definitivo; antes dela, o dos 90 minutos, para não ficar à espera do resto do dia
   *  (17/12/2026: «Saltar para o fim» esperava pelos outros jogos todos). */
  private mostrarFinal() {
    if (this.finalMostrado && !(this.finalProvisorio && this.vista)) return;
    this.finalMostrado = true;
    const v = this.vista, el = this.el.querySelector('#cj-final') as HTMLElement;
    this.finalProvisorio = !v;
    if (v) {
      const f = v.final, extra = f.pen ? ` (penáltis ${f.pen[0]}–${f.pen[1]})` : f.prol ? ' (após prolongamento)' : '';
      el.querySelector('b')!.textContent = `Final: ${v.nomes[0]} ${f.golos[0]} – ${f.golos[1]} ${v.nomes[1]}${extra}`;
      // 22/12/2026: prolongamento e penáltis por extenso (quem marcou e quem falhou).
      let det = el.querySelector('.cj-final-det') as HTMLElement | null;
      if (!det) { det = document.createElement('div'); det.className = 'cj-final-det'; el.querySelector('b')!.after(det); }
      const gp = (f.golosProl ?? []).map((g) => `${g[2]}′ ${esc(g[1])} (${esc(v.nomes[g[0]])})`);
      const sr = (f.serie ?? []).map((x) => `${x[2] ? '✅' : '❌'} ${esc(x[1])} <small>(${esc(v.nomes[x[0]])})</small>`);
      det.innerHTML = (f.prol ? `<div><small>Prolongamento:</small> ${gp.length ? gp.join(' · ') : 'sem golos'}</div>` : '') + (sr.length ? `<div><small>Penáltis:</small> ${sr.join(' · ')}</div>` : '') + v.staff.map((x) => `<div class="cj-staff">${esc(x)}</div>`).join('');
    } else el.querySelector('b')!.textContent = `Fim dos 90 minutos: ${this.info.nomes[0]} ${this.golos[0]} – ${this.golos[1]} ${this.info.nomes[1]}`;
    el.hidden = false;
    (this.el.querySelector('#cj-fechar') as HTMLElement).hidden = false;
    (this.el.querySelector('.cj-ctrl') as HTMLElement).hidden = true;
    if (this.timerTensao) clearTimeout(this.timerTensao);
    this.audio?.definirAmbiente(null);
    this.audio?.duckCanal('musica', AUDIO.fade.musica_crossfade_ms, false);
    this.ambiente = null;
    this.sujo = true;
  }

  private placar(tick: number, acabou: boolean) {
    const v = this.vista, f = acabou && v ? v.final : null;
    const golos = f ? f.golos : this.golos;
    actualizarMarcador(this.el, this.tv, {
      golos, tempo: acabou ? (f?.prol ? '120:00' : '90:00') : this.frames ? relogioTv(Math.min(TICKS, tick)) : '00:00',
      extra: f?.pen ? `Penáltis ${f.pen[0]}–${f.pen[1]}` : acabou ? (f?.prol ? 'Final (a.p.)' : 'Final') : this.noIntervalo ? 'Intervalo' : '',
    });
    const r = this.el.querySelector('#cj-relato') as HTMLElement, txt = acabou ? 'Fim do jogo' : this.noIntervalo ? 'Intervalo. A 2.ª parte começa já a seguir.' : this.frames ? this.relato : 'A começar…';
    r.classList.toggle('cj-intervalo', this.noIntervalo && !acabou); r.hidden = acabou; // no fim, o resultado já diz tudo
    if (r.textContent !== txt) { r.textContent = txt; r.style.setProperty('--c', this.cores[this.relatoEq]); r.classList.toggle('golo', !acabou && /^GOLO/.test(txt)); r.classList.toggle('neutro', acabou || !this.frames); }
  }

  /** Os dois onzes no campo (18/12/2026, como pediu o utilizador: campo vertical, casa em baixo e visitante em cima; cada
   *  jogador com o rosto, o número, o nome e a nota ao vivo), com substituições, expulsos (saem) e mudanças tácticas. */
  /** Quem leva a braçadeira (18/12/2026): o primeiro da ordem do clube que está em campo (substituído ou expulso passa ao seguinte). */
  private capitao(e: 0 | 1): string | null {
    const em = new Set(this.campo[e].ids);
    return this.info.capitaes?.[e].find((id) => em.has(id) && !this.fora.has(id)) ?? null;
  }

  private htmlCampo(notas?: Map<string, number>): string {
    const lado = (e: 0 | 1) => {
      const cap = this.capitao(e);
      const c = this.campo[e], app = FORMACAO_POR_ID[c.formacao], f = FORMAS_2D[c.formacao] ?? FORMAS_2D['4-4-2'];
      return c.ids.map((id, k) => {
        // Lugares da formação da app (os do ecrã da táctica); o 3-4-3 losango só existe no motor 2D.
        const a = app?.lugares[k], l = f.lugares[k];
        if (!id || (!a && !l) || this.fora.has(id)) return '';
        const p = this.pessoas.get(id); if (!p) return '';
        const [x, y] = a ? [(a.x - 4) / 80, a.y / 100] : [l.semBola[0] / 0.6, l.semBola[1]];
        // Casa a atacar para cima (direita à direita); visitante a atacar para baixo (espelhado).
        // Linhas espaçadas: o GR junto à baliza; os outros dos 85% (defesas) aos 56% (avançados) da altura, para não chocarem no meio.
        const prof = (a ? a.pos === 'GR' : l.chave === 'GR') ? 95.5 : 85 - Math.max(0, Math.min(1, (x - 0.17) / 0.83)) * 29;
        const top = e === 0 ? prof : 100 - prof, left = e === 0 ? 8 + y * 84 : 92 - y * 84;
        const n = notas?.get(id), golos = this.lances.filter((q) => q.tipo === 'golo' && q.j === id).length;
        const marcas = `${'⚽'.repeat(golos)}${this.amarelos.get(id) ? '<i class="cart am"></i>' : ''}${this.entrou.has(id) ? '<i class="ent">▲</i>' : ''}${this.lesionados.has(id) ? '<i class="les">✚</i>' : ''}`;
        const rosto = this.info.rostos?.[id];
        const cara = rosto ? `<span class="cj-rosto">${rosto}</span>` : `<span class="cj-cam" style="background:${this.cores[e]};color:${textoSobre(this.cores[e])}">${p.numero}</span>`;
        return `<div class="cj-jc" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%">
          <div class="cj-av">${cara}<b class="cj-nt ${n === undefined ? '' : n >= 7.5 ? 'alta' : n < 6 ? 'baixa' : ''}">${n !== undefined ? n.toFixed(1).replace('.0', '') : '–'}</b><b class="cj-nr" style="background:${this.cores[e]};color:${textoSobre(this.cores[e])}">${p.numero}</b>${marcas ? `<span class="cj-mk">${marcas}</span>` : ''}${id === cap ? '<b class="cj-cap" title="Capitão">C</b>' : ''}</div>
          <small>${esc(apelido(p.nome))}</small></div>`;
      }).join('');
    };
    return `<div class="cj-onzes"><div class="cj-forms"><span><i style="background:${this.cores[1]}"></i>${esc(this.info.nomes[1])} · ${esc(this.campo[1].formacao)}</span></div>
      <div class="cj-relva"><i class="meio"></i><i class="circ"></i><i class="area a0"></i><i class="area a1"></i><i class="peq a0"></i><i class="peq a1"></i>${lado(1)}${lado(0)}</div>
      <div class="cj-forms"><span><i style="background:${this.cores[0]}"></i>${esc(this.info.nomes[0])} · ${esc(this.campo[0].formacao)}</span></div></div>`;
  }

  private paineis(tick = 0, acabou = false) {
    const v = this.vista;
    const q = (s: string) => this.el.querySelector(s) as HTMLElement;
    // Marcadores (com assistência) debaixo de cada equipa.
    for (const e of [0, 1] as const) {
      const linhas = this.lances.filter((l) => (l.tipo === 'golo' && l.e === e) || (l.tipo === 'autogolo' && l.e === e))
        .map((l) => `${esc(this.nome(l.j))} ${minuto(l.tick)}′${l.penalti ? ' (g.p.)' : ''}${l.tipo === 'autogolo' ? ' (p.b.)' : ''}${l.a ? ` <small>(${esc(this.nome(l.a))})</small>` : ''}`);
      const reds = this.lances.filter((l) => l.e === e && (l.tipo === 'vermelho' || l.tipo === 'segundo_amarelo')).map((l) => `🟥 ${esc(this.nome(l.j))} ${minuto(l.tick)}′`);
      // 22/12/2026: golos do prolongamento (no fim) com o minuto e a série de penáltis (✓ marcou, ✗ falhou).
      const fv = acabou ? v?.final : undefined;
      const prol = (fv?.golosProl ?? []).filter((g) => g[0] === e).map((g) => `${esc(g[1])} ${g[2]}′ <small>(prol.)</small>`);
      const pen = (fv?.serie ?? []).filter((x) => x[0] === e).map((x) => `${x[2] ? '✅' : '❌'} ${esc(x[1])}`);
      q(`#cj-m${e}`).innerHTML = [...linhas, ...prol, ...reds, ...(pen.length ? [`<small>Penáltis:</small>`, ...pen] : [])].join('<br>');
    }
    // Estatísticas: as do último minuto passado (no fim, as finais).
    const min = Math.floor(tick / 600);
    let est: EstatJogo2D | undefined, notas: Map<string, number> | undefined;
    for (let k = this.estat.length - 1; k >= 0; k--) if (this.estat[k].min <= min) { est = this.estat[k].e; notas = this.estat[k].notas; break; }
    if (acabou && v?.resumo.estat) est = v.resumo.estat;
    if (acabou && v?.resumo.notas) notas = new Map([...v.resumo.notas[0], ...v.resumo.notas[1]].map(([j, n]) => [`j${j}`, n]));
    q('#cj-onzes').innerHTML = this.htmlCampo(notas);
    q('#cj-est').innerHTML = est ? this.htmlEstat(est) : '<p class="cj-vazio">Sem estatísticas ainda.</p>';
    // Lances (mais recentes primeiro).
    q('#cj-lances').innerHTML = this.lances.length ? [...this.lances].reverse().map((l) => {
      const txt = l.tipo === 'tactica' ? l.texto ?? '' : l.tipo === 'sub' ? `Entra ${esc(this.nome(l.j))}, sai ${esc(this.nome(l.a))}` : l.tipo === 'lesao' ? `${esc(this.nome(l.j))} lesionado`
        : l.tipo === 'golo' || l.tipo === 'autogolo' ? `<b>Golo</b> ${esc(this.nome(l.j))}${l.tipo === 'autogolo' ? ' (autogolo)' : l.penalti ? ' (penálti)' : ''}${l.a ? ` · assist. ${esc(this.nome(l.a))}` : ''}`
        : `${l.tipo === 'amarelo' ? 'Amarelo' : 'Vermelho'} para ${esc(this.nome(l.j))}`;
      return `<div class="cj-lance"><span class="pt" style="background:${this.cores[l.e]}"></span><span class="min">${minuto(l.tick)}′</span><span aria-hidden="true">${ICONE[l.tipo]}</span><span>${txt}</span></div>`;
    }).join('') : '<p class="cj-vazio">Ainda sem lances.</p>';
    // Equipas com as notas.
    for (const e of [0, 1] as const) {
      const cap = this.capitao(e);
      const ids = [...this.cab.equipas[e].jogadores.map((p) => p.id), ...[...this.entrou.keys()].filter((id) => this.pessoas.get(id)?.e === e)];
      q(`#cj-eq${e}`).innerHTML = ids.map((id) => {
        const p = this.pessoas.get(id)!, n = notas?.get(id);
        const golos = this.lances.filter((l) => l.tipo === 'golo' && l.j === id).length, assist = this.lances.filter((l) => l.tipo === 'golo' && l.a === id).length;
        const marcas = `${'⚽'.repeat(golos)}${assist ? `<small>A${assist > 1 ? assist : ''}</small>` : ''}${this.amarelos.get(id) ? '🟨' : ''}${this.fora.has(id) ? '🟥' : ''}${this.lesionados.has(id) ? '<span class="les">✚</span>' : ''}${this.saiu.has(id) ? `<span class="sai">▼${this.saiu.get(id)}′</span>` : ''}${this.entrou.has(id) ? `<span class="entra">▲${this.entrou.get(id)}′</span>` : ''}`;
        const cls = n === undefined ? '' : n >= 7.5 ? 'alta' : n < 6 ? 'baixa' : '';
        return `<div class="cj-jog${this.saiu.has(id) || this.fora.has(id) ? ' saiu' : ''}"><span class="num">${p.numero}</span><span class="pos">${esc(p.pos)}</span><span class="nm">${esc(apelido(p.nome))}${id === cap ? ' <b class="cj-cap in" title="Capitão">C</b>' : ''}</span><span class="mk">${marcas}</span><span class="nota ${cls}">${n !== undefined ? n.toFixed(1) : '–'}</span></div>`;
      }).join('');
    }
    // Banco: quem ainda pode entrar e as substituições feitas.
    const subs = this.lances.filter((l) => l.tipo === 'sub');
    q('#cj-banco').innerHTML = [0, 1].map((e) => {
      const resto = this.cab.equipas[e].banco.filter((p) => !this.entrou.has(p.id));
      const feitas = subs.filter((l) => l.e === e);
      return `<div class="cj-banco-eq"><b><span class="pt" style="background:${this.cores[e]}"></span>${esc(this.info.siglas[e] || this.info.nomes[e])} · ${feitas.length} subst.</b>
        ${feitas.map((l) => `<div class="cj-sub"><span class="min">${minuto(l.tick)}′</span><span class="entra">▲ ${esc(this.nome(l.j))}</span><span class="sai">▼ ${esc(this.nome(l.a))}</span>${this.lesionados.has(l.a!) ? ' <span class="les">✚</span>' : ''}</div>`).join('')}
        <div class="cj-resto">${resto.map((p) => `<span>${p.numero} ${esc(apelido(p.nome))} <small>${esc(p.pos)}</small></span>`).join('') || '<small>—</small>'}</div></div>`;
    }).join('');
    // Outros jogos (chegam no fim do dia; o resultado acompanha o relógio do ecrã).
    if (v) {
      const m = acabou ? 999 : Math.floor(tick / 600);
      q('#cj-outros').innerHTML = v.outros.length ? v.outros.map((o) => {
        const g = acabou ? [o.gc, o.gf] : [o.golos.filter((x) => x[0] <= m && x[1] === 0).length, o.golos.filter((x) => x[0] <= m && x[1] === 1).length];
        return `<div class="cj-outro"><span>${esc(o.casa)}</span><b>${g[0]} – ${g[1]}</b><span>${esc(o.fora)}</span></div>`;
      }).join('') : '<p class="cj-vazio">Sem outros jogos neste dia.</p>';
      // 22/12/2026: no fim, o resumo da jornada/eliminatória (jogados e por jogar).
      if (acabou && v.ronda && v.ronda.jogos.length > 1) {
        q('#cj-outros').innerHTML = `<p class="cj-ronda-tit"><b>${esc(v.ronda.titulo)}</b></p>` + v.ronda.jogos.map((o) => `<div class="cj-outro${o.meu ? ' meu' : ''}"><span>${esc(o.casa)}</span><b>${o.r ?? `<small>${esc(o.quando)}</small>`}</b><span>${esc(o.fora)}${o.nota ? ` <small class="muted">(${esc(o.nota)})</small>` : ''}</span>${o.r ? curtoPublico(o.pub) : ''}</div>`).join('');
      }
    }
  }

  private htmlEstat(s: EstatJogo2D): string {
    const pc = (a: number, b: number) => (a + b > 0 ? Math.round((100 * a) / (a + b)) : 50);
    const linhas: [string, number, number, string?, string?][] = [
      ['Posse de bola', s.posse[0], s.posse[1], `${s.posse[0]}%`, `${s.posse[1]}%`],
      ['Remates', s.remates[0], s.remates[1]],
      ['À baliza', s.aBaliza[0], s.aBaliza[1]],
      ['Golos esperados (xG)', s.xg[0], s.xg[1], s.xg[0].toFixed(2), s.xg[1].toFixed(2)],
      ['Cantos', s.cantos[0], s.cantos[1]],
      ['Passes certos', s.certos[0], s.certos[1], `${s.certos[0]} (${pc(s.certos[0], s.passes[0] - s.certos[0])}%)`, `${s.certos[1]} (${pc(s.certos[1], s.passes[1] - s.certos[1])}%)`],
      ['Faltas', s.faltas[0], s.faltas[1]],
      ['Foras de jogo', s.foras[0], s.foras[1]],
      ['Amarelos', s.amarelos[0], s.amarelos[1]],
      ['Vermelhos', s.vermelhos[0], s.vermelhos[1]],
    ];
    return linhas.map(([t, a, b, ta, tb]) => {
      const p = pc(a, b);
      return `<div class="cj-est"><span>${ta ?? a}</span><span class="t">${t}</span><span>${tb ?? b}</span><div class="barra" aria-hidden="true"><i style="width:${p}%;background:${this.cores[0]}"></i><i style="width:${100 - p}%;background:${this.cores[1]}"></i></div></div>`;
    }).join('');
  }
}
