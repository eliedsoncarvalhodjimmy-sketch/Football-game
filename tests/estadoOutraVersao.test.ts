// Estado gravado de outra compilação (19/12/2026): ao instalar uma versão nova, a carreira abre o estado da versão
// anterior (completando os campos novos com os valores de uma carreira acabada de começar), em vez de se refazer desde o
// primeiro dia. Se um campo novo não tiver um valor simples, refaz-se como antes.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { gravarEstado, lerEstado, chaveEstado } from '../src/storage/estadoGravado.ts';
import { VERSAO_MOTOR } from '../src/config/interface.ts';
import type { EstadoGravado } from '../src/jogo/instantaneo.ts';

async function carreira() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
  a.aoFimSemana = () => {
    if (a.registo!.semanas !== 2) return;
    const g = a.estadoGravado()!;
    try { void gravarEstado(chaveEstado(a.registo!.semente, a.registo!.clube), g.estado); } finally { g.repor(); }
  };
  for (let d = 0; d < 7 * 3 + 2; d++) a.avancarDia();
  return a;
}

/** O estado gravado como se fosse de outra compilação, sem alguns campos (os "campos novos" desta). */
async function deOutraCompilacao(a: Sessao, tirar: [string, string][]) {
  const chave = chaveEstado(a.registo!.semente, a.registo!.clube);
  const e = (await lerEstado(chave)) as EstadoGravado;
  e.meta.build = `${VERSAO_MOTOR}|outra-compilacao`;
  for (const [classe, campo] of tirar) {
    const i = e.nomes.indexOf(classe);
    expect(i, classe).toBeGreaterThanOrEqual(0);
    delete (e.classes[i] as Record<string, unknown>)[campo];
  }
  await gravarEstado(chave, e);
}

describe('estado gravado de outra compilação', () => {
  it('abre o estado e completa os campos novos (conjuntos, mapas, tabelas por jogador)', async () => {
    const a = await carreira();
    await deOutraCompilacao(a, [['Mercado', 'obrigacoesVistas'], ['PlayerStore', 'moral'], ['Mercado', 'cacheFimJanela'],
      ['Academia', 'chefe'], ['Academia', 'abordagens'], ['Academia', 'resolvidas'], ['Academia', 'desceu'], ['Academia', 'seqAbordagem'], ['Academia', 'ultimaAbordagem']]);
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.semanasRestauradas).toBe(2);
    expect(b.estadoOutraCompilacao).toBe(true);
    const st = b.w!.jogadores!, m = b.w!.mercado! as unknown as { obrigacoesVistas: Set<number>; cacheFimJanela: Map<number, number> };
    expect(m.obrigacoesVistas).toBeInstanceOf(Set);
    expect(m.cacheFimJanela).toBeInstanceOf(Map);
    // Chefe juvenil (01/01/2027): ligado, com as listas prontas (podem já ter chegado avisos nos dias refeitos).
    expect(b.w!.academia!.chefe).toEqual({ promover: true, renovar: true });
    for (const l of [b.w!.academia!.abordagens, b.w!.academia!.resolvidas, b.w!.academia!.desceu]) expect(Array.isArray(l)).toBe(true);
    expect(st.moral).toBeInstanceOf(a.w!.jogadores!.moral.constructor);
    expect(st.moral.length).toBe(st.clube.length);
    expect(b.resumo().data).toBe(a.resumo().data);
    // A carreira continua (dias, jogos, ecrãs).
    for (let d = 0; d < 10; d++) b.avancarDia();
    for (const ecra of ['plantel', 'financas', 'calendario', 'reunioes', 'mercado'] as const)
      expect(() => b.vista({ ecra } as Parameters<Sessao['vista']>[0]), ecra).not.toThrow();
  }, 600000);

  it('gravação da 1.3.12 (valores do Prompt 25, revertido): abre sem refazer a carreira e o objecto dos valores sai', async () => {
    const a = await carreira();
    const chave = chaveEstado(a.registo!.semente, a.registo!.clube);
    const e = (await lerEstado(chave)) as EstadoGravado;
    e.meta.build = `${VERSAO_MOTOR}|1.3.12`;
    const i = e.nomes.indexOf('Mercado'), m = e.classes[i] as Record<string, unknown>;
    delete m.escala; delete m.limiarTop3;
    const valores = { cap: 3, valor: new Float64Array(3), lr: new Float32Array(121), resumos: [] };
    m.valores = valores; e.classes.push(valores); e.nomes.push('ValoresMercado');
    await gravarEstado(chave, e);
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.semanasRestauradas).toBe(2);
    expect('valores' in b.w!.mercado!).toBe(false);
    expect(b.resumo().data).toBe(a.resumo().data);
    for (let d = 0; d < 10; d++) b.avancarDia();
    expect(() => b.vista({ ecra: 'mercado' } as Parameters<Sessao['vista']>[0])).not.toThrow();
  }, 600000);

  it('campo novo com objectos de classes: refaz-se a carreira desde o início', async () => {
    const a = await carreira();
    await deOutraCompilacao(a, [['Mercado', 'contratos']]);
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.semanasRestauradas).toBe(0);
    expect(b.estadoOutraCompilacao).toBe(false);
    expect(b.resumo().data).toBe(a.resumo().data);
    expect(b.w!.mercado!.contratos).toBeTruthy();
  }, 600000);
});
