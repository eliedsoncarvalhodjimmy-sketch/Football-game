// Bom senso do mercado da IA (src/config/bomSenso.ts). Só leitura do estado: as respostas saem de sorteios estáveis por janela.
import { BOM_SENSO as B } from '../config/bomSenso.ts';
import { GIGANTES, RIVAL_DIRECTO } from '../config/negociacao.ts';
import { POSICOES } from '../config/papeis.ts';
import { hash32 } from '../core/rng.ts';
import { estatutoClube } from '../club/estatuto.ts';
import { saoRivais } from '../match/rapido.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';

const GR = POSICOES.indexOf('GR');
/** Janela a que o dia pertence (ano × 2, mais 1 de Junho a Novembro). */
export const janelaDe = (dia: number) => { const d = new Date(dia * 864e5); return d.getUTCFullYear() * 2 + (d.getUTCMonth() >= 4 && d.getUTCMonth() <= 10 ? 1 : 0); };
const sorte = (w: World, tipo: string, j: number, c: number, dia: number) => hash32('bom-senso', tipo, w.semente, w.jogadores!.ids[j], c, janelaDe(dia)) / 4294967296;

/** OVR do n-ésimo melhor jogador do mundo, guardado por semana. */
const topo = new WeakMap<Mercado, { semana: number; v: number }>();
function nivelMundo(w: World, m: Mercado, dia: number): number {
  const s = Math.floor(dia / 7), x = topo.get(m);
  if (x?.semana === s) return x.v;
  const st = w.jogadores!, n = new Int32Array(100);
  for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0) n[Math.min(99, Math.max(0, st.ovrNat(j)))]++;
  let v = 99, soma = 0;
  while (v > 0 && (soma += n[v]) < B.estrela.mundo) v--;
  topo.set(m, { semana: s, v });
  return v;
}
const melhores = (w: World, c: number, j: number, mesmos: (x: number) => boolean) => { const st = w.jogadores!; let k = 0; for (const x of w.plantel[c]) if (x !== j && st.clube[x] === c && mesmos(x) && st.ovrNat(x) > st.ovrNat(j)) k++; return k; };
/** Nível dos titulares do clube (o do plano; sem plano, o que a reputação sugere). */
const nivelDe = (w: World, m: Mercado, c: number) => m.planos.porClube.get(c)?.nivel ?? 35 + 0.5 * w.reputacao[c];

/** Uma das figuras do clube e do futebol mundial. */
export function eEstrela(w: World, m: Mercado, j: number, dia: number): boolean {
  const st = w.jogadores!, c = st.clube[j], E = B.estrela;
  return c >= 0 && w.reputacao[c] >= E.reputacao && st.ovrNat(j) >= nivelMundo(w, m, dia) && melhores(w, c, j, () => true) < E.top;
}
/** Jovem de enorme potencial num clube grande. */
export function eJoia(w: World, m: Mercado, j: number, dia: number, c = w.jogadores!.clube[j]): boolean {
  const st = w.jogadores!, J = B.joia;
  return c >= 0 && w.reputacao[c] >= J.reputacao && st.pot[j] >= J.potencial && Math.floor(st.idade(j, dia)) <= J.idade && st.pot[j] >= nivelDe(w, m, c) + J.acima;
}
/** O melhor guarda-redes do clube, sem outro à altura no plantel. */
export function eUnicoGR(w: World, j: number): boolean {
  const st = w.jogadores!, c = st.clube[j];
  return c >= 0 && st.posNat[j] === GR && !w.plantel[c].some((x) => x !== j && st.clube[x] === c && st.posNat[x] === GR && st.ovrNat(x) >= st.ovrNat(j) - B.guarda_redes.margem);
}

/** Um dos melhores do clube ou o único guarda-redes: a um rival histórico nunca se vende. */
const figura = (w: World, c: number, j: number) => melhores(w, c, j, () => true) < RIVAL_DIRECTO.top || eUnicoGR(w, j);

/** Porque é que o clube (da IA) não vende `j` a `comprador` nesta janela, ou null. A venda forçada e a crise passam por cima, menos
 *  para um rival histórico (02/01/2027): quem precisa de dinheiro vende a outro clube. */
export function naoVende(w: World, m: Mercado, j: number, comprador: number, dia: number): string | null {
  const st = w.jogadores!, c = st.clube[j], k = m.contratos;
  if (c < 0) return null;
  const nome = st.nomes[j], plano = m.planos.porClube.get(c);
  if (comprador >= 0 && saoRivais(w, c, comprador) && (figura(w, c, j) || sorte(w, 'rival', j, comprador, dia) < (plano?.lugar.has(j) ? B.rival.plano : B.rival.outros))) return `não vende ${nome} a um rival`;
  if (k.listado[j] === 3 || w.economia!.clubes.saude[c] >= GIGANTES.crise_saude) return null;
  const pediu = k.listado[j] === 2, ultimo = st.fimContrato[j] > 0 && st.fimContrato[j] - dia < 365;
  const fica = (p: number, tipo: string) => sorte(w, tipo, j, c, dia) < p;
  if (eEstrela(w, m, j, dia)) {
    const E = B.estrela;
    if (fica(E.fica - (pediu ? E.pediu : 0) - (ultimo ? E.ultimo_ano : 0) - (st.idade(j, dia) >= E.idade ? E.veterano : 0), 'estrela')) return `${nome} é a figura da equipa e não está à venda`;
  }
  if (eJoia(w, m, j, dia)) {
    const J = B.joia, vende = J.arquetipos_vendem.includes(w.economia!.ia?.arquetipo[c] ?? '') && w.reputacao[c] < J.reputacao_sempre;
    if (fica((vende ? J.fica_vendem : J.fica) - (pediu ? J.pediu : 0) - (ultimo ? J.pediu : 0), 'joia')) return `conta com ${nome} para o futuro`;
  }
  const R = B.guarda_redes, maior = comprador >= 0 && estatutoClube(w, comprador) >= estatutoClube(w, c) + R.maior;
  if (eUnicoGR(w, j) && fica((maior ? R.fica_maior : R.fica) - (ultimo && janelaDe(dia) % 2 ? R.ultimo_ano : 0), 'gr')) return `não tem outro guarda-redes à altura de ${nome}`;
  return null;
}

/** Preço mínimo por que o clube deixa sair uma estrela, uma jóia ou o único guarda-redes (0: nada de especial). */
export function precoMinimo(w: World, m: Mercado, j: number, dia: number, valor: number): number {
  const st = w.jogadores!, c = st.clube[j];
  if (c < 0 || m.contratos.listado[j] === 3 || w.economia!.clubes.saude[c] >= GIGANTES.crise_saude) return 0;
  const inf = w.economia!.inflacao, ultimo = st.fimContrato[j] > 0 && st.fimContrato[j] - dia < 365 ? 0.5 : 1;
  let p = 0;
  if (eEstrela(w, m, j, dia)) { const E = B.estrela, o = st.ovrNat(j); p = Math.max(valor * E.multiplo, E.piso.find((x) => o >= x[0])![1] * inf * (st.idade(j, dia) >= E.idade ? E.piso_veterano : 1)); }
  if (eJoia(w, m, j, dia)) p = Math.max(p, valor * B.joia.multiplo, B.joia.piso * inf);
  if (eUnicoGR(w, j) && w.reputacao[c] >= B.substituir.reputacao) p = Math.max(p, valor * B.guarda_redes.multiplo);
  return Math.round((p * ultimo) / 10000) * 10000;
}

/** Porque é que o clube não empresta esta jóia, ou null (também para quem não o é). */
export function naoEmpresta(w: World, m: Mercado, j: number, dia: number): string | null {
  const st = w.jogadores!, c = st.clube[j], J = B.joia;
  if (!eJoia(w, m, j, dia)) return null;
  const idade = Math.floor(st.idade(j, dia));
  if (idade <= J.emprestar_idade) return 'é novo demais e cresce melhor em casa';
  if (st.ovrNat(j) >= nivelDe(w, m, c) - J.pronto) return 'já conta para a equipa principal';
  return sorte(w, 'emprestar', j, c, dia) < J.emprestar ? null : 'quer integrá-lo na equipa principal';
}

/** O que o clube `c` acha deste jogador nesta janela: null se não o convence; senão, um desvio (pontos) na avaliação. */
export function gosto(w: World, c: number, j: number, dia: number): number | null {
  const G = B.gosto, h = (k: number) => hash32('gosto', w.semente, c, w.jogadores!.ids[j], janelaDe(dia), k) / 4294967296;
  const fim = w.jogadores!.fimContrato[j];
  if (h(0) < (fim - dia >= G.contrato_novo.anos * 365 ? G.contrato_novo.recusa : G.recusa)) return null;
  return G.desvio * (h(1) + h(2) + h(3) - 1.5) * 2;
}

/** Até que idade o clube da IA renova com este jogador. */
export const idadeRenovar = (gr: boolean, titular: boolean) => (!titular ? B.veterano.desde : gr ? B.veterano.guarda_redes : B.veterano.titular);
