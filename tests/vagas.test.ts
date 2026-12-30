// Lugares reaproveitados (30/12/2026): a base de jogadores deixa de crescer sem fim e quem ocupa o lugar começa do zero.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { VAGAS } from '../src/config/estado.ts';
import { PlayerStore } from '../src/players/store.ts';
import { citados, mesVagas } from '../src/players/vagas.ts';
import { fisicoEditado, fotosGaleria, originais } from '../src/editor/runtime.ts';
import type { World } from '../src/engine/world.ts';

const dia = (mes: number) => Math.floor(Date.UTC(2027, mes - 1, 1) / 864e5);
let s: Sessao, w: World;

beforeAll(async () => {
  (JOGO_2D as { activo: boolean }).activo = false;
  s = new Sessao(fontePacotes());
  const paises = await s.novoMundo(2026);
  s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
  for (let d = 0; d < 21; d++) s.avancarDia();
  w = s.w!;
}, 300000);

/** Um júnior de outro clube que nunca jogou deixa o futebol. */
function sair(k: number): number[] {
  const st = w.jogadores!, ac = w.academia!, out: number[] = [], cit = new Set(w.plantel.flat());
  for (let c = 0; c < w.clubes.length && out.length < k; c++) {
    if (c === s.clube) continue;
    const j = (ac.sub18[c] ?? []).find((x) => !cit.has(x) && !st.eJogos[x] && !st.cJogos[x]);
    if (j === undefined) continue;
    (ac as unknown as { tirar(j: number): void }).tirar(j); st.clube[j] = -2; out.push(j);
  }
  return out;
}

describe('lugares reaproveitados', () => {
  it('marca em Fevereiro, liberta em Maio, e o lugar fica igual a um novo', () => {
    const st = w.jogadores!, js = sair(40);
    expect(js.length).toBe(40);
    const [citado] = js, clubeU = w.motor!.clubeUtilizador ?? -1;
    expect(clubeU).toBe(s.clube);
    w.mercado!.registo.push({ dia: dia(1), tipo: 'transferencia', jogador: citado, de: 0, para: 1, fee: 0, valor: 0, idade: 18, ovr: 40 });
    const jogou = js[1]; st.cJogos[jogou] = 3;
    const nosso = js[2]; w.mercado!.contratos.formadoClube[nosso] = s.clube;
    const editados = js.slice(3, 6); // editados à mão: ficam sempre
    originais.set(`jogador:${st.ids[editados[0]]}`, { nome: 'x' }); fisicoEditado.set(st.ids[editados[1]], { altura: 180 }); fotosGaleria.set(st.ids[editados[2]], 'f.webp');
    mesVagas(w, dia(VAGAS.mes_marca));
    expect(js.filter((j) => st.porVagar.includes(j)).length).toBe(39); // menos o que jogou
    expect(st.vagas).toEqual([]);
    const ids = js.map((j) => st.ids[j]);
    mesVagas(w, dia(VAGAS.mes_liberta));
    const livres = new Set(st.vagas);
    for (const j of [citado, jogou, nosso, ...editados]) expect(livres.has(j)).toBe(false);
    for (const j of js.slice(6)) expect(livres.has(j)).toBe(true);
    expect(st.porVagar).toEqual([]);
    // Ninguém citado fica com o lugar livre.
    const cit = citados(w);
    expect(st.vagas.filter((j) => cit.has(j))).toEqual([]);
    const recup = (st as unknown as { recupClube: Float32Array }).recupClube.slice();
    // Preenche-se um lugar vago: igual a um lugar novo de uma base vazia, em todas as tabelas.
    const n = st.n, j = st.novo('novo-1', 'Jogador Novo', 'POR'), limpo = new PlayerStore(4), i = limpo.novo('novo-1', 'Jogador Novo', 'POR');
    expect(st.n).toBe(n);
    expect(livres.has(j)).toBe(true);
    for (const [k, v] of Object.entries(st)) {
      if (!ArrayBuffer.isView(v) || k === 'pais' || (v as Uint8Array).length < st.cap) continue;
      const a = v as unknown as Uint8Array, b = (limpo as unknown as Record<string, Uint8Array>)[k], la = a.length / st.cap, lb = b.length / limpo.cap;
      expect(la, k).toBe(lb);
      expect(Array.from(a.subarray(j * la, (j + 1) * la)), k).toEqual(Array.from(b.subarray(i * lb, (i + 1) * lb)));
    }
    expect((st as unknown as { recupClube: Float32Array }).recupClube).toEqual(recup); // tabela por clube: intacta
    expect(st.idx('novo-1')).toBe(j);
    // Só o lugar reocupado perde o id antigo; os outros módulos já não guardam nada do anterior.
    const k = js.indexOf(j);
    if (k >= 0) expect(st.idx(ids[k])).toBeUndefined();
    const con = w.mercado!.contratos;
    expect([con.formadoClube[j], con.preContrato[j], con.clausula[j], con.listado[j], w.academia!.escalao[j]]).toEqual([-1, -1, 0, 0, 0]);
    for (const m of w.mercado!.scouting.conh) expect(m.has(j)).toBe(false);
    // Os sorteios por lugar não repetem os do anterior.
    expect(st.chaveSorte(j)).not.toBe(j);
    st.clube[j] = -2;
  });

  it('todas as tabelas por jogador dos módulos têm uma posição por jogador (o que se limpa é a linha certa)', () => {
    const cap = w.jogadores!.cap, ac = w.academia!;
    for (const [nome, o] of Object.entries({ ac, jv: ac.juventude, ligas: ac.ligas, contratos: w.mercado!.contratos, minutos: w.mercado!.minutos }))
      for (const [k, v] of Object.entries(o)) if (ArrayBuffer.isView(v)) expect((v as Uint8Array).length, `${nome}.${k}`).toBeGreaterThanOrEqual(cap);
  });

  it('continua a simular e a abrir as vistas depois de reaproveitar', () => {
    for (let d = 0; d < 14; d++) s.avancarDia();
    for (const ecra of ['plantel', 'mercado', 'staff', 'imprensa', 'selecoes'] as const) expect(() => s.vista({ ecra } as Parameters<Sessao['vista']>[0]), ecra).not.toThrow();
  });
});
