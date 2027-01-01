// Carreiras não robotizadas (01/01/2027): cada carreira tem o seu sorteio; o mundo de partida é o mesmo e o que acontece nele não.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { chaveEstado } from '../src/storage/estadoGravado.ts';
import { impressao } from '../src/jogo/instantaneo.ts';

const mundo = (s: Sessao) => { const w = s.w!, st = w.jogadores!; return impressao([w.clubes.map((c) => c.id), Array.from(st.clube.subarray(0, st.n)), Array.from({ length: st.n }, (_, j) => `${st.nomes[j]}${st.ovrNat(j)}/${st.pot[j]}`), Array.from(w.economia!.clubes.caixa)].join('|')); };
const jogos = (s: Sessao) => [...s.sim!.temporadas.values()].flatMap((t) => t.jogos.filter((j) => j.r).map((j) => `${j.comp}|${j.casa}-${j.fora}:${j.r!.gc}-${j.r!.gf}`));
const negocios = (s: Sessao) => s.w!.mercado!.registo.filter((r) => r.de >= 0 && r.tipo === 'transferencia').map((r) => `${r.jogador}:${r.de}>${r.para}`);
async function carreira(sorteio: number | undefined, semanas: number) {
  const s = new Sessao(fontePacotes()), ps = await s.novoMundo(2026, undefined, undefined, sorteio), m = mundo(s);
  s.comecar(ps.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
  for (let k = 0; k < semanas; k++) s.avancar();
  return { s, m };
}

describe('sorteio por carreira', () => {
  let a: Awaited<ReturnType<typeof carreira>>, a2: typeof a, b: typeof a;
  beforeAll(async () => { (JOGO_2D as { activo: boolean }).activo = false; a = await carreira(7919, 9); a2 = await carreira(7919, 9); b = await carreira(15838, 9); }, 300000);

  it('o mundo de partida é igual em todas as carreiras', () => { expect(b.m).toBe(a.m); expect(a2.m).toBe(a.m); });
  it('o mesmo sorteio dá a mesma carreira', () => { expect(jogos(a2.s)).toEqual(jogos(a.s)); expect(negocios(a2.s)).toEqual(negocios(a.s)); });
  it('outro sorteio dá outros resultados e outro mercado', () => {
    const ja = new Set(jogos(a.s)), jb = jogos(b.s), na = new Set(negocios(a.s)), nb = negocios(b.s);
    expect(jb.length).toBeGreaterThan(300); expect(nb.length).toBeGreaterThan(100);
    expect(jb.filter((x) => ja.has(x)).length / jb.length).toBeLessThan(0.25);
    expect(nb.filter((x) => na.has(x)).length / nb.length).toBeLessThan(0.15);
  });
  it('a gravação guarda o sorteio, e carregar refaz a mesma carreira', async () => {
    const r = JSON.parse(JSON.stringify(a.s.registo)); expect(r.sorteio).toBe(7919);
    const c = new Sessao(fontePacotes()); await c.carregar(r);
    expect(jogos(c)).toEqual(jogos(a.s)); expect(c.w!.sementeMundo).toBe(2026); expect(c.w!.semente).toBe(7919);
  }, 300000);
  it('duas carreiras com o mesmo clube não partilham o estado gravado; as antigas ficam com a chave de sempre', () => {
    expect(chaveEstado(2026, 'x', 1)).not.toBe(chaveEstado(2026, 'x', 2)); expect(chaveEstado(2026, 'x')).toBe('2026|x');
  });
  it('sem sorteio (gravações antigas), a semente do mundo continua a mandar', async () => {
    const s = new Sessao(fontePacotes()); await s.novoMundo(2026);
    expect(s.registo!.sorteio).toBeUndefined(); expect(s.w!.semente).toBe(2026); expect(s.w!.sementeDe()).toBe(2026);
  });
});
