// Camada 7 (secção 10.3): física da bola e previsão da trajectória; quem consegue chegar a um ponto da trajectória
// antes da bola. A bola só muda de dono com contacto físico: o jogador tem de estar no ponto da bola.
import { hyp } from './referencial.ts';
import { BOLA, RECEPCAO } from '../../config/match2d/bola.ts';
import { CAMPO_2D, TICK_S } from '../../config/match2d/fisica.ts';
import { limitesFisicos, reaccaoCansaco } from './fisica.ts';
import type { Jogador2D, V2 } from './tipos.ts';

const B = { ...BOLA }, R = { ...RECEPCAO };
const DECAI_01 = Math.exp(-B.atrito_k * 0.1), AR_01 = Math.exp(-B.ar_k * 0.1);

/** Avança a bola rasteira dt segundos: dv/dt = −k·v − c (no sentido do movimento). */
export function avancarBola(p: V2, v: V2, dt: number): { p: V2; v: V2 } {
  const s = hyp(v.x, v.y);
  if (s < 1e-3) return { p, v: { x: 0, y: 0 } };
  const ns = Math.max(0, s * (dt === 0.1 ? DECAI_01 : Math.exp(-B.atrito_k * dt)) - B.rolamento_c * dt);
  const media = (s + ns) / 2;
  return { p: { x: p.x + (v.x / s) * media * dt, y: p.y + (v.y / s) * media * dt }, v: { x: (v.x / s) * ns, y: (v.y / s) * ns } };
}

export interface EstadoBola3D { p: V2; z: number; v: V2; vz: number; /** Efeito (Magnus), rad/s: só actua no ar. */ efeito?: number;
  /** Rotação à volta do eixo horizontal perpendicular ao movimento (rad/s; + para a frente, como a rolar; − para trás).
   *  Sem valor: a bola roda como se rolasse (v/r). */
  giro?: number }

/** Coeficiente de restituição da relva para um impacto a |vz| m/s. */
export const restituicao = (vz: number) => Math.max(B.ressalto_emin, Math.min(B.ressalto_e0, B.ressalto_e0 - B.ressalto_ek * Math.abs(vz)));

/**
 * Impacto no chão (ressalto ou aterragem): o atrito com a relva actua sobre o deslizamento do ponto de contacto
 * u = v − r·ω. Impulso J = min(μ(1 + e)|vz|, 0,4·|u|) (0,4: esfera oca — com 0,4·u chega a rolar); v −= J, ω += 1,5·J/r.
 * Devolve a velocidade horizontal (escalar, ≥ 0) e a rotação depois do impacto.
 */
export function impactoChao(vh: number, giro: number, vz: number, e: number): { vh: number; giro: number } {
  const u = vh - B.raio * giro;
  const J = Math.sign(u) * Math.min(B.ressalto_mu * (1 + e) * Math.abs(vz), 0.4 * Math.abs(u));
  return { vh: Math.max(0, vh - J), giro: giro + (1.5 * J) / B.raio };
}

/**
 * Avança a bola dt segundos em 3D. No ar: gravidade, arrasto ligeiro e a rotação a perder-se devagar; ao chegar ao chão,
 * ressalto com a restituição da relva (que desce com a força do impacto) e o atrito no ponto de contacto (impactoChao),
 * até deixar de ressaltar; depois rola (avancarBola), já com a rotação de quem rola.
 */
export function avancarBola3D(b: EstadoBola3D, dt: number): EstadoBola3D {
  if (b.z <= 0 && b.vz <= 0) { const r = avancarBola(b.p, b.v, dt); return { p: r.p, v: r.v, z: 0, vz: 0, giro: hyp(r.v.x, r.v.y) / B.raio }; }
  const f = dt === 0.1 ? AR_01 : Math.exp(-B.ar_k * dt);
  // Efeito (Magnus, Anexo C C2): aceleração lateral = efeito × (−vy, vx); a bola curva no ar e nunca no chão.
  const ef = b.efeito ?? 0, vx0 = b.v.x - b.v.y * ef * dt, vy0 = b.v.y + b.v.x * ef * dt;
  const v = { x: vx0 * f, y: vy0 * f };
  let z = b.z + b.vz * dt - 0.5 * B.g * dt * dt, vz = b.vz - B.g * dt;
  let vh = v, giro = (b.giro ?? hyp(b.v.x, b.v.y) / B.raio) * (1 - B.giro_ar_k * dt);
  if (z <= 0) {
    z = 0;
    const s = hyp(v.x, v.y), e = restituicao(vz), imp = impactoChao(s, giro, vz, -vz > B.ressalto_min_vz ? e : 0);
    const k = s > 1e-6 ? imp.vh / s : 0;
    vh = { x: v.x * k, y: v.y * k }; giro = imp.giro;
    // Abaixo do mínimo deixa de ressaltar: assenta e rola (com a rotação de quem rola).
    if (-vz > B.ressalto_min_vz) vz = -vz * e; else { vz = 0; giro = imp.vh / B.raio; }
  }
  return { p: { x: b.p.x + ((b.v.x + v.x) / 2) * dt, y: b.p.y + ((b.v.y + v.y) / 2) * dt }, v: vh, z, vz, efeito: z > 0 ? ef : 0, giro };
}

export interface PontoTraj { t: number; p: V2; z: number; s: number }

/** Trajectória prevista (pontos a cada passo, com o tempo, a altura e a velocidade), até parar, sair ou o horizonte. */
export function preverTrajectoria(p: V2, v: V2, z = 0, vz = 0, giro?: number): PontoTraj[] {
  const out: PontoTraj[] = [];
  let b: EstadoBola3D = { p, v, z, vz, giro };
  for (let t = B.previsao_passo_s; t <= B.previsao_s + 1e-9; t += B.previsao_passo_s) {
    b = avancarBola3D(b, B.previsao_passo_s);
    const s = hyp(b.v.x, b.v.y);
    out.push({ t, p: b.p, z: b.z, s });
    if ((s < 0.05 && b.z <= 0) || b.p.x < -1 || b.p.x > CAMPO_2D.comprimento + 1 || b.p.y < -1 || b.p.y > CAMPO_2D.largura + 1) break;
  }
  return out;
}

/**
 * Trajectória rasteira (sem altura nem rotação) com memória das últimas: na avaliação do portador, a folga e o tempo de
 * viagem do mesmo passe pedem a mesma trajectória (16/12/2026, desempenho; os pontos são os mesmos, só não se recalculam).
 * Os pontos devolvidos são partilhados: só se lêem.
 */
const memoTraj: { px: number; py: number; vx: number; vy: number; t: PontoTraj[] }[] = [];
export function trajectoriaRasteira(p: V2, v: V2): PontoTraj[] {
  for (const m of memoTraj) if (m.px === p.x && m.py === p.y && m.vx === v.x && m.vy === v.y) return m.t;
  const t = preverTrajectoria(p, v);
  memoTraj.unshift({ px: p.x, py: p.y, vx: v.x, vy: v.y, t });
  if (memoTraj.length > 12) memoTraj.pop();
  return t;
}

/** Passe pelo ar: velocidade horizontal e vertical para cair a d metros com altura máxima h (o arrasto é compensado). */
export function lancamentoAereo(d: number, h: number): { vh: number; vz: number; voo: number } {
  const vz = Math.sqrt(2 * B.g * h), voo = (2 * vz) / B.g;
  // Com arrasto k: distância = vh·(1 − e^{−k·T})/k ⇒ vh = d·k/(1 − e^{−k·T}).
  const vh = (d * B.ar_k) / (1 - Math.exp(-B.ar_k * voo));
  return { vh, vz, voo };
}

/** Velocidade inicial de um passe rasteiro para percorrer d metros no tempo t(d) = a + b × d. */
export function velocidadePasse(d: number): number {
  const t = B.tempo_a + B.tempo_b * d, k = B.atrito_k, c = B.rolamento_c;
  // x(t) = (v0 + c/k)(1 − e^{−kt})/k − (c/k)·t  ⇒  v0 = (d + (c/k)·t)·k/(1 − e^{−kt}) − c/k
  const v0 = ((d + (c / k) * t) * k) / (1 - Math.exp(-k * t)) - c / k;
  return Math.max(B.passe_vmin, Math.min(B.passe_vmax, v0));
}

/**
 * Tempo que o jogador leva a chegar (ao alcance) de um ponto: reacção + corrida com aceleração a partir da velocidade que
 * já leva nessa direcção, até à velocidade máxima (um arranque parado para 3 m demora ~1 s, não 0,4 s).
 */
export function tempoChegada(j: Jogador2D, alvo: V2, reaccao = true, alcance = B.alcance): number {
  return tempoChegadaPre(preChegada(j), alvo, reaccao, alcance);
}

/** O que `tempoChegada` precisa do jogador e não depende do alvo (calcula-se uma vez por jogador e por avaliação). */
export interface PreChegada { j: Jogador2D; vm: number; tau: number; tr: number }
export function preChegada(j: Jogador2D): PreChegada {
  const L = limitesFisicos(j);
  const ant = (j.attrs as Record<string, number | undefined>).ant ?? 10;
  return { j, vm: L.velMax, tau: L.tau, tr: R.reaccao_base - R.reaccao_ant * ant + reaccaoCansaco(j) };
}

/**
 * Cota inferior de (tempo de chegada − tempo da bola) de um jogador a qualquer ponto do segmento a→b percorrido pela bola
 * até ao instante tMax: se for maior do que a folga já encontrada, o jogador não a pode baixar e não se avalia ponto a
 * ponto (16/12/2026, desempenho do jogo 2D; a folga resultante é exactamente a mesma).
 */
export function cotaFolga(c: PreChegada, a: V2, b: V2, alcance: number, tMax: number): number {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy, p = c.j.p;
  let t = l2 > 0 ? ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dmin = hyp(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
  return Math.min(0, c.tr) + Math.max(0, dmin - alcance - 0.01) / c.vm - tMax - 1e-6;
}

/**
 * `tempoChegada` com os dados do jogador já calculados. Com `limite`: se nem à velocidade máxima desde o primeiro instante
 * (cota inferior: o tempo exacto nunca é menor) o jogador chega antes de `limite`, devolve essa cota sem resolver a
 * arrancada (16/12/2026, desempenho do jogo 2D: o resultado das comparações com o limite é o mesmo).
 */
export function tempoChegadaPre(c: PreChegada, alvo: V2, reaccao = true, alcance = B.alcance, limite = Infinity): number {
  const j = c.j;
  const dx = alvo.x - j.p.x, dy = alvo.y - j.p.y, dd = hyp(dx, dy);
  const d = Math.max(0, dd - alcance);
  const tr = reaccao ? c.tr : 0;
  if (d <= 0) return tr;
  if (tr + d / c.vm > limite + 1e-9) return tr + d / c.vm;
  // Arrancada exponencial (DECISIONS 243): v(t) = vm − (vm − v0)·e^(−t/τ) ⇒ x(t) = vm·t − (vm − v0)·τ·(1 − e^(−t/τ)).
  // Resolve-se x(t) = d com Newton a partir da aproximação de velocidade constante.
  const v0 = dd > 1e-6 ? Math.max(0, Math.min(c.vm, (j.v.x * dx + j.v.y * dy) / dd)) : 0, vm = c.vm, tau = c.tau, w = vm - v0;
  let t = d / vm + (w / vm) * tau;
  for (let k = 0; k < 4; k++) { const e = Math.exp(-t / tau), x = vm * t - w * tau * (1 - e), v = vm - w * e; t -= (x - d) / Math.max(0.5, v); if (t < 0) t = 1e-3; }
  return tr + t;
}

/** Primeiro ponto jogável da trajectória (abaixo da altura que o jogador alcança) a que chega antes (ou ao mesmo tempo)
 *  que a bola; null se nenhum. `zMax`: 2,5 m de cabeça (o GR na área chega mais alto); `alcance`: maior no GR. */
export function pontoIntercepcao(j: Jogador2D, traj: { t: number; p: V2; z?: number }[], folga = 0, zMax = B.z_cabeca, alcance = B.alcance): { t: number; p: V2; folga: number; z: number } | null {
  const c = preChegada(j);
  for (const q of traj) {
    if ((q.z ?? 0) > zMax) continue;
    const tj = tempoChegadaPre(c, q.p, true, alcance, q.t + folga);
    if (tj <= q.t + folga) return { t: q.t, p: q.p, folga: q.t - tj, z: q.z ?? 0 };
  }
  return null;
}

export const TICKS_SEM_RETOQUE = Math.round(B.sem_retoque_s / TICK_S);
