// Eventos dos ecrãs da A3 (Mercado, negociação, Academia e Recrutamento). O estado e as acções da app chegam por ligarA3.
import { UI_LISTA, lerCondicoes } from './listados.ts';
import { pedir } from './motor.ts';
import { UI_OFERTA } from './ofertas.ts';
import { ficaPartilha, titularesPartilha } from './partilha.ts';
import { fM } from './ecras.ts';
import { NEG_CLUBE, NEG_JOGADOR, NEG_EMPRESTIMO } from '../config/negociacaoUtilizador.ts';
import { MISSOES } from '../config/scoutingJovem.ts';
import type { Comando, Vista } from '../jogo/sessao.ts';
import type { UiMercado, UiAcademia, RascNeg } from './ecrasA3.ts';
import type { UiPlantel } from './ecras.ts';

interface EstadoA3 {
  vista: Vista | null; voltar: string; plantel: UiPlantel;
  mercado: UiMercado; academia: UiAcademia; neg: number | null; rascNeg: RascNeg | null;
}
interface Contexto {
  UI: EstadoA3;
  ecra: () => string;
  definirEcra: (e: string) => void;
  comando: (c: Comando) => Promise<boolean>;
  carregarVista: () => Promise<void>;
  desenharVista: (alvo: HTMLElement) => void;
  irPara: (e: string) => void;
  ecraJogo: () => void;
}
let X: Contexto;
export function ligarA3(c: Contexto) { X = c; }

export const SELECTOR = ['ordem-um', 'chefe-juv', 'ls-abrir', 'ls-cond', 'ls-sug', 'ls-mar', 'ls-ofe', 'ls-dir', 'ls-chamar', 'of-abrir', 'of-contra', 'jogador', 'ori-add', 'ori-tirar', 'treino', 'carga-pedir', 'carga-tirar', 'nivel-viagem', 'papel-ficha', 'selecao', 'selecoes-livres', 'selecoes-aba', 'selecoes-comp', 'ir', 'tabp', 'filtro', 'promover', 'despromover', 'ver-nomeacoes', 'voltar', 'estilo', 'form', 'instr', 'titular', 'repor', 'cancelar', 'enviar',
  'tabm', 'short', 'negociar', 'neg-abrir', 'neg', 'resp', 'listar', 'emprestar', 'rescindir', 'devolver', 'mudar-numero', 'oferta', 'ala', 'tabacad', 'escj', 'tabj', 'cad', 'mpais', 'zoom', 'missao-enviar', 'contratar-jovem', 'observar-jovem', 'exc-decidir', 'ligas-gravar', 'eliminar-missao', 'ver-tr', 'eliminar-conselho', 'cons-abrir', 'cons-item', 'cons-mais']
  .map((k) => `[data-${k}]`).join(',');

const euros = (t: string) => Number(t.replace(/[^\d]/g, '')) || 0;
function rodar<T>(lista: readonly T[], x: T): T { return lista[(lista.indexOf(x) + 1) % lista.length]; }
const fE = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;

function abrirNegociacao(id: number) {
  const U = X.UI;
  U.neg = id; U.rascNeg = null;
  const e = X.ecra();
  if (e !== 'negociacao' && e !== 'jogador') U.voltar = e;
  X.definirEcra('negociacao'); X.ecraJogo(); document.getElementById('principal')?.scrollTo(0, 0);
}

/** Cliques da A3. Devolve true se tratou o evento. */
export async function eventoA3(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI;
  if (d.tabm) { U.mercado.tab = d.tabm; if (X.ecra() !== 'mercado') X.irPara('mercado'); else X.desenharVista(alvo); return true; }
  // Prompt 35: jogadores no mercado (interessados, condições, oferecer a clubes, chamar em Janeiro).
  if (d.ofAbrir) { const id = Number(d.ofAbrir), on = X.UI.vista?.ecra === 'mercado' && alvo.querySelector(`[data-of-abrir="${id}"]`)?.getAttribute('aria-expanded') === 'true'; UI_OFERTA.aberta = on ? -1 : id; UI_OFERTA.contra = false; X.desenharVista(alvo); return true; }
  if (d.ofContra) { UI_OFERTA.contra = !UI_OFERTA.contra; X.desenharVista(alvo); return true; }
  if (d.lsAbrir) {
    const fora = X.ecra() !== 'mercado' || U.mercado.tab !== 'vender';
    UI_LISTA.aberto = !fora && UI_LISTA.aberto === d.lsAbrir ? '' : d.lsAbrir; UI_LISTA.oferecer = null; UI_LISTA.sel = [];
    U.mercado.tab = 'vender';
    if (X.ecra() !== 'mercado') X.irPara('mercado'); else X.desenharVista(alvo);
    return true;
  }
  if (d.lsSug !== undefined) {
    UI_LISTA.oferecer = null; UI_LISTA.sel = [];
    if (d.lsSug) { const r = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'oferecer', jogador: d.lsSug } }); if (r.vista.ecra === 'oferecer') UI_LISTA.oferecer = r.vista.dados; }
    X.desenharVista(alvo); return true;
  }
  if (d.lsMar) { UI_LISTA.sel = UI_LISTA.sel.includes(d.lsMar) ? UI_LISTA.sel.filter((x) => x !== d.lsMar) : [...UI_LISTA.sel, d.lsMar]; X.desenharVista(alvo); return true; }
  if (d.lsOfe || d.lsDir) {
    if (await X.comando({ tipo: 'oferecerClubes', jogador: (d.lsOfe ?? d.lsDir)!, clubes: d.lsOfe ? UI_LISTA.sel : null })) { UI_LISTA.oferecer = null; UI_LISTA.sel = []; void X.carregarVista(); }
    return true;
  }
  if (d.lsCond) { if (await X.comando({ tipo: 'condicoesLista', jogador: d.lsCond, cond: lerCondicoes(alvo, d.lsCond) })) { UI_LISTA.oferecer = null; void X.carregarVista(); } return true; }
  if (d.lsChamar) { if (await X.comando({ tipo: 'chamarEmprestado', jogador: d.lsChamar })) void X.carregarVista(); return true; }
  if (d.short) { const [id, s] = d.short.split(':'); if (await X.comando({ tipo: 'shortlist', jogador: id, marcar: s === '1' })) void X.carregarVista(); return true; }
  if (d.listar) { const [id, s] = d.listar.split(':'); if (await X.comando({ tipo: 'listar', jogador: id, listado: s === '1' })) void X.carregarVista(); return true; }
  if (d.mudarNumero) {
    const sel = alvo.querySelector<HTMLSelectElement>(`[data-num-sel="${d.mudarNumero}"]`);
    const n = Number(sel?.value ?? 0), txt = sel?.selectedOptions[0]?.textContent ?? '';
    const dono = txt.includes(' · ') && !txt.includes('(actual)') ? txt.split(' · ')[1].trim() : '';
    if (n && (!dono || dono === 'pedido' || confirm(`O ${n} é de ${dono}: fica com outro número e a moral dele desce. Continuar?`)) && (await X.comando({ tipo: 'mudarNumero', jogador: d.mudarNumero, numero: n, janela: true }))) void X.carregarVista();
    return true;
  }
  if (d.devolver) { if (confirm('Devolver o jogador ao clube dono? O empréstimo acaba já.') && (await X.comando({ tipo: 'devolverEmprestado', jogador: d.devolver }))) void X.carregarVista(); return true; }
  if (d.rescindir) { if (confirm(`Rescindir o contrato? O clube paga ${fE(Number(d.custo))} de indemnização e o jogador fica livre.`) && (await X.comando({ tipo: 'rescindir', jogador: d.rescindir }))) void X.carregarVista(); return true; }
  if (d.emprestar) { const [id, s] = d.emprestar.split(':'); if (await X.comando({ tipo: 'emprestar', jogador: id, sim: s === '1' })) void X.carregarVista(); return true; }
  // Fazer oferta: Comprar ou Empréstimo (o clube pode recusar o empréstimo).
  if (d.oferta) {
    const id = d.oferta;
    el.outerHTML = `<span class="escolha-oferta"><button class="btn prim" data-negociar="${id}:transferencia">Comprar</button> <button class="btn" data-negociar="${id}:emprestimo">Empréstimo</button></span>`;
    return true;
  }
  if (d.negociar) {
    const [id, tipo] = d.negociar.split(':');
    if (tipo === 'clausula' && !confirm('Pagar a cláusula de rescisão? O clube não pode recusar, mas o jogador pode não ter interesse. Se aceitar, falta acertar o contrato com ele.')) return true;
    if (!(await X.comando({ tipo: 'negociar', jogador: id, negocio: tipo as 'transferencia' }))) return true;
    const vm = await pedir<'vista'>({ tipo: 'vista', pedido: { ecra: 'mercado' } });
    const n = vm.vista.ecra === 'mercado' ? vm.vista.dados.feitas.find((x) => x.jogador === id) : null;
    if (n) abrirNegociacao(n.id);
    return true;
  }
  if (d.negAbrir) { abrirNegociacao(Number(d.negAbrir)); return true; }
  if (d.resp) {
    const [id, acao] = d.resp.split(':');
    const vf = Number(alvo.querySelector<HTMLSelectElement>(`[data-contra-vf="${id}"]`)?.value ?? 0);
    if (acao === 'contra-emp') {
      const q = (k: string) => alvo.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-emp-${k}="${id}"]`)?.value ?? '';
      const cl = q('cl'), op = cl === 'sem' ? 0 : euros(q('op'));
      const emprestimo = { salario: Number(q('sal')), meses: Number(q('meses')), opcao: op, obrigacao: cl === 'obrigatoria' && op > 0, ...(op > 0 && vf ? { vendaFutura: vf } : {}) };
      if (await X.comando({ tipo: 'responderOferta', negocio: Number(id), resposta: { emprestimo } })) { UI_OFERTA.aberta = null; UI_OFERTA.contra = false; void X.carregarVista(); }
      return true;
    }
    const contra = acao === 'contra' ? euros(alvo.querySelector<HTMLInputElement>(`[data-contra-val="${id}"]`)?.value ?? '') : 0;
    const of = X.UI.vista?.ecra === 'mercado' ? X.UI.vista.dados.recebidas.find((x) => x.negocio === Number(id)) : undefined;
    const parte = of?.partilha && of.tipo !== 'emprestimo' ? ` Da venda, ${titularesPartilha(of.partilha)}: ficas com ${fE(ficaPartilha(of.partilha, of.oferta))}.` : '';
    const nossa = of?.vendaFutura ? ` Ficamos com ${of.vendaFutura}% da próxima venda dele.` : '';
    if (acao === 'aceitar' && !confirm(`Aceitar a oferta?${parte}${nossa} O jogador ainda tem de acertar o contrato com o outro clube.`)) return true;
    if (await X.comando({ tipo: 'responderOferta', negocio: Number(id), resposta: acao === 'contra' ? { contra, ...(vf ? { vendaFutura: vf } : {}) } : (acao as 'aceitar' | 'recusar') })) { UI_OFERTA.aberta = null; UI_OFERTA.contra = false; void X.carregarVista(); }
    return true;
  }
  if (d.neg && U.vista?.ecra === 'negociacao' && U.rascNeg) {
    const v = U.vista.dados, r = U.rascNeg, ct = r.contrato;
    switch (d.neg) {
      case 'director': {
        const val = (k: string) => euros((el.closest('.dd-tecto')?.querySelector(`[name="${k}"]`) as HTMLInputElement | null)?.value ?? '');
        if (await X.comando({ tipo: 'ddNegociar', id: v.neg.id, preco: val('dd-preco'), salario: val('dd-salario') })) { U.rascNeg = null; void X.carregarVista(); }
        return true;
      }
      case 'desistir': if (confirm('Terminar a negociação?') && (await X.comando({ tipo: 'desistir', id: v.neg.id }))) void X.carregarVista(); return true;
      case 'enviar': {
        const cmd: Comando = v.neg.fase === 'clube' ? (v.neg.tipo === 'emprestimo' ? { tipo: 'propostaEmprestimo', id: v.neg.id, salario: r.salarioEmp, opcao: r.opcao, obrigacao: !!r.opcao && r.obrigacao, meses: r.meses }
          : { tipo: 'propostaClube', id: v.neg.id, valor: r.valor, vendaFutura: r.vendaFutura, parcelas: r.parcelas, troca: r.troca })
          : { tipo: 'propostaJogador', id: v.neg.id, proposta: ct! };
        if (await X.comando(cmd)) { U.rascNeg = null; void X.carregarVista(); }
        return true;
      }
      // Aceitar o jogador que o clube pediu na troca (18/12/2026): escolhe-o e acerta o dinheiro ao que falta.
      case 'aceitar-troca': {
        const t = v.exigeClube?.troca;
        if (t) {
          const parc = NEG_CLUBE.parcelas.find((x) => x.id === r.parcelas) ?? NEG_CLUBE.parcelas[0];
          r.troca = t.id;
          r.valor = Math.max(0, Math.ceil((v.neg.pedido * (1 - r.vendaFutura * NEG_CLUBE.venda_futura_por_ponto) * (1 + parc.extra) - NEG_CLUBE.troca_valor * t.valor) / 1e4) * 1e4);
        }
        break;
      }
      case 'venda': r.vendaFutura = rodar(NEG_CLUBE.venda_futura_opcoes, r.vendaFutura); break;
      case 'parcelas': r.parcelas = rodar(NEG_CLUBE.parcelas.map((x) => x.id), r.parcelas); break;
      case 'salemp': r.salarioEmp = rodar(NEG_EMPRESTIMO.opcoes_salario, r.salarioEmp); break;
      // Cláusula de compra: sem → opcional → obrigatória → sem (17/12/2026).
      case 'opcao':
        if (!r.opcao) { r.opcao = v.emprestimo?.opcaoMinima ?? 0; r.obrigacao = false; }
        else if (!r.obrigacao) { r.obrigacao = true; r.opcao = Math.max(v.emprestimo?.obrigacaoMinima ?? 0, Math.min(r.opcao, v.emprestimo?.opcaoMinima ?? r.opcao)); }
        else { r.opcao = 0; r.obrigacao = false; }
        break;
      case 'meses': r.meses = rodar(v.emprestimo?.duracoes.length ? v.emprestimo.duracoes : NEG_EMPRESTIMO.duracoes, r.meses); break;
      case 'papel': if (ct) ct.papel = rodar(NEG_JOGADOR.papeis, ct.papel); break;
      case 'anos': if (ct) ct.anos = rodar(NEG_JOGADOR.anos_opcoes, ct.anos); break;
      case 'clausula': if (ct) ct.clausula = ct.clausula ? 0 : Math.round((v.jogador.valor * 3) / 1e5) * 1e5; break;
      case 'bonus': if (ct) ct.bonus = ct.bonus ? null : { tipo: 'Golos', modo: 'Por cada', n: 10, valor: 20000 }; break;
      case 'bmodo': if (ct?.bonus) ct.bonus.modo = rodar(NEG_JOGADOR.bonus_modos, ct.bonus.modo); break;
      case 'btipo': if (ct?.bonus) ct.bonus.tipo = rodar(NEG_JOGADOR.bonus_tipos, ct.bonus.tipo); break;
      case 'bn': if (ct?.bonus) ct.bonus.n = rodar(NEG_JOGADOR.bonus_n, ct.bonus.n); break;
    }
    X.desenharVista(alvo);
    return true;
  }
  const A = U.academia;
  if (d.ala) { A.ala = d.ala as UiAcademia['ala']; void X.carregarVista(); return true; }
  if (d.tabacad) { A.tab = d.tabacad; X.desenharVista(alvo); return true; }
  if (d.escj) { A.escJ = Number(d.escj); X.desenharVista(alvo); return true; }
  if (d.tabj) { A.tabJ = d.tabj; X.desenharVista(alvo); return true; }
  if (d.cad) { if (d.cad === 'Intake') { A.tab = 'Intake'; X.desenharVista(alvo); } else { U.plantel.tab = d.cad as UiPlantel['tab']; X.irPara('plantel'); } return true; }
  if (d.mpais) { A.pais = d.mpais; X.desenharVista(alvo); return true; }
  if (d.zoom) { A.zoom = d.zoom; X.desenharVista(alvo); return true; }
  if (d.eliminarMissao) { if (confirm('Eliminar este relatório? Os jogadores continuam contratáveis.') && (await X.comando({ tipo: 'eliminarMissao', id: Number(d.eliminarMissao) }))) { void X.carregarVista(); } return true; }
  if (d.eliminarConselho) { if (await X.comando({ tipo: 'eliminarConselho', id: Number(d.eliminarConselho) })) void X.carregarVista(); return true; }
  if (d.consAbrir) { A.consAberta = !A.consAberta; A.consItem = null; A.consN = undefined; X.desenharVista(alvo); return true; }
  if (d.consItem) { A.consItem = A.consItem === Number(d.consItem) ? null : Number(d.consItem); X.desenharVista(alvo); return true; }
  if (d.consMais) { A.consN = Number(d.consMais); X.desenharVista(alvo); return true; }
  if (d.verTr) { A.verTr = A.verTr === Number(d.verTr) ? null : Number(d.verTr); X.desenharVista(alvo); return true; }
  if (d.missaoEnviar) {
    const v = U.vista?.ecra === 'scouting' ? U.vista.dados : null;
    const p = v?.paises.find((x) => x.codigo === A.pais);
    if (p && confirm(`Enviar um olheiro de jovens para ${p.nome} (${A.posicao}, ${A.semanas} ${A.semanas === 1 ? 'mês' : 'meses'}, um relatório por mês)? Custo: ${fE(Math.round((p.custoSemana * A.semanas * MISSOES.dias_por_mes) / 7))}.`)
      && (await X.comando({ tipo: 'missao', pais: A.pais, posicao: A.posicao as 'Todas', meses: A.semanas, ...(A.miIdade ? { idadeMax: A.miIdade } : {}), ...(A.miPerfil ? { perfil: A.miPerfil } : {}), ...(A.miOlheiro ? { olheiro: A.miOlheiro } : {}) }))) void X.carregarVista();
    return true;
  }
  if (d.contratarJovem) {
    if (confirm(`Convidar ${d.nome} para o Sub-18? ${d.livre ? 'Viagem, alojamento e família' : 'Compensação de formação'}: ${fE(Number(d.valor))}. Só pagas se ele aceitar.`) && (await X.comando({ tipo: 'contratarJovem', jogador: d.contratarJovem }))) void X.carregarVista();
    return true;
  }
  if (d.observarJovem) {
    if (confirm(`Observar melhor ${d.nome} durante ${d.semanas} semanas? Custo: ${fE(Number(d.valor))}. Entretanto outro clube pode chegar primeiro.`) && (await X.comando({ tipo: 'observarJovem', jogador: d.observarJovem }))) void X.carregarVista();
    return true;
  }
  if (d.chefeJuv) { const [promover, renovar] = d.chefeJuv.split(':').map((x) => x === '1'); if (await X.comando({ tipo: 'chefeJuvenil', promover, renovar })) void X.carregarVista(); return true; }
  if (d.excDecidir) {
    const v = U.vista?.ecra === 'academia' ? U.vista.dados : null;
    const lib = A.excedente ?? v?.excedente?.jogadores.map((x) => x.id) ?? [];
    if (confirm(`Libertar ${lib.length} ${lib.length === 1 ? 'jogador' : 'jogadores'} da academia?`) && (await X.comando({ tipo: 'excedente', libertar: lib }))) { A.excedente = null; void X.carregarVista(); }
    return true;
  }
  if (d.ligasGravar) {
    const sel = alvo.querySelector<HTMLSelectElement>('[data-ligas-scout]');
    const ligas = sel ? Array.from(sel.selectedOptions).map((o) => o.value) : [];
    if (await X.comando({ tipo: 'atribuirScouts', ligas })) { A.ligasScout = null; void X.carregarVista(); }
    return true;
  }
  return false;
}

/** Selecções (filtros do mercado, troca, missão, excedente, ligas dos olheiros). */
export function mudancaA3(t: HTMLElement, alvo: HTMLElement) {
  const U = X.UI, el = t as HTMLSelectElement & HTMLInputElement;
  if (el.dataset.filtrom) { (U.mercado as unknown as Record<string, string>)[el.dataset.filtrom] = el.value; X.desenharVista(alvo); return; }
  if (el.dataset.cf) { (U.academia as unknown as Record<string, string>)[el.dataset.cf] = el.value; X.desenharVista(alvo); return; }
  if (el.dataset.nxano) { U.academia.nxAno = Number(el.value); X.desenharVista(alvo); return; }
  if (el.dataset.troca && U.rascNeg) { U.rascNeg.troca = el.value || null; X.desenharVista(alvo); return; }
  if (el.dataset.exc) {
    const v = U.vista?.ecra === 'academia' ? U.vista.dados : null;
    const atual = new Set(U.academia.excedente ?? v?.excedente?.jogadores.map((x) => x.id) ?? []);
    if (el.checked) atual.add(el.dataset.exc); else atual.delete(el.dataset.exc);
    U.academia.excedente = [...atual];
    return;
  }
  if (el.id === 'mi-pais') { U.academia.pais = el.value; X.desenharVista(alvo); return; }
  if (el.id === 'mi-pos') { U.academia.posicao = el.value; return; }
  if (el.id === 'mi-ida') { U.academia.miIdade = Number(el.value) || undefined; return; }
  if (el.id === 'mi-per') { U.academia.miPerfil = el.value || undefined; return; }
  if (el.id === 'mi-olh') { U.academia.miOlheiro = el.value; X.desenharVista(alvo); return; }
  if (el.id === 'mi-sem') { U.academia.semanas = Number(el.value); X.desenharVista(alvo); return; }
  if (el.dataset.ligasScout) U.academia.ligasScout = Array.from(el.selectedOptions).map((o) => o.value);
}

/** Campos de euros da negociação e pesquisa do mercado: actualizam o rascunho e a dica sem perder o foco. */
export function entradaA3(t: HTMLInputElement, alvo: HTMLElement): boolean {
  const U = X.UI;
  if (t.id === 'm-pesq') {
    U.mercado.pesquisa = t.value; X.desenharVista(alvo);
    const f = alvo.querySelector<HTMLInputElement>('#m-pesq'); f?.focus(); f?.setSelectionRange(f.value.length, f.value.length);
    return true;
  }
  if (t.dataset.contraVal) {
    const b = alvo.querySelector<HTMLElement>(`[data-contra-fica="${t.dataset.contraVal}"]`);
    if (b) b.textContent = fM(euros(t.value) * Number(b.dataset.f));
    return true;
  }
  const k = t.dataset.eur;
  if (!k || !U.rascNeg) return false;
  const r = U.rascNeg, val = euros(t.value);
  if (k === 'valor') r.valor = val;
  else if (k === 'opcao') r.opcao = val;
  else if (r.contrato) {
    if (k === 'bonus') { if (r.contrato.bonus) r.contrato.bonus.valor = val; }
    else if (k === 'salario' || k === 'premio' || k === 'agente' || k === 'clausula') r.contrato[k] = val;
  }
  X.desenharVista(alvo);
  const f = alvo.querySelector<HTMLInputElement>(`[data-eur="${k}"]`);
  if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
  return true;
}
