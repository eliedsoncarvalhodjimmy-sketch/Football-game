// 14/12/2026: pré-temporada (reunião com o treinador e amigáveis) e gabinete (treinador e chefe de recrutamento).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { PRETEMPORADA } from '../src/config/pretemporada.ts';

const fonte = () => fontePacotes();

async function sessao() {
  const a = new Sessao(fonte());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  return a;
}

describe('Pré-temporada', () => {
  it('o treinador propõe 4 a 6 amigáveis com razões; o utilizador ajusta; os amigáveis dão minutos, entrosamento e receitas; a gravação reconstrói-se', async () => {
    const a = await sessao();
    const v = a.vista({ ecra: 'reunioes' });
    if (v.ecra !== 'reunioes') throw new Error();
    const pre = v.dados.pre;
    expect(pre.existe).toBe(true);
    expect(pre.estado).toBe('proposta');
    expect(pre.amigaveis.length).toBeGreaterThanOrEqual(4);
    expect(pre.amigaveis.length).toBeLessThanOrEqual(6);
    for (const x of pre.amigaveis) expect(x.razao.length).toBeGreaterThan(10);
    expect(pre.treinador?.nome).toBeTruthy();
    expect(pre.falaRecrutamento.length).toBeGreaterThan(0);
    expect(a.resumo().tarefas.some((t) => t.tipo === 'pretemporada')).toBe(true);
    // Ajuste: tirar o último, trocar o adversário do primeiro, acrescentar um jogo numa data livre.
    const livres = pre.datas.filter((d) => !pre.amigaveis.some((x) => x.dia === d.dia));
    const outro = pre.candidatos.flatMap((g) => g.clubes).find((k) => !pre.amigaveis.some((x) => x.adversario === k.id))!;
    const plano = [{ ...pre.amigaveis[0], adversario: outro.id }, ...pre.amigaveis.slice(1, -1), { adversario: pre.amigaveis.at(-1)!.adversario, dia: livres[0].dia, local: 'fora' as const }]
      .map((x) => ({ adversario: x.adversario, dia: x.dia, local: x.local }));
    expect(() => a.comando({ tipo: 'planoPretemporada', amigaveis: [...plano, { adversario: outro.id, dia: plano[0].dia, local: 'casa' }] })).toThrow();
    a.comando({ tipo: 'planoPretemporada', amigaveis: plano });
    const w = a.w!, st = w.jogadores!, c = a.clube;
    const ent0 = w.plantel[c].reduce((s, j) => s + st.entrosamento[j], 0);
    const caixa0 = w.economia!.clubes.caixa[c];
    for (let k = 0; k < 6; k++) a.avancar();
    const p = w.pretemporada!.plano(w.pretemporada!.t!.ano)!;
    expect(p.estado).toBe('aprovado');
    expect(p.amigaveis.every((x) => x.resultado)).toBe(true);
    expect(p.receitas).toBeGreaterThan(0);
    expect(p.relatorio!.length).toBeGreaterThan(15);
    expect(w.plantel[c].reduce((s, j) => s + st.entrosamento[j], 0)).toBeGreaterThan(ent0);
    expect(caixa0).toBeDefined();
    // Parcela na força a partir da 1.ª jornada (n jogos − referência) e só no clube do utilizador.
    const n = p.amigaveis.length, E = PRETEMPORADA.efeito;
    const inicio = w.pretemporada!.t!.base + 7 * 5;
    expect(w.pretemporada!.parcela(c, inicio)).toBeCloseTo(Math.max(-E.limite, Math.min(E.limite, (n - E.referencia) * E.por_jogo - Math.max(0, n - E.sem_fadiga) * E.fadiga_por_jogo - (p.amigaveis.some((x) => x.local === 'neutro') ? E.fadiga_digressao : 0))), 6);
    expect(w.pretemporada!.parcela(c === 0 ? 1 : 0, inicio)).toBe(0);
    expect(w.pretemporada!.parcela(c, inicio + 7 * E.semanas_efeito)).toBe(0);
    // Gabinete: antevisões, análises, reunião mensal e da janela.
    const tipos = new Set(w.gabinete!.mensagens.map((m) => m.tipo));
    for (const t of ['antevisao', 'analise', 'pedidos', 'pretemporada']) expect(tipos.has(t as never)).toBe(true);
    // A gravação reconstrói o mesmo mundo (amigáveis e mensagens incluídos).
    const b = new Sessao(fonte());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    const pb = b.w!.pretemporada!.plano(b.w!.pretemporada!.t!.ano)!;
    expect(pb.amigaveis.map((x) => `${x.adv}@${x.dia}:${x.resultado?.gm}-${x.resultado?.gs}`)).toEqual(p.amigaveis.map((x) => `${x.adv}@${x.dia}:${x.resultado?.gm}-${x.resultado?.gs}`));
    expect(b.w!.economia!.clubes.caixa[c]).toBe(w.economia!.clubes.caixa[c]);
    expect(b.w!.gabinete!.mensagens.map((m) => m.titulo)).toEqual(w.gabinete!.mensagens.map((m) => m.titulo));
  }, 300_000);

  it('sem resposta, o plano do treinador é adoptado no 1.º amigável', async () => {
    const a = await sessao();
    for (let k = 0; k < 2; k++) a.avancar();
    const w = a.w!, p = w.pretemporada!.plano(w.pretemporada!.t!.ano)!;
    expect(p.estado).toBe('automatico');
    expect(p.amigaveis.some((x) => x.resultado)).toBe(true);
    expect(w.gabinete!.mensagens.some((m) => m.tipo === 'pretemporada')).toBe(true);
  }, 300_000);
});
