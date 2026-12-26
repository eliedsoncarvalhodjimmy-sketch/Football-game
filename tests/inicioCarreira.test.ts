// 26/12/2026: uma carreira nova começa a 23 de Junho (transição de época); as gravações antigas, a 29 de Junho.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';

const iso = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);

describe('primeiro dia da carreira', () => {
  it('começa a 23 de Junho, sem jogos nem selecções da época passada, e reconstrói-se igual', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id;
    a.comecar(clube, { nome: 'Teste', perfilDono: 'dono-banca' });
    expect(iso(a.hoje)).toBe('2026-06-23');
    // Gravar logo no primeiro dia.
    const z = new Sessao(fontePacotes());
    await z.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(z.resumo()).toEqual(a.resumo());
    const w = a.w!, epoca = w.epoca, janelas = w.selecoes!.janelas.length;
    const abertos: string[] = [];
    while (iso(a.hoje) !== '2026-07-08') {
      const antes = iso(a.hoje), ab = w.mercado!.janelaAberta(a.clube, a.hoje);
      expect(a.avancarDia()).toEqual([]);
      if (ab) abertos.push(antes);
      expect(a.hoje).toBe(Date.parse(antes) / 864e5 + 1); // um dia de cada vez
    }
    expect(abertos[0]).toBe('2026-07-01');
    expect(w.epoca).toBe(epoca);
    expect(w.selecoes!.janelas.length).toBe(janelas);
    // Reunião de objectivos a 28 de Junho.
    const reun = w.gabinete!.mensagens.filter((m) => /object/i.test(m.titulo)).map((m) => iso(m.dia)).sort();
    expect(reun[0]).toBe('2026-06-28');
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.hoje).toBe(a.hoje);
    expect(b.resumo()).toEqual(a.resumo());
  }, 600000);

  it('uma gravação antiga (sem o primeiro dia) continua a começar a 29 de Junho', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises[0].ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' }, null);
    expect(iso(a.hoje)).toBe('2026-06-29');
    expect(a.registo!.inicio).toBeUndefined();
    a.avancarDia(); a.avancarDia();
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(iso(b.hoje)).toBe('2026-07-01');
    expect(b.resumo()).toEqual(a.resumo());
  }, 600000);
});
