import { fontePacotes } from '../src/data/fonteNode.ts';
// Prompt 6, Bloco D: o clube do utilizador usa o mesmo motor e os mesmos direitos. A recompra chega como evento
// (uma frase e uma decisão) e decide-se com um comando; a venda futura entra nas opções de oferta (0–25%); o que
// acontece sem decisão (venda futura recebida, recompra exercida) aparece como aviso.
import { describe, expect, it } from 'vitest';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { DECISAO } from '../src/config/decisaoJogador.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { NEG_CLUBE } from '../src/config/negociacaoUtilizador.ts';
import { vistaMercado } from '../src/jogo/vistasA3.ts';
import { htmlMercado } from '../src/ui/ecrasA3.ts';
import { UI_OFERTA } from '../src/ui/ofertas.ts';
import type { Negocio } from '../src/mercado/mercado.ts';
import { ateJulho } from './helpers.ts';

const fonte = () => fontePacotes();

describe('mercado do utilizador (Prompt 6, Bloco D)', () => {
  it('recompra por notificação: evento com a decisão; exercer traz o jogador ao preço fixo; venda futura recebida é uma mensagem do director financeiro', async () => {
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    ateJulho(a); // Julho: janela aberta
    const w = a.w!, st = w.jogadores!, m = w.mercado!, u = m.util!, c = a.clube;
    const dia = a.sim!.segunda;
    expect(NEG_CLUBE.venda_futura_opcoes).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(NEG_CLUBE.parcelas.map((x) => x.id)).toEqual(['vista', 'parcelado', 'metade', 'semestral', 'longo']);
    // O utilizador tem a recompra (barata) de um jogador de outro clube português; um clube inglês faz uma oferta aceite.
    const vend = w.ligas[w.liga[c]].clubes.find((x) => x !== c)!, comp = w.ligaPorId('ENG1').clubes[3];
    const j = m.plantel(vend).filter((x) => !m.podeInscrever(x, c)).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[3];
    w.economia!.clubes.caixa[c] = Math.max(w.economia!.clubes.caixa[c], 5e8);
    const d = m.direitos.criar(j, 'recompra', c, 2e6, dia, 2e6, 2)!;
    // E uma venda futura de 25% sobre outro jogador, que o dono vende a seguir.
    const k = m.plantel(vend).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[6];
    m.direitos.criar(k, 'venda_futura', c, 0.25, dia, 1e6, 5);
    const n: Negocio = { id: 8e6, tipo: 'transferencia', jogador: j, vendedor: vend, comprador: comp, estado: 'oferta', oferta: 3e7, pedido: 0, maximo: 3e7, salario: 0, estatuto: 'rotacao', dia, inicio: dia, rondas: [], contra: 1 };
    m.negocios.push(n);
    m.ronda(n, Rng.de(3, 'teste-d', n.id));
    expect(n.estado).toBe('recompra');
    const ev = vistaMercado(w, c, dia).eventos.find((e) => e.tipo === 'recompra');
    expect(ev).toBeTruthy();
    expect(ev!.decisoes).toEqual(['exercer', 'recusar']);
    expect(ev!.texto).toContain(st.nomes[j]);
    a.comando({ tipo: 'recompra', negocio: ev!.ref!, exercer: true });
    m.ronda(n, Rng.de(3, 'teste-d', n.id, 2));
    expect(n.estado).toBe('falhou');
    const r = m.negocios.find((x) => x.deRecompra && x.jogador === j)!;
    expect(r.comprador).toBe(c);
    expect(r.oferta).toBe(d.preco);
    m.concluir(r, Rng.de(3, 'teste-d', r.id));
    expect(st.clube[j]).toBe(c);
    // Venda do outro jogador: o utilizador recebe 25% e vê o aviso.
    const vk: Negocio = { id: 8e6 + 1, tipo: 'transferencia', jogador: k, vendedor: vend, comprador: comp, estado: 'registo', oferta: 1e7, pedido: 1e7, maximo: 1e7, salario: st.salario[k], estatuto: 'rotacao', dia, inicio: dia, rondas: [] };
    m.concluir(vk, Rng.de(3, 'teste-d', vk.id));
    // 01/01/2027: o aviso é uma mensagem do director financeiro, e o dinheiro entra em rubrica própria.
    const msg = w.gabinete!.mensagens.filter((x) => x.autor === 'financeiro' && x.dia === dia && [x.titulo, ...x.linhas].join(' ').includes(st.nomes[k]));
    expect(msg.length).toBe(1);
    expect([msg[0].titulo, ...msg[0].linhas].join(' ')).toContain('25%');
    const avisos = u.eventos(dia).filter((e) => e.tipo === 'aviso');
    expect(avisos.every((e) => e.decisoes.length === 0)).toBe(true);
  }, 180000);

  it('oferta com 25% de venda futura e pagamento parcelado: o direito fica com o vendedor; pagam-se 3 parcelas anuais', async () => {
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    ateJulho(a);
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube;
    w.economia!.clubes.caixa[c] = Math.max(w.economia!.clubes.caixa[c], 5e8);
    const outro = w.ligas[w.liga[c]].clubes.find((x) => x !== c)!;
    // O 7.º melhor ou o seguinte que aceite mudar (19/12/2026: o clube recusa se o jogador não quiser vir).
    const alvo = m.plantel(outro).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(6).find((x) => m.interesseJogador(x, c, a.hoje, 'transferencia').total >= DECISAO.limiar)!;
    a.comando({ tipo: 'negociar', jogador: st.ids[alvo], negocio: 'transferencia' });
    const n = m.util!.negs[0];
    a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.1), vendaFutura: 25, parcelas: 'parcelado', troca: null });
    expect(n.fase).toBe('jogador');
    const boa = { papel: n.pede!.papel, anos: 3, salario: n.pede!.salario, premio: n.pede!.premio, agente: n.pede!.agente, clausula: n.sugereClausula || 0, bonus: null };
    a.comando({ tipo: 'propostaJogador', id: n.id, proposta: boa });
    for (let k = 0; k < 3 && n.fase !== 'concluida'; k++) a.avancar();
    expect(n.fase).toBe('concluida');
    expect(m.direitos.de(alvo).find((d) => d.tipo === 'venda_futura' && d.clube === outro)?.pct).toBeCloseTo(0.25);
    const parc = m.parcelas.filter((p) => p.pagador === c && p.recebedor === outro);
    expect(parc.length).toBe(NEG_CLUBE.parcelas[1].n);
    expect(parc[1].dia - parc[0].dia).toBe(NEG_CLUBE.parcelas[1].dias);
    expect(() => a.comando({ tipo: 'propostaClube', id: n.id, valor: 1, vendaFutura: 30, parcelas: 'vista', troca: null })).toThrow();
  }, 180000);

  it('vender um jogador de quem outro clube tem %: aparece na oferta, no aceite e antes; em parcelas, só se paga à medida que se recebe', async () => {
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    ateJulho(a);
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube, dia = a.hoje, e = w.economia!.clubes;
    const titular = w.ligas[w.liga[c]].clubes.find((x) => x !== c)!, comp = w.ligaPorId('ENG1').clubes[3];
    const j = m.plantel(c).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[8];
    m.direitos.criar(j, 'venda_futura', titular, 0.2, dia, 1e6, 0);
    const nT = w.clubes[titular].nome, ui = { tab: 'vender', pesquisa: '', pos: '', idade: '', liga: '', conh: '' };
    // Antes de haver ofertas: na lista dos meus jogadores.
    expect(vistaMercado(w, c, dia).meus.find((x) => x.id === st.ids[j])!.partilha).toEqual({ clubes: [{ nome: nT, pct: 0.2 }], total: 0.2 });
    // A oferta: quem recebe, quanto, e com quanto ficamos.
    const n: Negocio = { id: 8e6, tipo: 'transferencia', jogador: j, vendedor: c, comprador: comp, estado: 'oferta', oferta: 30e6, pedido: 0, maximo: 30e6, salario: st.salario[j], estatuto: 'rotacao', dia, inicio: dia, rondas: [], aguardaUtilizador: true };
    m.negocios.push(n);
    const v = vistaMercado(w, c, dia);
    expect(v.recebidas.find((x) => x.negocio === n.id)!.partilha!.total).toBeCloseTo(0.2);
    expect(v.eventos.find((x) => x.ref === n.id)!.texto).toContain(`20% é do ${nT}: ficas com €${(24e6).toLocaleString('pt-PT')}`);
    // Cartão aberto: as contas e os botões; a contra-proposta só aparece quando se pede.
    UI_OFERTA.aberta = n.id;
    const html = htmlMercado(v, { ...ui, tab: 'ofertas' });
    for (const x of ['20% de futura venda', '−6,0 M€', 'ficas com 24,0 M€', 'só lhes pagamos quando recebemos', `data-resp="${n.id}:aceitar"`, `data-resp="${n.id}:recusar"`]) expect(html).toContain(x);
    expect(html).not.toContain('data-contra-val');
    UI_OFERTA.contra = true;
    for (const x of ['data-contra-val', 'data-contra-fica', `data-resp="${n.id}:contra"`]) expect(htmlMercado(v, { ...ui, tab: 'ofertas' })).toContain(x);
    UI_OFERTA.contra = false; UI_OFERTA.aberta = -1;
    expect(htmlMercado(v, { ...ui, tab: 'ofertas' })).not.toContain('data-resp');
    UI_OFERTA.aberta = null;
    // Se o comprador for o titular, não se paga a si próprio.
    expect(m.direitos.previsao(j, c, titular)).toEqual([]);
    // Só para ver não gasta o direito, e a previsão é o que a liquidação paga.
    const prev = m.direitos.previsao(j, c, comp).map((x) => x.fraccao);
    // Venda em parcelas: à vista e em cada parcela, 80% para nós e 20% para eles, nos mesmos dias.
    const nosso0 = e.conta(c, 'transferencias'), deles0 = e.conta(titular, 'venda_futura');
    n.util = { parcelas: 'parcelado', vendaFutura: 0, troca: null, premio: 0, agente: 0, anos: 3, clausula: 0, bonus: null }; n.estado = 'registo';
    m.concluir(n, Rng.de(3, 'teste-d', n.id));
    const P = m.parcelas.filter((p) => p.pagador === comp), meus = P.filter((p) => p.recebedor === c), deles = P.filter((p) => p.recebedor === titular && p.vf);
    const nosso = e.conta(c, 'transferencias') - nosso0, dele = e.conta(titular, 'venda_futura') - deles0;
    expect(dele).toBeGreaterThan(0);
    expect(dele).toBeLessThan(6e6); // ainda não recebeu tudo
    expect(dele / (nosso + dele)).toBeCloseTo(prev[0], 6);
    expect(meus.length).toBe(3);
    expect(deles.map((p) => p.dia)).toEqual(meus.map((p) => p.dia));
    deles.forEach((p, k) => expect(p.valor / (p.valor + meus[k].valor)).toBeCloseTo(0.2, 6));
    expect(nosso + meus.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(24e6, -1);
    // O director financeiro explica a repartição, com as parcelas.
    const msg = w.gabinete!.mensagens.find((x) => x.autor === 'financeiro' && x.titulo.includes(st.nomes[j]))!;
    expect(msg.linhas.join(' ')).toContain(`20% da venda é do ${nT}`);
    expect(msg.linhas.join(' ')).toMatch(/Faltam 3 parcelas/);
  }, 180000);

  it('contra-proposta com % de futura venda: o comprador aceita, propõe menos ou desiste; a cláusula nasce na venda e paga-se na seguinte', async () => {
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    ateJulho(a);
    const w = a.w!, st = w.jogadores!, m = w.mercado!, u = m.util!, c = a.clube, dia = a.hoje, rng = () => Rng.de(5, 'vf');
    const comp = w.ligaPorId('ENG1').clubes[3], outro = w.ligaPorId('ENG1').clubes[4], pl = m.plantel(c).sort((x, y) => st.ovrNat(y) - st.ovrNat(x));
    let id = 8e6;
    const oferta = (j: number, x: Partial<Negocio> = {}) => { const n: Negocio = { id: ++id, tipo: 'transferencia', jogador: j, vendedor: c, comprador: comp, estado: 'oferta', oferta: 20e6, pedido: 0, maximo: 30e6, salario: st.salario[j], estatuto: 'rotacao', dia, inicio: dia, rondas: [], aguardaUtilizador: true, interesseVisto: true, ...x }; m.negocios.push(n); return n; };
    const resp = (n: Negocio, resposta: object) => a.comando({ tipo: 'responderOferta', negocio: n.id, resposta: resposta as never });
    const j = pl[8], lim = u.maxVendaFutura(j, comp, dia), pct = (n: Negocio) => Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0));
    expect(lim).toBeGreaterThanOrEqual(10); expect(lim % 5).toBe(0);
    // Cabe no que o comprador pode pagar: aceita os dois termos e o negócio segue.
    const n = oferta(j);
    expect(() => resp(n, { contra: 21e6, vendaFutura: 7 })).toThrow(/inválida/);
    expect(() => resp(n, { contra: 20e6 })).toThrow(/mais dinheiro/);
    resp(n, { contra: 20e6, vendaFutura: 10 }); // o mesmo dinheiro, mais a percentagem
    m.ronda(n, rng());
    expect([n.oferta, pct(n), n.estado]).toEqual([20e6, 10, 'oferta']);
    const v = vistaMercado(w, c, dia).recebidas.find((x) => x.negocio === n.id)!;
    expect(v.vendaFutura).toBe(10);
    expect(u.eventos(dia).some((e) => e.ref === n.id)).toBe(false); // não volta a perguntar
    m.ronda(n, rng());
    expect(n.estado).toBe('termos');
    // Fecha: a cláusula é nossa, e a venda seguinte desse clube paga-a.
    n.estado = 'registo'; m.concluir(n, rng());
    expect(m.direitos.de(j).map((d) => [d.tipo, d.clube, d.pct, d.devedor])).toEqual([['venda_futura', c, 0.1, comp]]);
    expect(u.avisos.at(-1)!.texto).toContain('Ficamos com 10% da próxima venda');
    const antes = w.economia!.clubes.conta(c, 'venda_futura'), rev: Negocio = { ...n, id: ++id, vendedor: comp, comprador: outro, estado: 'registo', oferta: 40e6, direitosPlano: undefined, rondas: [], util: { parcelas: 'vista', vendaFutura: 0, troca: null, premio: 0, agente: 0, anos: 3, clausula: 0, bonus: null } };
    m.concluir(rev, rng());
    expect(w.economia!.clubes.conta(c, 'venda_futura') - antes).toBeCloseTo(4e6, 0);
    // Quem já recebeu por ele não volta a poder pedi-la.
    expect(u.maxVendaFutura(j, comp, dia)).toBe(0);

    // No máximo do comprador: cede a percentagem, mas paga menos; volta a perguntar. Sem a percentagem, volta ao preço inteiro.
    const j2 = pl[9], n2 = oferta(j2, { oferta: 30e6 });
    resp(n2, { contra: 30e6, vendaFutura: 10 }); m.ronda(n2, rng());
    expect([n2.oferta, pct(n2)]).toEqual([28.8e6, 10]);
    m.ronda(n2, rng()); expect(n2.aguardaUtilizador).toBe(true);
    resp(n2, { contra: 30e6 }); m.ronda(n2, rng()); expect([n2.oferta, pct(n2)]).toEqual([30e6, 0]);
    m.ronda(n2, rng()); expect(n2.estado).toBe('termos');
    // Percentagem acima do que ele aceita: fica pelo máximo dele; insistir sem ceder nada faz cair o negócio.
    const j3 = pl[10], n3 = oferta(j3), l3 = u.maxVendaFutura(j3, comp, dia);
    resp(n3, { contra: 22e6, vendaFutura: 50 }); m.ronda(n3, rng());
    expect([n3.oferta, pct(n3)]).toEqual([22e6, l3]);
    m.ronda(n3, rng()); expect(n3.aguardaUtilizador).toBe(true);
    resp(n3, { contra: 22e6, vendaFutura: 50 }); m.ronda(n3, rng()); expect(n3.estado).toBe('falhou');

    // Leilão: o outro interessado entra nas condições acordadas, e o preço não passa do que pode pagar com elas.
    const jL = pl[13], nA = oferta(jL, { direitosPlano: { vendaFutura: 0.1, recompra: 0, anosRecompra: 0 } }), nB = oferta(jL, { comprador: outro, maximo: 40e6 });
    resp(nA, 'aceitar' as never); m.ronda(nA, rng());
    expect([nA.estado, nB.estado, pct(nB)]).toEqual(['falhou', 'termos', 10]);
    expect(nB.oferta).toBeGreaterThan(20e6); expect(nB.oferta).toBeLessThanOrEqual(38.4e6);

    // Empréstimo com opção: a percentagem fica no acordo e só vale se comprarem.
    const j4 = pl[11]; st.fimContrato[j4] = dia + 3 * 365;
    const n4 = oferta(j4, { tipo: 'emprestimo', oferta: 0, emprestimo: { salario: 1, opcao: 0, obrigacao: false, meses: 12 } });
    resp(n4, { emprestimo: { salario: 1, meses: 12, opcao: 1e5, vendaFutura: 10 } }); m.ronda(n4, rng());
    expect(n4.estado).toBe('termos');
    m.concluir(n4, rng());
    const em = m.contratos.emprestimo.get(j4)!; expect(em.vendaFutura).toBe(10); expect(m.direitos.de(j4)).toEqual([]);
    m.comprarEmprestado(j4, comp, em, dia, 'exerce a opção', rng());
    expect(m.direitos.de(j4).map((d) => [d.clube, d.pct])).toEqual([[c, 0.1]]);

    // Ecrã: a escolha da percentagem na contra-proposta e a que a oferta já traz.
    const n5 = oferta(pl[12], { direitosPlano: { vendaFutura: 0.15, recompra: 0, anosRecompra: 0 } });
    UI_OFERTA.aberta = n5.id; UI_OFERTA.contra = true;
    const html = htmlMercado(vistaMercado(w, c, dia), { tab: 'ofertas', pesquisa: '', pos: '', idade: '', liga: '', conh: '' });
    UI_OFERTA.aberta = null; UI_OFERTA.contra = false;
    for (const x of [`data-contra-vf="${n5.id}"`, '<option value="15" selected>15%', '+ 15% de futura venda']) expect(html).toContain(x);
  }, 180000);
});
