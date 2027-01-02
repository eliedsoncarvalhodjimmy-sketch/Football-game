import { definirPais } from './encargosUi.ts';
import { textoPrevisao } from './publico.ts';
import { iniciarPacoteImagens } from './pacoteImagens.ts';
declare const __FUTCEO_VERSAO__: string;
import type { EscolhaTreino } from '../config/condicao.ts';
import type { TipoOrientacao } from '../balneario/orientacoes.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import type { TipoMarcador } from '../config/accoes.ts';
// App (Prompt 5, Bloco A1): carregamento → entrada (contas predispostas) → carreiras gravadas → perfil → foto → clube → jogo.
// A interface só lê vistas do worker e envia comandos; nunca mexe no motor directamente.
import { pedir, ouvirFilme, aoMotorParar, MotorParou, type Progresso } from './motor.ts';
import { registarErro, ouvirErrosGlobais, definirDataJogo, htmlRegistoErros, ligarRegistoErros } from './registoErros.ts';
import { contas, entrar, lerPerfil, gravarPerfil, type PerfilJogo } from './contas.ts';
import { guardar, listar, apagar, ranhuraLivre, type Gravacao } from '../storage/saves.ts';
import { PERFIS_DONO, IDADE_MINIMA_PERFIL, FOTO_PERFIL } from '../config/perfis.ts';
import { INTERFACE, DICAS, VERSAO_MOTOR, CREDITO, VIGIA_MOTOR } from '../config/interface.ts';
import { svg, escudo } from './icones.ts';
import { iniciarLogos, ligarFalhasLogos, urlLogoClube } from './logos.ts';
import { abrirCentroJogo, CentroJogo } from './centroJogo.ts';
import { abrirEntrada, type Entrada } from './entrada.ts';
import { ENTRADA } from '../config/entrada.ts';
import type { PedacoFilme } from '../match/jogo2d.ts';
import { avisoVersao } from '../jogo/versao.ts';
import { montarEscolhaClube } from './ecraEscolhaClube.ts';
import type { PaisEscolha, RegistoJogo, Resumo, Comando, PedidoVista, Vista, JogoResumo, AvisoDia, Notificacao, VistaJogo2D } from '../jogo/sessao.ts';
import type { VistaCalendario } from '../jogo/vistasClube.ts';
import type { Instrucoes } from '../config/tacticas.ts';
import { htmlSelecoes, type UiSelecoes } from './ecraSelecoes.ts';
import { htmlInicio, htmlPlantel, cabecalhoPlantel, htmlJogador, htmlTactica, tabelaLiga, caixasRascunho, UI_ORDENS, type UiPlantel, type Rascunho } from './ecras.ts';
import { htmlMercado, htmlNegociacao, htmlAcademia, htmlScouting, rascunhoInicial, type UiMercado, type UiAcademia, type RascNeg } from './ecrasA3.ts';
import { ligarDobras } from './dobra.ts';
import { prepararTabelas } from './tabelasPequenas.ts';
import { htmlImprensa, SELECTOR_IMP, type UiImprensa, type TabImprensa } from './ecraImprensa.ts';
import { eventoA3, mudancaA3, entradaA3, SELECTOR, ligarA3 } from './eventosA3.ts';
import { htmlFinancasP12, uiFinInicial, type UiFin } from './ecraFinancas.ts';
import { htmlMembroStaff, htmlStaff, htmlInfra, htmlCompeticoes, htmlEscritorio, UI_ESCRITORIO, type UiStaff, type UiComp } from './ecrasA4.ts';
import { htmlCarga, ligarGraficoCarga } from './ecraCarga.ts';
import type { NivelViagem } from '../config/viagens.ts';
import { htmlImpacto, htmlProcuraStaff, type UiProcura } from './ecraStaff.ts';
import { eventoA4, mudancaA4, entradaA4, SELECTOR_A4, ligarA4 } from './eventosA4.ts';
import { htmlReunioes, eventoReunioes, mudancaReunioes, entradaReunioes, SELECTOR_REU, ligarReunioes, uiReunioesInicial, type UiReunioes } from './ecraReunioes.ts';
import { motionNegociacao, htmlDefinicoesMotion, ligarDefinicoesMotion } from './motion/index.ts';
import { htmlClube, abrirCalendario, type UiClube, type CalendarioAberto } from './ecraClube.ts';
import { AudioManager } from '../audio/AudioManager.ts';
import { htmlDefinicoes, ligarDefinicoes } from './ecraSom.ts';
import { abrirEditor, garantirDesbloqueio, htmlDefinicoesEditor, ligarDefinicoesEditor, type ContextoEditor } from './ecraEditor.ts';
import { lerCamada, guardarCamada } from '../storage/edicoes.ts';
import { montarDadosReais } from './dadosReais.ts';
import { exportarGravacao, escolherGravacaoParaImportar } from './gravacoesFicheiro.ts';
import { htmlDefinicoesCutscene, ligarDefinicoesCutscene } from './ecraCutscene.ts';
import { htmlCurso } from './ecraCurso.ts';
import { htmlFinais, htmlDefinicoesFinais, ligarDefinicoesFinais } from './ecraFinais.ts';
import { htmlCreditosAudio } from './ecraCreditosAudio.ts';
import { abrirCerimonia } from '../cutscene/cerimonia/ecra.ts';
import { cerimoniaVista, esquecerCerimonias } from '../cutscene/cerimonia/progresso.ts';
import { abrirCutscene } from './cutscene.ts';
import { criarCenaEuropeia, carregarImagensCompeticao, libertarImagensCompeticao } from '../cutscene/cena.ts';
import { textoSobre } from '../data/escudos.ts';
import { carregarEscudosReais, libertarEscudosReais } from '../cutscene/escudosReais.ts';
import { TL_CHAMPIONS } from '../cutscene/timelines/champions.ts';
import { TL_EUROPA } from '../cutscene/timelines/europa.ts';
import { lerFrequenciaCutscene, devoAbrirCutscene } from '../cutscene/persistencia.ts';
import { idCutsceneDaCompeticao } from '../cutscene/dados.ts';
import type { DadosCutscene } from '../cutscene/tipos.ts';
import { carregarCatalogoReal } from '../audio/catalogoReal.ts';
import { PlaylistGestao } from '../audio/playlist.ts';
import { AUDIO } from '../config/audio.ts';
import { abrirCutsceneVideo, urlVideoChampions } from './cutsceneVideo.ts';
import { guardarNaCache } from './cacheOffline.ts';
import { abrirComReserva, type PassoCutscene } from '../cutscene/reserva.ts';

/** Prompt 10: único gestor de áudio da aplicação. Definições em localStorage, nunca no save; ligado ao primeiro
 *  toque (desbloqueio em iOS/Android) e a pausar/retomar em segundo plano. */
export const audio = new AudioManager();
audio.ligarAutomatismos();
// Prompt 11B: a playlist de gestão lê as faixas do manifesto (qualquer número de `mus_gestao_N`); se já estávamos na
// gestão antes de o manifesto chegar, arranca agora.
const playlistGestao = new PlaylistGestao(audio, () => audio.faixasGestao());
void carregarCatalogoReal(import.meta.env.BASE_URL).then((c) => { audio.definirCatalogo(c); if (contextoMusica === 'gestao') playlistGestao.iniciar(); });
/** Prompt 14: mapa dos logos (só no modo fm27; no gerado não pede nada). Os ecrãs esperam por ele antes de desenhar. */
// Protótipo num link (DECISIONS 267): primeiro os pacotes de imagens (se o build os tiver), depois o mapa dos logos.
const logosProntos = iniciarPacoteImagens(import.meta.env.BASE_URL).catch(() => undefined).then(() => iniciarLogos(import.meta.env.BASE_URL)).catch(() => null);
ligarFalhasLogos();

/** Em qual contexto de música estamos (para não recomeçar a mesma faixa/playlist sem necessidade a cada ecrã). */
let contextoMusica: 'menu' | 'gestao' | null = null;
/** Contexto "menu" (antes de entrar numa carreira): música do menu, sem playlist de gestão a tocar. */
/** Crédito do ecrã de carregamento (19/12/2026): centrado por baixo de «Gestão de futebol», em itálico serifado. */
function creditoHtml(): string {
  const m = /^(Desenvolvido por)\s+(.+)$/.exec(CREDITO);
  return `<div class="in-credito"><span class="in-cred-fio"></span><span class="in-cred-por">${esc(m ? m[1] : '')}</span><span class="in-cred-nome">${esc(m ? m[2] : CREDITO)}</span></div>`;
}

function entrarMenu() { if (contextoMusica === 'menu') return; contextoMusica = 'menu'; playlistGestao.parar(); audio.definirMusica('menu', 'mus_menu'); }
/** Contexto "gestão" (dentro de uma carreira): a playlist decide a faixa (Bloco 4), não uma música fixa. */
function entrarGestao() { if (contextoMusica === 'gestao') return; contextoMusica = 'gestao'; audio.definirMusica('menu', null); playlistGestao.iniciar(); }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fE = (v: number) => `€${Math.round(v).toLocaleString('pt-PT')}`;
const fM = (v: number) => (Math.abs(v) >= 1e6 ? `€${(v / 1e6).toFixed(1).replace('.', ',')} M` : fE(v));
const NACIONALIDADES = ['Portugal', 'Brasil', 'Angola', 'Cabo Verde', 'Moçambique', 'Guiné-Bissau', 'São Tomé e Príncipe', 'Timor-Leste', 'Espanha', 'França', 'Itália', 'Inglaterra', 'Alemanha', 'Países Baixos', 'Bélgica', 'Suíça', 'Estados Unidos', 'Argentina', 'Uruguai', 'Outra'];
const SEMENTE_OMISSAO = 2026;
/** Cada carreira nova tem o seu sorteio (01/01/2027): com a mesma semente, jogos e mercado saíam iguais em todas. */
const novoSorteio = () => crypto.getRandomValues(new Uint32Array(1))[0];

// ---------------------------------------------------------------- estado

interface Estado {
  conta: string | null;
  rascunho: Partial<PerfilJogo> & { clube?: string };
  paises: PaisEscolha[];
  pais: string;
  liga: string;
  resumo: Resumo | null;
  registo: RegistoJogo | null;
  ranhura: number | null;
  ecra: string;
  aGravar: boolean;
  aAvancar: boolean;
}
const E: Estado = { conta: null, rascunho: {}, paises: [], pais: '', liga: '', resumo: null, registo: null, ranhura: null, ecra: 'inicio', aGravar: false, aAvancar: false };
const raiz = () => document.getElementById('app')!;
/** Último jogo do utilizador já mostrado no ecrã do jogo (chave). */
let jogoVisto = '';

// ---------------------------------------------------------------- carregamento

function carregamento(): { progresso: Progresso; fechar: () => void } {
  const el = document.createElement('div');
  el.id = 'intro'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'A carregar o FutCEO');
  el.innerHTML = `<img src="./img/intro.jpg" alt=""><div class="in-topo"><div class="in-logo">FutCEO</div><div class="in-sub">Gestão de futebol</div>${creditoHtml()}</div>
    <div class="in-baixo"><div class="in-etapa">A iniciar…</div><div class="in-barra"><i></i></div><div class="in-dica">${DICAS[Math.floor(Math.random() * DICAS.length)]}</div><div class="in-saltar" hidden>Toca para continuar</div></div>`;
  document.body.appendChild(el);
  let pronto = false;
  const fechar = () => { el.classList.add('fora'); setTimeout(() => el.remove(), 500); };
  el.addEventListener('click', () => { if (pronto) fechar(); });
  return {
    progresso: (_e, f, t) => { (el.querySelector('.in-etapa') as HTMLElement).textContent = t; (el.querySelector('.in-barra i') as HTMLElement).style.width = `${Math.round(f * 100)}%`; },
    fechar: () => { pronto = true; fechar(); },
  };
}

// ---------------------------------------------------------------- entrada

function avatarHtml(nome: string, foto: string | null | undefined, t: number) {
  return foto ? `<img class="avatar" src="${foto}" alt="" style="width:${t}px;height:${t}px">`
    : `<span class="avatar avatar-ini" style="width:${t}px;height:${t}px;font-size:${Math.round(t * 0.4)}px">${esc(nome.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase())}</span>`;
}

function painel(passo: number, corpo: string, largo = false) {
  const passos = ['Conta', 'Perfil', 'Foto', 'Clube'];
  raiz().innerHTML = `<div id="entrada"><img class="en-fundo" src="./img/perfil.jpg" alt=""><div class="en-painel ${largo ? 'en-largo' : ''}"><div class="en-marca">FutCEO</div>
    ${passo >= 0 ? `<div class="en-passos">${passos.map((x, i) => `<span class="${i === passo ? 'on' : i < passo ? 'feito' : ''}">${i + 1}. ${x}</span>`).join('')}</div>` : ''}${corpo}</div></div>`;
  return raiz();
}

/** Ecrã de entrada: as 3 contas aparecem predispostas; escolhe-se uma e escreve-se só a palavra-passe. */
function ecraEntrada(contaSel: string | null = null, erro = '') {
  const cs = contas();
  const el = painel(0, `<h2>Quem vai jogar?</h2>
    <div class="contas">${cs.map((c) => { const p = lerPerfil(c.id); return `<button class="conta ${c.id === contaSel ? 'on' : ''}" data-conta="${c.id}">${avatarHtml(p?.nome ?? c.nome, p?.foto, 56)}<b>${esc(c.nome)}</b><small>${p ? esc(p.nome) : 'Sem perfil ainda'}</small></button>`; }).join('')}</div>
    ${contaSel ? `<form id="en-form" autocomplete="off"><label>Palavra-passe de ${esc(cs.find((c) => c.id === contaSel)!.nome)}<input id="en-pass" type="password" required autocomplete="current-password"></label>${erro ? `<div class="en-erro" role="alert">${erro}</div>` : ''}<button class="btn prim en-btn" type="submit">Entrar</button></form>` : '<div class="rot">Escolhe a tua conta. Cada uma tem o seu perfil e as suas carreiras gravadas.</div>'}
    <button class="btn" id="en-editar0" style="margin-top:14px">Editar base de dados</button><div id="en-reais"></div>`);
  el.querySelector('#en-editar0')!.addEventListener('click', () => void abrirEditorAntes());
  void montarDadosReais(el.querySelector<HTMLElement>('#en-reais')!);
  el.querySelectorAll<HTMLElement>('[data-conta]').forEach((b) => b.addEventListener('click', () => ecraEntrada(b.dataset.conta!)));
  const pass = el.querySelector<HTMLInputElement>('#en-pass');
  pass?.focus();
  el.querySelector('#en-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!(await entrar(contaSel!, pass!.value))) { ecraEntrada(contaSel, 'Palavra-passe errada.'); return; }
    E.conta = contaSel;
    await ecraCarreiras();
  });
}

/** Carreiras gravadas da conta (continuar, apagar) e nova carreira. */
async function ecraCarreiras() {
  await logosProntos;
  entrarMenu();
  const gs = await listar(E.conta!);
  if (!gs.length) { novaCarreira(); return; }
  const p = lerPerfil(E.conta!);
  const quando = (t: number) => new Date(t).toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const el = painel(-1, `<h2>Bem-vindo de volta${p ? `, ${esc(p.nome.split(' ')[0])}` : ''}</h2>
    <div class="ranhuras">${gs.map((g) => `<div class="ranhura">${escudo(g.cores, 30)}<div><b>${esc(g.clube)}</b><small>${esc(g.liga)} · ${g.epoca} · ${g.data}</small><small>Ranhura ${g.ranhura} · gravado ${quando(g.gravadoEm)}${g.automatica ? ' (automática)' : ''}${g.registo.versaoMotor !== VERSAO_MOTOR ? ' · gravado noutra versão do motor' : ''}${(g.registo.fonte ?? 'gerado') !== DATA_SOURCE ? ` · dados ${(g.registo.fonte ?? 'gerado') === 'fm27' ? 'reais' : 'gerados'} (não carrega com os dados deste aparelho)` : ''}</small></div>
      <div class="acoes"><button class="btn prim" data-cont="${g.ranhura}">Continuar</button><button class="btn" data-expo="${g.ranhura}" aria-label="Exportar a carreira da ranhura ${g.ranhura} para outro aparelho">Exportar</button><button class="btn" data-apag="${g.ranhura}" aria-label="Apagar a carreira da ranhura ${g.ranhura}">Apagar</button></div></div>`).join('')}</div>
    <button class="btn prim en-btn" id="en-nova" ${gs.length >= INTERFACE.ranhuras ? 'disabled' : ''}>Nova carreira${gs.length >= INTERFACE.ranhuras ? ' (apaga uma para libertar uma ranhura)' : ''}</button>
    <button class="btn en-btn" id="en-importar-grav" ${gs.length >= INTERFACE.ranhuras ? 'disabled' : ''}>Importar gravação de outro aparelho</button>
    <button class="btn en-btn" id="en-editar">Editar base de dados</button>
    <button class="btn en-btn" id="en-sair">Mudar de conta</button>`);
  el.querySelectorAll<HTMLElement>('[data-expo]').forEach((b) => b.addEventListener('click', () => void exportarGravacao(gs.find((g) => g.ranhura === Number(b.dataset.expo))!)));
  el.querySelector('#en-importar-grav')!.addEventListener('click', () => importarGravacaoUi());
  el.querySelectorAll<HTMLElement>('[data-cont]').forEach((b) => b.addEventListener('click', () => continuar(gs.find((g) => g.ranhura === Number(b.dataset.cont))!)));
  el.querySelectorAll<HTMLElement>('[data-apag]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar esta carreira? Não dá para desfazer.')) return;
    await apagar(E.conta!, Number(b.dataset.apag)); await ecraCarreiras();
  }));
  el.querySelector('#en-nova')!.addEventListener('click', novaCarreira);
  el.querySelector('#en-editar')!.addEventListener('click', () => void abrirEditorAntes());
  el.querySelector('#en-sair')!.addEventListener('click', () => { E.conta = null; ecraEntrada(); });
}

/** Importar uma gravação exportada noutro aparelho (DECISIONS 290, Fase 3); no fim volta às carreiras. */
function importarGravacaoUi() {
  escolherGravacaoParaImportar(E.conta!, (msg, ok) => {
    if (!msg) return;
    alert(msg);
    if (ok) void ecraCarreiras();
  });
}

function novaCarreira() {
  const p = lerPerfil(E.conta!);
  E.rascunho = p ? { ...p } : {};
  ecraPerfil();
}

/** "dd/mm/aaaa" → "aaaa-mm-dd", ou null se a data não existir. */
function ptParaIso(t: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t.trim());
  if (!m) return null;
  const [, dd, mm, aa] = m, d = new Date(Date.UTC(+aa, +mm - 1, +dd));
  return d.getUTCFullYear() === +aa && d.getUTCMonth() === +mm - 1 && d.getUTCDate() === +dd && +aa >= 1900 ? `${aa}-${mm}-${dd}` : null;
}

function ecraPerfil(erro = '') {
  const d = E.rascunho;
  const isoParaPt = (iso?: string) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso ?? '');
  const el = painel(1, `<h2>Perfil de jogo</h2><form id="en-form"><label>Nome<input id="en-nome" required maxlength="40" value="${esc(d.nome ?? '')}"></label>
    <div class="en-duas"><label>Data de nascimento<input id="en-nasc" type="text" inputmode="numeric" placeholder="dd/mm/aaaa" maxlength="10" required autocomplete="bday" value="${isoParaPt(d.nascimento)}"></label><label>Nacionalidade<select id="en-nac" required><option value="">Escolher…</option>${NACIONALIDADES.map((n) => `<option ${d.nacionalidade === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="en-rot">Perfil de partida (modo Dono)</div>
    <div class="en-cartoes">${PERFIS_DONO.map((x, i) => `<label class="en-cartao ${d.perfilDono === x.id ? 'on' : ''}"><input type="radio" name="en-perf" value="${x.id}" ${d.perfilDono === x.id ? 'checked' : ''}><span class="en-num">${i + 1}</span><span><span>${esc(x.texto)}</span><span class="en-ef">${esc(x.resumo)}</span></span></label>`).join('')}</div>
    ${erro ? `<div class="en-erro" role="alert">${erro}</div>` : ''}<div class="en-nav"><button type="button" class="btn" id="en-voltar">‹ Voltar</button><button class="btn prim" type="submit">Seguinte ›</button></div></form>
    <button type="button" class="btn en-btn" id="en-importar-grav">Importar gravação de outro aparelho</button>`);
  el.querySelector('#en-importar-grav')!.addEventListener('click', () => importarGravacaoUi());
  const ler = () => {
    d.nome = (el.querySelector('#en-nome') as HTMLInputElement).value.trim();
    d.nascimento = ptParaIso((el.querySelector('#en-nasc') as HTMLInputElement).value) ?? (el.querySelector('#en-nasc') as HTMLInputElement).value;
    d.nacionalidade = (el.querySelector('#en-nac') as HTMLSelectElement).value;
    d.perfilDono = (el.querySelector('input[name="en-perf"]:checked') as HTMLInputElement | null)?.value ?? d.perfilDono;
  };
  const nasc = el.querySelector('#en-nasc') as HTMLInputElement;
  nasc.addEventListener('input', () => {
    const n = nasc.value.replace(/\D/g, '').slice(0, 8);
    nasc.value = n.length > 4 ? `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}` : n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
  });
  el.querySelectorAll('input[name="en-perf"]').forEach((r) => r.addEventListener('change', () => { ler(); ecraPerfil(); }));
  el.querySelector('#en-voltar')!.addEventListener('click', ecraCarreiras);
  el.querySelector('#en-form')!.addEventListener('submit', (e) => {
    e.preventDefault(); ler();
    if (!ptParaIso(isoParaPt(d.nascimento))) { ecraPerfil('Data de nascimento inválida (dd/mm/aaaa).'); return; }
    const idade = d.nascimento ? (Date.now() - Date.parse(d.nascimento)) / 3.15576e10 : 0;
    const er = !d.nome ? 'Falta o nome.' : idade < IDADE_MINIMA_PERFIL ? `É preciso ter pelo menos ${IDADE_MINIMA_PERFIL} anos.` : !d.nacionalidade ? 'Falta a nacionalidade.' : !d.perfilDono ? 'Escolhe um perfil de partida.' : '';
    if (er) ecraPerfil(er); else ecraFoto();
  });
}

function ecraFoto() {
  const d = E.rascunho;
  const el = painel(2, `<h2>Foto de perfil <span class="rot">(opcional)</span></h2><div class="en-foto">${avatarHtml(d.nome ?? '', d.foto, 120)}<div style="display:grid;gap:8px"><label class="btn" style="text-align:center;cursor:pointer">Escolher foto<input id="en-ficheiro" type="file" accept="image/*" hidden></label>${d.foto ? '<button class="btn" id="en-tirar">Tirar foto</button>' : ''}<div class="rot">A foto fica só neste aparelho.</div></div></div>
    <div class="en-nav"><button class="btn" id="en-voltar">‹ Voltar</button><button class="btn prim" id="en-seg">${d.foto ? 'Seguinte ›' : 'Saltar ›'}</button></div>`);
  el.querySelector('#en-ficheiro')!.addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = FOTO_PERFIL.lado;
      const g = c.getContext('2d')!, m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, FOTO_PERFIL.lado, FOTO_PERFIL.lado);
      d.foto = c.toDataURL('image/jpeg', 0.85); URL.revokeObjectURL(img.src); ecraFoto();
    };
    img.src = URL.createObjectURL(f);
  });
  el.querySelector('#en-tirar')?.addEventListener('click', () => { d.foto = null; ecraFoto(); });
  el.querySelector('#en-voltar')!.addEventListener('click', () => ecraPerfil());
  el.querySelector('#en-seg')!.addEventListener('click', gerarMundo);
}

async function gerarMundo() {
  await logosProntos;
  const c = carregamento();
  try {
    const r = await pedir<'paises'>({ tipo: 'novoMundo', semente: SEMENTE_OMISSAO, sorteio: novoSorteio(), edicoes: await lerCamada() }, c.progresso);
    E.paises = r.paises;
    E.pais = E.pais || (r.paises.find((p) => p.id === 'por') ?? r.paises[0]).id;
    E.liga = '';
    ecraClube();
  } catch (e) { alert(`Não foi possível gerar o mundo: ${(e as Error).message}`); ecraFoto(); }
  c.fechar();
}

function ecraClube() {
  const d = E.rascunho;
  montarEscolhaClube(raiz(), {
    paises: E.paises, inicio: { pais: E.pais, liga: E.liga, clube: d.clube },
    palmares: async (clube) => { const v = (await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'palmares', clube } })).vista; if (v.ecra !== 'palmares') throw new Error('sem resposta'); return v.dados.palmares; },
    mudar: (x) => { E.pais = x.pais; E.liga = x.liga; d.clube = x.clube; },
    escolher: (clube) => { d.clube = clube; void comecarCarreira(); },
    voltar: ecraFoto,
  });
}

async function comecarCarreira() {
  const d = E.rascunho;
  const perfil: PerfilJogo = { nome: d.nome!, nascimento: d.nascimento!, nacionalidade: d.nacionalidade!, perfilDono: d.perfilDono!, foto: d.foto ?? null };
  gravarPerfil(E.conta!, perfil);
  const r = await pedir<'estado'>({ tipo: 'comecar', clube: d.clube!, perfil: { nome: perfil.nome, perfilDono: perfil.perfilDono } });
  E.ranhura = await ranhuraLivre(E.conta!, INTERFACE.ranhuras);
  if (E.ranhura === null) { alert('Não há ranhuras livres: apaga uma carreira.'); await ecraCarreiras(); return; }
  E.resumo = r.resumo; E.registo = r.registo; E.ecra = 'inicio';
  // Carreira nova nesta ranhura: as cerimónias da que cá esteve antes não contam.
  esquecerCerimonias(prefixoCerimonia()); cerimoniasAbertas.clear();
  motorVazio = false;
  await gravar(false);
  entrarGestao();
  ecraJogo();
}

async function continuar(g: Gravacao) {
  await logosProntos;
  const aviso = avisoVersao(g.registo);
  if (aviso && !confirm(`${aviso}\n\nAbrir na mesma?`)) return;
  const c = carregamento();
  try {
    const r = await pedir<'estado'>({ tipo: 'carregar', registo: g.registo }, c.progresso);
    E.resumo = r.resumo; E.registo = r.registo; E.ranhura = g.ranhura; E.ecra = 'inicio';
    // O último jogo da gravação já passou: não volta a abrir no Continuar seguinte.
    jogoVisto = r.resumo.jogo2d?.chave ?? jogoVisto;
    motorVazio = false;
    entrarGestao();
    ecraJogo();
    // A app foi fechada a meio de uma simulação: continua de onde ficou (a última gravação é do último dia simulado).
    const pend = simPendente();
    if (pend !== null) {
      registarErro('app', 'a app fechou a meio de uma simulação; continua do último dia gravado');
      setTimeout(() => void simularDias(pend), 300);
    }
  } catch (e) { registarErro('carregar', (e as Error).message); alert(`Não foi possível carregar: ${(e as Error).message}`); }
  c.fechar();
}

/** Gravações automáticas que falharam (sem espaço, por exemplo): a simulação continua e avisa-se no fim, uma vez. */
let semGravar = '', avisouGravar = false;
function avisarSemGravar() {
  if (!semGravar || avisouGravar) return;
  avisouGravar = true;
  alert(`O telemóvel não está a conseguir guardar a carreira (${semGravar}). Liberta espaço e carrega em Guardar antes de fechar o jogo.`);
}

async function gravar(automatica: boolean) {
  if (!E.conta || !E.resumo || !E.registo || E.ranhura === null) return;
  E.aGravar = true;
  const r = E.resumo;
  await guardar({ conta: E.conta, ranhura: E.ranhura, clube: r.clube.nome, cores: r.clube.cores, liga: r.clube.ligaNome, data: r.data, epoca: r.epoca, semanas: E.registo.semanas, gravadoEm: Date.now(), automatica, registo: E.registo }).then(() => { semGravar = ''; avisouGravar = false; }).catch((e) => {
    semGravar = (e as Error)?.message || 'sem espaço';
    registarErro('gravação', semGravar);
    if (!automatica) throw e;
  }).finally(() => { E.aGravar = false; });
}

// ---------------------------------------------------------------- jogo

const ECRAS: [string, string, string][] = [
  ['inicio', 'Início', ''], ['plantel', 'Plantel', 'A2'], ['reunioes', 'Reuniões', ''], ['escritorio', 'Escritório', 'A4'], ['staff', 'Staff', 'A4'], ['academia', 'Academia e Recrutamento', 'A3'],
  ['mercado', 'Mercado', 'A3'], ['financas', 'Finanças', 'A4'], ['infra', 'Infraestrutura', 'A4'], ['classificacao', 'Competições', 'A4'], ['selecoes', 'Selecções', ''],
];
const INFERIOR = ['inicio', 'plantel', 'mercado', 'financas', 'classificacao'];
/** Ecrãs da folha "Menu" no telemóvel: os que não cabem na barra de baixo, mais o Som. */
const MAIS = [...ECRAS.map((x) => x[0]).filter((k) => !INFERIOR.includes(k)), 'definicoes'];

// Estado dos ecrãs da A2.
const UI: { plantel: UiPlantel; jogador: string | null; membroStaff?: string; papelFicha?: string | null; voltar: string; vista: Vista | null; rascunho: Rascunho | null; formacaoVer: string | null;
  mercado: UiMercado; academia: UiAcademia; neg: number | null; rascNeg: RascNeg | null; rascNegId: number | null; extra: Vista | null;
  staff: UiStaff; procura: UiProcura; comp: UiComp; orcRasc: number | null; fin: UiFin; clube: UiClube; imprensa: UiImprensa; selecoes: UiSelecoes; reunioes: UiReunioes } = {
  plantel: { tab: 'principal', filtro: 'Todos', pesquisa: '' }, jogador: null, voltar: 'plantel', vista: null, rascunho: null, formacaoVer: null,
  mercado: { tab: 'geral', pesquisa: '', pos: '', idade: '', liga: '', conh: '' },
  academia: { ala: 'academia', tab: 'Percurso', escJ: 0, tabJ: 'Classificação', pais: 'BRA', posicao: 'Todas', semanas: 3, zoom: 'Mundo', excedente: null, ligasScout: null },
  neg: null, rascNeg: null, rascNegId: null, extra: null,
  staff: { cargo: '', motivo: 'mutuo_acordo', renovar: null, pesquisa: '' }, procura: { tab: 'procura', f: {} }, comp: { comp: '', tab: 'Classificação', premio: 'melhor_do_mundo', pesq: '', aberto: false }, orcRasc: null, fin: uiFinInicial(),
  clube: { id: '', tab: 'geral', plantel: 'principal', voltar: 'classificacao' },
  selecoes: { sel: '', livres: false },
  imprensa: { tab: 'Nacionais', comp: '', ronda: null, janela: '', emprestimos: false },
  reunioes: uiReunioesInicial(),
};
ligarReunioes({ UI, comando: (c) => comando(c), carregarVista: () => carregarVista(), desenharVista: (a) => desenharVista(a), irPara: (e) => irPara(e), irTactica: () => { UI.plantel.tab = 'tactica'; E.ecra = 'plantel'; UI.voltar = 'plantel'; ecraJogo(); } });
ligarA4({ UI, comando: (c) => comando(c), carregarVista: () => carregarVista(), desenharVista: (a) => desenharVista(a), verCerimonia: (ano) => abrirCerimoniaAno(ano, true).catch((e) => { registarErro('cerimónia', (e as Error).message); alert(`Não foi possível abrir a cerimónia: ${(e as Error).message}`); }), meuClube: () => E.resumo ? { nome: E.resumo.clube.nome, cores: E.resumo.clube.cores } : null,
  irPara: (ecra, membro) => { if (membro) UI.membroStaff = membro; E.ecra = ecra; ecraJogo(); document.getElementById('principal')?.scrollTo(0, 0); } });
ligarA3({
  UI, ecra: () => E.ecra, definirEcra: (e) => { E.ecra = e; }, comando: (c) => comando(c), carregarVista: () => carregarVista(),
  desenharVista: (a) => desenharVista(a), irPara: (e) => irPara(e), ecraJogo: () => ecraJogo(),
});

function ecraJogo() {
  const r = E.resumo!;
  definirPais(r.clube.pais);
  document.documentElement.style.setProperty('--acento', r.clube.cores[0]);
  document.documentElement.style.setProperty('--acento-2', r.clube.cores[1]);
  document.documentElement.style.setProperty('--acento-txt', textoSobre(r.clube.cores[0], r.clube.cores[1]));
  const activo = E.ecra === 'clube' || (E.ecra === 'jogador' && UI.voltar === 'clube') ? UI.clube.voltar : E.ecra === 'jogador' ? (UI.voltar === 'jogador' ? 'plantel' : UI.voltar) : E.ecra === 'negociacao' ? (['escritorio', 'mercado'].includes(UI.voltar) ? UI.voltar : 'mercado') : E.ecra === 'membroStaff' || E.ecra === 'procuraStaff' || E.ecra === 'impactoStaff' ? 'staff' : E.ecra === 'curso' ? 'escritorio' : E.ecra;
  const nav = (k: string, t: string) => `<a class="nav ${k === activo ? 'activo' : ''}" href="#" data-ecra="${k}">${svg(k)}${t}</a>`;
  raiz().innerHTML = `<div class="app">
    <nav class="lateral" aria-label="Navegação principal"><div class="marca">${escudo(r.clube.cores)}<div><b>FutCEO</b><small>${esc(r.clube.nome)}</small></div></div>
      ${ECRAS.map(([k, t]) => nav(k, t)).join('')}<div style="flex:1"></div>${nav('definicoes', 'Som')}<a class="nav" href="#" id="b-menu">${svg('seta')}Menu principal</a></nav>
    <main class="principal" id="principal">${barraTopo(r)}<div id="conteudo">${conteudoSincrono(r) ?? '<div class="rot" style="padding:24px">A carregar…</div>'}</div></main>
    <nav class="inferior" aria-label="Navegação">${INFERIOR.map((k) => `<a class="${k === activo ? 'activo' : ''}" href="#" data-ecra="${k}">${svg(k)}<span>${ECRAS.find((x) => x[0] === k)![1].split(' ')[0]}</span></a>`).join('')}<a href="#" id="b-menu2" class="${MAIS.includes(activo) ? 'activo' : ''}" aria-expanded="false" aria-controls="menu-mais">${svg('mais')}<span>Menu</span></a></nav>
    <div class="menu-mais" id="menu-mais" hidden>${MAIS.map((k) => nav(k, k === 'definicoes' ? 'Som' : ECRAS.find((x) => x[0] === k)![1])).join('')}<a class="nav" href="#" id="b-menu3">${svg('seta')}Menu principal</a></div></div>`;
  const el = raiz();
  el.querySelectorAll<HTMLElement>('[data-ecra]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); irPara(a.dataset.ecra!); }));
  for (const id of ['#b-menu', '#b-menu3']) el.querySelector(id)?.addEventListener('click', async (e) => { e.preventDefault(); await gravar(true); await ecraCarreiras(); });
  // Telemóvel: o botão "Menu" da barra de baixo abre a folha com os ecrãs que não cabem na barra (Escritório, Staff, …).
  const mais = el.querySelector<HTMLElement>('#menu-mais')!, bMais = el.querySelector<HTMLElement>('#b-menu2')!;
  const abrirMais = (abrir: boolean) => { mais.hidden = !abrir; bMais.setAttribute('aria-expanded', String(abrir)); };
  bMais.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); abrirMais(mais.hidden); });
  el.addEventListener('click', (e) => { if (!mais.hidden && !mais.contains(e.target as Node) && !bMais.contains(e.target as Node)) abrirMais(false); });
  el.querySelector('#b-cal')!.addEventListener('click', () => void abrirCal());
  el.querySelector('#b-imp')!.addEventListener('click', () => irPara('imprensa'));
  el.querySelector('#b-notif')!.addEventListener('click', () => void abrirNotificacoes());
  el.querySelector('#b-hwg')?.addEventListener('click', () => { UI.imprensa.tab = 'Mercado'; irPara('imprensa'); });
  el.querySelector('#b-continuar')!.addEventListener('click', () => void simularDias());
  el.querySelector('#b-guardar')!.addEventListener('click', async () => { await gravar(false); const b = el.querySelector('#gravado') as HTMLElement; b.textContent = 'Gravado'; setTimeout(() => (b.textContent = ''), 1800); });
  ligarConteudo(el.querySelector('#conteudo')!);
  if (E.ecra === 'definicoes') { ligarDefinicoes(el.querySelector('#conteudo')!, audio, ecraJogo); ligarDefinicoesCutscene(el.querySelector('#conteudo')!, ecraJogo); ligarDefinicoesFinais(el.querySelector('#conteudo')!, ecraJogo); ligarDefinicoesMotion(el.querySelector('#conteudo')!, ecraJogo); ligarDefinicoesEditor(el.querySelector('#conteudo')!, ctxEditorCarreira(), ecraJogo); ligarRegistoErros(el.querySelector('#conteudo')!, ecraJogo); }
  if (conteudoSincrono(r) === null) void carregarVista();
}

function irPara(ecra: string) {
  if (ecra !== 'jogador') UI.voltar = ecra;
  E.ecra = ecra;
  if (ecra === 'plantel' && UI.plantel.tab === 'tactica') UI.plantel.tab = 'principal';
  ecraJogo();
  document.getElementById('principal')?.scrollTo(0, 0);
}

function barraTopo(r: Resumo) {
  return `<div class="barra-topo"><div class="data"><b>${r.data}</b><span>Época ${r.epoca}</span></div>${E.registo?.editado ? '<span class="chip aviso" title="Este save tem edições do editor de base de dados: sem conquistas nem Hall da Fama.">Save editado</span>' : ''}
    <button class="icone-btn" id="b-cal" aria-label="Calendário" title="Calendário">${svg('cal')}</button>
    <button class="icone-btn" id="b-notif" aria-label="Notificações${r.notificacoes ? ` (${r.notificacoes} por ler)` : ''}" title="Notificações">${svg('sino')}${r.notificacoes ? `<span class="badge">${r.notificacoes > 99 ? '99+' : r.notificacoes}</span>` : ''}</button>
    <button class="icone-btn" id="b-imp" aria-label="Imprensa${r.imprensaNovos ? ` (${r.imprensaNovos} novos)` : ''}" title="Imprensa">${svg('imprensa')}${r.imprensaNovos ? `<span class="badge">${r.imprensaNovos > 99 ? '99+' : r.imprensaNovos}</span>` : ''}</button>
    ${r.hereWeGo?.n ? `<button class="hwg-aviso" id="b-hwg" title="${esc(r.hereWeGo.texto)}" aria-live="polite">HERE WE GO!${r.hereWeGo.n > 1 ? ` ×${r.hereWeGo.n}` : ''}</button>` : ''}
    <button class="icone-btn" id="b-guardar" aria-label="Guardar o progresso" title="Guardar o progresso">${svg('guardar')}</button><span class="aviso-gravar" id="gravado" aria-live="polite"></span>
    <button class="btn prim continuar" id="b-continuar" ${E.aAvancar ? 'disabled' : ''}>${E.aAvancar ? 'A simular…' : 'Continuar'} ${svg('seta')}</button></div>`;
}

/** Prompt 11, Bloco 5/6: abre a cutscene europeia (imagens e escudo real carregados só agora, "na véspera do dia
 *  europeu", nunca antes); `aoFechar` corre sempre, ao fim da cutscene ou ao saltar — e liberta logo as imagens
 *  (Bloco 6: "libertar tudo no fim"). Nunca bloqueia o dia: qualquer erro (imagens, rede) salta logo para `aoFechar`. */
async function abrirCutsceneEuropeia(dados: DadosCutscene, escudoCasaId: string, escudoForaId: string, aoFechar: () => void, cores?: unknown[]) {
  const base = import.meta.env.BASE_URL;
  const logos = [0, 1].map((i) => urlLogoClube((cores?.[i] as { logo?: string } | undefined)?.logo)) as [string | null, string | null];
  const libertar = () => {
    libertarImagensCompeticao(dados.competicao, base);
    void libertarEscudosReais(escudoCasaId, escudoForaId, base, logos);
    audio.libertarBuffers([AUDIO.cutscenes[dados.competicao]]); // Prompt 10, Bloco 5: liberta o buffer decodificado
  };
  const escudosP = carregarEscudosReais(escudoCasaId, escudoForaId, base, logos);
  // Prompt 11B: a Champions abre com o vídeo (som do próprio vídeo); sem vídeo ou com erro, a animada com
  // `cut_champions.mp3` fica de reserva; sem nada (ou qualquer erro), o dia segue. A Liga Europa não muda.
  const video: PassoCutscene = async (fim) => abrirCutsceneVideo({ dados, escudos: await escudosP, url: urlVideoChampions(base), audio }, fim);
  const animada: PassoCutscene = async (fim) => {
    const [imagens, escudos] = await Promise.all([carregarImagensCompeticao(dados.competicao, base), escudosP]);
    const tl = dados.competicao === 'champions' ? TL_CHAMPIONS : TL_EUROPA;
    abrirCutscene({ idComp: dados.competicao, tl, dados, desenhar: criarCenaEuropeia(imagens, escudos), audio }, fim);
    return true;
  };
  await abrirComReserva(dados.competicao === 'champions' ? [video, animada] : [animada], () => { libertar(); aoFechar(); });
}

/** Depois de um dia simulado: pré-carrega o som/vídeo da cutscene na véspera de um jogo europeu e, se o utilizador
 *  jogou, abre o ecrã do jogo (com a cutscene antes, se for o caso). Devolve true se abriu o jogo. */
async function depoisDoDia(r: Resumo): Promise<boolean> {
  // Prompt 10, Bloco 5: pré-decodifica o áudio da cutscene "na véspera" (o próximo jogo do utilizador já é
  // europeu) — toca sem atraso quando chegar a vez; nunca pré-cacheia na instalação, só quando é mesmo preciso.
  const proxComp = r.proximo?.comp;
  const proxIdCutscene = proxComp ? idCutsceneDaCompeticao(proxComp) : null;
  if (r.proximo && r.proximo.dia !== proxVisto) {
    proxVisto = r.proximo.dia;
    // Prompt 11B: na véspera da Champions, o vídeo vai para a cache (cache-first); o mp3 é só reserva, não se decodifica.
    if (proxIdCutscene === 'champions') guardarNaCache([urlVideoChampions(import.meta.env.BASE_URL)]);
    else if (proxIdCutscene) audio.preDecodificar(AUDIO.cutscenes[proxIdCutscene]);
  }
  // Centro de jogo (17/12/2026): o jogo do utilizador já abriu no cabeçalho do filme (enquanto o dia corria); aqui
  // chega o final (prolongamento, penáltis, outros jogos). Sem filme (por exemplo, um jogo de uma gravação), abre já no fim.
  const j2d = r.jogo2d;
  if (!j2d || (j2d.chave === jogoVisto && filmeActual?.chave !== j2d.chave)) return false;
  const v = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'jogo' } });
  if (v.vista.ecra !== 'jogo' || !v.vista.dados) return false;
  const dados = v.vista.dados;
  if (filmeActual?.chave === j2d.chave) { filmeActual.terminar(dados); filmeActual = null; return true; }
  jogoVisto = j2d.chave;
  calAberto?.fechar();
  const abrirEcraDoJogo = () => { abrirCentroJogo(dados, fechouJogo, audio); };
  if (entrada) { entrada.pronto(); await entrada.fim; }
  if (dados.dadosCutscene && j2d.chave !== cenaVista && devoAbrirCutscene(j2d.cutscene, dados.dadosCutscene, lerFrequenciaCutscene())) {
    await abrirCutsceneEuropeia(dados.dadosCutscene, dados.escudoCasaId, dados.escudoForaId, abrirEcraDoJogo, dados.cores);
  } else {
    abrirEcraDoJogo();
  }
  return true;
}

/** O jogo do utilizador a chegar aos pedaços do worker (centro de jogo): abre no cabeçalho (com a cutscene europeia
 *  antes, se for o caso) e guarda os pedaços que chegarem enquanto a cutscene passa. */
let filmeActual: { chave: string; terminar(v: VistaJogo2D): void } | null = null;
ouvirFilme((parte) => {
  if (parte.k === 'pedaco') { if (filmeAberto?.chave === parte.chave) filmeAberto.receber(parte.p); return; }
  if (parte.chave === jogoVisto) return;
  jogoVisto = parte.chave;
  const pend: PedacoFilme[] = [];
  let centro: CentroJogo | null = null, fim: VistaJogo2D | null = null;
  filmeAberto = { chave: parte.chave, receber: (p) => { if (centro) centro.receber(p); else if (pend.push(p) >= ENTRADA.minutos_prontos || p.fim) entrada?.pronto(); } };
  filmeActual = { chave: parte.chave, terminar: (v) => (centro ? centro.terminar(v) : (fim = v)) };
  const abrir = () => {
    centro = new CentroJogo(parte.info, parte.cab, fechouJogo, audio, () => { void pedir({ tipo: 'saltarJogo' }); });
    for (const p of pend.splice(0)) centro.receber(p);
    if (fim) centro.terminar(fim);
  };
  calAberto?.fechar();
  const seguir = () => {
    if (parte.info.dadosCutscene && parte.chave !== cenaVista && devoAbrirCutscene(parte.cutscene, parte.info.dadosCutscene, lerFrequenciaCutscene())) void abrirCutsceneEuropeia(parte.info.dadosCutscene, parte.info.escudoCasaId, parte.info.escudoForaId, abrir, parte.info.cores);
    else abrir();
  };
  // Entrada em campo (28/12/2026): o filme vai-se guardando enquanto ela passa; o centro de jogo abre no fim dela.
  if (entrada) void entrada.fim.then(seguir); else seguir();
});
/** Entrada em campo aberta por «Jogar» (null fora dela). */
let entrada: Entrada | null = null;
function entrarEmCampo(j: NonNullable<Resumo['jogoHoje']>) {
  if (entrada) return;
  const e = (entrada = abrirEntrada({ ...j.entrada, competicao: j.comp, casa: j.casa, fora: j.fora, coresCasa: j.coresCasa, coresFora: j.coresFora }, import.meta.env.BASE_URL));
  void e.fim.then(() => { if (entrada === e) entrada = null; });
}
let filmeAberto: { chave: string; receber(p: PedacoFilme): void } | null = null;
let proxVisto = -1;
/** Chave do jogo europeu cuja cutscene já passou ao chegar ao dia (não repete ao jogar). */
let cenaVista = '';
/** Prompt 27: cerimónias dos prémios já abertas nesta sessão, pela chave (a vista guarda as vistas de vez no aparelho). */
const cerimoniasAbertas = new Set<string>();
/** Prefixo das cerimónias da carreira aberta (conta e ranhura): as de outra carreira nunca contam como vistas nesta. */
const prefixoCerimonia = () => `${E.conta ?? ''}/${E.ranhura ?? 0}|`;
/** Abre a cerimónia do ano `ano` (por cima de tudo); resolve quando o utilizador a fecha. `rever`: começa do início. */
async function abrirCerimoniaAno(ano: number, rever = false, manterCal = false): Promise<boolean> {
  const v = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'cerimonia', ano } });
  if (v.vista.ecra !== 'cerimonia' || !v.vista.dados) return false;
  const dados = { ...v.vista.dados, chave: prefixoCerimonia() + v.vista.dados.chave };
  if (!rever && (cerimoniasAbertas.has(dados.chave) || cerimoniaVista(dados.chave))) return false;
  if (document.querySelector('#cerimonia')) return false;
  // Já tentada: se falhar a meio, a simulação segue (revê-se em Histórico → Prémios).
  cerimoniasAbertas.add(dados.chave);
  if (!manterCal) calAberto?.fechar();
  void manterEcra(true);
  try {
    await new Promise<void>((ok) => { abrirCerimonia(dados, ok, { audio, escudo: (c, w) => escudo(c, w), base: import.meta.env.BASE_URL, doInicio: rever, aoErro: (m) => registarErro('cerimónia', m) }); });
  } finally { if (!SIM.aCorrer) void manterEcra(false); }
  return true;
}

/** Fecho do centro de jogo: volta ao ecrã. Se o jogo foi na véspera da cerimónia, o dia já é o dela: abre logo a seguir. */
function fechouJogo() {
  ecraJogo();
  if (!SIM.aCorrer) void cerimoniaDoDia().catch(() => { /* o motor parou: a carreira reabre-se no próximo Continuar */ });
}

/** Dia da cerimónia dos prémios: abre-a ao chegar ao dia. Uma falha nela nunca pára a simulação (a do motor sim: a
 *  carreira reabre-se e a cerimónia volta a tentar abrir). */
async function cerimoniaDoDia(manterCal = false): Promise<boolean> {
  const ano = E.resumo?.cerimonia;
  if (!ano) return false;
  try { return await abrirCerimoniaAno(ano, false, manterCal); } catch (e) {
    if (e instanceof MotorParou) throw e;
    registarErro('cerimónia', (e as Error).message);
    return false;
  }
}

// ---------------------------------------------------------------- simulação dia a dia (calendário)

/** Estado da simulação dia a dia: a correr, pedido de paragem, o dia de jogo autorizado, o jogo à espera de
 *  autorização e os avisos que a pararam. */
const SIM: { aCorrer: boolean; parar: boolean; autorizado: number; ate: number; jogo: JogoResumo | null; avisos: AvisoDia[]; parou: boolean } =
  { aCorrer: false, parar: false, autorizado: -1, ate: Infinity, jogo: null, avisos: [], parou: false };
let calAberto: CalendarioAberto | null = null;
// App em segundo plano (16/12/2026, pedido do utilizador): a simulação continua (o cálculo corre no worker), grava cada dia
// e, se o sistema fechar a app, retoma ao abrir a carreira. Enquanto simula, o ecrã não se desliga sozinho (Wake Lock).
let trinco: { release(): Promise<void> } | null = null;
async function manterEcra(ligar: boolean) {
  try {
    const wl = (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (ligar && !trinco && wl && !document.hidden) trinco = await wl.request('screen');
    if (!ligar && trinco) { const t = trinco; trinco = null; await t.release(); }
  } catch { trinco = null; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) trinco = null; else if (SIM.aCorrer) void manterEcra(true); });
/** Na APK: serviço em primeiro plano (notificação "A simular…") enquanto a simulação corre, para o Android não congelar a app. */
let pararServico: ReturnType<typeof setTimeout> | null = null;
function servicoSim(ligar: boolean) {
  const chamar = (m: 'iniciar' | 'parar') => {
    try {
      const p = (window as unknown as { Capacitor?: { Plugins?: Record<string, Record<string, (() => Promise<void>) | undefined>> } }).Capacitor?.Plugins?.Simulacao;
      void p?.[m]?.()?.catch(() => undefined);
    } catch { /* fora da APK: nada */ }
  };
  // 18/12/2026: parar logo depois de arrancar fechava a app no Android; pára só ao fim de 15 s sem simular.
  if (pararServico) { clearTimeout(pararServico); pararServico = null; }
  if (ligar) chamar('iniciar');
  else pararServico = setTimeout(() => { pararServico = null; chamar('parar'); }, 15000);
}
/** Na APK (19/12/2026): o Android fechou a página ou a app da última vez? (o lado nativo guarda o motivo). Fica no
 *  registo de erros e o utilizador é avisado uma vez. */
async function relatarFechoAnterior() {
  try {
    const p = (window as unknown as { Capacitor?: { Plugins?: Record<string, Record<string, (() => Promise<{ texto?: string }>) | undefined>> } }).Capacitor?.Plugins?.Simulacao;
    // 29/12/2026: 20 s abertos sem fechar = arranque bom (senão, a APK oferece o modo leve na abertura seguinte).
    setTimeout(() => void p?.arranqueOk?.()?.catch(() => undefined), 20000);
    const r = await p?.ultimoFecho?.();
    if (!r?.texto) return;
    registarErro('android', r.texto);
    setTimeout(() => alert(`A app foi fechada da última vez: ${r.texto}\nA carreira continua do último dia gravado. O pormenor fica em Definições › Registo de erros.`), 1500);
  } catch { /* fora da APK ou versão nativa antiga: nada */ }
}

/** Marca de "simulação em curso" (por carreira): fica se a app for fechada a meio e retoma ao abrir a carreira. */
const chaveSim = () => `futceo-sim-${E.conta ?? ''}-${E.ranhura ?? ''}`;
function marcarSim(ate: number | null) {
  try { if (ate === null) localStorage.removeItem(chaveSim()); else localStorage.setItem(chaveSim(), JSON.stringify({ ate: Number.isFinite(ate) ? ate : null })); } catch { /* sem armazenamento: só não retoma */ }
}
function simPendente(): number | null {
  try { const s = localStorage.getItem(chaveSim()); if (!s) return null; const v = JSON.parse(s) as { ate: number | null }; return v.ate ?? Infinity; } catch { return null; }
}

/** Painel da simulação no calendário. */
function painelSim() {
  const p = calAberto?.painel, r = E.resumo;
  if (!p || !r) return;
  let h = '';
  if (SIM.aCorrer) h = `<div class="c2-rot">A simular dia a dia…</div><b>${esc(r.data)}</b><button class="btn" data-sim="parar">Parar</button>`;
  else if (SIM.jogo) {
    const j = SIM.jogo;
    h = `<div class="c2-rot">Dia de jogo · ${esc(j.comp)}</div><b>${esc(j.casa)} – ${esc(j.fora)}</b>${j.publico ? `<div class="c2-rot">${textoPrevisao(j.publico)}</div>` : ''}<div class="c2-rot">O jogo só é simulado com a tua autorização. Podes mexer na táctica antes.</div>
      <button class="btn prim" data-sim="jogar">Jogar</button><button class="btn" data-sim-ir="plantel">Ver a equipa</button>`;
  } else if (SIM.avisos.length) {
    h = `<div class="c2-rot">Simulação parada · ${esc(r.data)}</div><ul class="c2-avisos">${SIM.avisos.slice(0, 6).map((a) => `<li><button class="c2-aviso" data-sim-ir="${SIM.avisos.indexOf(a)}">${esc(a.texto)}</button></li>`).join('')}${SIM.avisos.length > 6 ? `<li class="c2-rot">e mais ${SIM.avisos.length - 6}</li>` : ''}</ul>
      <button class="btn prim" data-sim="continuar">Continuar</button>`;
  } else if (SIM.parou) h = `<div class="c2-rot">Simulação parada · ${esc(r.data)}</div><button class="btn prim" data-sim="continuar">Continuar</button>`;
  p.innerHTML = h;
}

/** Abre o calendário (se ainda não estiver aberto), com o painel da simulação. */
async function abrirCal(): Promise<CalendarioAberto | null> {
  if (calAberto?.el.isConnected) return calAberto;
  try {
    const v = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'calendario' } });
    if (v.vista.ecra !== 'calendario') return null;
    const cal = abrirCalendario(v.vista.dados, E.resumo!.clube.cores, (dia) => void simularDias(dia));
    cal.aoFechar = () => { SIM.parar = true; calAberto = null; if (!SIM.aCorrer) ecraJogo(); };
    cal.painel.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-sim],[data-sim-ir]');
      if (!b) return;
      if (b.dataset.simIr) { const v = b.dataset.simIr, a = /^\d+$/.test(v) ? SIM.avisos[Number(v)] : null; cal.fechar(); if (a) irParaAviso(a); else irPara(v); return; }
      const acc = b.dataset.sim;
      if (acc === 'parar') { SIM.parar = true; b.setAttribute('disabled', ''); }
      else if (acc === 'jogar') { SIM.autorizado = E.resumo!.dia; if (E.resumo!.jogoHoje) entrarEmCampo(E.resumo!.jogoHoje); void simularDias(SIM.ate); }
      else if (acc === 'continuar') void simularDias(SIM.ate);
    });
    calAberto = cal;
    painelSim();
    return cal;
  } catch (e) { alert(`Não foi possível abrir o calendário: ${(e as Error).message}`); return null; }
}

/** Continuar: abre o calendário e simula dia a dia até alguma coisa pedir atenção (um aviso, um dia de jogo à espera de
 *  autorização, o jogo do utilizador acabado), até ao dia `ate` ou até o utilizador parar. */
/** Recuperações automáticas seguidas na simulação em curso (o motor parou e a carreira voltou a abrir-se). */
let recuperacoesSim = 0;
/** O motor recomeçou vazio e a carreira ainda não voltou a abrir-se nele. */
let motorVazio = false;

/** O motor recomeçou vazio (morreu ou ficou preso): volta a abrir a carreira do último dia gravado (19/12/2026). */
async function reabrirCarreira(): Promise<boolean> {
  if (!E.registo) return false;
  const c = carregamento();
  c.progresso('reconstrucao', 0, 'O motor recomeçou: a reabrir a carreira');
  try {
    const r = await pedir<'estado'>({ tipo: 'carregar', registo: E.registo }, c.progresso);
    E.resumo = r.resumo; E.registo = r.registo;
    motorVazio = false;
    return true;
  } catch (e) {
    registarErro('reabrir a carreira', (e as Error).message);
    alert(`O motor parou e não foi possível reabrir a carreira: ${(e as Error).message}\nVolta ao menu e abre-a outra vez.`);
    return false;
  } finally { c.fechar(); }
}

async function simularDias(ate = Infinity) {
  if (SIM.aCorrer || E.aAvancar) return;
  if (motorVazio && !(await reabrirCarreira())) return;
  const cal = await abrirCal();
  if (!cal) return;
  Object.assign(SIM, { aCorrer: true, parar: false, ate, jogo: null, avisos: [], parou: false });
  cal.simulando = true; E.aAvancar = true;
  marcarSim(ate); void manterEcra(true); servicoSim(true);
  painelSim();
  let jogoAberto = false, recuperar = false;
  try {
    for (;;) {
      // O motor recomeçou entre dois dias (sem pedido pendente): a carreira tem de voltar a abrir-se primeiro.
      if (motorVazio) throw new MotorParou('O motor recomeçou.');
      const r0 = E.resumo!;
      // Dia da cerimónia dos prémios (Prompt 27): abre ao chegar ao dia, antes de seguir; a simulação pára aí.
      if (await cerimoniaDoDia()) break;
      if (SIM.parar || r0.dia >= SIM.ate) break;
      if (r0.jogoHoje && SIM.autorizado !== r0.dia) {
        SIM.jogo = r0.jogoHoje;
        // Dia de jogo europeu (18/12/2026): a cutscene abre logo ao chegar ao dia, antes de "Jogar" (e não repete ao jogar).
        const cena = r0.jogoHoje.cena;
        if (cena && cena.chave !== cenaVista && devoAbrirCutscene(cena.cutscene, cena.info.dadosCutscene, lerFrequenciaCutscene())) {
          cenaVista = cena.chave;
          await new Promise<void>((ok) => void abrirCutsceneEuropeia(cena.info.dadosCutscene!, cena.info.escudoCasaId, cena.info.escudoForaId, ok, cena.info.cores));
        }
        break;
      }
      const r = await pedir<'dia'>({ tipo: 'avancarDia' });
      E.resumo = r.resumo; E.registo = r.registo;
      if (r.semEstado >= INTERFACE.avisa_sem_estado) { semGravar ||= 'o estado do mundo não ficou gravado'; registarErro('gravação', `estado do mundo por gravar há ${r.semEstado} semanas`); }
      actualizarBadgeNotif(r.resumo.notificacoes);
      UI.rascunho = null; UI.formacaoVer = null;
      if (INTERFACE.gravacao_automatica_cada_dia || (r.registo.dias === 0 && r.registo.semanas % INTERFACE.gravacao_automatica_semanas === 0)) await gravar(true);
      if (await depoisDoDia(r.resumo)) { jogoAberto = true; if (!document.querySelector('.centro-jogo, .cutscene')) await cerimoniaDoDia(); break; }
      if (calAberto) {
        const v = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'calendario' } });
        if (v.vista.ecra === 'calendario') calAberto?.actualizar(v.vista.dados);
      }
      if (r.avisos.length) { SIM.avisos = r.avisos; await cerimoniaDoDia(true); break; }
      if (!calAberto) { await cerimoniaDoDia(); break; }
      painelSim();
      // Pausa entre dias, em fatias de 100 ms: "Parar" e o fecho do calendário respondem logo.
      const fimPausa = Date.now() + (document.hidden ? INTERFACE.simulacao_dia_ms_escondida : INTERFACE.simulacao_dia_ms);
      while (Date.now() < fimPausa && !SIM.parar && calAberto) await new Promise((ok) => setTimeout(ok, Math.min(100, fimPausa - Date.now())));
    }
    recuperacoesSim = 0;
  } catch (e) {
    entrada?.fechar();
    if (e instanceof MotorParou && recuperacoesSim < VIGIA_MOTOR.recuperacoes_max) recuperar = true;
    else {
      registarErro('simulação', (e as Error).message);
      alert(`Erro na simulação${typeof __FUTCEO_VERSAO__ === 'string' && __FUTCEO_VERSAO__ ? ` (versão ${__FUTCEO_VERSAO__})` : ''}: ${(e as Error).message}`);
    }
  }
  SIM.aCorrer = false; E.aAvancar = false;
  avisarSemGravar();
  SIM.parou = !SIM.jogo && !SIM.avisos.length;
  marcarSim(null); void manterEcra(false); servicoSim(false);
  if (calAberto && !recuperar) {
    calAberto.simulando = false;
    try { calAberto.actualizar((await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'calendario' } })).vista.dados as VistaCalendario); } catch (e) { registarErro('calendário', (e as Error).message); }
    painelSim();
  }
  if (recuperar) {
    // O motor parou a meio: a carreira reabre-se do último dia gravado e a simulação continua (19/12/2026).
    recuperacoesSim++;
    calAberto?.fechar();
    if (await reabrirCarreira()) { ecraJogo(); setTimeout(() => void simularDias(SIM.ate), 300); }
    else { recuperacoesSim = 0; ecraJogo(); }
    return;
  }
  // 30/12/2026: jogo fechado antes de o dia acabar de se calcular → redesenha (senão o botão ficava em "A simular…").
  if (!jogoAberto || !document.querySelector('.centro-jogo, .cutscene')) ecraJogo();
}

// ---------------------------------------------------------------- Notificações (16/12/2026)

/** Contador do botão de notificações (também durante a simulação, sem redesenhar o ecrã). */
function actualizarBadgeNotif(n: number) {
  const b = document.getElementById('b-notif');
  if (!b) return;
  b.querySelector('.badge')?.remove();
  if (n) b.insertAdjacentHTML('beforeend', `<span class="badge">${n > 99 ? '99+' : n}</span>`);
  b.setAttribute('aria-label', `Notificações${n ? ` (${n} por ler)` : ''}`);
}

const ICONE_NOTIF: Record<string, string> = { gabinete: '🗣️', pretemporada: '🗓️', mercado: '💼', negociacao: '🤝', financas: '💶', lesao: '🩹', contrato: '✍️' };

/** Leva ao ecrã onde se resolve um aviso (ficha do jogador, perfil do staff com a renovação aberta, negociação…). */
function irParaAviso(x: AvisoDia) {
  if (x.ecra === 'jogador' && x.alvo) { UI.jogador = x.alvo; UI.papelFicha = undefined; if (E.ecra !== 'jogador') UI.voltar = E.ecra; E.ecra = 'jogador'; ecraJogo(); return; }
  if (x.ecra === 'membroStaff' && x.alvo) { UI.membroStaff = x.alvo; UI.staff.renovar = x.alvo; E.ecra = 'membroStaff'; ecraJogo(); return; }
  if (x.ecra === 'negociacao' && x.alvo) { UI.neg = Number(x.alvo); UI.rascNeg = null; if (E.ecra !== 'negociacao') UI.voltar = E.ecra; E.ecra = 'negociacao'; ecraJogo(); return; }
  irPara(x.ecra === 'jogador' || x.ecra === 'membroStaff' || x.ecra === 'negociacao' ? 'inicio' : x.ecra);
}

/** Abre o painel das notificações. Trava a simulação; tocar numa leva ao ecrã onde se resolve. */
async function abrirNotificacoes() {
  if (SIM.aCorrer) SIM.parar = true;
  document.getElementById('notif-fundo')?.remove();
  let lista: Notificacao[];
  const ler = async (l?: string[] | 'todas') => {
    const v = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'notificacoes', ...(l ? { ler: l } : {}) } });
    return v.vista.ecra === 'notificacoes' ? v.vista.dados : [];
  };
  try { lista = await ler(); } catch (e) { alert(`Não foi possível abrir as notificações: ${(e as Error).message}`); return; }
  const fundo = document.createElement('div');
  fundo.id = 'notif-fundo'; fundo.className = 'notif-fundo';
  const fechar = () => { fundo.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
  const desenhar = () => {
    const n = lista.filter((x) => !x.lida).length;
    actualizarBadgeNotif(n);
    fundo.innerHTML = `<div class="notif-painel" role="dialog" aria-label="Notificações"><div class="notif-cab"><b>Notificações</b><span class="muted">${n ? `${n} por ler` : 'tudo lido'}</span>
      <span style="margin-left:auto;display:flex;gap:6px">${n ? '<button class="btn" data-notif-todas="1">Marcar todas como lidas</button>' : ''}<button class="btn" data-notif-fechar="1" aria-label="Fechar">✕</button></span></div>
      <ul class="notif-lista">${lista.slice(0, 80).map((x, i) => `<li><button class="notif-item ${x.lida ? 'lida' : ''}" data-notif="${i}"><span class="notif-ic" aria-hidden="true">${ICONE_NOTIF[x.tipo] ?? '•'}</span><span class="notif-txt">${esc(x.texto)}${x.dia !== undefined && E.resumo ? `<small>${new Date(Math.min(x.dia, E.resumo.dia) * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}</small>` : ''}</span>${x.lida ? '' : '<i class="notif-ponto" aria-label="por ler"></i>'}</button></li>`).join('') || '<li class="muted" style="padding:16px">Sem notificações.</li>'}</ul></div>`;
  };
  fundo.addEventListener('click', async (ev) => {
    const t = ev.target as HTMLElement;
    if (t === fundo || t.closest('[data-notif-fechar]')) return fechar();
    if (t.closest('[data-notif-todas]')) { lista = await ler('todas'); return desenhar(); }
    const b = t.closest<HTMLElement>('[data-notif]');
    if (!b) return;
    const x = lista[Number(b.dataset.notif)];
    await ler([x.chave]);
    fechar();
    if (calAberto) calAberto.fechar();
    E.resumo && (E.resumo.notificacoes = Math.max(0, E.resumo.notificacoes - (x.lida ? 0 : 1)));
    irParaAviso(x);
  });
  document.addEventListener('keydown', esc_);
  desenhar();
  document.body.appendChild(fundo);
}

/** Ecrãs que só precisam do resumo (os outros pedem uma vista ao worker). */
function conteudoSincrono(r: Resumo): string | null {
  if (E.ecra === 'inicio') return htmlInicio(r);
  if (E.ecra === 'definicoes') return `<div class="topo"><h1>Definições</h1></div>${htmlDefinicoes(audio)}${htmlDefinicoesCutscene()}${htmlDefinicoesFinais()}${htmlDefinicoesMotion()}${htmlDefinicoesEditor()}${htmlRegistoErros()}${htmlCreditosAudio()}`;
  if (['reunioes', 'plantel', 'jogador', 'membroStaff', 'mercado', 'negociacao', 'academia', 'staff', 'financas', 'infra', 'classificacao', 'escritorio', 'clube', 'imprensa', 'selecoes', 'finais', 'curso', 'procuraStaff', 'impactoStaff'].includes(E.ecra)) return null;
  const [, t, parte] = ECRAS.find((x) => x[0] === E.ecra)!;
  return `<div class="topo"><h1>${t}</h1></div><section class="c em-breve"><h2>Em construção</h2><div>Este ecrã chega na parte ${parte} do Bloco A. O desenho é o do protótipo.</div></section>`;
}

async function carregarVista() {
  await logosProntos;
  const ecra = E.ecra;
  const pedido: PedidoVista = ecra === 'reunioes' ? { ecra: 'reunioes' } : ecra === 'finais' ? { ecra: 'finais' } : ecra === 'curso' ? { ecra: 'curso' } : ecra === 'impactoStaff' ? { ecra: 'impactoStaff' } : ecra === 'procuraStaff' ? { ecra: 'procuraStaff', filtros: UI.procura.f } : ecra === 'selecoes' ? { ecra: 'selecoes', ...(UI.selecoes.comp ? { comp: UI.selecoes.comp } : {}) } : ecra === 'imprensa' ? { ecra: 'imprensa', ...(UI.imprensa.comp ? { comp: UI.imprensa.comp } : {}), ...(UI.imprensa.ronda !== null ? { ronda: UI.imprensa.ronda } : {}), ...(UI.imprensa.janela ? { janela: UI.imprensa.janela } : {}) } : ecra === 'clube' ? { ecra: 'clube', clube: UI.clube.id } : ecra === 'staff' ? { ecra: 'staff', ...(UI.staff.pesquisa ? { pesquisa: UI.staff.pesquisa } : {}) } : ecra === 'financas' ? { ecra: 'financas' } : ecra === 'infra' ? { ecra: 'infra' } : ecra === 'escritorio' ? { ecra: 'escritorio' }
    : ecra === 'classificacao' ? { ecra: 'competicoes', ...(UI.comp.comp ? { comp: UI.comp.comp } : {}), ...(UI.comp.tab === 'Rankings' ? { rank: { ambito: UI.comp.rank ?? 'liga', periodo: UI.comp.periodo ?? 'carreira' } } : {}) } : ecra === 'jogador' ? { ecra: 'jogador', jogador: UI.jogador! } : ecra === 'membroStaff' ? { ecra: 'membroStaff', id: UI.membroStaff! } : ecra === 'mercado' ? { ecra: 'mercado' } : ecra === 'negociacao' ? { ecra: 'negociacao', id: UI.neg! }
    : ecra === 'academia' ? (UI.academia.ala === 'scouting' ? { ecra: 'scouting' } : { ecra: 'academia' })
    : UI.plantel.tab === 'carga' ? { ecra: 'carga' } : UI.plantel.tab === 'tactica' ? { ecra: 'tactica', ...(UI.formacaoVer ? { formacao: UI.formacaoVer } : {}) } : { ecra: 'plantel' };
  const extra: PedidoVista | null = pedido.ecra === 'membroStaff' ? { ecra: 'staff' } : pedido.ecra === 'tactica' || pedido.ecra === 'carga' ? { ecra: 'plantel' } : pedido.ecra === 'scouting' ? { ecra: 'mercado' } : null;
  try {
    const [v, n] = await Promise.all([pedir<'vista'>({ tipo: 'vista', pedido }), extra ? pedir<'vista'>({ tipo: 'vista', pedido: extra }) : Promise.resolve(null)]);
    if (E.ecra !== ecra) return;
    UI.vista = v.vista;
    UI.extra = n?.vista ?? null;
    const alvo = document.getElementById('conteudo');
    if (alvo) desenharVista(alvo);
  } catch (e) {
    const alvo = document.getElementById('conteudo');
    if (alvo) alvo.innerHTML = `<section class="c"><div class="en-erro">Não foi possível abrir: ${esc((e as Error).message)}</div></section>`;
  }
}

/** Desenha a vista em memória (sem pedir de novo ao worker: filtros, separadores, rascunhos). */
function desenharVista(alvo: HTMLElement) { desenharEcra(alvo); prepararTabelas(alvo); }
function desenharEcra(alvo: HTMLElement) {
  const v = UI.vista, x = UI.extra;
  if (!v) return;
  if (v.ecra === 'reunioes') alvo.innerHTML = htmlReunioes(v.dados, UI.reunioes);
  else if (v.ecra === 'selecoes') alvo.innerHTML = htmlSelecoes(v.dados, UI.selecoes);
  else if (v.ecra === 'finais') alvo.innerHTML = htmlFinais(v.dados);
  else if (v.ecra === 'impactoStaff') alvo.innerHTML = htmlImpacto(v.dados);
  else if (v.ecra === 'procuraStaff') alvo.innerHTML = htmlProcuraStaff(v.dados, UI.procura);
  else if (v.ecra === 'curso') alvo.innerHTML = htmlCurso(v.dados);
  else if (v.ecra === 'imprensa') { alvo.innerHTML = htmlImprensa(v.dados, UI.imprensa); actualizarBadgeImprensa(0); }
  else if (v.ecra === 'clube') alvo.innerHTML = htmlClube(v.dados, UI.clube);
  else if (v.ecra === 'staff') alvo.innerHTML = htmlStaff(v.dados, UI.staff);
  else if (v.ecra === 'membroStaff') alvo.innerHTML = htmlMembroStaff(v.dados, UI.staff, UI.extra?.ecra === 'staff' ? UI.extra.dados : null);
  else if (v.ecra === 'financas') alvo.innerHTML = htmlFinancasP12(v.dados, UI.fin, UI.orcRasc);
  else if (v.ecra === 'infra') alvo.innerHTML = htmlInfra(v.dados);
  else if (v.ecra === 'competicoes') alvo.innerHTML = htmlCompeticoes(v.dados, UI.comp);
  else if (v.ecra === 'escritorio') { alvo.innerHTML = htmlEscritorio(v.dados); if (UI_ESCRITORIO.ir) { UI_ESCRITORIO.ir = false; requestAnimationFrame(() => document.getElementById('esc-balancos')?.scrollIntoView({ block: 'start' })); } }
  else if (v.ecra === 'mercado') alvo.innerHTML = htmlMercado(v.dados, UI.mercado);
  else if (v.ecra === 'negociacao') {
    if (!UI.rascNeg || UI.rascNegId !== v.dados.neg.id) { UI.rascNeg = rascunhoInicial(v.dados); UI.rascNegId = v.dados.neg.id; }
    alvo.innerHTML = htmlNegociacao(v.dados, UI.rascNeg);
    void motionNegociacao(v.dados.motion);
  } else if (v.ecra === 'academia') alvo.innerHTML = htmlAcademia(v.dados, UI.academia);
  else if (v.ecra === 'scouting') alvo.innerHTML = htmlScouting(v.dados, UI.academia, x?.ecra === 'mercado' ? x.dados.shortlist : []);
  else if (v.ecra === 'plantel') alvo.innerHTML = htmlPlantel(v.dados, UI.plantel);
  else if (v.ecra === 'jogador') alvo.innerHTML = htmlJogador(v.dados, UI.papelFicha);
  else if (v.ecra === 'carga') {
    const pl = x?.ecra === 'plantel' ? x.dados : null;
    alvo.innerHTML = cabecalhoPlantel({ principal: pl?.principal.length ?? 0, sub21: pl?.sub21.length ?? 0, sub18: pl?.sub18.length ?? 0, emprestados: pl?.emprestados.length ?? 0 }, UI.plantel) + htmlCarga(v.dados);
  } else if (v.ecra === 'tactica') {
    const t = v.dados;
    if (!UI.rascunho) UI.rascunho = { estilo: null, formacao: t.formacao, instrucoes: { ...t.instrucoes }, onze: null, trocas: {} };
    const pl = x?.ecra === 'plantel' ? x.dados : null;
    alvo.innerHTML = htmlTactica(t, UI.rascunho, { principal: pl?.principal.length ?? 0, sub21: pl?.sub21.length ?? 0, sub18: pl?.sub18.length ?? 0 });
  }
}

const SELECTOR_CLUBE = ['clube', 'clube-voltar', 'tabclube', 'plclube', 'comp-abrir', 'comp-sel'].map((k) => `[data-${k}]`).join(',');

/** Abre a ficha de um clube (de qualquer liga). */
function abrirClube(id: string) {
  if (E.ecra !== 'clube') UI.clube.voltar = E.ecra === 'jogador' ? UI.voltar : E.ecra;
  UI.clube = { ...UI.clube, id, tab: 'geral', plantel: 'principal' };
  UI.comp.aberto = false;
  UI.voltar = 'clube'; E.ecra = 'clube'; UI.vista = null;
  ecraJogo(); document.getElementById('principal')?.scrollTo(0, 0);
}

/** Ficha do clube e selector das Competições. */
function eventoClube(el: HTMLElement, alvo: HTMLElement): boolean {
  const d = el.dataset;
  if (d.clube) { abrirClube(d.clube); return true; }
  if (d.clubeVoltar) { irPara(UI.clube.voltar || 'classificacao'); return true; }
  if (d.tabclube) { UI.clube.tab = d.tabclube as UiClube['tab']; desenharVista(alvo); return true; }
  if (d.plclube) { UI.clube.plantel = d.plclube as UiClube['plantel']; desenharVista(alvo); return true; }
  if (d.compAbrir) {
    UI.comp.aberto = !UI.comp.aberto; desenharVista(alvo);
    if (UI.comp.aberto) alvo.querySelector<HTMLInputElement>('[data-comp-pesq]')?.focus();
    return true;
  }
  if (d.compSel) { UI.comp.comp = d.compSel; UI.comp.fase = ''; UI.comp.aberto = false; UI.comp.pesq = ''; void carregarVista(); return true; }
  return false;
}

/** Imprensa (Prompt 16, Bloco C): separadores, ver classificação e ver uma jornada. */
function eventoImprensa(el: HTMLElement): boolean {
  const d = el.dataset;
  if (d.impTab) { UI.imprensa.tab = d.impTab as TabImprensa; const a = document.getElementById('conteudo'); if (a) desenharVista(a); return true; }
  if (d.impEmp) { UI.imprensa.emprestimos = !UI.imprensa.emprestimos; const a = document.getElementById('conteudo'); if (a) desenharVista(a); return true; }
  if (d.impCompVer) { UI.comp.comp = d.impCompVer; UI.comp.tab = 'Classificação'; irPara('classificacao'); return true; }
  if (d.impRes) { const [c, r] = d.impRes.split(':'); UI.imprensa = { ...UI.imprensa, tab: 'Resultados da jornada', comp: c, ronda: Number(r) }; void carregarVista(); return true; }
  return false;
}

/** Ao abrir a Imprensa, o contador da barra de cima volta a zero. */
function actualizarBadgeImprensa(n: number) {
  if (E.resumo) { E.resumo.imprensaNovos = n; E.resumo.hereWeGo = { n: 0, texto: '' }; }
  document.getElementById('b-hwg')?.remove();
  document.querySelector('#b-imp .badge')?.remove();
}

/** Põe um jogador como titular numa caixa da táctica (sai de outra caixa onde estivesse sugerido). */
function trocarNaCaixa(k: number, id: string) {
  const r = UI.rascunho!;
  for (const x of Object.keys(r.trocas)) if (r.trocas[Number(x)] === id) delete r.trocas[Number(x)];
  r.trocas[k] = id;
}

/** Arrastar um jogador para outra posição na táctica (19/12/2026): com o rato basta arrastar; no ecrã táctil mantém-se o
 *  dedo ~0,3 s no jogador (assim deslizar a página continua a funcionar). Pointer events: o drag & drop do HTML não
 *  funciona no ecrã táctil. Um toque sem arrastar continua a ser um toque. */
let arrastou = false, travarToque = false;
function ligarArrastar(alvo: HTMLElement) {
  let ini: { id: string; x: number; y: number; el: HTMLElement; pid: number; pronto: boolean; t: number } | null = null, fantasma: HTMLElement | null = null;
  const fim = () => { if (ini) clearTimeout(ini.t); fantasma?.remove(); fantasma = null; ini = null; document.querySelectorAll('.dcx.alvo, .dl.pega').forEach((e) => e.classList.remove('alvo', 'pega')); };
  const caixaEm = (x: number, y: number) => {
    if (fantasma) fantasma.style.display = 'none';
    const c = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-caixa]') ?? null;
    if (fantasma) fantasma.style.display = '';
    return c;
  };
  const comecar = (x: number, y: number) => {
    if (!ini) return;
    fantasma = ini.el.cloneNode(true) as HTMLElement;
    fantasma.className += ' dl-fantasma';
    fantasma.style.width = `${ini.el.getBoundingClientRect().width}px`;
    fantasma.style.left = `${x}px`; fantasma.style.top = `${y}px`;
    document.body.appendChild(fantasma);
    ini.el.classList.add('pega');
    try { ini.el.setPointerCapture(ini.pid); } catch { /* sem captura */ }
    navigator.vibrate?.(15);
  };
  // Enquanto arrasta, o dedo não desliza a página (um só ouvinte no documento, seja qual for o ecrã).
  if (!travarToque) { travarToque = true; document.addEventListener('touchmove', (ev) => { if (document.querySelector('.dl-fantasma')) ev.preventDefault(); }, { passive: false }); }
  alvo.addEventListener('pointerdown', (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-arrastar]');
    if (!el || !UI.rascunho || ev.button > 0) return;
    fim();
    const toque = ev.pointerType !== 'mouse';
    ini = { id: el.dataset.arrastar!, x: ev.clientX, y: ev.clientY, el, pid: ev.pointerId, pronto: !toque, t: 0 };
    if (toque) { const x = ev.clientX, y = ev.clientY; ini.t = window.setTimeout(() => { if (ini) { ini.pronto = true; comecar(x, y); } }, 300); }
  });
  alvo.addEventListener('pointermove', (ev) => {
    if (!ini || ev.pointerId !== ini.pid) return;
    const longe = Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) >= 8;
    if (!fantasma) {
      if (!longe) return;
      if (!ini.pronto) return fim(); // mexeu o dedo antes de segurar: é deslizar a página
      comecar(ev.clientX, ev.clientY);
    }
    ev.preventDefault();
    fantasma!.style.left = `${ev.clientX}px`; fantasma!.style.top = `${ev.clientY}px`;
    const sob = caixaEm(ev.clientX, ev.clientY);
    document.querySelectorAll('.dcx.alvo').forEach((e) => { if (e !== sob) e.classList.remove('alvo'); });
    sob?.classList.add('alvo');
  });
  alvo.addEventListener('pointerup', (ev) => {
    if (!ini || ev.pointerId !== ini.pid) return;
    if (fantasma) {
      arrastou = true;
      const k = caixaEm(ev.clientX, ev.clientY)?.dataset.caixa, id = ini.id;
      fim();
      if (k !== undefined && UI.rascunho) { trocarNaCaixa(Number(k), id); void carregarVista(); }
      return;
    }
    fim();
  });
  alvo.addEventListener('pointercancel', fim);
}

/** Eventos do conteúdo (delegação): navegação, filtros do plantel, promoções e a táctica. */
function ligarConteudo(alvo: HTMLElement) {
  ligarDobras(alvo);
  ligarArrastar(alvo);
  ligarGraficoCarga(alvo);
  alvo.addEventListener('click', async (ev) => {
    if (arrastou) { arrastou = false; ev.stopPropagation(); return; }
    const el = (ev.target as HTMLElement).closest<HTMLElement>(`${SELECTOR},${SELECTOR_A4},${SELECTOR_CLUBE},${SELECTOR_IMP},${SELECTOR_REU}`);
    if (!el) return;
    const d = el.dataset;
    if (eventoImprensa(el)) return;
    if (eventoClube(el, alvo)) return;
    if (await eventoA3(el, alvo)) return;
    if (await eventoA4(el, alvo)) return;
    if (await eventoReunioes(el, alvo)) return;
    if (d.promover) { ev.stopPropagation(); return promover(d.promover, d.nome ?? '', d.para ?? ''); }
    if (d.verNomeacoes) { const s = document.getElementById('nomeacoes-jog'); if (s) { s.hidden = !s.hidden; if (!s.hidden) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); } el.closest('details')?.removeAttribute('open'); return; }
    if (d.despromover) { ev.stopPropagation(); return despromover(d.despromover, d.nome ?? '', d.para ?? ''); }
    if (d.titular) {
      const [k, id] = d.titular.split(':');
      trocarNaCaixa(Number(k), id);
      return void carregarVista();
    }
    if (d.selecoesComp || d.selecoesAba) {
      if (d.selecoesAba) UI.selecoes.aba = d.selecoesAba as 'selecoes' | 'competicoes' | 'classes';
      if (d.selecoesComp) UI.selecoes.comp = d.selecoesComp;
      return void carregarVista();
    }
    if (d.selecao !== undefined || d.selecoesLivres !== undefined) {
      if (d.selecao !== undefined) { UI.selecoes.sel = d.selecao; UI.selecoes.aba = 'selecoes'; }
      if (d.selecoesLivres !== undefined) UI.selecoes.livres = d.selecoesLivres === '1';
      const alvoS = document.getElementById('conteudo'); if (alvoS) desenharVista(alvoS); return;
    }
    if (d.papelFicha !== undefined) { UI.papelFicha = d.papelFicha; const alvoV = document.getElementById('conteudo'); if (alvoV) desenharVista(alvoV); return; }
    if (d.jogador) { UI.jogador = d.jogador; UI.papelFicha = undefined; if (E.ecra !== 'jogador') UI.voltar = E.ecra; E.ecra = 'jogador'; ecraJogo(); document.getElementById('principal')?.scrollTo(0, 0); return; }
    if (d.ir) { if (d.ir === 'tactica' || d.ir === 'emprestados' || d.ir === 'carga') { UI.plantel.tab = d.ir; E.ecra = 'plantel'; UI.voltar = 'plantel'; ecraJogo(); } else irPara(d.ir); return; }
    if (d.voltar) { E.ecra = UI.voltar; ecraJogo(); return; }
    if (d.tabp) { UI.plantel.tab = d.tabp as UiPlantel['tab']; return void carregarVista(); }
    if (d.filtro) { UI.plantel.filtro = d.filtro; return void carregarVista(); }
    const v = UI.vista?.ecra === 'tactica' ? UI.vista.dados : null;
    // 18/12/2026: intensidade do treino (aplica-se logo; não é uma sugestão ao treinador).
    // Prompt 32: pedidos ao treinador sobre a carga, e como o clube viaja.
    if (d.cargaPedir) {
      const [tipo, x = ''] = d.cargaPedir.split(':'), jogador = (document.getElementById('carga-jog') as HTMLSelectElement | null)?.value;
      void comando({ tipo: 'orientar', orientacao: tipo as TipoOrientacao, activa: true, ...(tipo === 'poupar' || tipo === 'limitar' ? { jogador } : {}), ...(tipo === 'limitar' ? { minutos: Number(x) } : tipo === 'poupar' ? {} : { alvo: x }) }).then((ok) => { if (ok) void carregarVista(); });
      return;
    }
    if (d.cargaTirar) { const [tipo, jogador] = d.cargaTirar.split('|'); void comando({ tipo: 'orientar', orientacao: tipo as TipoOrientacao, activa: false, ...(jogador ? { jogador } : {}) }).then((ok) => { if (ok) void carregarVista(); }); return; }
    if (d.nivelViagem) { void comando({ tipo: 'nivelViagem', nivel: d.nivelViagem as NivelViagem | 'auto' }).then((ok) => { if (ok) void carregarVista(); }); return; }
    // 18/12/2026: orientações ao treinador.
    if (v && d.ordemUm !== undefined) { UI_ORDENS.umJogo = d.ordemUm === '1'; desenharVista(alvo); return; }
    if (v && (d.oriAdd || d.oriTirar)) {
      const tipo = (d.oriAdd ?? d.oriTirar) as TipoOrientacao, activa = !!d.oriAdd;
      const jogSel = (document.getElementById('ori-jog') as HTMLSelectElement | null)?.value, formSel = (document.getElementById('ori-form') as HTMLSelectElement | null)?.value;
      const jogador = tipo !== 'jogador' ? undefined : activa ? jogSel : d.oriJ || undefined;
      void comando({ tipo: 'orientar', orientacao: tipo, activa, ...(jogador ? { jogador } : {}), ...(tipo === 'formacao' && activa ? { formacao: formSel } : {}), ...(activa && d.ordem ? { ordem: true, ...(tipo !== 'academia' && UI_ORDENS.umJogo ? { umJogo: true } : {}) } : {}) }).then((ok) => { if (ok) void carregarVista(); });
      return;
    }
    if (v && d.treino) { void comando({ tipo: 'intensidadeTreino', escolha: d.treino as EscolhaTreino }).then((ok) => { if (ok) void carregarVista(); }); return; }
    const r = UI.rascunho;
    if (!v || !r) return;
    if (d.estilo) {
      const e = v.estilos.find((x) => x.id === d.estilo)!;
      UI.rascunho = { estilo: e.id, formacao: e.esquemas[0], instrucoes: { ...e.instrucoes, passe: e.instrucoes.passe ?? 0 }, onze: null, trocas: {} };
      UI.formacaoVer = e.esquemas[0];
      return void carregarVista();
    }
    if (d.form) { r.formacao = d.form; r.trocas = {}; UI.formacaoVer = d.form; return void carregarVista(); }
    if (d.instr) { const [k, val] = d.instr.split(':'); (r.instrucoes as unknown as Record<string, number>)[k] = Number(val); return void carregarVista(); }
    if (d.repor) { UI.rascunho = null; UI.formacaoVer = null; return void carregarVista(); }
    if (d.cancelar) { await comando({ tipo: 'cancelarSugestao' }); UI.rascunho = null; UI.formacaoVer = null; return void carregarVista(); }
    if (d.enviar) {
      const instr: Partial<Instrucoes> = {};
      for (const k of Object.keys(r.instrucoes) as (keyof Instrucoes)[]) if ((r.instrucoes[k] ?? 0) !== (v.instrucoesTreinador[k] ?? 0)) instr[k] = r.instrucoes[k];
      const trocou = Object.keys(r.trocas).length > 0;
      const onze = trocou ? caixasRascunho(v.caixas, r.trocas).map((x) => x.titular?.id).filter((x): x is string => !!x) : undefined;
      const cmd: Comando = { tipo: 'sugerir', ...(r.formacao !== v.formacaoTreinador ? { formacao: r.formacao } : {}), ...(Object.keys(instr).length ? { instrucoes: instr } : {}), ...(onze && onze.length === 11 ? { onze } : {}) };
      if (!cmd.formacao && !cmd.instrucoes && !cmd.onze) { alert('A sugestão é igual ao plano do treinador.'); return; }
      if (await comando(cmd)) { UI.rascunho = null; UI.formacaoVer = null; void carregarVista(); }
    }
  });
  alvo.addEventListener('change', (ev) => {
    const t = ev.target as HTMLElement;
    // 18/12/2026: capitão escolhido no Plantel (vazio = o treinador escolhe).
    // 19/12/2026: filosofia de jogo do clube (ficha do clube).
    if (t instanceof HTMLSelectElement && t.dataset.filosofia) {
      void comando({ tipo: 'filosofiaJogo', estilo: t.value }).then((ok) => { if (ok) void carregarVista(); });
      return;
    }
    if (t instanceof HTMLSelectElement && t.dataset.capitao) {
      void comando({ tipo: 'capitao', jogador: t.value || null }).then((ok) => { if (ok) void carregarVista(); });
      return;
    }
    // Prompt 13: marcador de bolas paradas escolhido na Táctica (vazio = o treinador escolhe).
    if (t instanceof HTMLSelectElement && t.dataset.marcador) {
      void comando({ tipo: 'marcador', marcador: t.dataset.marcador as TipoMarcador, jogador: t.value || null }).then((ok) => { if (ok) void carregarVista(); });
      return;
    }
    if (t instanceof HTMLSelectElement && t.dataset.impJanela !== undefined) { UI.imprensa.janela = t.value; void carregarVista(); return; }
    if (t instanceof HTMLSelectElement && (t.dataset.impComp !== undefined || t.dataset.impRonda !== undefined)) {
      if (t.dataset.impComp !== undefined) { UI.imprensa.comp = t.value; UI.imprensa.ronda = null; } else UI.imprensa.ronda = Number(t.value);
      void carregarVista();
      return;
    }
    if (mudancaReunioes(t, alvo)) return;
    if (!mudancaA4(t, alvo)) mudancaA3(t, alvo);
  });
  alvo.addEventListener('input', (ev) => {
    const t = ev.target as HTMLInputElement;
    if (t.dataset.compPesq) {
      UI.comp.pesq = t.value; desenharVista(alvo);
      const f = alvo.querySelector<HTMLInputElement>('[data-comp-pesq]');
      if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      return;
    }
    if (entradaReunioes(t) || entradaA4(t, alvo) || entradaA3(t, alvo)) return;
    if (t.id !== 'f-pesq') return;
    UI.plantel.pesquisa = t.value;
    if (UI.vista?.ecra === 'plantel') {
      alvo.innerHTML = htmlPlantel(UI.vista.dados, UI.plantel); prepararTabelas(alvo);
      const f = alvo.querySelector<HTMLInputElement>('#f-pesq')!;
      f.focus(); f.setSelectionRange(f.value.length, f.value.length);
    }
  });
}

/** Editor de base de dados em carreira: o comando fica no registo (marca o save como editado) e a vista actual recarrega. */
function ctxEditorCarreira(): ContextoEditor {
  return { carreira: true, comandar: async (c) => { const ok = await comando(c); if (ok) void carregarVista(); return ok; } };
}

/** Editor antes da carreira (menu): gera um mundo com a camada guardada e edita-o; as edições vão para a camada do aparelho. */
async function abrirEditorAntes() {
  if (!(await garantirDesbloqueio())) return;
  await logosProntos;
  const c = carregamento();
  try { await pedir<'paises'>({ tipo: 'novoMundo', semente: SEMENTE_OMISSAO, edicoes: await lerCamada() }, c.progresso); }
  catch (e) { c.fechar(); alert(`Não foi possível abrir o editor: ${(e as Error).message}`); return; }
  c.fechar();
  await abrirEditor({ carreira: false, desbloqueado: true, comandar: async (cmd) => {
    try { const r = await pedir<'edicoes'>({ tipo: 'comando', comando: cmd }); if (r.edicoes) await guardarCamada(r.edicoes); return true; }
    catch (e) { alert((e as Error).message); return false; }
  } });
}

/** Envia um comando ao motor (fica no registo da gravação). */
async function comando(cmd: Comando): Promise<boolean> {
  try {
    const r = await pedir<'estado'>({ tipo: 'comando', comando: cmd });
    E.resumo = r.resumo; E.registo = r.registo;
    await gravar(true);
    return true;
  } catch (e) { alert((e as Error).message); return false; }
}

async function despromover(id: string, nome: string, para: string) {
  if (!confirm(`Despromover ${nome} para ${para}? A moral do jogador vai cair.`)) return;
  if (await comando({ tipo: 'despromover', jogador: id })) void carregarVista();
}

async function promover(id: string, nome: string, para: string) {
  if (!confirm(`Promover ${nome} para ${para}?`)) return;
  if (await comando({ tipo: 'promover', jogador: id })) void carregarVista();
}

// ---------------------------------------------------------------- arranque

export async function arrancar() {
  ouvirErrosGlobais();
  definirDataJogo(() => E.resumo?.data);
  // O motor parou fora da simulação (num ecrã): a carreira aberta volta a abrir-se (a simulação trata do seu caso).
  aoMotorParar(() => {
    if (!E.registo || E.ranhura === null || !E.resumo) return;
    motorVazio = true;
    if (SIM.aCorrer) return; // a simulação trata disso no próximo passo
    void (async () => { if (await reabrirCarreira()) ecraJogo(); })();
  });
  void relatarFechoAnterior();
  const c = carregamento();
  try { await pedir<'ok'>({ tipo: 'preparar' }, c.progresso); } catch { /* o erro volta a aparecer ao gerar o mundo */ }
  c.fechar();
  entrarMenu();
  ecraEntrada();
}
