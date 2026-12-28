// Pedido do utilizador (28/12/2026): os conselhos dos olheiros ficam fechados e só abrem ao toque; histórico de transferências novo.
import { describe, expect, it, vi } from 'vitest';
import { htmlConselhos, type UiAcademia } from '../src/ui/ecrasA3.ts';
import { htmlHistTransf, UI_ESCRITORIO } from '../src/ui/ecrasA4.ts';
import { eventoA3, ligarA3 } from '../src/ui/eventosA3.ts';

vi.mock('../src/ui/motor.ts', () => ({ pedir: async () => null })); // o worker só existe no browser

const itens = Array.from({ length: 13 }, (_, k) => ({ id: k + 1, tipo: 'recomendar', tipoNome: 'Recomendação', jogador: `j${k + 1}`, nome: `Jogador ${k + 1}`, pos: 'DC', grupo: k < 12 ? 'DEF' : 'AVA', idade: 22, pais: 'POR', clube: 'Clube X',
  meu: false, preco: 1e6, confianca: 60, texto: `Texto ${k + 1}.`, data: '4 jan 2027', treinador: 'O treinador: "Seria titular."', seguido: false }));
const v = { conselhos: { qualidade: 12.5, olheiros: 2, itens } } as never;

describe('conselhos dos olheiros: fechados até tocar', () => {
  const ui = {} as UiAcademia, html = () => htmlConselhos(v, ui);
  ligarA3({ UI: { academia: ui }, desenharVista: () => {} } as never);
  const toca = (dataset: Record<string, string>) => eventoA3({ dataset } as never, {} as never);

  it('fechado mostra só o total; ao tocar abre 10; cada conselho abre e fecha; «Mostrar mais» dá os restantes', async () => {
    expect(html()).toContain('13 conselhos');
    expect(html()).not.toMatch(/Jogador 1|<select|Texto/);
    await toca({ consAbrir: '1' });
    expect(html().match(/class="cons"/g)).toHaveLength(10);
    expect(html()).not.toMatch(/Texto|data-eliminar-conselho/);
    await toca({ consItem: '2' });
    expect(html()).toContain('Texto 2.');
    expect(html()).toContain('data-eliminar-conselho="2"');
    expect(html().match(/data-eliminar-conselho/g)).toHaveLength(1);
    await toca({ verTr: '2' });
    expect(html()).toContain('Seria titular');
    await toca({ consItem: '2' });
    expect(html()).not.toContain('Texto 2.');
    await toca({ consMais: '20' });
    expect(html().match(/class="cons"/g)).toHaveLength(13);
    ui.cfPos = 'AVA';
    expect(html().match(/class="cons"/g)).toHaveLength(1);
    await toca({ consAbrir: '1' });
    expect(html()).not.toContain('Jogador');
  });

  it('sem conselhos não abre', () => {
    const h = htmlConselhos({ conselhos: { qualidade: 1, olheiros: 0, itens: [] } } as never, { consAberta: true } as UiAcademia);
    expect(h).toContain('Sem conselhos ainda');
    expect(h).toContain('disabled');
  });
});

describe('histórico de transferências: saldo, movimentos e uma linha por jogador', () => {
  const l = (tipo: string, valor: number, outro = 'Clube X') => ({ tipo, id: 'a', nome: 'Ana', pos: 'GR', idade: 20, ovr: 70, outro, cores: outro === 'Sem clube' ? null : ['#fff', '#000'], valor, data: '8 jul 2026', academia: false });
  const academia = { noPlantel: 0, noPlantelIds: [], vendidos: 0, receitas: 0, emprestados: 2 };
  const h = { academia, historico: [{ epoca: '2027–28', linhas: [l('venda', 50e6)] }, { epoca: '2026–27', linhas: [l('contratacao', 40.1e6), l('contratacao', 0, 'Sem clube'), l('emp_chegada', 0), l('emp_saida', 0)] }] } as never;

  it('todas as épocas e uma época', () => {
    UI_ESCRITORIO.epoca = '';
    const t = htmlHistTransf(h);
    expect(t).toContain('+9,9 M€');
    expect(t).toContain('−40,1 M€'); // saldo da época no cabeçalho do grupo
    expect(t.match(/class="ht-l"/g)).toHaveLength(5);
    for (const x of ['De Clube X', 'Para Clube X', 'Livre', 'Emprestado a nós', 'Cedido']) expect(t).toContain(x);
    UI_ESCRITORIO.epoca = '2026–27';
    const e = htmlHistTransf(h);
    expect(e.match(/class="ht-l"/g)).toHaveLength(4);
    expect(e).not.toContain('class="ht-ep"');
    UI_ESCRITORIO.epoca = '';
  });

  it('sem transferências: zeros e aviso, sem NaN', () => {
    const t = htmlHistTransf({ historico: [], academia } as never);
    expect(t).toContain('Sem transferências');
    expect(t).not.toMatch(/NaN|undefined/);
  });
});
