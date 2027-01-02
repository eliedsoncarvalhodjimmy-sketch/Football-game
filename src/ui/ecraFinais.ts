// Prompt 28: ecrã "Sedes das finais" (calendário, concurso, candidatura, o nosso estádio, Caminho para ___) e a
// frequência das notícias e mensagens das finais nas Definições. Só HTML e ligação de eventos simples.
import type { VistaFinais, CaminhoVista } from '../jogo/vistaFinais.ts';
import { CHAVE_FREQ_FINAIS } from '../config/finais_uefa.ts';
import { lerFreqFinais, NOMES_FREQ_FINAIS, type FreqFinais } from '../competicoes/finaisUefa/frequencia.ts';
import { esc } from './ecras.ts';

const ESTADO: Record<string, string> = { nomeada: 'Nomeada', retirada: 'Retirada', realizada: 'Realizada' };
const FASE: Record<string, string> = { aberto: 'Aberto (declarações de interesse)', interesse: 'Dossiers em preparação', dossiers: 'Em avaliação pelo Comité Executivo', decidido: 'Decidido' };
const n = (x: number) => x.toLocaleString('pt-PT');

function cartao(c: CaminhoVista): string {
  const jogos = c.jogos.map((j) => `<tr><td>${esc(j.f)}</td><td>${j.l === 'c' ? 'C' : j.l === 'f' ? 'F' : 'N'}</td><td>${esc(j.adv)}</td><td><b>${j.gm}–${j.gs}</b>${j.prol ? ' a.p.' : ''}${j.pen ? ` (${j.pen[0]}–${j.pen[1]} g.p.)` : ''}</td><td class="rot">${esc(j.m.join(', '))}</td></tr>`).join('');
  return `<div class="c" style="flex:1;min-width:280px;border-top:6px solid ${esc(c.cores[0])}">
    <h3 style="margin:0 0 6px">${esc(c.nome)}</h3>
    <div class="rot">${c.stats.j} jogos · ${c.stats.v}V ${c.stats.e}E ${c.stats.d}D · golos ${c.stats.gm}–${c.stats.gs}</div>
    ${c.destaque ? `<div>Figura: <b>${esc(c.destaque.nome)}</b> (${c.destaque.golos} golos)</div>` : ''}${c.treinador ? `<div>Treinador: ${esc(c.treinador)}</div>` : ''}
    <div style="margin:6px 0"><i>«${esc(c.linha)}»</i></div><div class="rot">${esc(c.momento)}</div><div class="rot">${esc(c.historia)}</div>
    <div class="tabela-scroll"><table class="tab"><thead><tr><th>Fase</th><th></th><th>Adversário</th><th>Res.</th><th>Marcadores</th></tr></thead><tbody>${jogos}</tbody></table></div></div>`;
}

export function htmlFinais(v: VistaFinais): string {
  const futuras = v.sedes.filter((s) => s.estado === 'nomeada'), passadas = v.sedes.filter((s) => s.estado !== 'nomeada').reverse().slice(0, 24);
  const linha = (s: VistaFinais['sedes'][number]) => `<tr${s.nossa ? ' class="minha"' : ''}><td>${s.ano}</td><td>${esc(s.nomeComp)}</td><td><b>${esc(s.nome)}</b>${s.nossa ? ' ★' : ''}</td><td>${esc(s.cidade)} (${esc(s.pais)})</td><td>${n(s.capacidade)}</td><td>${s.data}</td>
    <td class="rot">${ESTADO[s.estado] ?? s.estado}${s.origem === 'real' ? ' · real' : ''}${s.inspeccao ? ` · inspecção ${esc(s.inspeccao)}` : ''}${s.vencedor ? ` · 🏆 ${esc(s.vencedor)}` : ''}${s.motivo ? ` · ${esc(s.motivo)}` : ''}</td></tr>`;
  const cab = '<thead><tr><th>Ano</th><th>Prova</th><th>Estádio</th><th>Cidade</th><th>Lugares</th><th>Data</th><th>Estado</th></tr></thead>';
  const cc = v.concurso, cand = v.candidatura, e = v.estadio;
  return `<div class="topo"><h1>Sedes das finais</h1><span class="sub">Finais da UEFA em campo neutro</span><div class="direita"><button class="btn" data-ir="classificacao">‹ Competições</button></div></div>
  <div class="grelha">
    ${v.caminhos.map((p) => `<section class="c s12"><h2>Caminho para ${esc(p.cidade)} — ${esc(p.comp)} ${p.ano}</h2><div class="rot">${esc(p.estadio)}</div><div style="display:flex;gap:12px;flex-wrap:wrap">${cartao(p.a)}${p.b ? cartao(p.b) : ''}</div></section>`).join('')}
    <section class="c s12"><h2>Próximas finais</h2><div class="tabela-scroll"><table class="tab tab-sedes">${cab}<tbody>${futuras.map(linha).join('')}</tbody></table></div>
      <div class="rot">A UEFA nomeia as sedes com pelo menos 3 épocas de antecedência. Sedes reais até 2029 (fonte: UEFA).</div></section>
    ${cc ? `<section class="c s6"><h2>Concurso em curso</h2><div>${esc(FASE[cc.fase] ?? cc.fase)}</div><div class="rot">${esc(cc.finais.join(' · '))}</div>
      <div class="rot">Abertura ${cc.abertura} · interesse ${cc.interesse} · dossiers ${cc.dossiers} · decisão ${cc.decisao}</div>
      ${cand ? `<div style="margin-top:8px"><b>A nossa candidatura:</b> ${esc(cand.escolha === 'esta' ? 'a uma final' : cand.escolha === 'qualquer' ? 'a qualquer final' : cand.escolha === 'nao' ? 'não candidatar' : cand.escolha === 'adiar' ? 'decisão adiada' : 'por decidir')}${cand.resultado ? ` · ${esc(cand.resultado)}` : ''} <span class="rot">(escolhe na mensagem do director comercial em Reuniões)</span></div>
        ${cand.opcoes.map((o) => `<div class="rot">${o.elegivel ? '✓' : '✗'} ${esc(o.nome)}${o.falta ? ` — ${esc(o.falta)}` : ''}</div>`).join('')}<div class="rot">${esc(cand.prioridade ?? '')}</div>` : ''}</section>` : ''}
    ${e ? `<section class="c s6"><h2>Finais UEFA — ${esc(e.nome)}</h2><div>${n(e.capacidade)} lugares · categoria UEFA ${e.categoria} · estado ${e.estado}/100</div>
      ${e.perfis.map((p) => `<div class="rot">${p.ok ? '✓' : '✗'} ${esc(p.comp)}</div>`).join('')}
      <h3>Finais recebidas</h3>${e.recebidas.length ? e.recebidas.map((r) => `<div>${esc(r.comp)} ${r.ano}${r.organizacao !== null ? ` · organização ${r.organizacao}/100` : ''}</div>`).join('') : '<div class="rot">Ainda nenhuma.</div>'}</section>` : ''}
    <section class="c s12"><h2>Finais anteriores</h2><div class="tabela-scroll"><table class="tab tab-sedes">${cab}<tbody>${passadas.map(linha).join('')}</tbody></table></div></section>
  </div>`;
}

export function htmlDefinicoesFinais(): string {
  const a = lerFreqFinais();
  return `<div class="grelha"><section class="c s12"><h2>Finais UEFA: notícias e mensagens</h2>
    <div class="seg" role="radiogroup" aria-label="Frequência das notícias das finais">${(Object.keys(NOMES_FREQ_FINAIS) as FreqFinais[]).map((f) => `<button data-freq-finais="${f}" class="${f === a ? 'on' : ''}" aria-pressed="${f === a}">${NOMES_FREQ_FINAIS[f]}</button>`).join('')}</div>
    <div class="rot" style="margin-top:14px">Sedes, candidaturas, inspecções e o Caminho para a final. «Essenciais» esconde os pormenores; «Mínimo» deixa só as decisões e o que toca ao teu clube. Fica só neste dispositivo.</div></section></div>`;
}

export function ligarDefinicoesFinais(el: HTMLElement, redesenhar: () => void) {
  el.querySelectorAll<HTMLButtonElement>('[data-freq-finais]').forEach((b) => b.addEventListener('click', () => { try { localStorage.setItem(CHAVE_FREQ_FINAIS, b.dataset.freqFinais!); } catch { /* sem armazenamento */ } redesenhar(); }));
}
