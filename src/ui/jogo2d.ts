// Ecrã do jogo do utilizador: highlights (os melhores momentos), não os 90 minutos. O worker jogou o jogo no motor 2D e
// devolveu a configuração exacta; aqui o mesmo jogo (determinístico) corre de novo na página, em blocos à frente do
// ecrã, e mostram-se só os lances escolhidos: 1× nos lances, replay dos golos a 0,5×, e entre lances um corte directo
// com o minuto e o marcador. O marcador e o relato nunca mostram o que ainda não passou no ecrã.
import { FINTAS } from '../config/match2d/fase3.ts';
import { Motor2D } from '../engine/match2d/Motor2D.ts';
import { Apresentacao } from '../engine/match2d/apresentacao.ts';
import type { NivelLances } from '../engine/match2d/lances.ts';
import type { VistaJogo2D } from '../jogo/sessao.ts';
import type { Evento2D } from '../engine/match2d/tipos.ts';
import type { AudioManager } from '../audio/AudioManager.ts';
import { AUDIO } from '../config/audio.ts';
import { ECRA_2D } from '../config/match2d/fase6.ts';
import { ENERGIA } from '../config/energia.ts';
import { poupancaLigada } from './energia.ts';
import { carregarAnimacoes } from './animacoes.ts';
import { Campo3D, equipamento, NOMES_CAMARA, type ModoCamara } from './campo3d.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const relogio = (tk: number) => `${Math.floor(tk / 600)}:${String(Math.floor((tk / 10) % 60)).padStart(2, '0')}`;
const NOME_LANCE: Record<string, string> = { golo: 'Golo', poste: 'Ao ferro', penalti: 'Penálti', vermelho: 'Expulsão', remate_perigoso: 'Ocasião de golo', defesa_dificil: 'Grande defesa', contra_ataque: 'Contra-ataque', livre_directo: 'Livre directo', remate_enquadrado: 'Remate enquadrado', canto: 'Canto', cruzamento_perigoso: 'Cruzamento perigoso', amarelo: 'Cartão amarelo', corte_area: 'Corte na área', construcao: 'Jogo corrido' };
const NIVEIS: [NivelLances, string][] = [['chave', 'Resumo curto'], ['alargados', 'Resumo alargado']];
const VELS: [number, string][] = [[0.5, '0,5×'], [1, '1×'], [2, '2×'], [4, '4×']];

/** Contraste: texto escuro sobre cores claras. */
function textoSobre(cor: string) {
  const h = cor.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#111' : '#fff';
}

export function abrirJogo2D(v: VistaJogo2D, aoFechar: () => void, audio?: AudioManager) {
  const el = document.createElement('div');
  el.className = 'jogo2d';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${v.nomes[0]} contra ${v.nomes[1]}`);
  // Cores das equipas: a de fora usa a segunda cor se as principais forem parecidas.
  const c0 = v.cores[0][0], c1 = v.cores[1][0] === c0 ? v.cores[1][1] : v.cores[1][0];
  const sigla = (n: string) => n.replace(/^(FC|SC|CF|CD|SL|AC|AS|SS|UD|RC|CA|SE|FK|SK|NK|KV|BV|SV|VfB|VfL|TSG|RB)\s+/i, '').slice(0, 3).toUpperCase();
  el.innerHTML = `<div class="jg-cab">
      <div class="jg-eq"><span class="pt" style="background:${c0}"></span>${esc(v.nomes[0])}</div>
      <div></div>
      <div class="jg-eq dir">${esc(v.nomes[1])}<span class="pt" style="background:${c1}"></span></div>
    </div>
    <div class="jg-ctrl">
      <div class="seg" id="jg-nivel">${NIVEIS.map(([k, t]) => `<button data-n="${k}" class="${k === 'alargados' ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="seg" id="jg-vel">${VELS.map(([k, t]) => `<button data-v="${k}" class="${k === 1 ? 'on' : ''}">${t}</button>`).join('')}</div>
      <button class="btn" id="jg-cam">Câmara: ${NOMES_CAMARA[0]}</button><button class="btn" id="jg-nomes" aria-pressed="true">Nomes: ligados</button>
      <button class="btn" id="jg-pausa">Pausa</button><button class="btn" id="jg-fim">Saltar para o fim</button>
    </div>
    <div class="jg-corpo"><div class="jg-palco"><canvas id="jg-campo" width="1050" height="683" aria-label="Campo"></canvas>
      <div class="jg-board" aria-label="Marcador"><div class="clk" id="jg-tempo">0:00</div><div class="tm" style="--c:${c0};--t:${textoSobre(c0)}">${esc(sigla(v.nomes[0]))}</div><div class="sc" id="jg-golos">0 – 0</div><div class="tm" style="--c:${c1};--t:${textoSobre(c1)}">${esc(sigla(v.nomes[1]))}</div></div>
      <div class="jg-say" id="jg-say" aria-live="polite"></div></div>
      <div class="jg-relato" id="jg-relato" aria-live="polite"></div></div>
    <div class="jg-final" id="jg-final" hidden><b></b><button class="btn prim" id="jg-continuar">Continuar</button></div>`;
  document.body.appendChild(el);

  const motor = new Motor2D(v.config);
  const apres = new Apresentacao(motor, 'alargados');
  apres.simular(Infinity, Infinity, performance.now() + ECRA_2D.arranque_ms);
  let vel = 1, pausa = false, ult = 0, vivo = true, uRelato = -1, uSom = 0;
  const nomes = new Map(v.config.equipas.flatMap((q) => q.jogadores.map((j) => [j.id, j.nome] as const)));
  const nome = (id?: string) => (id ? nomes.get(id) ?? '' : '');

  // Prompt 10, Bloco 3: som ambiente do estádio. Sem `amb_estadio_vazio` no catálogo (ainda não fornecido), fica
  // sempre `amb_estadio_cheio`, com o volume mais baixo nos jogos de pouca gente — exactamente como o fallback pede.
  const ambienteId = v.lotacao < AUDIO.lotacao_vazia_abaixo && audio?.existeSom('amb_estadio_vazio') ? 'amb_estadio_vazio' : 'amb_estadio_cheio';
  const volumeAmbiente = (ambienteId === 'amb_estadio_cheio' && v.lotacao < AUDIO.lotacao_vazia_abaixo ? 0.5 : 1) * (v.jogoImportante ? 1 + AUDIO.volume_extra_jogo_importante : 1);
  let timerTensao: ReturnType<typeof setTimeout> | null = null;
  audio?.duckCanal('musica', AUDIO.fade.ambiente_crossfade_ms);
  audio?.definirAmbiente(ambienteId, volumeAmbiente);

  const fechar = () => { vivo = false; el.remove(); aoFechar(); };
  const final = () => {
    vivo = false;
    if (timerTensao) clearTimeout(timerTensao);
    audio?.definirAmbiente(null); // desvanece em ~1,5s (ver fadeCanal/pararCanal)
    audio?.duckCanal('musica', AUDIO.fade.musica_crossfade_ms, false); // regressa a música de gestão
    const f = el.querySelector('#jg-final') as HTMLElement;
    f.querySelector('b')!.textContent = `Final: ${v.nomes[0]} ${v.resultado[0]} – ${v.resultado[1]} ${v.nomes[1]}`;
    f.hidden = false;
    (el.querySelector('#jg-golos') as HTMLElement).textContent = `${v.resultado[0]} – ${v.resultado[1]}`;
    (el.querySelector('#jg-tempo') as HTMLElement).textContent = '90:00';
  };
  el.querySelector('#jg-nivel')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button'); if (!b) return;
    // O nível vale para os blocos ainda por escolher (os lances já escolhidos ficam).
    apres.nivel = b.dataset.n as NivelLances;
    el.querySelectorAll('#jg-nivel button').forEach((x) => x.classList.toggle('on', x === b));
  });
  el.querySelector('#jg-vel')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button'); if (!b) return;
    vel = Number(b.dataset.v);
    el.querySelectorAll('#jg-vel button').forEach((x) => x.classList.toggle('on', x === b));
  });
  el.querySelector('#jg-cam')!.addEventListener('click', (ev) => { campo.modo = ((campo.modo + 1) % NOMES_CAMARA.length) as ModoCamara; (ev.currentTarget as HTMLElement).textContent = `Câmara: ${NOMES_CAMARA[campo.modo]}`; });
  el.querySelector('#jg-nomes')!.addEventListener('click', (ev) => { campo.nomes = !campo.nomes; const b = ev.currentTarget as HTMLElement; b.setAttribute('aria-pressed', String(campo.nomes)); b.textContent = campo.nomes ? 'Nomes: ligados' : 'Nomes: desligados'; });
  el.querySelector('#jg-pausa')!.addEventListener('click', (ev) => { pausa = !pausa; (ev.target as HTMLElement).textContent = pausa ? 'Retomar' : 'Pausa'; });
  el.querySelector('#jg-fim')!.addEventListener('click', final);
  el.querySelector('#jg-continuar')!.addEventListener('click', fechar);

  // ---------------------------------------------------------------- desenho (campo 3D, Anexo C)
  const cv = el.querySelector('#jg-campo') as HTMLCanvasElement, cx = cv.getContext('2d')!;
  const ESC = cv.width / 111; // escala dos cartões e etiquetas por cima do campo (px por "metro" de ecrã)
  const px = (x: number) => (x + 3) * ESC, py = (y: number) => (y + 3) * ESC;
  const cores = [[c0, textoSobre(c0)], [c1, textoSobre(c1)]];
  // Guarda-redes com cor própria (amarelo / laranja do protótipo), diferente das duas equipas.
  // Calções: a outra cor do clube (a equipa de fora troca de camisola quando as cores principais coincidem).
  const s0 = v.cores[0][1] ?? c0, s1 = c1 === v.cores[1][0] ? (v.cores[1][1] ?? c1) : v.cores[1][0];
  const campo = new Campo3D(cv, [equipamento(c0, '#e8c21a', s0), equipamento(c1, '#ef8a17', s1)]);
  // Cilindros articulados com as animações do pacote do utilizador (se o ficheiro não carregar, ficam os cilindros simples).
  void carregarAnimacoes(import.meta.env.BASE_URL).then((b) => campo.usarAnimacoes(b));
  // Corpos com pele (WebGL, Anexo E1): carregados à parte (three.js só entra quando o jogo abre).
  // Poupança de energia: corpos sem antialiasing e o ecrã a menos quadros por segundo.
  const poupanca = poupancaLigada(), minQuadro = poupanca ? 1000 / ENERGIA.fps_jogo - 2 : 0;
  void import('./corpo3d.ts').then((m) => m.criarCamada(import.meta.env.BASE_URL, !poupanca)).then((c) => campo.usarCorpos(c)).catch(() => undefined);
  let dtUltimo = 0;
  function desenhar() {
    const f = apres.fotosEcra();
    if (!f) { cx.fillStyle = '#0e1317'; cx.fillRect(0, 0, cv.width, cv.height); return; }
    campo.desenhar(f.ant, f.act, f.alfa, dtUltimo);
    // Corte entre lances: cartão com o minuto e o marcador do lance seguinte (o campo fica escurecido por trás).
    if (apres.modo === 'corte') {
      const e = apres.estatisticas(), prox = apres.proximoLance();
      const min = `${Math.floor(Math.min(54000, apres.t) / 600) + 1}'`;
      const placar = `${v.nomes[0]} ${e ? e.golos[0] : 0} – ${e ? e.golos[1] : 0} ${v.nomes[1]}`;
      cx.fillStyle = 'rgba(8,10,14,.72)'; cx.fillRect(0, 0, cv.width, cv.height);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#fff';
      cx.font = `800 ${6 * ESC}px Inter, sans-serif`; cx.fillText(min, cv.width / 2, cv.height / 2 - 4 * ESC);
      cx.font = `700 ${2.4 * ESC}px Inter, sans-serif`; cx.fillText(placar, cv.width / 2, cv.height / 2 + 2.5 * ESC);
      if (prox) { cx.font = `600 ${1.8 * ESC}px Inter, sans-serif`; cx.fillStyle = 'rgba(255,255,255,.75)'; cx.fillText(NOME_LANCE[prox.tipo] ?? '', cv.width / 2, cv.height / 2 + 6.5 * ESC); }
      return;
    }
    // Lance actual e modo (replay).
    const l = apres.lanceActual(), dentro = l && apres.t >= l.inicio;
    cx.textBaseline = 'middle'; cx.textAlign = 'left'; cx.font = `700 ${1.6 * ESC}px Inter, sans-serif`;
    const etiqueta = apres.modo === 'replay' ? 'REPLAY 0,5×' : dentro && l ? NOME_LANCE[l.tipo] ?? '' : '';
    if (etiqueta) {
      const w = cx.measureText(etiqueta).width + 2 * ESC;
      cx.fillStyle = apres.modo === 'replay' ? 'rgba(200,30,40,.85)' : 'rgba(0,0,0,.55)'; cx.fillRect(px(0.5), py(0.5), w, 3 * ESC);
      cx.fillStyle = '#fff'; cx.fillText(etiqueta, px(0.5) + ESC, py(2));
    }
  }
  const TXT: Partial<Record<Evento2D['tipo'], (x: Evento2D) => string>> = {
    golo: (x) => `<b>GOLO! ${esc(nome(x.jogador))}</b>`, poste: (x) => `<b>${x.subtipo === 'BARRA' ? 'Na barra!' : 'Bate no poste!'}</b> ${esc(nome(x.jogador))}`, remate: (x) => `${esc(nome(x.jogador))} remata`, defesa: (x) => `${esc(nome(x.jogador))} defende`,
    cartao: (x) => `${x.subtipo === 'AMARELO' ? '🟨' : '🟥'} ${esc(nome(x.jogador))}`, expulsao: (x) => `<b>${esc(nome(x.jogador))} expulso</b>`, penalti: () => '<b>Penálti!</b>',
    falta: (x) => `Falta de ${esc(nome(x.jogador))}`, desarme: (x) => `${esc(nome(x.jogador))} desarma ${esc(nome(x.outro))}`, bloqueio: (x) => `${esc(nome(x.jogador))} bloqueia o remate`,
    reposicao: (x) => (x.x < 2 || x.x > 103) && (x.y < 2 || x.y > 66) ? `Canto para a equipa de ${esc(nome(x.jogador))}` : '', drible: (x) => { const f = (x.subtipo ?? '').split(':'); const g = f[0] === 'RECEPCAO' ? 'uma recepção orientada' : FINTAS[f[0]] ? `${f[0] === 'ARRANCADA' ? 'um' : 'uma'} ${FINTAS[f[0]].nome}` : '';
      return g ? `${esc(nome(x.jogador))} tira ${esc(nome(x.outro))} com ${g}${f[1] === 'COMPROU' ? ' — comprou a finta!' : ''}` : `${esc(nome(x.jogador))} dribla ${esc(nome(x.outro))}`; }, cruzamento: (x) => `${esc(nome(x.jogador))} cruza`, intervalo: () => '<b>Intervalo</b>', fora_de_jogo: (x) => `${esc(nome(x.jogador))} em fora de jogo`,
  };
  const elGolos = el.querySelector('#jg-golos') as HTMLElement, elTempo = el.querySelector('#jg-tempo') as HTMLElement;
  let txtGolos = '', txtTempo = '';
  function paineis() {
    const e = apres.estatisticas(), t = Math.floor(apres.t);
    // Só se mexe no DOM quando o texto muda (senão o navegador recalcula estilos a cada frame).
    const golos = e ? `${e.golos[0]} – ${e.golos[1]}` : null, tempo = relogio(Math.min(54000, apres.tickEcra));
    if (golos !== null && golos !== txtGolos) { txtGolos = golos; elGolos.textContent = golos; }
    if (tempo !== txtTempo) { txtTempo = tempo; elTempo.textContent = tempo; }
    // Relato: os últimos eventos relevantes até ao minuto mostrado.
    const r = motor.registo; let a = 0, z = r.length;
    while (a < z) { const m = (a + z) >> 1; if (r[m].tick <= t) a = m + 1; else z = m; }
    // Ocasião de golo: crossfade para a ambiência de tensão (se existir), de volta ao normal passado um tempo.
    if (audio && a > uSom) {
      for (let k = uSom; k < a; k++) {
        if (r[k].tipo !== 'golo') continue;
        audio.definirAmbiente('amb_estadio_tensao', volumeAmbiente);
        if (timerTensao) clearTimeout(timerTensao);
        timerTensao = setTimeout(() => { if (vivo) audio.definirAmbiente(ambienteId, volumeAmbiente); }, AUDIO.tensao_golo_ms);
        break;
      }
    }
    uSom = a;
    if (a === uRelato) return; uRelato = a;
    const linhas: string[] = [];
    for (let k = a - 1; k >= 0 && linhas.length < 12; k--) { const f = TXT[r[k].tipo], txt = f ? f(r[k]) : ''; if (txt) linhas.push(`<div><span class="pt" style="background:${cores[r[k].equipa][0]}"></span>${relogio(r[k].tick)} · ${txt}</div>`); }
    (el.querySelector('#jg-relato') as HTMLElement).innerHTML = linhas.join('');
    // Barra de relato no campo: o último evento, na cor de quem o fez (C1).
    for (let k = a - 1; k >= 0; k--) {
      const f = TXT[r[k].tipo], txt = f ? f(r[k]) : '';
      if (!txt) continue;
      const say = el.querySelector('#jg-say') as HTMLElement;
      say.innerHTML = txt; say.style.setProperty('--c', cores[r[k].equipa][0]); say.style.setProperty('--t', cores[r[k].equipa][1]);
      break;
    }
  }
  let ultQuadro = 0;
  function ciclo(tm: number) {
    if (!vivo) return;
    if (minQuadro && ult && tm - ultQuadro < minQuadro) { requestAnimationFrame(ciclo); return; }
    ultQuadro = tm;
    const dt = ult ? Math.min(0.1, (tm - ult) / 1000) : 0; ult = tm; dtUltimo = dt;
    // Orçamento de tempo por frame (fluidez): nunca centenas de passos de uma vez.
    if (apres.precisaSimular()) apres.simular(Infinity, Infinity, performance.now() + (apres.modo === 'corte' ? ECRA_2D.orcamento_corte_ms : ECRA_2D.orcamento_lance_ms));
    if (!pausa) apres.avancar(dt, vel);
    desenhar(); paineis();
    if (apres.modo === 'fim') { final(); return; }
    requestAnimationFrame(ciclo);
  }
  requestAnimationFrame(ciclo);
}
