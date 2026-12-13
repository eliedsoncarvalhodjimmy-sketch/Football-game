// Ângulos das articulações (graus) a partir das 19 articulações de uma pose (Anexo E1.5–E1.7), para comparar as
// animações com as poses-alvo. Referencial do corpo: x = esquerda (anca direita → esquerda), y = tronco (anca →
// peito), z = frente.
import { J } from './animacoes.ts';

type P3 = [number, number, number];
const pt = (p: ArrayLike<number>, i: number): P3 => [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const ang = (a: P3, b: P3) => (Math.acos(Math.max(-1, Math.min(1, dot(norm(a), norm(b))))) * 180) / Math.PI;
/** Ângulo entre o tornozelo→dedos e a canela na pose de ligação (pé neutro). */
const PE_NEUTRO = ang([0, -1, 0], [0, -0.087, 0.107]);

export interface AngulosPose {
  /** Flexão do tronco à frente (anca→peito vs vertical; + = à frente). */ tronco: number;
  /** Inclinação lateral do tronco (+ = para a esquerda). */ troncoLado: number;
  /** Rolamento do corpo em relação ao chão (0 = de pé, 90 = deitado de lado). */ rolamento: number;
  /** Torção ombros vs bacia (+ = ombros rodados para a esquerda). */ torcao: number;
  joelhoE: number; joelhoD: number;
  /** Flexão da anca (+ = coxa à frente do tronco; − = extensão). */ ancaE: number; ancaD: number;
  /** Plantarflexão do tornozelo (+ = ponta do pé esticada, para longe da canela). */ tornozeloE: number; tornozeloD: number;
  cotoveloE: number; cotoveloD: number;
  /** Elevação do braço (0 = ao longo do corpo, 90 = horizontal, 180 = por cima da cabeça). */ ombroE: number; ombroD: number;
  /** Abdução do braço no plano frontal (0 = ao longo do corpo, 90 = na horizontal, para o lado). */ abducaoE: number; abducaoD: number;
  /** Afastamento dos pés / largura dos ombros. */ pesOmbros: number;
}

export function angulosPose(p: ArrayLike<number>): AngulosPose {
  const anca = pt(p, J.anca), peito = pt(p, J.peito);
  const y = norm(sub(peito, anca)), xh = norm(sub(pt(p, J.ancaE), pt(p, J.ancaD)));
  const z = norm(cross(xh, y));
  const xo = norm(sub(pt(p, J.ombroE), pt(p, J.ombroD)));
  const vertical: P3 = [0, 1, 0];
  const tronco = Math.sign(dot(y, [0, 0, 1]) || 1) * ang(y, vertical);
  const v = sub(peito, anca), xf = norm([xh[0], 0, xh[2]]);
  const troncoLado = (Math.atan2(dot(v, xf), v[1]) * 180) / Math.PI;
  const rolamento = ang(xh, [xh[0], 0, xh[2]]);
  // Torção: ângulo, à volta do tronco, entre o eixo dos ombros e o da bacia.
  const proj = (v: P3): P3 => { const k = dot(v, y); return norm([v[0] - k * y[0], v[1] - k * y[1], v[2] - k * y[2]]); };
  const a1 = proj(xh), a2 = proj(xo), torcao = Math.sign(dot(cross(a1, a2), y)) * ang(a1, a2);
  const lado2 = (s: 'E' | 'D') => {
    const A = pt(p, J[`anca${s}`]), K = pt(p, J[`joelho${s}`]), P = pt(p, J[`pe${s}`]), D = pt(p, J[`dedo${s}`]);
    const O = pt(p, J[`ombro${s}`]), C = pt(p, J[`cotovelo${s}`]), M = pt(p, J[`mao${s}`]);
    const coxa = sub(K, A), canela = sub(P, K), pe = sub(D, P), braco = sub(C, O), ante = sub(M, C);
    // Flexão da anca no plano sagital (y, z) do corpo.
    const anca = (Math.atan2(dot(coxa, z), -dot(coxa, y)) * 180) / Math.PI;
    const fora = s === 'E' ? xh : ([-xh[0], -xh[1], -xh[2]] as P3);
    return { joelho: ang(coxa, canela), anca, tornozelo: PE_NEUTRO - ang(canela, pe), cotovelo: ang(braco, ante), ombro: ang(braco, [-y[0], -y[1], -y[2]]),
      abducao: (Math.atan2(dot(braco, fora), -dot(braco, y)) * 180) / Math.PI };
  };
  const E = lado2('E'), D = lado2('D');
  const largOmbros = Math.hypot(...sub(pt(p, J.ombroE), pt(p, J.ombroD))), pes = Math.hypot(...sub(pt(p, J.peE), pt(p, J.peD)));
  return { tronco, troncoLado, rolamento, torcao, joelhoE: E.joelho, joelhoD: D.joelho, ancaE: E.anca, ancaD: D.anca, tornozeloE: E.tornozelo, tornozeloD: D.tornozelo,
    cotoveloE: E.cotovelo, cotoveloD: D.cotovelo, ombroE: E.ombro, ombroD: D.ombro, abducaoE: E.abducao, abducaoD: D.abducao, pesOmbros: pes / largOmbros };
}
