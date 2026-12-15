// Renovação negociada do staff e do treinador do clube do utilizador (15/12/2026): proposta de salário e anos, a pessoa
// aceita, faz contraproposta, recusa ou rompe. Puro e determinístico (o pedido inicial sai de uma semente própria).
import { Rng } from '../core/rng.ts';
import { RENOVACAO_STAFF as R, RENOVACAO } from '../config/negociacaoUtilizador.ts';
import { MERCADO_TREINADORES } from '../config/mercadoTreinadores.ts';
import type { World } from '../engine/world.ts';

export type RespostaRenov = 'aceita' | 'contra' | 'recusa' | 'rompe';
export interface NegRenovStaff {
  id: string;
  inicio: number;
  /** Pedido actual (salário anual em €, anos). */
  pedido: { salario: number; anos: number; premio: number };
  inicial: number;
  inicialPremio: number;
  tensao: number;
  estado: 'aberta' | 'aceite' | 'rompida';
  /** Rompida: só se volta a negociar a partir deste dia. */
  ate?: number;
  hist: { dia: number; salario: number; anos: number; premio: number; resposta: RespostaRenov; pedido: { salario: number; anos: number; premio: number } }[];
}

const mil = (x: number) => Math.round(x / 1000) * 1000;

export function anosPreferidos(idade: number): number {
  for (const [min, a] of R.anos_por_idade) if (idade >= min) return a;
  return R.anos_por_idade.at(-1)![1];
}

/** Pedido inicial: aumento sobre o salário actual (nunca abaixo do de mercado), com ruído pela pessoa e pelo contrato. */
export function pedidoInicial(semente: number, id: string, contratoFim: number, salario: number, mercado: number, idade: number) {
  const rng = Rng.de(semente, 'renov-staff', id, contratoFim);
  const sal = mil(Math.max(salario * (1 + R.aumento), mercado) * (1 + rng.normal(0, R.ruido)));
  return { salario: sal, anos: anosPreferidos(idade), premio: mil(R.premio * sal) };
}

/** Exigido para uma proposta com `anos`: o pedido, mais caro por cada ano longe do que prefere. */
export const exigido = (n: NegRenovStaff, anos: number) => n.pedido.salario * (1 + R.anos_custo * Math.abs(anos - n.pedido.anos));

/** Proposta face ao pedido: (salário + prémio/anos) ÷ (exigido para esses anos + prémio pedido/anos). */
export const racio = (n: NegRenovStaff, salario: number, anos: number, premio: number) => (salario + premio / anos) / (exigido(n, anos) + n.pedido.premio / anos);

/** Responde a uma proposta; actualiza o pedido, a tensão e o estado. */
export function responder(n: NegRenovStaff, salario: number, anos: number, premio: number, dia: number): RespostaRenov {
  const r = racio(n, salario, anos, premio);
  let resp: RespostaRenov;
  if (r >= 1) { resp = 'aceita'; n.estado = 'aceite'; }
  else {
    n.tensao += R.tensao_base + (1 - r) * R.tensao_por_falta;
    if (n.tensao >= R.tensao_maxima) { resp = 'rompe'; n.estado = 'rompida'; n.ate = dia + R.pausa_dias; }
    else if (r >= R.contra) {
      resp = 'contra';
      const cede = (pedido: number, prop: number, piso: number) => (prop < pedido ? Math.max(mil(R.piso * piso), mil(pedido - R.cede * (pedido - prop))) : pedido);
      n.pedido = { salario: cede(n.pedido.salario, salario, n.inicial), anos: n.pedido.anos, premio: cede(n.pedido.premio, premio, n.inicialPremio) };
    }
    else resp = 'recusa';
  }
  n.hist.push({ dia, salario, anos, premio, resposta: resp, pedido: { ...n.pedido } });
  return resp;
}

export function abrir(id: string, dia: number, pedido: { salario: number; anos: number; premio: number }): NegRenovStaff {
  return { id, inicio: dia, pedido, inicial: pedido.salario, inicialPremio: pedido.premio, tensao: R.tensao_inicial, estado: 'aberta', hist: [] };
}

/** Quem se pode renovar no clube `c`: um membro do staff (id) ou o treinador principal ('treinador'). */
export interface AlvoRenov { id: string; nome: string; idade: number; salario: number; contratoFim: number; mercado: number; aplicar: (salario: number, fim: number, anos: number) => void }

export function alvoRenovacao(w: World, c: number, membro: string, dia: number): AlvoRenov | null {
  const e = w.economia!;
  if (membro === 'treinador') {
    const t = w.motor!.treinadores[c];
    return { id: t.id, nome: t.nome, idade: t.idade ?? 50, salario: t.salario ?? 0, contratoFim: t.contratoFim ?? dia, mercado: e.mercadoT.salario(t, c),
      aplicar: (s, fim, anos) => { t.salario = s; t.contratoFim = fim; t.clausula = s * anos * MERCADO_TREINADORES.clausula; } };
  }
  const m = (e.staff.porClube[c] ?? []).find((x) => x.id === membro);
  if (!m) return null;
  return { id: m.id, nome: m.nome, idade: m.idade, salario: m.salario, contratoFim: m.contratoFim, mercado: e.staff.salario(c, m.cargo, m.nivel, e.clubes.receitaPrevista[c]),
    aplicar: (s, fim) => { m.salario = s; m.contratoFim = fim; } };
}

/** Porque não se pode negociar agora (null = pode). */
export function impedimento(a: AlvoRenov, n: NegRenovStaff | undefined, dia: number): string | null {
  if (n?.estado === 'rompida' && dia < (n.ate ?? 0)) return `${a.nome} não quer falar de renovação antes de ${new Date((n.ate ?? 0) * 864e5).toLocaleDateString('pt-PT')}.`;
  if (n?.estado === 'aberta') return null;
  if ((a.contratoFim - dia) / 365 > RENOVACAO.anos_maximos) return `Só se renova com ${RENOVACAO.anos_maximos} anos ou menos de contrato.`;
  return null;
}
