// Prompt 18, Bloco 4: o conteúdo de cada momento (texto e imagem), com dados reais. O aspecto é o do protótipo
// aprovado `futceo-motion-negociacoes.html`: rótulo em maiúsculas na cor de destaque, título, linha fina, rodapé com
// a barra ou o contador. Puro (devolve HTML), para testar sem DOM.
import type { DadosMotionNeg } from '../../jogo/motionNeg.ts';
import type { Momento } from './momentos.ts';
import { escudo } from '../icones.ts';

/** Dados da renegociação de uma dívida (Prompt 12), com o Director Financeiro. */
export interface DadosMotionDivida {
  credor: string; director: string | null;
  prestacaoAntes: number; prestacao: number; meses: number; juro: number;
  /** Probabilidade estimada pelo director (média do intervalo), ou null sem director. */
  prob: number | null;
  meu: { nome: string; cores: [string, string] };
}

export interface Cena {
  momento: Momento; img: string; foco: string;
  rotulo: string; titulo: string; texto: string;
  /** Rodapé: barra com contador (0–100), contagem decrescente (fracção que se esvazia) ou duas colunas fixas. */
  rodape: { tipo: 'barra'; rotulo: string; valor: number } | { tipo: 'contagem'; rotulo: string; dir: string } | { tipo: 'fixo'; esq: string; dir: string };
  /** Escudo grande (apresentação). */
  destaque?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fMotion = (v: number) => v >= 1e6 ? `${(v / 1e6).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M€` : `${Math.round(v / 1e3).toLocaleString('pt-PT')} mil €`;
const POS: Record<string, string> = { GR: 'Guarda-redes', DC: 'Defesa central', DD: 'Lateral direito', DE: 'Lateral esquerdo', ALD: 'Ala direito', ALE: 'Ala esquerdo', MDC: 'Médio defensivo', MC: 'Médio centro', MO: 'Médio ofensivo', ED: 'Extremo direito', EE: 'Extremo esquerdo', PL: 'Ponta de lança' };
export const nomePos = (p: string) => POS[p] ?? p;

/** Escudo real do jogo (pacote de logos) ou genérico, pequeno e discreto, com o nome. */
const clube = (c: { nome: string; cores: [string, string] }, w = 18) => `<span class="mo-clube">${escudo(c.cores, w, ' mo-esc')}${esc(c.nome)}</span>`;

export function cenaNegociacao(m: Momento, d: DadosMotionNeg, base = './img/motion/'): Cena {
  const img = `${base}${m}.webp`;
  const outro = d.outro?.nome ?? 'Agente do jogador';
  const ladoOutro = d.fase === 'jogador' || !d.outro ? 'do jogador' : 'do clube';
  const termos = [fMotion(d.pedido), d.parcelas ? `${d.parcelas} parcelas` : 'a pronto', d.vendaFutura ? `${d.vendaFutura}% de venda futura` : ''].filter(Boolean).join(' · ');
  const contrato = d.anos ? `${d.anos} ${d.anos === 1 ? 'época' : 'épocas'}` : 'contrato a fechar';
  switch (m) {
    case 'mesa': return { momento: m, img, foco: '50% 40%', rotulo: 'Mesa de negociação', titulo: d.fase === 'jogador' ? 'Conversa com o agente' : 'Em conversa',
      texto: `${esc(d.meu.nome)} · ${esc(outro)} · ${esc(d.jogador.nome)}`, rodape: { tipo: 'barra', rotulo: `Interesse ${ladoOutro} · ${esc(d.resposta)}`, valor: d.interesse } };
    case 'contraproposta': return { momento: m, img, foco: '50% 55%', rotulo: 'Contraproposta', titulo: 'Termos em revisão',
      texto: d.fase === 'jogador' ? `${esc(d.jogador.nome)} · ${contrato}` : esc(termos), rodape: { tipo: 'barra', rotulo: `Acordo nos termos · ${esc(d.resposta)}`, valor: d.interesse } };
    case 'leilao': return { momento: m, img, foco: '80% 45%', rotulo: 'Leilão', titulo: d.rivais.length > 1 ? `${d.rivais.length} clubes na corrida` : 'Entrou um rival',
      texto: `${d.rivais.slice(0, 2).map(esc).join(' · ')}${d.rivais.length > 2 ? ` e mais ${d.rivais.length - 2}` : ''} ${d.rivais.length === 1 ? 'também quer' : 'também querem'} ${esc(d.jogador.nome)}`,
      rodape: { tipo: 'contagem', rotulo: d.diasJanela !== null ? `A janela fecha em ${d.diasJanela} ${d.diasJanela === 1 ? 'dia' : 'dias'}` : 'Janela fechada: pré-acordo', dir: fMotion(d.pedido) } };
    case 'assinatura': return { momento: m, img, foco: '72% 50%', rotulo: 'Assinatura', titulo: 'Contrato em assinatura',
      texto: `${esc(d.jogador.nome)} · ${contrato}`, rodape: { tipo: 'barra', rotulo: 'Documentos', valor: 100 } };
    case 'fechado': return { momento: m, img, foco: '52% 55%', rotulo: 'Negócio fechado', titulo: 'Acordo concluído',
      texto: `${esc(d.jogador.nome)} · ${nomePos(d.jogador.pos)} · ${d.tipo === 'livre' ? 'livre' : d.tipo === 'emprestimo' ? 'empréstimo' : fMotion(d.valor)}`, rodape: { tipo: 'fixo', esq: clube(d.meu), dir: d.anos ? `Contrato de ${contrato}` : '' } };
    case 'apresentacao': return { momento: m, img, foco: '52% 45%', rotulo: 'Apresentação', titulo: esc(d.jogador.nome),
      texto: `${nomePos(d.jogador.pos)} · ${d.jogador.idade} anos · ${fMotion(d.valor)}`, rodape: { tipo: 'fixo', esq: clube(d.meu), dir: d.outro ? `de ${esc(d.outro.nome)}` : '' }, destaque: escudo(d.meu.cores, 56, ' mo-esc-grande') };
    default: throw new Error(`Momento sem cena de negociação: ${m}`);
  }
}

export function cenaDivida(d: DadosMotionDivida, base = './img/motion/'): Cena {
  return { momento: 'divida', img: `${base}divida.webp`, foco: '40% 60%', rotulo: 'Renegociação de dívida', titulo: esc(d.credor),
    texto: `Prestação ${fMotion(d.prestacaoAntes)} → ${fMotion(d.prestacao)} · ${d.meses} meses · juro ${(d.juro * 100).toLocaleString('pt-PT', { maximumFractionDigits: 1 })}%`,
    rodape: d.prob !== null ? { tipo: 'barra', rotulo: `Director Financeiro${d.director ? `: ${esc(d.director)}` : ''} · probabilidade`, valor: Math.round(d.prob) } : { tipo: 'fixo', esq: clube(d.meu), dir: 'Sem Director Financeiro' } };
}

/** HTML da cena (a mesma estrutura do protótipo: imagem, véu, texto em escada, linha, rodapé). */
export function htmlCena(c: Cena): string {
  const r = c.rodape;
  const rod = r.tipo === 'barra' ? `<span>${r.rotulo}</span><span data-mo-n="${r.valor}">0%</span>`
    : r.tipo === 'contagem' ? `<span>${r.rotulo}</span><span>${r.dir}</span>`
    : `<span>${r.esq}</span><span>${r.dir}</span>`;
  return `<section class="mo-s mo-${c.momento}" aria-label="${esc(c.rotulo)}"><img src="${c.img}" alt="" style="object-position:${c.foco}" decoding="async"><div class="mo-v"></div>
    <div class="mo-t">${c.destaque ? `<div class="mo-dest">${c.destaque}</div>` : ''}<div class="mo-k">${c.rotulo}</div><h2>${c.titulo}</h2><p>${c.texto}</p><div class="mo-l${r.tipo === 'contagem' ? ' mo-l-cont' : ''}"></div><div class="mo-r">${rod}</div></div></section>`;
}
