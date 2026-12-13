// Estúdio de vídeo (ferramenta de desenvolvimento): cenas da física da bola e dos jogadores, desenhadas pelo Campo3D real.
// Uso (Playwright): await window.__cenas() → lista; window.__preparar(i) → nº de quadros; window.__quadro(k) desenha.
import { Campo3D, equipamento } from '../../src/ui/campo3d.ts';
import { carregarAnimacoes } from '../../src/ui/animacoes.ts';
import { criarCamada } from '../../src/ui/corpo3d.ts';
import { Motor2D } from '../../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../../src/engine/match2d/equipas.ts';
import { avancarBola3D, type EstadoBola3D } from '../../src/engine/match2d/bola.ts';
import { BOLA } from '../../src/config/match2d/bola.ts';
import { moverJogador, limitesFisicos } from '../../src/engine/match2d/fisica.ts';

type Foto = ReturnType<Motor2D['fotografia']>;
interface Cena { nome: string; fotos: Foto[]; camara: 0 | 1 | 2 | 3; lento: number }
const cv = document.getElementById('cv') as HTMLCanvasElement, leg = document.getElementById('leg')!;
const campo = new Campo3D(cv, [equipamento('#c8102e', '#e8c21a', '#ffffff'), equipamento('#1d4ed8', '#ef8a17', '#1d4ed8')]);
campo.autoSimples = false; campo.nomes = false;
const cenas: Cena[] = [];

const novoMotor = (sem: string) => new Motor2D({ semente: sem, equipas: [
  { nome: 'Vermelhos', formacao: '4-3-3', estilo: 'neutro' as never, jogadores: gerarEquipa2D('v' + sem, 72, '4-3-3') },
  { nome: 'Azuis', formacao: '4-4-2', estilo: 'neutro' as never, jogadores: gerarEquipa2D('a' + sem, 72, '4-4-2') }] });

/** Foto só com a bola (estúdio): parte de uma foto real e tira os jogadores. */
function fotosBola(base: Foto, estados: EstadoBola3D[]): Foto[] {
  return estados.map((b, k) => ({ ...base, tick: k, bola: { ...b.p }, z: b.z, giro: b.giro ?? 0, dono: null, remate: false, conducao: null, passe: null, reposicao: null, ev: [], jogadores: [] }));
}
function trajecto(b: EstadoBola3D, s: number) { const out = [b]; for (let t = 0; t < s; t += 0.1) { b = avancarBola3D(b, 0.1); out.push(b); } return out; }

function estudioBola() {
  const base = novoMotor('base').fotografia();
  cenas.push({ nome: 'Estúdio — bola largada de 3 m: cada ressalto mais baixo, até rolar', fotos: fotosBola(base, trajecto({ p: { x: 52.5, y: 30 }, v: { x: 0.6, y: 0 }, z: 3, vz: 0 }, 5)), camara: 3, lento: 0.5 });
  const passe = { p: { x: 30, y: 34 }, v: { x: 17, y: 0 }, z: 0.1, vz: 7.5 };
  cenas.push({ nome: 'Estúdio — passe pelo ar SEM efeito: ressalta e foge', fotos: fotosBola(base, trajecto({ ...passe, giro: 0 }, 6)), camara: 3, lento: 0.6 });
  cenas.push({ nome: 'Estúdio — o mesmo passe COM efeito para trás: pica e trava', fotos: fotosBola(base, trajecto({ ...passe, giro: BOLA.giro_passe_ar * 17 / BOLA.raio }, 6)), camara: 3, lento: 0.6 });
  cenas.push({ nome: 'Estúdio — remate tenso com efeito para a frente: ressalto rasante, quase não perde velocidade', fotos: fotosBola(base, trajecto({ p: { x: 70, y: 34 }, v: { x: 25, y: 0 }, z: 0.3, vz: 2.5, giro: BOLA.giro_remate * 25 / BOLA.raio }, 2.5)), camara: 3, lento: 0.4 });
}

/** Momentos de jogo: 1.ª passagem encontra os ticks dos eventos; 2.ª guarda as fotos à volta deles. */
function momentosJogo(sem: string, tipos: { tipo: string; subtipo?: RegExp; nome: string; max: number; antes: number; depois: number }[], lento = 0.5) {
  const m1 = novoMotor(sem);
  while (m1.estado.tick < 54000) m1.passo();
  const janelas: { de: number; ate: number; nome: string }[] = [];
  for (const t of tipos) {
    let n = 0;
    for (const e of m1.registo) {
      if (n >= t.max || e.tipo !== t.tipo || (t.subtipo && !t.subtipo.test(e.subtipo ?? ''))) continue;
      if (janelas.some((j) => Math.abs(j.de - (e.tick - t.antes)) < 80)) continue;
      janelas.push({ de: e.tick - t.antes, ate: e.tick + t.depois, nome: t.nome }); n++;
    }
  }
  janelas.sort((a, b) => a.de - b.de);
  const m2 = novoMotor(sem);
  for (const j of janelas) {
    while (m2.estado.tick < j.de) m2.passo();
    const fotos: Foto[] = [];
    while (m2.estado.tick <= j.ate) { fotos.push(m2.fotografia()); m2.passo(); }
    cenas.push({ nome: j.nome, fotos, camara: 3, lento });
  }
}

/** Estúdio: dois jogadores arrancam parados para um sprint de 30 m — Aceleração 5 (vermelho) e 18 (azul). */
function estudioArrancada() {
  const base = novoMotor('base').fotografia();
  const mk = (id: string, eq: 0 | 1, ace: number, y: number): any => ({ id, equipa: eq, numero: eq ? 7 : 9, nome: `Aceleração ${ace}`, p: { x: 30, y }, v: { x: 0, y: 0 }, corpo: 0, attrs: { vel: 12, ace, agi: 12, equ: 12 }, intencao: null, condicao: 1 });
  const js = [mk('a', 0, 5, 31), mk('b', 1, 18, 37)];
  const fotos: Foto[] = [];
  // A bola rola entre os dois, à frente (a câmara "perto" segue-a).
  const foto = (k: number): Foto => ({ ...base, tick: k, bola: { x: (js[0].p.x + js[1].p.x) / 2 + 3, y: 34 }, z: 0, giro: 0, dono: null, remate: false, conducao: null, passe: null, reposicao: null, ev: [],
    jogadores: js.map((j) => ({ id: j.id, equipa: j.equipa, numero: j.numero, nome: j.nome, gr: false, aparencia: undefined, x: j.p.x, y: j.p.y, salto: 0, corpo: j.corpo, ax: j.p.x, ay: j.p.y, accao: 'MANTER_POSICAO', tarefa: null, intensidade: 'sprint', alvo: null, ultrapassado: false })) } as unknown as Foto);
  for (let k = 0; k < 10; k++) fotos.push(foto(k));
  for (let k = 10; k < 75; k++) { for (const j of js) moverJogador(j, { x: 100, y: j.p.y }, { x: 0, y: 0 }, 'sprint', [], { x: 100, y: j.p.y }, 0.1); fotos.push(foto(k)); }
  void limitesFisicos;
  cenas.push({ nome: 'Estúdio — arrancada parada, 30 m: Aceleração 5 (vermelho) × 18 (azul); o arranque é explosivo e a velocidade estabiliza', fotos, camara: 3, lento: 0.6 });
}

let cena: Cena | null = null;
(window as any).__cenas = async (quais: string) => {
  // "perto" no nome: câmara mais perto (para ver os pés e a bola).
  if (quais.includes('perto')) { campo.pertoD = 7; campo.pertoTh = 0.38; }
  const b = await carregarAnimacoes('/'); campo.usarAnimacoes(b);
  // Corpos com pele (WebGL); ?corpos=0 para o boneco em Canvas 2D.
  if (new URLSearchParams(location.search).get('corpos') !== '0') campo.usarCorpos(await criarCamada('/'));
  if (quais.includes('bola')) {
    estudioBola();
    momentosJogo('fis1', [
      { tipo: 'bloqueio', nome: 'Jogo — remate bloqueado: a bola ressalta no corpo do defesa', max: 2, antes: 25, depois: 35 },
      { tipo: 'mau_toque', nome: 'Jogo — mau toque: a bola foge do pé (ou levanta, se vinha pelo ar)', max: 2, antes: 25, depois: 30 },
      { tipo: 'poste', nome: 'Jogo — bola no poste/barra', max: 1, antes: 25, depois: 30 },
      { tipo: 'passe', subtipo: /_AR$/, nome: 'Jogo — passe longo pelo ar: queda, ressaltos e recepção', max: 2, antes: 5, depois: 45 },
      { tipo: 'cruzamento', nome: 'Jogo — cruzamento: queda na área e disputa', max: 1, antes: 5, depois: 40 },
    ]);
  }
  if (quais.includes('campo')) {
    // Campo parado (linhas, marcas, balizas): a bola em pontos-chave, câmaras perto, baliza e lateral.
    const base = novoMotor('base').fotografia();
    const pontos: [string, number, number, 0 | 1 | 2 | 3][] = [['Baliza (perto)', 101, 31, 3], ['Marca de penálti (perto)', 11, 34, 3], ['Centro (perto)', 52.5, 34, 3], ['Canto (perto)', 1.5, 1.5, 3], ['Câmara baliza', 90, 34, 1], ['Câmara lateral', 80, 34, 0], ['Campo todo', 52.5, 34, 2]];
    for (const [nome, x, y, cam] of pontos) cenas.push({ nome: `Campo — ${nome}`, fotos: fotosBola(base, Array.from({ length: 12 }, () => ({ p: { x, y }, v: { x: 0, y: 0 }, z: 0, vz: 0 }))), camara: cam, lento: 1 });
  }
  if (quais.includes('fintas')) {
    for (const sem of ['fin1', 'fin2', 'fin3']) momentosJogo(sem, [
      { tipo: 'finta', subtipo: /^PEDALADA$/, nome: 'Jogo — pedalada', max: 1, antes: 12, depois: 18 },
      { tipo: 'finta', subtipo: /^VIRGULA$/, nome: 'Jogo — vírgula (elástico)', max: 1, antes: 12, depois: 18 },
      { tipo: 'finta', subtipo: /^ROLETA$/, nome: 'Jogo — roleta', max: 1, antes: 12, depois: 18 },
      { tipo: 'finta', subtipo: /^PUXETA$/, nome: 'Jogo — puxeta', max: 1, antes: 12, depois: 18 },
      { tipo: 'finta', subtipo: /^FAKE_REMATE$/, nome: 'Jogo — amago de remate (fake shoot)', max: 1, antes: 15, depois: 20 },
      { tipo: 'drible', subtipo: /^RECEPCAO$/, nome: 'Jogo — recepção orientada que tira o adversário', max: 1, antes: 15, depois: 18 },
    ], 0.35);
  }
  if (quais.includes('passes')) {
    momentosJogo('pas1', [
      { tipo: 'preparacao', subtipo: /^PASSE_CURTO/, nome: 'Jogo — passe curto: arma, o pé chega à bola e ela parte', max: 3, antes: 10, depois: 22 },
      { tipo: 'preparacao', subtipo: /^(PASSE_LONGO|MUDANCA_FLANCO|CRUZAMENTO)/, nome: 'Jogo — passe longo / cruzamento: gesto maior, a bola parte no toque', max: 2, antes: 10, depois: 30 },
      { tipo: 'recepcao', nome: 'Jogo — recepção: o gesto começa antes, a bola chega ao pé e é amortecida', max: 3, antes: 15, depois: 15 },
    ], 0.3);
  }
  if (quais.includes('gestos')) {
    // Anexo E, fase 2: gestos técnicos D1–D4 e R1–R4 (eventos `gesto`).
    for (const sem of ['ges1', 'ges2']) momentosJogo(sem, [
      { tipo: 'gesto', subtipo: /^D1:OK$/, nome: 'D1 condução curta (adversário perto): toques curtos, bola colada', max: 1, antes: 5, depois: 25 },
      { tipo: 'gesto', subtipo: /^D2:OK$/, nome: 'D2 condução em velocidade (espaço): bola mais longe, toques espaçados', max: 1, antes: 5, depois: 30 },
      { tipo: 'gesto', subtipo: /^D[12]:PESADO$/, nome: 'Condução falhada: toque pesado, a bola foge', max: 1, antes: 12, depois: 18 },
      { tipo: 'gesto', subtipo: /^D3:/, nome: 'D3 controlo orientado sob pressão', max: 1, antes: 15, depois: 15 },
      { tipo: 'gesto', subtipo: /^D4:INICIO$/, nome: 'D4 protecção: de costas, o corpo entre o adversário e a bola', max: 1, antes: 5, depois: 25 },
      { tipo: 'remate', subtipo: /^R1$/, nome: 'R1 remate rasteiro', max: 1, antes: 18, depois: 15 },
      { tipo: 'remate', subtipo: /^R2$/, nome: 'R2 remate colocado: GR fora da linha, bola junto ao poste', max: 1, antes: 18, depois: 15 },
      { tipo: 'gesto', subtipo: /^R3:/, nome: 'R3 passe de primeira sob pressão', max: 1, antes: 15, depois: 15 },
      { tipo: 'gesto', subtipo: /^R4:/, nome: 'R4 passe longo', max: 1, antes: 10, depois: 30 },
    ], 0.4);
  }
  if (quais.includes('jogadores')) {
    estudioArrancada();
    momentosJogo('fis2', [
      { tipo: 'preparacao', nome: 'Jogo — armar o remate: ajusta a passada, vira-se para a baliza e remata (os defesas fecham)', max: 4, antes: 20, depois: 25 },
      { tipo: 'cabeceamento', nome: 'Jogo — salto ao cabeceamento: sobe pela Impulsão e cabeceia no ar', max: 3, antes: 18, depois: 15 },
      { tipo: 'recepcao', subtipo: undefined, nome: 'Jogo — recepção orientada: o primeiro toque já o vira para a baliza', max: 2, antes: 12, depois: 22 },
    ]);
  }
  return cenas.map((c) => c.nome);
};
(window as any).__preparar = (i: number) => { cena = cenas[i]; campo.modo = cena.camara; leg.textContent = cena.nome; for (let k = 0; k < 3; k++) campo.desenhar(cena.fotos[0], cena.fotos[0], 0, 5); /* a câmara salta para o lance */ return Math.floor(((cena.fotos.length - 1) * 0.1 / cena.lento) * 30); };
(window as any).__quadro = (k: number) => {
  const c = cena!, tSim = (k / 30) * c.lento, i = Math.min(c.fotos.length - 2, Math.floor(tSim / 0.1)), a = Math.min(1, tSim / 0.1 - i);
  campo.desenhar(c.fotos[i], c.fotos[i + 1], a, c.lento / 30);
};
/** Retrato (avaliação dos corpos): avança a cena i até ao quadro k e redesenha com a câmara a D m e inclinação th. */
(window as any).__retrato = (i: number, k: number, D: number, th: number, psi?: number, jog?: number, zc = 0.95) => {
  (window as any).__preparar(i);
  for (let q = 0; q <= k; q++) (window as any).__quadro(q);
  const c = cenas[i], tSim = (k / 30) * c.lento, n = Math.min(c.fotos.length - 2, Math.floor(tSim / 0.1)), a = Math.min(1, tSim / 0.1 - n);
  const cam = (campo as any).cam; cam.D = D; cam.th = th; if (psi !== undefined) cam.psi = psi;
  const f = c.fotos[n], ids = (jog !== undefined ? [f.jogadores[jog]] : f.jogadores).map((j) => [j.x, j.y]);
  // O foco fica à frente do jogador (no chão): assim o corpo inteiro fica a meio do ecrã.
  if (ids.length) { cam.fx = ids.reduce((s, p) => s + p[0], 0) / ids.length + Math.cos(cam.psi) * D * -0.12; cam.fy = ids.reduce((s, p) => s + p[1], 0) / ids.length + Math.sin(cam.psi) * D * -0.12; }
  // Centra o corpo no ecrã: ajusta o foco ao longo da direcção da câmara até o meio (pés–cabeça) ficar ao centro.
  const alvo = jog !== undefined ? f.jogadores[jog] : null;
  if (alvo) {
    // Bissecção do deslocamento do foco (o meio do corpo desce no ecrã quando o foco avança).
    let lo = -0.6 * D, hi = 0.6 * D;
    for (let it = 0; it < 14; it++) {
      const sDesl = (lo + hi) / 2;
      cam.fx = alvo.x + Math.cos(cam.psi) * sDesl; cam.fy = alvo.y + Math.sin(cam.psi) * sDesl;
      campo.desenhar(c.fotos[n], c.fotos[n + 1], a, 0);
      const m = (campo as any).pr(alvo.x, alvo.y, zc);
      if (m[1] > cv.height / 2) hi = sDesl; else lo = sDesl;
    }
  }
  campo.desenhar(c.fotos[n], c.fotos[n + 1], a, 0);
};
