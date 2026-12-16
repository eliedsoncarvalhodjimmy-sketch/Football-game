// 16/12/2026: pesquisa do staff por nome ou cargo (treinadores livres e staff livre, todos, não só os melhores).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';

describe('Pesquisa do staff', () => {
  it('encontra um treinador livre fora do top 25 pelo nome e o staff livre pelo cargo', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, mt = w.economia!.mercadoT;
    const v0 = a.vista({ ecra: 'staff' });
    if (v0.ecra !== 'staff') throw new Error();
    expect(v0.dados.pesquisa).toBeUndefined();
    // Um livre de reputação baixa (não aparece na lista dos 25 melhores).
    const fraco = [...mt.livres].sort((x, y) => (x.reputacao ?? 0) - (y.reputacao ?? 0))[0];
    expect(v0.dados.treinadoresLivres.some((x) => x.id === fraco.id)).toBe(false);
    const v = a.vista({ ecra: 'staff', pesquisa: fraco.nome.toUpperCase() });
    if (v.ecra !== 'staff') throw new Error();
    expect(v.dados.pesquisa!.treinadoresLivres.some((x) => x.id === fraco.id)).toBe(true);
    // Pelo cargo (sem acentos): todos os resultados do staff livre são desse cargo.
    const vf = a.vista({ ecra: 'staff', pesquisa: 'fisioterapeuta' });
    if (vf.ecra !== 'staff') throw new Error();
    expect(vf.dados.pesquisa!.livres.length).toBeGreaterThan(0);
    expect(vf.dados.pesquisa!.livres.every((m) => /fisioterapeuta/i.test(m.cargo) || /fisioterapeuta/i.test(m.nome))).toBe(true);
  }, 300000);
});
