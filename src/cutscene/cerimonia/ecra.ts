// Prompt 27: o ecrã da cerimónia (porta do motor do protótipo). Ocupa o ecrã todo por cima do jogo. Toque avança; tocar
// numa linha abre o cartão completo e pausa; Pausa, Som, Saltar bloco e Saltar cerimónia (vai ao quadro-resumo).
// Avança sozinho pelos tempos do guião. Se a aplicação fechar a meio, retoma no mesmo bloco. Com prefers-reduced-motion,
// sem flashes nem partículas. A música da cerimónia toca em ciclo pelo AudioManager e baixa nos momentos de suspense.
import { guiao, inicioDoBloco, proximoBloco, type Passo } from './guiao.ts';
import { htmlPasso, htmlFundo, cartao, type FnEscudo } from './html.ts';
import { passoGuardado, guardarPasso, marcarVista } from './progresso.ts';
import { CERIMONIA_CUTSCENE as CC } from '../../config/cerimonia.ts';
import type { VistaCerimonia } from '../../jogo/vistaCerimonia.ts';
import type { AudioManager } from '../../audio/AudioManager.ts';
import { imagemEmpacotada } from '../../ui/pacoteImagens.ts';

export interface OpcoesCerimonia {
  audio?: AudioManager;
  escudo?: FnEscudo;
  /** Caminho base das imagens (import.meta.env.BASE_URL). */
  base?: string;
  /** Começar do início (rever), em vez de retomar onde ia. */
  doInicio?: boolean;
  /** Uma falha num passo (a cerimónia salta-o e continua) ou no som. */
  aoErro?: (msg: string) => void;
}

interface Particula { x: number; y: number; vx: number; vy: number; r: number; c: string; g: number; vida: number; poeira: boolean }

/** Abre a cerimónia; `aoFechar` corre ao fechar (botão Fechar no quadro-resumo). Devolve uma função para a fechar já. */
export function abrirCerimonia(v: VistaCerimonia, aoFechar: () => void, opc: OpcoesCerimonia = {}): () => void {
  const S = guiao(v), base = opc.base ?? './';
  // Emblemas: os da interface (reais), pedidos já e não só quando aparecem no ecrã.
  const escudo: FnEscudo | undefined = opc.escudo && ((c, w) => opc.escudo!(c, w).replace(' loading="lazy"', ''));
  const calmo = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raiz = document.createElement('div');
  raiz.id = 'cerimonia';
  raiz.className = calmo ? 'calmo' : '';
  raiz.innerHTML = `<div class="cer-app">
    <div class="cer-bg"></div><div class="cer-shade"></div><div class="cer-beams"></div><canvas class="cer-fx"></canvas>
    <header><span class="cer-bloco"></span><span>${v.ano}</span></header>
    <main class="cer-stage"></main>
    <footer><div class="cer-bar"><i></i></div><div class="cer-btns">
      <button data-cer="pausa">Pausa</button><button data-cer="som">Som: on</button><button data-cer="bloco">Saltar bloco</button><button data-cer="tudo">Saltar cerimónia</button></div></footer>
    <div class="cer-flash"></div></div>`;
  document.body.appendChild(raiz);
  const $ = <T extends Element>(s: string) => raiz.querySelector(s) as T;
  const app = $<HTMLElement>('.cer-app'), stage = $<HTMLElement>('.cer-stage'), bg = $<HTMLElement>('.cer-bg'), cv = $<HTMLCanvasElement>('.cer-fx');
  const cx = cv.getContext('2d');
  /** O som é opcional: uma falha nele nunca pára a cerimónia. */
  const som = (f: (a: AudioManager) => void) => { try { if (opc.audio) f(opc.audio); } catch (e) { opc.aoErro?.(`som: ${(e as Error).message}`); } };
  let i = 0, el = 0, pausado = false, pausaEscondida = false, mudo = false, ultimo = 0, raf = 0, fechado = false, P: Particula[] = [];

  const tamanho = () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; };
  addEventListener('resize', tamanho); tamanho();
  if (!calmo) for (let k = 0; k < 40; k++) P.push({ x: Math.random() * cv.width, y: Math.random() * cv.height, vx: 0, vy: -0.15 - Math.random() * 0.3, r: Math.random() * 1.8 + 0.4, c: '#f3d57e', g: 0, vida: 1, poeira: true });
  const explosao = (n: number) => {
    if (calmo) return;
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 7; P.push({ x: cv.width / 2, y: cv.height * 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, r: 2 + Math.random() * 3, c: ['#ffe9a8', '#e8b83e', '#fff', '#b98a2a'][k % 4], g: 0.12, vida: 200, poeira: false }); }
  };

  const volume = (p: Passo) => som((a) => a.volumeCerimonia(mudo ? 0 : p.volume));
  function mostrar(n: number) {
    i = Math.max(0, Math.min(n, S.length - 1)); el = 0;
    const p = S[i];
    app.style.setProperty('--ac', p.cor);
    app.classList.toggle('escuro', !!p.escuro && p.t === 'suspense');
    $<HTMLElement>('.cer-bloco').textContent = p.bloco;
    bg.innerHTML = htmlFundo(p.fundo, p.premio, base, true);
    bg.querySelectorAll('img').forEach((im) => im.addEventListener('error', () => im.remove()));
    bg.className = `cer-bg${p.fundo ? ` f-${p.fundo}` : ''}`;
    try { stage.innerHTML = htmlPasso(p, v, escudo); } catch (e) {
      // Um passo que falhe não prende o ecrã: salta-se; se for o quadro-resumo, fica o botão de fechar.
      opc.aoErro?.(`passo ${p.t}: ${(e as Error).message}`);
      if (i < S.length - 1) { mostrar(i + 1); return; }
      stage.innerHTML = '<div class="in"><div class="cer-fim"><button class="cer-btn main" data-cer="fechar">Fechar</button></div></div>';
    }
    stage.scrollTop = 0;
    if (p.t === 'vence' && !calmo) {
      const f = $<HTMLElement>('.cer-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
      explosao(p.premio === 'melhor_do_mundo' ? CC.particulas.vencedor_bola : CC.particulas.vencedor);
    }
    volume(p);
    if (!mudo) som((a) => a.somCerimonia(p.som, p.d));
    $<HTMLElement>('.cer-bar i').style.width = `${(i / (S.length - 1)) * 100}%`;
    if (p.t === 'resumo') marcarVista(v.chave); else guardarPasso(v.chave, i);
  }
  function pausar(sim: boolean) {
    pausaEscondida = false;
    pausado = sim;
    $<HTMLElement>('[data-cer="pausa"]').textContent = sim ? 'Continuar' : 'Pausa';
    app.classList.toggle('pausado', sim);
    som((a) => a.pausarCerimonia(sim));
  }
  function fechar() {
    if (fechado) return;
    fechado = true;
    cancelAnimationFrame(raf);
    removeEventListener('resize', tamanho);
    document.removeEventListener('visibilitychange', aoEsconder);
    som((a) => { a.pararSomCerimonia(); a.pausarCerimonia(false); a.pararCerimonia(); });
    raiz.remove();
    aoFechar();
  }
  function ciclo(t: number) {
    if (fechado) return;
    const dt = Math.min(0.1, (t - ultimo) / 1000 || 0); ultimo = t;
    const p = S[i];
    if (!pausado && p.d) {
      el += dt;
      if (el >= p.d) mostrar(i + 1);
      else if (p.rolar) { const m = stage.scrollHeight - stage.clientHeight; const r0 = CC.tempos.rolar_depois; if (m > 0 && el > r0) stage.scrollTop = m * Math.min(1, (el - r0) / Math.max(0.5, p.d - r0 - 1)); }
    }
    if (cx) {
      cx.clearRect(0, 0, cv.width, cv.height);
      P = P.filter((q) => {
        if (!pausado) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.985; }
        if (q.poeira) { if (q.y < 0) { q.y = cv.height; q.x = Math.random() * cv.width; } cx.globalAlpha = 0.5; }
        else { if (!pausado && --q.vida < 0) return false; if (q.y > cv.height) return false; cx.globalAlpha = Math.min(1, q.vida / 60); }
        cx.fillStyle = q.c; cx.fillRect(q.x, q.y, q.r, q.r * (q.poeira ? 1 : 1.7));
        return true;
      });
    }
    raf = requestAnimationFrame(ciclo);
  }
  // App escondida (ou aberta pela simulação com o ecrã desligado): pausa; ao voltar continua sozinha, menos se foi o
  // utilizador a pausar (nesse caso o som, que o gestor de áudio religa ao voltar, volta a parar).
  const aoEsconder = () => {
    if (document.hidden) { if (!pausado) { pausar(true); pausaEscondida = true; } }
    else if (pausaEscondida) { pausaEscondida = false; pausar(false); }
    else if (pausado) som((a) => a.pausarCerimonia(true));
  };
  document.addEventListener('visibilitychange', aoEsconder);

  raiz.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement;
    const b = alvo.closest<HTMLElement>('[data-cer]');
    if (b) {
      e.stopPropagation();
      const a = b.dataset.cer;
      if (a === 'pausa') pausar(!pausado);
      else if (a === 'som') { mudo = !mudo; b.textContent = `Som: ${mudo ? 'off' : 'on'}`; volume(S[i]); if (mudo) som((x) => x.pararSomCerimonia()); }
      else if (a === 'bloco') { pausar(false); mostrar(proximoBloco(S, i)); }
      else if (a === 'tudo') { pausar(false); mostrar(S.length - 1); }
      else if (a === 'rever') { pausar(false); mostrar(0); }
      else if (a === 'fechar') fechar();
      return;
    }
    if (!stage.contains(alvo) && alvo !== stage) return;
    const ov = raiz.querySelector('.cer-ov');
    if (ov) { ov.remove(); return; }
    const linha = alvo.closest<HTMLElement>('.cer-row');
    if (linha) {
      const k = linha.dataset.k, p = v.premios.flatMap((x) => x.lista).find((x) => x.k === k);
      if (p) {
        pausar(true);
        const o = document.createElement('div');
        o.className = 'cer-ov';
        o.innerHTML = `<div class="in">${cartao(p, linha.dataset.nom ? 'Nomeado' : `${p.lugar}.º`, escudo)}<div class="cer-sub">Toca para fechar · a cerimónia está em pausa</div></div>`;
        stage.appendChild(o);
        return;
      }
    }
    if (S[i].t === 'resumo') return;
    if (pausado) pausar(false); else mostrar(i + 1);
  });

  // Rostos, emblemas e fotografias do troféu pedidos já, para não aparecerem a meio de um passo.
  const caminhos = new Set<string>(['abertura', 'transicao', 'vencedor', 'suspense', 'maos'].map((f) => `${base}premios/${f}.jpg`));
  for (const p of v.premios) for (const x of p.lista) for (const m of (x.rosto || '').matchAll(/<image[^>]*? href="([^"]+)"/g)) caminhos.add(m[1]);
  for (const p of v.premios) for (const x of p.lista) { const m = /^<img[^>]*? src="([^"]+)"/.exec(escudo?.(x.cores, CC.emblema.linha) ?? ''); if (m) caminhos.add(m[1]); }
  const pedidas = [...caminhos].map((u) => { const im = new Image(); im.src = imagemEmpacotada(u) ?? u; return im; });

  som((a) => a.tocarCerimonia());
  try { mostrar(opc.doInicio ? 0 : inicioDoBloco(S, passoGuardado(v.chave))); } catch (e) { pedidas.length = 0; fechado = true; removeEventListener('resize', tamanho); document.removeEventListener('visibilitychange', aoEsconder); som((a) => a.pararCerimonia()); raiz.remove(); throw e; }
  if (document.hidden) aoEsconder();
  raf = requestAnimationFrame(ciclo);
  return fechar;
}
