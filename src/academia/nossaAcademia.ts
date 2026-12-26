// Selo «Jovem da Academia» (26/12/2026): quem começa a carreira nos Sub-21/Sub-18 do clube do utilizador e quem a
// academia dele recebe depois: nova geração e todos os que os olheiros de jovens trazem (sem clube ou da academia de
// outro clube). Fica até o jogador se retirar, mesmo que
// mude de clube. Não se usa `formadoClube`: no início do mundo é sorteado para parte do plantel principal.
import type { World } from '../engine/world.ts';
import { MARCA_FM } from '../players/store.ts';
import { ESC } from './academia.ts';

/** Marca o jogador se `c` for o clube do utilizador (antes de escolher o clube não faz nada). */
export function marcarNossaAcademia(w: World, j: number, c: number) {
  if (c >= 0 && c === w.motor?.clubeUtilizador) w.mercado?.contratos.nossaAcademia.add(j);
}

/** Início da carreira: os Sub-21 e Sub-18 do clube, sem os emprestados por outros clubes e com os nossos que começam
 *  emprestados aos escalões de outro. */
export function iniciarNossaAcademia(w: World, c: number) {
  const ac = w.academia, k = w.mercado?.contratos;
  if (!ac || !k) return;
  for (const j of [...(ac.sub21[c] ?? []), ...(ac.sub18[c] ?? [])]) if ((k.emprestimo.get(j)?.dono ?? c) === c) k.nossaAcademia.add(j);
  for (const [j, e] of k.emprestimo) if (e.dono === c && (ac.escalao[j] === ESC.sub21 || ac.escalao[j] === ESC.sub18)) k.nossaAcademia.add(j);
}

/** Gravações sem a marca: só os juniores têm dia de entrada na academia. Contam os formados no clube e os estrangeiros
 *  (sem clube de formação) que já lá estavam, e os trazidos pelos olheiros de jovens (registo `formacao`); ficam de fora
 *  os comprados no mercado a outro clube e a reserva compacta. */
export function migrarNossaAcademia(w: World, c: number) {
  const ac = w.academia, m = w.mercado, st = w.jogadores;
  if (!ac || !m || !st || c < 0 || m.contratos.nossaAcademia.size) return;
  const k = m.contratos;
  for (const x of m.registo) if (x.tipo === 'formacao' && x.para === c) k.nossaAcademia.add(x.jogador);
  const primeiro = new Map<number, { de: number; para: number }>();
  for (const x of m.registo) if ((x.de === c || x.para === c) && x.tipo !== 'pre_contrato' && !primeiro.has(x.jogador)) primeiro.set(x.jogador, x);
  for (let j = 0; j < Math.min(st.n, ac.entrada.length); j++) {
    if (!ac.entrada[j] || st.marcaFm[j] & MARCA_FM.reserva) continue;
    const p = primeiro.get(j), dono = k.emprestimo.get(j)?.dono ?? st.clube[j];
    if (p && p.para === c && p.de >= 0) continue; // chegou de outro clube
    if (k.formadoClube[j] === c || (k.formadoClube[j] < 0 && (p ? p.de === c : dono === c))) k.nossaAcademia.add(j);
  }
}

/** Tem o selo (os retirados e os que saíram do futebol deixam de o ter). */
export const daNossaAcademia = (w: World, j: number) => w.jogadores!.clube[j] !== -2 && !!w.mercado?.contratos.nossaAcademia.has(j);
