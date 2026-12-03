// Retrato do corpo dos jogadores com a camada WebGL real (src/ui/corpo3d.ts), numa pose de animação.
// /scripts/corpo/ver.html?vf=0&t=0.4&ang=0.5&D=3.2&alt=1.1&gr=0&cab=curto&pele=%23c8956e&num=10
//   vf: velocidade para a frente (m/s; 0 = parado, 7 = sprint); t: segundos de animação; ang: ângulo da câmara;
//   D: distância; alt: altura do ponto que a câmara olha; gr: guarda-redes; cab: tipo de cabelo; acc: evento (remate…).
import { criarCamada, LIGACAO_XBOT, type CamaraCampo } from '../../src/ui/corpo3d.ts';
import { carregarAnimacoes, Animador } from '../../src/ui/animacoes.ts';
import { poseConducao } from '../../src/ui/posesAlvo.ts';
const q = new URLSearchParams(location.search), n = (k: string, d: number) => Number(q.get(k) ?? d);
const cv = document.getElementById('c') as HTMLCanvasElement, g = cv.getContext('2d')!;
const [gl, banco] = await Promise.all([criarCamada('/'), carregarAnimacoes('/')]);
if (!gl || !banco) throw new Error('sem corpo ou sem animações');
const an = new Animador(banco), gr = q.get('gr') === '1';
const acc = q.get('acc');
if (acc) an.eventos(1, [{ tipo: acc, jogador: 'a', subtipo: q.get('sub') ?? undefined } as never], new Set(gr ? ['a'] : []), null, () => n('vf', 0), () => false);
let pose = an.pose('a', 0, n('vf', 0), 0, gr);
for (let t = 0; t < n('t', 0.4); t += 1 / 30) pose = an.pose('a', 1 / 30, n('vf', 0), 0, gr);
if (q.get('lig') === '1') pose = LIGACAO_XBOT.slice(); // pose de ligação (em T)
// clip=<nome>&tc=<s>: a imagem desse clip nesse instante (já com as poses-alvo); cond=1: condução aplicada.
const clip = q.get('clip');
if (clip) { const c = banco.clips.get(clip)!, i = Math.min(c.n - 1, Math.round(n('tc', 0) * banco.fps)); pose = c.dados.slice(57 * i, 57 * i + 57); if (q.get('cond') === '1') poseConducao(pose, 1); }
const W = cv.width, H = cv.height, ang = n('ang', 0.5), D = n('D', 3.2), alt = n('alt', 1.0);
// Jogador em (0, 0) a olhar para +x; a câmara à volta dele.
const px = Math.cos(ang) * D, py = Math.sin(ang) * D, pz = alt + 0.15;
let fx = -px, fy = -py, fz = alt - pz; const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
const rx = fy, ry = -fx, rl = Math.hypot(rx, ry); // direita = frente × cima
const ux = (ry / rl) * fz * -1 * 0 + (-fz * fx), uy = -fz * fy, uz = fx * fx + fy * fy;
const C: CamaraCampo = { px, py, pz, fx, fy, fz, ux, uy, uz, F: W * 1.05 };
g.fillStyle = '#3f8f3a'; g.fillRect(0, 0, W, H);
gl.jogador('a', { x: 0, y: 0, fx: 1, fy: 0, salto: 0, S: 1, pose, camisola: q.get('cam') ?? '#c8102e', calcoes: q.get('cal') ?? '#ffffff', meias: '#8a0b20', gr,
  numero: n('num', 10), pele: q.get('pele') ?? '#c8956e', cabelo: q.get('cabcor') ?? '#2a1d14', tipoCabelo: q.get('cab') ?? 'curto', altura: n('h', 1.8), constituicao: n('c', 1) }, W * 1.05 / D);
gl.bolaEm(0.6, 0.2, 0.11, 0.11, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
gl.tamanho(W, H); gl.camara(C, H);
g.drawImage(gl.render(), 0, 0);
(window as unknown as { pronto: boolean }).pronto = true;
