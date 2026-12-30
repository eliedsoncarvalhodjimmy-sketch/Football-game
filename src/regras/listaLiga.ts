// Lista de inscrição na liga (Prompt 20, Bloco 5): cada clube inscreve os melhores até ao máximo do país, dentro dos
// limites (regras_inscricao.json). Com a janela aberta a lista acompanha o plantel; quando fecha, congela: quem sai
// abre vaga e quem chega fora da janela (livre) só entra se couber. Os não inscritos não jogam a liga nem as taças
// nacionais. Os sub-21 isentos (Inglaterra) jogam sempre. A IA põe os não inscritos à venda ou a empréstimo (plano).
import type { World } from '../engine/world.ts';
import { regrasDoPais, escolherListaLiga } from './inscricao.ts';
import { jogadorInscricao } from './listaEuropeia.ts';

export interface ListaLiga { dia: number; aberta: boolean; ids: Set<number> }

function escolher(w: World, c: number, js: number[], dia: number) {
  const st = w.jogadores!;
  // 30/12/2026: quem o treinador aceitou utilizar mais tem lugar na lista do clube do utilizador.
  const m = w.motor, pedidos = c === m?.clubeUtilizador ? m.orientacoes.filter((o) => o.tipo === 'jogador' && o.decisao !== 'ignora' && o.treinador === m.treinadores[c].id).map((o) => o.j) : [], p = (j: number) => (pedidos.includes(j) ? 1 : 0);
  const ord = [...js].sort(pedidos.length ? (a, b) => p(b) - p(a) || st.ovrNat(b) - st.ovrNat(a) || a - b : (a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).map((j) => jogadorInscricao(w, j, c, dia));
  return escolherListaLiga(ord, regrasDoPais(w.clubes[c].pais), w.epoca);
}

/** Jogadores do plantel que não cabem na lista da liga (sem os sub-21 isentos), do pior para o melhor. */
export function foraDaListaLiga(w: World, c: number, dia: number, plantel = w.plantel[c]): number[] {
  const st = w.jogadores;
  if (!st || w.liga[c] < 0) return [];
  const R = regrasDoPais(w.clubes[c].pais);
  if (R.max_plantel_lista == null || plantel.length <= R.max_plantel_lista) {
    // Sem excesso de tamanho, só os limites de estrangeiros podem deixar alguém de fora.
    if (R.max_nao_formados == null && R.max_nao_UE == null && R.max_estrangeiros_lista == null && !R.max_estrangeiros_lista_desde) return [];
  }
  const { lista, isentos } = escolher(w, c, plantel, dia);
  const dentro = new Set([...lista, ...isentos].map((x) => x.id));
  return plantel.filter((j) => !dentro.has(j)).sort((a, b) => st.ovrNat(a) - st.ovrNat(b) || a - b);
}

/** Plantel que pode jogar a liga e as taças nacionais no dia. */
export function plantelLiga(w: World, c: number, dia: number): number[] {
  const e = w.economia, st = w.jogadores;
  if (!e || !st || w.liga[c] < 0) return w.plantel[c];
  const pl = w.plantel[c].filter((j) => st.clube[j] === c);
  const R = regrasDoPais(w.clubes[c].pais);
  const aberta = w.mercado?.janelaAberta(c, dia) ?? true;
  let L = e.listasLiga.get(c);
  if (!L || (aberta && L.dia !== dia) || (!aberta && L.aberta)) {
    const { lista } = escolher(w, c, pl, dia);
    const novo: ListaLiga = { dia, aberta, ids: new Set(lista.map((x) => x.id)) };
    // Ao fechar a janela, o clube do utilizador recebe a lista e quem ficou de fora.
    if (!aberta && c === w.motor?.clubeUtilizador) {
      const fora = foraDaListaLiga(w, c, dia, pl);
      // Aviso explicado (18/12/2026): diz porque ficou cada um de fora (limite de extracomunitários ou lista cheia).
      const ji = new Map(fora.map((j) => [j, jogadorInscricao(w, j, c, dia)]));
      const nue = lista.filter((x) => x.naoUE).length, cheio = R.max_plantel_lista != null && lista.length >= R.max_plantel_lista;
      const porNue = fora.filter((j) => ji.get(j)!.naoUE && R.max_nao_UE != null && nue >= R.max_nao_UE), resto = fora.filter((j) => !porNue.includes(j));
      const partes = [
        porNue.length ? `fora por serem extracomunitários (limite de ${R.max_nao_UE}, já preenchido): ${porNue.map((j) => st.nomes[j]).join(', ')}` : '',
        resto.length ? `fora por ${cheio ? 'falta de vaga na lista' : 'regras de inscrição'}: ${resto.map((j) => st.nomes[j]).join(', ')}` : '',
      ].filter(Boolean);
      e.registar(dia, c, 'aviso', `Lista da liga fechada: ${lista.length} inscritos${R.max_plantel_lista ? ` de ${R.max_plantel_lista} possíveis${R.isencao_sub21 ? ' (sub-21 jogam sem ocupar vaga)' : ''}` : ''}.${partes.length ? ` Não podem jogar a liga nem as taças até à próxima janela — ${partes.join('; ')}.` : ' Todo o plantel está inscrito.'}`);
    }
    L = novo;
    e.listasLiga.set(c, L);
  } else if (!aberta) {
    // Janela fechada: quem saiu abre vaga; quem chegou entra se couber (os inscritos ficam).
    for (const j of [...L.ids]) if (st.clube[j] !== c) L.ids.delete(j);
    const novos = pl.filter((j) => !L!.ids.has(j));
    if (novos.length && (R.max_plantel_lista == null || L.ids.size < R.max_plantel_lista)) {
      const ord = [...L.ids].sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
      const ordN = novos.sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
      const { lista } = escolherListaLiga([...ord, ...ordN].map((j) => jogadorInscricao(w, j, c, dia)), R, w.epoca);
      for (const x of lista) L.ids.add(x.id);
    }
  }
  const out = pl.filter((j) => L!.ids.has(j) || (R.isencao_sub21 && st.idade(j, dia) < 21));
  return out.length >= 11 ? out : pl;
}
