// Prompt 20, Bloco 5.1: lista das provas europeias (simplificada, decisão do utilizador). Cada clube inscreve até 25
// (≥ 2 guarda-redes; ≥ 8 formados localmente, ≥ 4 no clube, senão a lista encolhe); só estes jogam os jogos UEFA. A lista
// faz-se no primeiro jogo europeu da época (a IA escolhe os melhores; o utilizador recebe o aviso com o contador) e só
// pode trocar 3 jogadores depois (substitui quem saiu do clube). Sem limite de estrangeiros nas provas europeias.
import type { World } from '../engine/world.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import { REGRAS_INSCRICAO, regrasDoPais, escolherListaEuropeia, validarListaEuropeia, type JogadorInscricao } from './inscricao.ts';

export interface ListaEuropeia { ano: number; ids: Set<number>; trocas: number; avisos: string[] }

export function ehProvaEuropeia(comp: string): boolean {
  return REGRAS_INSCRICAO.europa.competicoes.includes(comp.replace('_PO', ''));
}

/** Dia → AAAA-MM-DD, guardado: as mesmas datas de nascimento lêem-se em todas as listas da época. */
const DATAS = new Map<number, string>();
function dataIso(dia: number): string {
  let x = DATAS.get(dia);
  if (!x) DATAS.set(dia, (x = new Date(dia * 864e5).toISOString().slice(0, 10)));
  return x;
}

/** Dados de inscrição de um jogador num clube. */
export function jogadorInscricao(w: World, j: number, c: number, dia: number): JogadorInscricao {
  const st = w.jogadores!;
  const pc = w.clubes[c].pais, pais = st.paises[st.pais[j]], pais2 = st.pais2[j] ? st.paises[st.pais2[j] - 1] : '';
  // Dupla nacionalidade (18/12/2026): conta a mais favorável (ex.: Firpo, dominicano com passaporte espanhol).
  const local = pais === pc || pais2 === pc;
  // Extracomunitário: de fora da confederação do país do clube (a UE não está nos dados).
  const naoUE = !local && CONFEDERACAO_PAIS[pais] !== CONFEDERACAO_PAIS[pc] && (!pais2 || CONFEDERACAO_PAIS[pais2] !== CONFEDERACAO_PAIS[pc]);
  return { id: j, gr: st.posNat[j] === 0, idade: st.idade(j, dia), nascimento: regrasDoPais(pc).nascidos_depois_de ? dataIso(st.nasc[j]) : undefined, nacional: local, estrangeiro: !local, naoUE, formadoLocal: local, formadoClube: (w.mercado?.contratos.formadoClube[j] ?? -1) === c && local };
}

/** Plantel que pode jogar um jogo europeu: a lista da época (criada no 1.º jogo; trocas até 3 para quem saiu). */
export function plantelEuropeu(w: World, c: number, ano: number, dia: number): number[] {
  const e = w.economia, st = w.jogadores;
  if (!e || !st) return w.plantel[c];
  const pl = w.plantel[c].filter((j) => st.clube[j] === c);
  const max = e.listaUEFA.get(c) ?? REGRAS_INSCRICAO.europa.max_lista;
  const ordenar = (js: number[]) => [...js].sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).map((j) => jogadorInscricao(w, j, c, dia));
  let L = e.listasEuropeias.get(c);
  if (!L || L.ano !== ano) {
    const lista = escolherListaEuropeia(ordenar(pl), max);
    L = { ano, ids: new Set(lista.map((x) => x.id)), trocas: 0, avisos: validarListaEuropeia(lista, max) };
    e.listasEuropeias.set(c, L);
    const fl = lista.filter((x) => x.formadoLocal).length, fc = lista.filter((x) => x.formadoClube).length;
    if (c === w.motor?.clubeUtilizador) e.registar(dia, c, 'aviso', `Lista europeia: ${lista.length} jogadores (${fl} formados localmente, ${fc} no clube)${L.avisos.length ? ` — ${L.avisos.join('; ')}` : ''}`);
  } else {
    const sairam = [...L.ids].filter((j) => st.clube[j] !== c);
    if (sairam.length && L.trocas < REGRAS_INSCRICAO.europa.trocas_apos_fase_liga) {
      for (const j of sairam) L.ids.delete(j);
      const vagas = Math.min(sairam.length, REGRAS_INSCRICAO.europa.trocas_apos_fase_liga - L.trocas);
      const novos = ordenar(pl.filter((j) => !L!.ids.has(j))).slice(0, vagas);
      for (const x of novos) L.ids.add(x.id);
      L.trocas += novos.length;
    }
  }
  const out = pl.filter((j) => L!.ids.has(j));
  return out.length >= 11 ? out : pl;
}
