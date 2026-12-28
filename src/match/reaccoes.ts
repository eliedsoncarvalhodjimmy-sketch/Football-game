// Reacção das pessoas à rotação (Prompt 32, 4.5): a estrela que fica de fora, os suplentes com minutos e a crítica quando a equipa muito
// mexida perde. Vale para todos os clubes; sorteio próprio, não mexe no resultado.
import { REACCAO as R } from '../config/rotacao.ts';
import { Rng } from '../core/rng.ts';
import { ESTADO } from '../config/estado.ts';
import { IFM } from '../config/staffOvr.ts';
import { F, N_F as N_P22 } from '../economia/adeptos22.ts';
import { cargaEm, limiteMinutos } from './carga.ts';
import { ROTACAO } from '../config/rotacao.ts';
import { disponivel } from './onze.ts';
import type { Lado } from './rapido.ts';
import type { World } from '../engine/world.ts';

/** As estrelas do plantel disponíveis que não entram de início (chamar antes de registar o jogo: depois já estão "ocupadas"). */
export function estrelasForaDoOnze(w: World, lado: Lado, dia: number): number[] {
  const st = w.jogadores!, js = lado.escolha.onze.jogadores, top: number[] = [];
  // Os três melhores, sem ordenar o plantel todo.
  for (const j of w.plantel[lado.clube] ?? []) {
    if (st.clube[j] !== lado.clube || st.posNat[j] === 0) continue;
    let k = top.length; while (k > 0 && st.ovrNat(top[k - 1]) < st.ovrNat(j)) k--;
    if (k < R.estrelas) { top.splice(k, 0, j); if (top.length > R.estrelas) top.pop(); }
  }
  return top.filter((j) => !js.includes(j) && disponivel(st, j, dia) && limiteMinutos(st, j) >= 90 && cargaEm(st, j, dia).c >= ROTACAO.condicao_minima);
}

export function reagir(w: World, lado: Lado, estrelas: readonly number[], entraram: readonly number[], res: number, alteracoes: number, dia: number) {
  const st = w.jogadores!, imp = lado.importancia ?? 0.7, gestao = lado.staff?.e[IFM.gestao] ?? 0, rng = Rng.de(w.semente, 'rotacao', lado.clube, dia);
  for (const j of estrelas) {
    // Jogo menor: aceita, se lhe explicarem bem; jogo grande: a moral desce; no meio, conta metade.
    const p = imp >= R.grande ? R.grande_queda : Math.max(0, R.menor_queda.base - R.menor_queda.por_gestao * gestao) * (imp < R.menor ? 1 : 1.5);
    if (rng.next() < p && st.moral[j] > 1) st.moral[j]--;
  }
  for (const j of entraram) if (st.moral[j] < ESTADO.moral_inicial && rng.next() < R.suplente) st.moral[j]++;
  // Adeptos e imprensa: a rotação excessiva só se critica quando se perde.
  const C = R.critica;
  if (res >= 0 || alteracoes < C.alteracoes || imp < C.importancia) return;
  const e = w.economia?.clubes;
  if (e && lado.clube < e.n) { const k = lado.clube * N_P22 + F.SAT; e.p22[k] = Math.max(0, e.p22[k] - C.satisfacao); }
  const u = w.motor!.clubeUtilizador;
  if (u >= 0 && w.liga[u] === w.liga[lado.clube]) w.imprensa?.noticiaExterna(dia, lado.clube === u ? 'meu_clube' : 'crise', `Rotação criticada no ${w.clubes[lado.clube].nome}`,
    `${w.motor!.treinadores[lado.clube].nome} mudou ${alteracoes} titulares e perdeu. Adeptos e imprensa perguntam porquê.`, { ecra: 'clube', id: w.clubes[lado.clube].id });
}
