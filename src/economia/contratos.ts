// Contratos mínimos dos jogadores (Prompt 3, Bloco A): salário anual e data de fim.
// O contrato completo (cláusulas, prémios, negociação) é do Prompt 4.
import { SALARIO as S, CONTRATOS as K } from '../config/economia.ts';
import { CONTRATO as CONTRATO_J } from '../config/contratosJogador.ts';
import type { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { PlayerStore } from '../players/store.ts';

/** Índice de riqueza da liga do clube (exterior: 20). */
export function indiceRiqueza(w: World, c: number): number {
  const l = w.liga[c];
  return l >= 0 ? w.ligas[l].regras.indice_riqueza : 20;
}

/** Salário de mercado (€/ano). */
export function salarioMercado(st: PlayerStore, j: number, indice: number, dia: number, escala = 1): number {
  const ovr = st.ovrNat(j);
  const idade = st.idade(j, dia);
  let s = escala * S.referencia * Math.pow(Math.max(1, indice) / 100, S.expoente_riqueza) * Math.exp(S.por_ponto_ovr * (ovr - S.ovr_referencia)) * S.idade(idade);
  if (idade < 24) s *= 1 + Math.min(S.potencial_maximo, Math.max(0, st.pot[j] - ovr) * S.potencial_por_ponto);
  return Math.max(S.minimo, Math.round(s / 1000) * 1000);
}

/** Dia (absoluto) do fim da época `anos` à frente (30/06; calendário único, Agosto–Maio). */
export function fimDeEpoca(w: World, c: number, dia: number, anos: number): number {
  const d = new Date(dia * 86400000);
  let ano = d.getUTCFullYear();
  if (d.getUTCMonth() >= 6) ano++; // depois de Julho, a época acaba no ano seguinte
  const fim = Date.UTC(ano + anos - 1, 5, 30);
  return Math.floor(fim / 86400000);
}

/** Fim do contrato numa renovação (27/12/2026): os anos somam-se ao fim do contrato actual (até 2027, +2 anos → 2029).
 *  Sem contrato em vigor conta de hoje (a menos de `folga` dias do fim da época, conta a seguinte). */
export function fimRenovacao(w: World, c: number, fimActual: number, dia: number, anos: number, folga = 60): number {
  return fimActual > dia ? Math.floor(Date.UTC(new Date(fimActual * 864e5).getUTCFullYear() + anos, 5, 30) / 864e5) : fimDeEpoca(w, c, dia + folga, anos);
}

/** Fim de um empréstimo de `meses` meses que começa em `dia` (17/12/2026). Sem meses: o fim da época (como antes).
 *  Se o fim cair a menos de 60 dias de um fim de época, acaba nesse fim de época. */
export function fimEmprestimo(w: World, c: number, dia: number, meses?: number): number {
  if (!meses) return fimDeEpoca(w, c, dia + 60, 1);
  const alvo = dia + Math.round(meses * 30.44);
  const e = fimDeEpoca(w, c, alvo - 60, 1);
  return e - alvo <= 60 ? e : alvo;
}

/** O empréstimo acaba a meio da época (devolve-se na semana em que acaba; os outros, na passagem de época). */
export function emprestimoAMeio(w: World, c: number, ate: number): boolean {
  return ate !== fimDeEpoca(w, c, ate, 1);
}

/** Tecto do salário fixo de um jogador no clube c (SALARIO.tecto_liga; sem tecto, Infinity). */
export function tectoSalario(w: World, c: number): number {
  const l = c >= 0 ? w.liga[c] : -1;
  return l >= 0 ? S.tecto_liga[w.ligas[l].regras.id] ?? Infinity : Infinity;
}

/** Dá contrato aos jogadores do clube que não têm (gerados, reposição). */
export function garantirContratos(w: World, c: number, dia: number, rng: Rng, jovens = false, escala = 1): number {
  const st = w.jogadores!;
  const ind = indiceRiqueza(w, c);
  let folha = 0;
  for (const j of w.plantel[c]) {
    if (st.clube[j] !== c) continue;
    if (!st.salario[j]) {
      const ruido = jovens ? 1 : Math.exp(rng.normal(0, S.ruido_geracao));
      // Primeiro contrato de jovem (Prompt 4): bem abaixo do mercado (até 40% do salário de mercado do OVR).
      const fr = jovens && w.mercado ? CONTRATO_J.jovem_fraccao : 1;
      st.salario[j] = Math.max(S.minimo, Math.round(Math.min(tectoSalario(w, c), salarioMercado(st, j, ind, dia, escala) * ruido * fr) / 1000) * 1000);
      if (jovens && w.mercado) { w.mercado.contratos.garantir(st.cap); w.mercado.contratos.aumentoJogos[j] = CONTRATO_J.jovem_aumento_jogos; if (w.mercado.contratos.formadoClube[j] < 0) w.mercado.contratos.formadoClube[j] = c; /* o clube de formação não se reescreve (aliciados) */ w.mercado.contratos.chegada[j] = dia; w.mercado.definirEstatuto(j, 30, dia); }
      st.fimContrato[j] = fimDeEpoca(w, c, dia, jovens ? K.anos_jovens : rng.int(K.anos_gerados[0], K.anos_gerados[1]));
    }
    folha += st.salario[j];
  }
  return folha;
}

export function massaSalarial(w: World, c: number): number {
  const st = w.jogadores!;
  let s = 0;
  for (const j of w.plantel[c]) if (st.clube[j] === c) s += st.salario[j];
  return s;
}
