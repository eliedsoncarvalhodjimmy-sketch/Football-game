// Eventos dos ecrãs da A4 (Staff, Finanças e Conselho, Infraestruturas, Competições, Escritório).
import { maisEncargos } from './encargosUi.ts';
import { UI_OBRAS, alternarObra, itensPlano, resumoPlano } from './planoObras.ts';
import { mostrarExplicacao } from './ecraStaff.ts';
import { abrirLicao, UI_CURSO } from './ecraCurso.ts';
import { UI_DIVISAO, actualizarDivisao, fixarLado, lerValorOrc, mexerLado, type LadoOrc } from './divisaoOrcamento.ts';
import type { Comando, Vista } from '../jogo/sessao.ts';
import { UI_ESCRITORIO, type UiStaff, type UiComp } from './ecrasA4.ts';
import type { UiProcura } from './ecraStaff.ts';
import type { UiFin, TabFin } from './ecraFinancas.ts';
import { MANDATO_PADRAO, type Mandato } from '../economia/director.ts';
import { BILHETE_UTILIZADOR } from '../config/negociacaoUtilizador.ts';
import { motionDivida } from './motion/index.ts';

interface EstadoA4 { vista: Vista | null; staff: UiStaff; procura: UiProcura; comp: UiComp; orcRasc: number | null; fin: UiFin }
interface Contexto {
  UI: EstadoA4;
  comando: (c: Comando) => Promise<boolean>;
  carregarVista: () => Promise<void>;
  desenharVista: (alvo: HTMLElement) => void;
  /** Clube do utilizador (nome e cores), para a cor de destaque dos motion graphics. */
  meuClube: () => { nome: string; cores: [string, string] } | null;
  /** Abre um ecrã (perfil do staff, voltar ao Staff). */
  irPara: (ecra: string, membro?: string) => void;
  /** Prompt 27: rever a cerimónia dos prémios de um ano (Histórico → Prémios). */
  verCerimonia: (ano: number) => Promise<unknown>;
}
let X: Contexto;
export function ligarA4(c: Contexto) { X = c; }

export const SELECTOR_A4 = ['staff-tab', 'st-perfil', 'ob-sel', 'ob-lug', 'ob-ok', 'ob-canc', 'ir-impacto', 'procurar-area', 'foco-treino', 'explica', 'titular-staff', 'abrir-procura', 'tab-procura', 'fproc-limpar', 'membro-staff', 'ir-staff', 'promover-staff', 'treino-pos', 'renov-abrir', 'renov-enviar', 'renov-desistir', 'renov-fechar', 'trocar-treinador', 'motivo', 'contratar-tr', 'despedir-staff', 'contratar-staff', 'contratar-fora', 'contratar-dd', 'despedir-dd', 'dd-renovar', 'dd-colocar', 'dd-auto', 'equipa-sim', 'equipa-nao', 'pedir-equipa', 'bil', 'orc-aplicar', 'orc-cancelar', 'orc-mexe', 'orc-passo', 'obra', 'obra-bloco', 'proj-est', 'fechar-sect', 'tabc', 'rank-amb', 'rank-per', 'esc-epoca', 'esc-tab', 'fil-escolher', 'fil-impor', 'esc-balanco', 'curso-tab', 'curso-tema', 'curso-licao', 'curso-voltar', 'fasec', 'vtab', 'jornada', 'calcomp', 'proj-det', 'premio', 'ver-cerimonia', 'fin-tab', 'fin-ancora', 'fin-cen', 'fin-reneg', 'fin-liq', 'fin-fechar', 'fin-red', 'fin-enviar', 'fin-lmodo', 'fin-lfonte', 'fin-liquidar', 'fin-modo', 'fin-mobj', 'fin-delegar', 'fin-aprovar', 'fin-recusar', 'fin-contra', 'fin-cart', 'fin-prazo', 'fin-verba']
  .map((k) => `[data-${k}]`).join(',');

const fE = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;

export async function eventoA4(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI;
  if (d.membroStaff) { U.staff.renovar = null; X.irPara('membroStaff', d.membroStaff); return true; }
  if (d.explica) { mostrarExplicacao(el); return true; }
  if (d.irImpacto) { X.irPara('impactoStaff'); return true; }
  if (d.procurarArea) { const [grupo, ordem] = d.procurarArea.split(':'); U.procura.tab = 'procura'; U.procura.f = { grupo, ordem }; X.irPara('procuraStaff'); return true; }
  if (d.focoTreino) {
    const fase = d.focoTreino === '1' ? (document.getElementById('foco-treino') as HTMLSelectElement | null)?.value ?? null : null;
    if (await X.comando({ tipo: 'focoTreino', fase })) void X.carregarVista();
    return true;
  }
  if (d.abrirProcura) { U.procura.tab = d.abrirProcura as UiProcura['tab']; X.irPara('procuraStaff'); return true; }
  if (d.tabProcura) { U.procura.tab = d.tabProcura as UiProcura['tab']; X.desenharVista(alvo); return true; }
  if (d.fprocLimpar) { U.procura.f = {}; void X.carregarVista(); return true; }
  if (d.titularStaff) {
    if (confirm(`${d.nome} passa a titular do cargo? Se o lugar estiver cheio, quem lá está vai para o quadro alargado.`) && (await X.comando({ tipo: 'titularStaff', membro: d.titularStaff }))) X.irPara('staff');
    return true;
  }
  if (d.irStaff) { U.staff.renovar = null; if (d.staffTab) { U.staff.tab = d.staffTab as UiStaff['tab']; U.staff.cargo = d.cargo ?? ''; } X.irPara('staff'); return true; }
  if (d.promoverStaff) {
    const [membro, para] = d.promoverStaff.split(':') as [string, 'principal' | 'assistente'];
    const txt = para === 'principal'
      ? `Promover ${d.nome} a treinador principal? ${d.principal} sai por mútuo acordo (indemnização de parte do que falta do contrato, até ${fE(Number(d.ind))}); o lugar de ${d.nome} fica vago.`
      : `Promover ${d.nome} a treinador adjunto? Se já houver adjunto, ele passa para o lugar de ${d.nome}.`;
    if (confirm(txt) && (await X.comando({ tipo: 'promoverStaff', membro, para }))) { if (U.vista?.ecra === 'membroStaff' && para === 'principal') X.irPara('staff'); else void X.carregarVista(); }
    return true;
  }
  if (d.treinoPos !== undefined) {
    const [jog, pos] = d.treinoPos.split(':');
    if (pos ? confirm(`Pôr o jogador a treinar para ${d.nome} (${d.semanas} semanas)? Os atributos ajustam-se à posição nova: o OVR pode subir ou descer.`) : confirm('Cancelar o treino de posição? O que já ganhou de familiaridade fica.'))
      if (await X.comando({ tipo: 'treinoPosicao', jogador: jog, posicao: pos || null })) void X.carregarVista();
    return true;
  }
  if (d.renovAbrir) { U.staff.renovar = d.renovAbrir; X.desenharVista(alvo); alvo.querySelector('.renov-box')?.scrollIntoView({ block: 'start' }); return true; }
  if (d.renovFechar) { U.staff.renovar = null; X.desenharVista(alvo); return true; }
  if (d.renovDesistir) {
    if (confirm('Desistir desta renovação?') && (await X.comando({ tipo: 'desistirRenovacaoStaff', membro: d.renovDesistir }))) { U.staff.renovar = null; void X.carregarVista(); }
    return true;
  }
  if (d.renovEnviar) {
    const box = el.closest('.renov-box');
    const salario = Number((box?.querySelector('[name="renov-sal"]') as HTMLInputElement | null)?.value);
    const anos = Number((box?.querySelector('[name="renov-anos"]') as HTMLSelectElement | null)?.value);
    const premio = Number((box?.querySelector('[name="renov-premio"]') as HTMLInputElement | null)?.value) || 0;
    if (await X.comando({ tipo: 'renovarStaff', membro: d.renovEnviar, salario, anos, premio })) void X.carregarVista();
    return true;
  }
  if (d.staffTab) { U.staff.tab = d.staffTab as UiStaff['tab']; U.staff.cargo = d.cargo ?? U.staff.cargo; X.desenharVista(alvo); return true; }
  if (d.stPerfil) { U.staff.perfil = { id: d.id!, tab: d.stPerfil }; X.desenharVista(alvo); return true; }
  if (d.trocarTreinador) { U.staff.tab = 'contratar'; U.staff.cargo = 'treinador'; X.irPara('staff'); return true; }
  if (d.motivo) { U.staff.motivo = d.motivo as UiStaff['motivo']; X.desenharVista(alvo); return true; }
  if (d.contratarTr) {
    if (confirm(`Despedir o treinador actual (${U.staff.motivo === 'resultados' ? 'por resultados' : 'por mútuo acordo'}) e contratar ${d.nome}?`)
      && (await X.comando({ tipo: 'despedirTreinador', motivo: U.staff.motivo, novo: d.contratarTr }))) { U.staff.tab = 'equipa'; U.staff.cargo = ''; if (U.vista?.ecra === 'membroStaff') X.irPara('staff'); else void X.carregarVista(); }
    return true;
  }
  if (d.contratarFora) {
    if (confirm(`Contratar ${d.nome}? Compensação ao clube: ${fE(Number(d.custo))} · salário ${fE(Number(d.sal))}${maisEncargos(Number(d.sal), 'tecnico')} por ano.`) && (await X.comando({ tipo: 'contratarStaffFora', membro: d.contratarFora }))) X.irPara('staff');
    return true;
  }
  // 31/12/2026: equipa técnica pedida pelo treinador e trabalho do director desportivo.
  if (d.equipaSim) {
    if (confirm(`Contratar ${d.nome}?${Number(d.custo) ? ` Custa ${fE(Number(d.custo))} em compensações e indemnizações.` : ''}`) && (await X.comando({ tipo: 'equipaTecnica', membros: d.equipaSim.split(','), aceitar: true }))) void X.carregarVista();
    return true;
  }
  if (d.equipaNao) { if (await X.comando({ tipo: 'equipaTecnica', membros: d.equipaNao.split(','), aceitar: false })) void X.carregarVista(); return true; }
  if (d.pedirEquipa) { if (await X.comando({ tipo: 'pedirEquipaTecnica' })) X.irPara('staff'); return true; }
  if (d.ddRenovar) {
    const t = prompt(`Até que salário por ano pode ir o director para renovar com ${d.nome}?`, d.tecto), sal = Number((t ?? '').replace(/\D/g, ''));
    if (sal > 0 && (await X.comando({ tipo: 'ddRenovar', jogador: d.ddRenovar, salario: sal }))) void X.carregarVista();
    return true;
  }
  if (d.ddColocar) { if (confirm(`Mandar o director procurar clube para ${d.nome}? Fica na lista de transferências.`) && (await X.comando({ tipo: 'ddColocar', jogador: d.ddColocar }))) void X.carregarVista(); return true; }
  if (d.ddAuto) { const [renovacoes, colocar] = d.ddAuto.split(':').map((x) => x === '1'); if (await X.comando({ tipo: 'ddAutonomia', renovacoes, colocar })) void X.carregarVista(); return true; }
  if (d.despedirDd) {
    if (confirm(`Despedir o director desportivo ${d.nome}?`) && (await X.comando({ tipo: 'despedirDD' }))) { if (U.vista?.ecra === 'membroStaff') X.irPara('staff'); else void X.carregarVista(); }
    return true;
  }
  if (d.contratarDd) {
    if (confirm(`Contratar ${d.nome} para director desportivo?${U.vista?.ecra === 'staff' && U.vista.dados.dd ? ` ${U.vista.dados.dd.nome} sai.` : ''}`) && (await X.comando({ tipo: 'contratarDD', dd: d.contratarDd }))) void X.carregarVista();
    return true;
  }
  if (d.despedirStaff) {
    if (confirm(`Despedir ${d.nome}? Indemnização: ${fE(Number(d.custo))}.`) && (await X.comando({ tipo: 'despedirStaff', membro: d.despedirStaff }))) { if (U.vista?.ecra === 'membroStaff') X.irPara('staff'); else void X.carregarVista(); }
    return true;
  }
  if (d.contratarStaff) {
    if (confirm(`Contratar ${d.nome} por ${fE(Number(d.sal))}/ano (3 anos)?`) && (await X.comando({ tipo: 'contratarStaff', membro: d.contratarStaff }))) void X.carregarVista();
    return true;
  }
  if (d.bil !== undefined && U.vista?.ecra === 'financas') {
    const B = BILHETE_UTILIZADOR, f = U.vista.dados.adeptos.precoFactor;
    const novo = d.bil === '0' ? 1 : Math.round(Math.min(B.maximo, Math.max(B.minimo, f + Number(d.bil) * B.passo)) * 100) / 100;
    if (novo !== f && (await X.comando({ tipo: 'precoBilhete', factor: novo }))) void X.carregarVista();
    return true;
  }
  if (d.orcMexe && U.vista?.ecra === 'financas') {
    const [lado, s] = d.orcMexe.split(':') as [LadoOrc, string], v = U.vista.dados, total = v.orcTransferencias + v.orcSalarios;
    U.orcRasc = mexerLado(lado, Number(s), Math.min(total, U.orcRasc ?? v.orcTransferencias), total);
    actualizarDivisao(alvo, U.orcRasc);
    return true;
  }
  if (d.orcPasso) { UI_DIVISAO.passo = Number(d.orcPasso); actualizarDivisao(alvo, U.orcRasc); return true; }
  if (d.orcCancelar) { U.orcRasc = null; actualizarDivisao(alvo, null); return true; }
  if (d.orcAplicar && U.orcRasc !== null) {
    if (await X.comando({ tipo: 'orcamentos', transferencias: U.orcRasc })) { U.orcRasc = null; void X.carregarVista(); }
    return true;
  }
  // Prompt 23: obras dos blocos, projectos do estádio e fecho de sectores.
  if (d.obSel) { alternarObra(d.obSel); X.desenharVista(alvo); return true; }
  if (d.obLug && U.vista?.ecra === 'infra') {
    const op = U.vista.dados.obras.opcoes.find((x) => x.id === d.obLug), r = op && prompt(`${op.modo}: quantos lugares no fim?`, String(UI_OBRAS.lugares[op.id] ?? op.lugares ?? 0));
    if (!op || !r) return true;
    const n = Math.round(Number(r.replace(/\D/g, ''))), cap = U.vista.dados.estadio.capacidade;
    if (n > cap && n <= 120000) { UI_OBRAS.lugares[op.id] = n; if (!UI_OBRAS.sel.includes(op.id) && !op.bloqueio) alternarObra(op.id); X.desenharVista(alvo); }
    else alert(`Escolhe entre ${(cap + 500).toLocaleString('pt-PT')} e 120 000 lugares.`);
    return true;
  }
  if (d.obOk && U.vista?.ecra === 'infra') {
    const v = U.vista.dados, r = resumoPlano(v), itens = itensPlano(v);
    if (!itens.length) return true;
    if (r.negativo && !confirm(`Com ${itens.length === 1 ? 'esta obra' : 'estas obras'} a caixa chega a ${fE(r.min)} nos próximos 12 meses. Avançar na mesma?`)) return true;
    if (await X.comando({ tipo: 'obras', itens })) { UI_OBRAS.sel = []; UI_OBRAS.lugares = {}; void X.carregarVista(); }
    return true;
  }
  if (d.obCanc) {
    const [a, b] = d.obCanc.split(':'), dev = Number(d.dev);
    if (confirm(`Cancelar a obra: ${d.nome}? Perdes o já pago (${fE(Number(d.pago))}) e pagas ${fE(Number(d.ind))} de indemnização.${dev > 0 ? ` Devolves ${fE(dev)} de apoios e adiantamentos.` : ''}`) && (await X.comando({ tipo: 'cancelarObra', alvo: a as 'bloco', bloco: Number(b) }))) void X.carregarVista();
    return true;
  }
  if (d.fecharSect) {
    if (confirm('Fechar sectores do estádio (−15% de lugares, menos manutenção)?') && (await X.comando({ tipo: 'fecharSectores' }))) void X.carregarVista();
    return true;
  }
  if (await eventoFin(el, alvo)) return true;
  if (d.tabc) { U.comp.tab = d.tabc; U.comp.jornada = ''; if (d.tabc === 'Rankings') void X.carregarVista(); else X.desenharVista(alvo); return true; }
  if (d.cursoLicao || d.cursoVoltar !== undefined) { abrirLicao(d.cursoLicao ?? ''); X.desenharVista(alvo); document.getElementById('principal')?.scrollTo(0, 0); return true; }
  if (d.cursoTab) { UI_CURSO.tab = d.cursoTab as typeof UI_CURSO.tab; X.desenharVista(alvo); return true; }
  if (d.cursoTema !== undefined) { UI_CURSO.tema = d.cursoTema; X.desenharVista(alvo); return true; }
  if (d.filEscolher) {
    if (confirm(`Mudar a filosofia do clube para ${d.nome}? A equipa e o staff podem demorar a adaptar-se.`) && (await X.comando({ tipo: 'filosofiaJogo', estilo: d.filEscolher }))) void X.carregarVista();
    return true;
  }
  if (d.filImpor) {
    if (confirm('Obrigar todo o staff a seguir a filosofia do clube? Alguns podem aceitar só em parte ou recusar, e a tua relação com o treinador ressente-se.') && (await X.comando({ tipo: 'imporFilosofia' }))) void X.carregarVista();
    return true;
  }
  if (d.escTab) { UI_ESCRITORIO.tab = d.escTab as typeof UI_ESCRITORIO.tab; X.desenharVista(alvo); return true; }
  if (d.escBalanco) { UI_ESCRITORIO.balanco = d.escBalanco; X.desenharVista(alvo); return true; }
  if (d.escEpoca) { UI_ESCRITORIO.epoca = d.escEpoca === '*' ? '' : d.escEpoca; X.desenharVista(alvo); return true; }
  if (d.rankAmb) { U.comp.rank = d.rankAmb as UiComp['rank']; void X.carregarVista(); return true; }
  if (d.rankPer) { U.comp.periodo = d.rankPer as UiComp['periodo']; void X.carregarVista(); return true; }
  if (d.fasec) { U.comp.fase = d.fasec; X.desenharVista(alvo); return true; }
  if (d.jornada) { U.comp.jornada = d.jornada; X.desenharVista(alvo); return true; }
  if (d.calcomp) { U.comp.calVista = d.calcomp as UiComp['calVista']; X.desenharVista(alvo); return true; }
  if (d.vtab) { U.comp.vistaTab = d.vtab as UiComp['vistaTab']; X.desenharVista(alvo); return true; }
  if (d.projDet) { U.comp.projDet = U.comp.projDet === d.projDet ? '' : d.projDet; X.desenharVista(alvo); return true; }
  if (d.verCerimonia) { void X.verCerimonia(Number(d.verCerimonia)); return true; }
  if (d.premio) { U.comp.premio = d.premio; X.desenharVista(alvo); return true; }
  return false;
}

export function mudancaA4(t: HTMLElement, alvo: HTMLElement): boolean {
  if (mudancaFin(t, alvo)) return true;
  const el = t as HTMLSelectElement & HTMLInputElement, U = X.UI;
  if (el.dataset.cargoStaff) { U.staff.cargo = el.value; X.desenharVista(alvo); return true; }
  if (el.dataset.pesqStaff !== undefined) { U.staff.pesquisa = el.value.trim(); void X.carregarVista(); return true; }
  if (el.dataset.fproc) {
    const k = el.dataset.fproc, v = el.value.trim(), num = ['ovr', 'pot', 'idade', 'salario'].includes(k);
    U.procura.f = { ...U.procura.f, [k]: v === '' ? undefined : num ? Number(v) : v };
    void X.carregarVista(); return true;
  }
  // Ao sair do campo, mostra o valor que ficou (dentro do total).
  if (el.dataset.orc) { actualizarDivisao(alvo, U.orcRasc); return true; }
  if (el.dataset.jornadaSel !== undefined) { U.comp.jornada = el.value; X.desenharVista(alvo); return true; }
  if (el.dataset.comp) { U.comp.comp = el.value; void X.carregarVista(); return true; }
  return false;
}

export function entradaA4(t: HTMLInputElement, alvo: HTMLElement): boolean {
  if (entradaFin(t, alvo)) return true;
  if (!t.dataset.orc) return false;
  const v = X.UI.vista, euros = lerValorOrc(t.value);
  if (v?.ecra !== 'financas' || euros === null) return true;
  X.UI.orcRasc = fixarLado(t.dataset.orc as LadoOrc, euros, v.dados.orcTransferencias + v.dados.orcSalarios);
  actualizarDivisao(alvo, X.UI.orcRasc, t);
  return true;
}

// ---------------------------------------------------------------- Finanças (Prompt 12)

const num = (alvo: HTMLElement, sel: string) => Number((alvo.querySelector(sel) as HTMLInputElement | null)?.value ?? NaN);

async function eventoFin(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI, F = U.fin;
  const v = U.vista?.ecra === 'financas' ? U.vista.dados.p12 : null;
  const redesenha = () => { X.desenharVista(alvo); return true; };
  const feito = async (ok: boolean) => { if (ok) { F.reneg = null; F.liq = null; await X.carregarVista(); } return true; };
  if (d.finAncora) { F.ancora = !F.ancora; return redesenha(); }
  if (d.finTab) { F.tab = d.finTab as TabFin; F.reneg = null; F.liq = null; return redesenha(); }
  if (d.finCen) { F.cen ^= Number(d.finCen); return redesenha(); }
  if (d.finFechar) { F.reneg = null; F.liq = null; return redesenha(); }
  if (d.finReneg && v) { const k = v.dividas.contratos.find((x) => x.id === d.finReneg); F.liq = null; F.reneg = { contrato: d.finReneg, reducao: Number(Object.keys(k?.formas ?? {})[2] ?? 15) }; return redesenha(); }
  if (d.finRed && F.reneg) { F.reneg.reducao = Number(d.finRed); return redesenha(); }
  if (d.finEnviar !== undefined && F.reneg && v) {
    const k = v.dividas.contratos.find((x) => x.id === F.reneg!.contrato), f = k?.formas[String(F.reneg.reducao)]?.[Number(d.finEnviar)];
    if (!k || !f) return true;
    if (!confirm(`Enviar ao ${k.nome}: prestação ${fE(f.prestacao)} durante ${f.meses} meses${f.entrada ? `, entrada ${fE(f.entrada)}` : ''}${f.final ? `, pagamento final ${fE(f.final)}` : ''}?`)) return true;
    const ok = await X.comando({ tipo: 'renegociar', contrato: k.id, proposta: f.proposta });
    const meu = X.meuClube();
    if (ok && meu) await motionDivida({ credor: k.nome, director: v.geral.director?.nome ?? null, prestacaoAntes: k.prestacao, prestacao: f.prestacao, meses: f.meses, juro: f.juro, prob: f.prob ? (f.prob[0] + f.prob[1]) / 2 : null, meu });
    return feito(ok);
  }
  if (d.finLiq && v) { const k = v.dividas.contratos.find((x) => x.id === d.finLiq); F.reneg = null; F.liq = { contrato: d.finLiq, modo: 'total', valor: Math.round((k?.capital ?? 0) / 2), fonte: 'caixa', juro: 0, meses: 60 }; return redesenha(); }
  if (d.finLmodo && F.liq) { F.liq.modo = d.finLmodo as 'total'; return redesenha(); }
  if (d.finLfonte && F.liq) { F.liq.fonte = d.finLfonte as 'caixa'; return redesenha(); }
  if (d.finLiquidar && F.liq) {
    const l = F.liq;
    if (!confirm('Confirmas a liquidação?')) return true;
    return feito(await X.comando({ tipo: 'liquidar', pedido: { contrato: l.contrato, valor: l.valor, modo: l.modo, fonte: l.fonte, juro: l.juro, meses: l.meses } }));
  }
  if (d.finModo && v) {
    if (d.finModo === 'eu') { F.mandato = false; return feito(await X.comando({ tipo: 'delegar', modo: 'eu' })); }
    F.mandato = true; return redesenha();
  }
  if (d.finMobj) { F.mobj = d.finMobj as 'caixa' | 'total'; return redesenha(); }
  if (d.finDelegar && v) {
    const base = v.dividas.mandato;
    const m: Mandato = { ...MANDATO_PADRAO, ...base, objectivo: F.mobj ?? base.objectivo,
      reducaoMax: Math.min(0.4, Math.max(0.05, num(alvo, '[data-fin-m="reducaoMax"]') / 100 || base.reducaoMax)),
      juroMax: Math.max(0, num(alvo, '[data-fin-m="juroMax"]') / 100 || base.juroMax),
      liquidarMax: Math.max(0, num(alvo, '[data-fin-m="liquidarMax"]') || 0),
      garantiasProibidas: (alvo.querySelector('[data-fin-mest]') as HTMLInputElement | null)?.checked ? ['estadio'] : [] };
    if (await X.comando({ tipo: 'delegar', modo: 'delegar', mandato: m })) { F.mandato = false; F.mobj = null; await X.carregarVista(); }
    return true;
  }
  if (d.finAprovar) return feito(await X.comando({ tipo: 'aprovar', id: Number(d.finAprovar), sim: true }));
  if (d.finRecusar) return feito(await X.comando({ tipo: 'aprovar', id: Number(d.finRecusar), sim: false }));
  if (d.finContra) return feito(await X.comando({ tipo: 'contraproposta', pedido: Number(d.finContra), resposta: d.r === 'aceitar' ? 'aceitar' : 'recusar' }));
  if (d.finCart) {
    const val = num(alvo, '[data-fin-cval]');
    if (!(val >= 0)) return true;
    if (d.finCart === 'salario') return feito(await X.comando({ tipo: 'salarioPresidente', anual: val }));
    const emp = d.finCart === 'emprestar', meses = num(alvo, '[data-fin-cmeses]'), prest = num(alvo, '[data-fin-cprest]');
    const orc = !!(alvo.querySelector('[data-fin-corc]') as HTMLInputElement | null)?.checked;
    const prazo = emp ? (prest > 0 ? `, prestação de ${fE(prest)}/mês` : meses > 0 ? `, ${meses} meses` : '') : '';
    if (!(val > 0) || !confirm(`${emp ? 'Emprestar' : 'Doar'} ${fE(val)} ao clube${prazo}${orc ? ', somado ao orçamento de transferências' : ''}?`)) return true;
    return feito(await X.comando({ tipo: 'carteira', accao: emp ? 'emprestar' : 'doar', valor: val, ...(emp && prest > 0 ? { prestacao: prest } : emp && meses > 0 ? { meses } : {}), ...(orc ? { orcamento: true } : {}) }));
  }
  if (d.finPrazo) {
    const r = prompt('Prazo em meses (ex.: 36) ou prestação mensal em euros com € (ex.: 50000€):');
    if (!r) return true;
    const t = r.replace(/\s/g, '');
    const v = Number(t.replace('€', '').replace(',', '.'));
    if (!(v > 0)) return true;
    return feito(await X.comando({ tipo: 'prazoPresidente', contrato: d.finPrazo, ...(t.includes('€') ? { prestacao: v } : { meses: Math.round(v) }) }));
  }
  if (d.finVerba) {
    const val = num(alvo, '[data-fin-verba-valor]'), dest = (alvo.querySelector('[data-fin-verba-destino]') as HTMLSelectElement | null)?.value ?? 'transferencias';
    if (!(val > 0) || !confirm(`Pedir ${fE(val)} ao accionista para ${dest}? Só podes pedir uma vez por época.`)) return true;
    return feito(await X.comando({ tipo: 'pedirVerba', valor: val, destino: dest as 'transferencias' }));
  }
  return false;
}

/** Filtros das transacções e campos da liquidação. */
export function mudancaFin(t: HTMLElement, alvo: HTMLElement): boolean {
  const el = t as HTMLSelectElement & HTMLInputElement, F = X.UI.fin;
  if (el.dataset.finF) { const k = el.dataset.finF as 'cat' | 'mes' | 'min'; if (k === 'min') F.filtro.min = Number(el.value); else F.filtro[k] = el.value; X.desenharVista(alvo); return true; }
  return false;
}
export function entradaFin(t: HTMLInputElement, alvo: HTMLElement): boolean {
  const F = X.UI.fin;
  const campo = t.dataset.finLvalor !== undefined ? 'valor' : t.dataset.finLjuro !== undefined ? 'juro' : null;
  if (!campo || !F.liq) return false;
  if (campo === 'valor') F.liq.valor = Math.max(0, Number(t.value) || 0); else F.liq.juro = Math.max(0, (Number(t.value) || 0) / 100);
  const sel = campo === 'valor' ? '[data-fin-lvalor]' : '[data-fin-ljuro]';
  X.desenharVista(alvo);
  const n = alvo.querySelector<HTMLInputElement>(sel);
  if (n) { n.focus(); const L = n.value.length; try { n.setSelectionRange(L, L); } catch { /* type=number não deixa */ } }
  return true;
}
