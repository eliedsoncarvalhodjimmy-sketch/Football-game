// Vista do ecrã de Finanças do Prompt 12 (Bloco 5): visão geral, receitas e despesas, transacções, projecções e dívidas,
// mais o painel da Direcção. Tudo já calculado (o ecrã só desenha); os totais saem do livro de transacções do clube.
import { olharDe, valoresStaff, type ValoresStaff } from './vistaFichaStaff.ts';
import { balanco, ehPremioClassificacao, inicioBalanco, type Balanco, type BalancoAnual } from '../economia/balanco.ts';
import type { World } from '../engine/world.ts';
import { RUBRICAS, RECEITAS, N_RUB, CAT_FINANCIAMENTO, type Transaccao } from '../club/store.ts';
import { DEF_CREDOR, CREDORES, RENEGOCIACAO as R, ECRA_FINANCAS as EF, CARTEIRA, type Credor } from '../config/dividas.ts';
import { totalAPagar, jurosEmFalta, type ContratoDivida } from '../economia/dividas.ts';
import { formasDeReduzir, podeRenegociar, type Proposta } from '../economia/renegociacao.ts';
import { aconselhar, estimarProbabilidade, MANDATO_PADRAO, type Mandato } from '../economia/director.ts';
import { aconselharLiquidacao, simularLiquidacao, penalizacaoLiquidacao } from '../economia/liquidacao.ts';
import { doacaoMaxima } from '../economia/carteira.ts';
import { projectar, saldoEFolego, directivaVendas, type Projeccao } from '../economia/projeccao.ts';
import { proximosPagamentos } from '../economia/previsao37.ts';
import { capacidadeRestante } from '../club/financas.ts';

export const NOME_CAT: Record<string, string> = {
  tv: 'Direitos de TV', bilhetes_epoca: 'Bilhetes de época', quotas: 'Quotas de sócios', bilheteira: 'Bilheteira (avulsos)', hospitalidade: 'Hospitalidade', comercial: 'Patrocínios e comercial', premios: 'Prémios', transferencias: 'Venda de jogadores', venda_futura: '% Venda de Jogador', outras: 'Outras receitas',
  salarios: 'Salários dos jogadores', staff: 'Treinador e equipa técnica', agentes: 'Agentes', manutencao: 'Manutenção', obras: 'Obras', juros: 'Juros', impostos: 'Imposto sobre o lucro (10 de Junho)', multas: 'Multas', indemnizacoes: 'Indemnizações', aquisicoes: 'Compra de jogadores',
  operacionais: 'Custos operacionais', encargos: 'Encargos sociais (Segurança Social)', calendario: 'Datas marcadas (TV, patrocínios, salários)', outros_salarios: 'Outros salários (administração, comercial, loja, museu)', viagens: 'Viagens', bonus: 'Bónus aos jogadores (vitórias e títulos)',
  emprestimos: 'Empréstimos recebidos', capital: 'Capital e doações', amortizacao: 'Amortização de dívida', ajustes: 'Ajustes',
};
const GARANTIA: Record<string, string> = { tv: 'Receitas de TV', bilheteira: 'Bilheteira', estadio: 'Estádio', aval_dono: 'Aval do dono' };
const data = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);
const mesDe = (d: number) => new Date(d * 864e5).toISOString().slice(0, 7);

export interface FormaUi { nome: string; proposta: Proposta; prestacao: number; juro: number; meses: number; entrada: number; final: number; total: number; viavel: boolean; nota: string; prob: [number, number] | null }
export interface ContratoUi {
  id: string; credor: Credor; nome: string; capital: number; juro: number; prestacao: number; meses: number; fim: string; final: number; total: number; jurosFalta: number;
  garantias: string[]; renegociacoes: number; atrasos: number; /** Meses seguidos em atraso (1 = aviso; 2+ = sanções). */ emAtraso: number; origem: string; modo: 'eu' | 'delegar'; bloqueio: string; pendente: string | null;
  /** Formas de reduzir por redução (5–40 %), já calculadas. */
  formas: Record<string, FormaUi[]>;
  liquidar: { penalizacao: number; jurosPoupados: number; conselho: string | null; compensa: boolean | null };
  /** O contrato tal como está (para o ecrã simular liquidações parciais com as mesmas fórmulas). */
  raw: ContratoDivida;
}
export interface VistaFinancasP12 {
  geral: {
    caixa: number; divida: number; resultado: number; receitaEpoca: number; despesaEpoca: number; folego: number | null; saldo90: number;
    alertas: { nivel: 'mau' | 'aviso' | 'info'; texto: string }[];
    director: { nome: string; val: ValoresStaff; modo: 'eu' | 'delegar'; recomendacao: string; reputacao: number; confianca: number } | null;
  };
  receitas: { cat: string; nome: string; valor: number }[];
  despesas: { cat: string; nome: string; valor: number }[];
  /** Prémios por competição (24/12/2026), das duas últimas épocas (livro de transacções). */
  premiosComp: { epoca: string; comp: string; valor: number }[];
  financiamento: { cat: string; nome: string; valor: number }[];
  meses: { mes: string; receitas: number; despesas: number }[];
  livro: { dia: string; mes: string; cat: string; nome: string; valor: number; texto: string; receita: boolean }[];
  /** Projecções por combinação de cenários (chave: bits vender|bilhetes|semEuropa|renegociar). */
  projeccoes: Record<string, Projeccao>;
  /** Prompt 37: os próximos 90 dias, com a caixa prevista depois de cada movimento. */
  proximos: { caixa: number; aReceber: number; aPagar: number; entra: number; sai: number; min: number; diaMin: string; linhas: { dia: string; mes: boolean; texto: string; valor: number; saldo: number }[] };
  /** Mês de hoje (0 = Janeiro), para dar nome aos meses da projecção. */
  mesHoje: number;
  dividas: {
    porCredor: { credor: Credor; nome: string; valor: number }[];
    contratos: ContratoUi[];
    proximo: { data: string; valor: number } | null;
    jurosFalta: number; mensal: number;
    finais: { nome: string; valor: number; data: string }[];
    pedidos: { id: number; nome: string; estado: string; texto: string; resposta: string; contra: { prestacao: number; juro: number; meses: number; entrada: number; final: number } | null; origem: string }[];
    aprovacoes: { id: number; motivo: string; texto: string }[];
    relatorios: { dia: string; titulo: string; texto: string }[];
    modo: 'eu' | 'delegar'; mandato: Mandato; temDirector: boolean;
    conselho: { resumo: string; recomendacoes: { texto: string; prob: [number, number]; riscos: string[]; grave: boolean }[]; liquidarPrimeiro: string[] } | null;
    carteira: { saldo: number; salario: number; salarioMax: number; doacaoMax: number; juroMax: number; mesesMax: number; mesesOmissao: number; movimentos: { dia: string; texto: string; valor: number }[] } | null;
  };
  /** Prompt 20, Bloco 7: decomposição da receita recorrente e comparação com a âncora real (se houver). */
  receita: {
    classe: string; alvo: number; prevista: number;
    partes: { cat: string; nome: string; epoca: number; anterior: number | null }[];
    ancora: { nome: string; metodo: string; aConfirmar: boolean; total: number; comercial: number | null; matchday: number | null; tv: number | null; ano: string; fonte: string; confianca: string } | null;
  };
  /** Balanço (24/12/2026): semana anterior (segunda a domingo) e total da época; histórico dos fechos a 10 de Junho. */
  balanco: Balanco | null;
  balancosEpoca: BalancoAnual[];
  direccao: { meta: string; directiva: { nivel: string; valor: number; texto: string }; capacidade: number; verbaPedida: boolean; verbaTexto: string; accionista: string | null };
}

export function vistaFinancasP12(w: World, c: number, dia: number, epoca: number, meta: string): VistaFinancasP12 {
  const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
  const conta = (k: number) => s.contas[c * N_RUB + k];
  // Livro da época (desde o início das contas): os totais por rubrica batem com as contas.
  const doLivro: Transaccao[] = s.livroClube === c ? s.livro.filter((t) => t.seq > s.inicioLivro) : [];
  // A parte da TV paga pela classificação final mostra-se nos prémios, como no balanço.
  const pos = doLivro.reduce((a, t) => a + (ehPremioClassificacao(t) ? t.valor : 0), 0);
  const receitas = RECEITAS.map((r) => ({ cat: r, nome: NOME_CAT[r], valor: Math.round(conta(RUBRICAS.indexOf(r)) + (r === 'premios' ? pos : r === 'tv' ? -pos : 0)) })).filter((x) => x.valor);
  const despesas = RUBRICAS.slice(RECEITAS.length).map((r) => ({ cat: r, nome: NOME_CAT[r], valor: Math.round(conta(RUBRICAS.indexOf(r))) })).filter((x) => x.valor);
  const financiamento = CAT_FINANCIAMENTO.map((r) => ({ cat: r as string, nome: NOME_CAT[r], valor: Math.round(doLivro.filter((t) => t.cat === r).reduce((a, t) => a + t.valor, 0)) })).filter((x) => x.valor);
  const receitaEpoca = receitas.reduce((a, x) => a + x.valor, 0), despesaEpoca = despesas.reduce((a, x) => a + x.valor, 0);
  const premiosComp = (() => {
    // Até Julho, os prémios são do fecho da época anterior.
    const ep = (d: number) => { const x = new Date(d * 864e5), a = x.getUTCFullYear() - (x.getUTCMonth() < 7 ? 1 : 0); return `${a}/${String((a + 1) % 100).padStart(2, '0')}`; };
    const m = new Map<string, { epoca: string; comp: string; valor: number }>();
    if (s.livroClube === c) for (const t of s.livro) if ((t.cat === 'premios' || ehPremioClassificacao(t)) && t.dia >= dia - 2 * 365) {
      const k = `${ep(t.dia)}|${t.texto || 'Outros prémios'}`, x = m.get(k) ?? { epoca: ep(t.dia), comp: t.texto || 'Outros prémios', valor: 0 };
      x.valor += t.valor; m.set(k, x);
    }
    return [...m.values()].map((x) => ({ ...x, valor: Math.round(x.valor) })).sort((a, b) => b.epoca.localeCompare(a.epoca) || b.valor - a.valor);
  })();
  const porMes = new Map<string, { receitas: number; despesas: number }>();
  for (const t of doLivro) {
    if (t.cat === 'calendario' || (CAT_FINANCIAMENTO as readonly string[]).includes(t.cat)) continue;
    const m = mesDe(t.dia), x = porMes.get(m) ?? { receitas: 0, despesas: 0 };
    // Um reembolso (sócios que saíram, bilhetes devolvidos) abate na receita, como nas contas por rubrica.
    if (t.valor >= 0 || (RECEITAS as readonly string[]).includes(t.cat)) x.receitas += t.valor; else x.despesas -= t.valor;
    porMes.set(m, x);
  }
  // Director e conselho.
  const dirM = e.staff.porClube[c]?.find((x) => x.cargo === 'diretor_financeiro');
  const conselho = aconselhar(e, c, dia);
  const modo = g.modo.get(c) ?? 'eu';
  const { saldo90, folego } = saldoEFolego(e, c, dia);
  // Contratos.
  const ctx = g.contexto(c, dia);
  const contratos: ContratoUi[] = e.dividas.de(c).map((k) => {
    const bloqueio = podeRenegociar(k, dia);
    const pend = g.pendente(c, k.id);
    const formas: Record<string, FormaUi[]> = {};
    if (!bloqueio && !pend) for (let r = R.reducao_min; r <= R.reducao_max + 1e-9; r += 0.05) {
      formas[String(Math.round(100 * r))] = formasDeReduzir(k, r, ctx, Math.max(0, s.caixaReal(c))).map((f) => ({
        nome: f.nome, proposta: f.proposta, prestacao: Math.round(f.termos.prestacao), juro: f.termos.juro, meses: f.termos.meses, entrada: Math.round(f.termos.entrada), final: Math.round(f.termos.final), total: Math.round(f.termos.total),
        viavel: f.viavel && !f.termos.impossivel, nota: f.nota || f.termos.impossivel, prob: f.termos.impossivel ? null : estimarProbabilidade(e, c, k, f.proposta, dia),
      }));
    }
    const sim = simularLiquidacao(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'caixa' });
    const cons = aconselharLiquidacao(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'caixa' });
    return {
      id: k.id, credor: k.credor, nome: DEF_CREDOR[k.credor].nome + (k.origem === 'carteira' ? ' (Presidente)' : ''), capital: Math.round(k.capital), juro: k.juro, prestacao: Math.round(k.prestacao), meses: k.meses,
      fim: data(dia + Math.round(k.meses * 30.4)), final: Math.round(k.final), total: Math.round(totalAPagar(k)), jurosFalta: Math.round(jurosEmFalta(k)),
      garantias: k.garantias.map((x) => GARANTIA[x] ?? x), renegociacoes: k.renegociacoes, atrasos: k.atrasos, emAtraso: k.emAtraso ?? 0, origem: k.origem, modo: g.modoContrato(c, k.id),
      bloqueio, pendente: pend ? `resposta até ${data(pend.respostaDia)}` : null, formas,
      liquidar: { penalizacao: Math.round(penalizacaoLiquidacao(k, k.capital)), jurosPoupados: Math.round(sim.jurosPoupados), conselho: cons?.texto ?? null, compensa: cons ? cons.compensa : null },
      raw: { ...k, garantias: [...k.garantias] },
    };
  });
  const porCredor = CREDORES.map((cr) => ({ credor: cr, nome: DEF_CREDOR[cr].nome, valor: Math.round(e.dividas.soma(c, (k) => k.credor === cr)) })).filter((x) => x.valor > 0);
  const mensal = Math.round(e.dividas.compromissoMensal(c));
  const finais = e.dividas.de(c).filter((k) => k.final > 0).map((k) => ({ nome: DEF_CREDOR[k.credor].nome, valor: Math.round(k.final), data: data(dia + Math.round(k.meses * 30.4)) }));
  // Alertas.
  const alertas: VistaFinancasP12['geral']['alertas'] = [];
  const saude = e.calcularSaude(c);
  if (s.emFaltaCaixa(c)) alertas.push({ nivel: 'mau', texto: 'Contas do clube abaixo do descoberto tolerado: se continuar assim no fim do mês, as prestações por pagar ficam em atraso e os credores avisam (no mês seguinte aplicam sanções).' });
  else if (s.caixa[c] < 0) alertas.push({ nivel: 'aviso', texto: `Contas do clube no negativo, dentro do descoberto tolerado (até ${(s.descoberto(c) / 1e6).toFixed(1).replace('.', ',')} M€): as prestações pagam-se e o negativo paga juros.` });
  else if (saude === 2) alertas.push({ nivel: 'mau', texto: 'Crise financeira: os credores aceitam pior as renegociações.' });
  else if (saude === 1) alertas.push({ nivel: 'aviso', texto: 'Finanças apertadas: pouca caixa ou dívida alta face à receita.' });
  if (folego !== null && folego < 6) alertas.push({ nivel: folego < 3 ? 'mau' : 'aviso', texto: `Fôlego de caixa de ${folego.toFixed(1).replace('.', ',')} meses ao ritmo actual.` });
  for (const k of e.dividas.de(c)) {
    const n = k.emAtraso ?? 0;
    if (n === 1) alertas.push({ nivel: 'mau', texto: `${DEF_CREDOR[k.credor].nome}: prestação em atraso (aviso). Se não regularizar até ao fim do mês: ${DEF_CREDOR[k.credor].falha}.` });
    else if (n >= 2) alertas.push({ nivel: 'mau', texto: `${DEF_CREDOR[k.credor].nome}: ${n} meses em atraso — em vigor: ${DEF_CREDOR[k.credor].falha}. Acaba quando a caixa voltar a positiva.` });
    if (k.atrasos > 0 && k.renegociacoes > 0) alertas.push({ nivel: 'mau', texto: `${DEF_CREDOR[k.credor].nome}: ${k.atrasos} prestação(ões) em atraso num acordo renegociado (3 fazem-no caducar).` });
    if (k.final > 0 && k.meses <= EF.alerta_final_meses) alertas.push({ nivel: 'aviso', texto: `${DEF_CREDOR[k.credor].nome}: pagamento final de ${(k.final / 1e6).toFixed(2).replace('.', ',')} M€ dentro de ${k.meses} meses.` });
  }
  for (const a of g.aprovacoes.filter((x) => x.clube === c)) alertas.push({ nivel: 'info', texto: `O Director Financeiro pede a tua aprovação: ${a.motivo}.` });
  for (const p of g.pedidos.filter((x) => x.clube === c && x.estado === 'contraproposta')) alertas.push({ nivel: 'info', texto: `${DEF_CREDOR[g.contrato(c, p.contrato)?.credor ?? 'banco'].nome} fez uma contraproposta: responde no separador Dívidas.` });
  const dv = directivaVendas(e, c, dia);
  if (dv.nivel !== 'livre') alertas.push({ nivel: dv.nivel === 'obrigatoria' ? 'mau' : 'aviso', texto: dv.texto });
  // Projecções: as 16 combinações de cenários.
  const projeccoes: Record<string, Projeccao> = {};
  for (let b = 0; b < 16; b++) projeccoes[String(b)] = projectar(e, c, dia, { vender: !!(b & 1), bilhetes: !!(b & 2), semEuropa: !!(b & 4), renegociar: !!(b & 8) });
  const wc = e.carteira && e.carteira.clube === c ? e.carteira : null;
  const d = e.donos[c];
  const px = proximosPagamentos(e, c, dia);
  return {
    proximos: { caixa: Math.round(px.caixa), aReceber: Math.round(px.aReceber), aPagar: Math.round(px.aPagar), entra: Math.round(px.entra), sai: Math.round(px.sai), min: Math.round(px.min), diaMin: data(px.diaMin),
      linhas: px.linhas.map((x) => ({ dia: data(x.dia), mes: !!x.mes, texto: x.texto, valor: Math.round(x.valor), saldo: Math.round(x.saldo) })) },
    mesHoje: new Date(dia * 864e5).getUTCMonth(),
    geral: {
      caixa: Math.round(s.caixaReal(c)), divida: Math.round(s.divida(c)), resultado: receitaEpoca - despesaEpoca, receitaEpoca, despesaEpoca, folego: folego === null ? null : Math.round(folego * 10) / 10, saldo90: Math.round(saldo90), alertas,
      director: dirM ? { nome: dirM.nome, val: valoresStaff(w, olharDe(w, c), dirM.id, c), modo, recomendacao: conselho.resumo, reputacao: Math.round(g.reputacaoDirector.get(dirM.id) ?? 50), confianca: Math.round(g.confiancaDirector.get(c) ?? 50) } : null,
    },
    receitas, despesas, premiosComp, financiamento,
    balanco: s.livroClube === c ? (() => { const seg = dia - ((new Date(dia * 864e5).getUTCDay() + 6) % 7); return balanco(s.livro, inicioBalanco(s), seg - 7, seg); })() : null,
    balancosEpoca: s.livroClube === c ? [...s.balancosEpoca].reverse() : [],
    meses: [...porMes].sort(([a], [b]) => a.localeCompare(b)).map(([mes, x]) => ({ mes, receitas: Math.round(x.receitas), despesas: Math.round(x.despesas) })),
    // Prompt 37: o que só se paga numa data marcada aparece nesse dia; o que se vai acumulando à semana fica de fora (está no balanço).
    livro: doLivro.filter((t) => !t.d).reverse().map((t) => ({ dia: data(t.dia), mes: mesDe(t.dia), cat: t.cat, nome: NOME_CAT[t.cat] ?? t.cat, valor: Math.round(t.valor * 100) / 100, texto: t.texto, receita: t.valor >= 0 })),
    projeccoes,
    dividas: {
      porCredor, contratos,
      proximo: e.dividas.de(c).length ? { data: data(dia + 30 - (dia % 30)), valor: mensal } : null,
      jurosFalta: Math.round(e.dividas.de(c).reduce((a, k) => a + jurosEmFalta(k), 0)), mensal, finais,
      pedidos: g.pedidos.filter((p) => p.clube === c).slice(-8).reverse().map((p) => {
        const k = g.contrato(c, p.contrato), cp = p.resposta?.tipo === 'contraproposta' ? p.resposta : null;
        return {
          id: p.id, nome: k ? DEF_CREDOR[k.credor].nome : p.contrato, estado: p.estado, origem: p.origem,
          texto: `−${Math.round(100 * p.proposta.reducao)}%, ${p.proposta.meses} meses${p.proposta.entrada ? `, entrada ${(p.proposta.entrada / 1e6).toFixed(2).replace('.', ',')} M€` : ''} · enviado ${data(p.enviado)}`,
          resposta: p.estado === 'pendente' ? `resposta até ${data(p.respostaDia)}` : p.resposta?.tipo === 'recusa' ? `recusada: ${p.resposta.motivo}` : p.estado === 'aceite' ? 'aceite' : p.estado === 'contraproposta' ? 'contraproposta' : p.estado,
          contra: cp && p.estado === 'contraproposta' ? { prestacao: Math.round(cp.termos.prestacao), juro: cp.termos.juro, meses: cp.termos.meses, entrada: Math.round(cp.termos.entrada), final: Math.round(cp.termos.final) } : null,
        };
      }),
      aprovacoes: g.aprovacoes.filter((a) => a.clube === c).map((a) => ({ id: a.id, motivo: a.motivo, texto: a.liquidacao ? `Liquidar ${(a.liquidacao.valor / 1e6).toFixed(2).replace('.', ',')} M€ (${a.liquidacao.fonte === 'emprestimo' ? 'empréstimo teu ao clube' : a.liquidacao.fonte})` : a.termos ? `Prestação ${(a.termos.prestacao / 1e6).toFixed(2).replace('.', ',')} M€, ${a.termos.meses} meses a ${(100 * a.termos.juro).toFixed(2).replace('.', ',')}%` : '' })),
      relatorios: g.relatorios.filter((r) => r.clube === c).slice(-10).reverse().map((r) => ({ dia: data(r.dia), titulo: r.titulo, texto: r.texto })),
      modo, mandato: g.mandatos.get(c) ?? MANDATO_PADRAO, temDirector: !!dirM,
      conselho: dirM ? { resumo: conselho.resumo, recomendacoes: conselho.recomendacoes.map((r) => ({ texto: r.texto, prob: [Math.round(r.probabilidade[0]), Math.round(r.probabilidade[1])] as [number, number], riscos: r.riscos, grave: r.grave })), liquidarPrimeiro: conselho.liquidarPrimeiro.map((x) => x.motivo) } : null,
      carteira: wc ? { saldo: Math.round(wc.saldo), salario: wc.salarioAnual, salarioMax: Math.round(CARTEIRA.salario_max * s.receitaPrevista[c]), doacaoMax: Math.round(Math.min(wc.saldo, doacaoMaxima(e, c))), juroMax: CARTEIRA.juro_max, mesesMax: CARTEIRA.meses_max, mesesOmissao: CARTEIRA.meses_omissao, movimentos: wc.movimentos.slice(-8).reverse().map((m) => ({ dia: data(m.dia), texto: m.texto, valor: Math.round(m.valor) })) } : null,
    },
    receita: receitaClube(w, c),
    direccao: { meta, directiva: dv, capacidade: Math.round(capacidadeRestante(e, c)), verbaPedida: e.verbaPedida.get(c) === epoca, verbaTexto: e.verbaTexto.get(c) ?? '', accionista: d ? d.nome : null },
  };
}

/** Receita recorrente por parte (comercial, matchday, TV, prémios, outras) na época actual e na anterior, mais a âncora. */
function receitaClube(w: World, c: number): VistaFinancasP12['receita'] {
  const e = w.economia!, s = e.clubes;
  const ult = (s.balancos[c] ?? []).at(-1);
  const partes = (['comercial', 'bilhetes_epoca', 'quotas', 'bilheteira', 'hospitalidade', 'tv', 'premios', 'outras'] as const).map((r) => ({
    cat: r, nome: NOME_CAT[r],
    epoca: Math.round(s.contas[c * N_RUB + RUBRICAS.indexOf(r)]), anterior: ult ? Math.round(ult.receitas[r] ?? 0) : null,
  }));
  const lg = e.ligacoes.find((x) => x.clube === c), a = e.ancoraDe.get(c);
  return {
    classe: e.classe[c] ?? '—', alvo: Math.round(e.alvoReceita.get(c) ?? 0), prevista: Math.round(s.receitaPrevista[c]), partes,
    ancora: a ? {
      nome: a.nomes[0] ?? a.clube_id, metodo: lg?.metodo ?? 'nome', aConfirmar: !!lg?.aConfirmar, total: a.receita_recorrente_eur,
      comercial: a.comercial_eur ?? null, matchday: a.matchday_eur ?? null, tv: a.tv_eur ?? null, ano: a.ano_fiscal, fonte: a.fonte, confianca: a.confianca,
    } : null,
  };
}
