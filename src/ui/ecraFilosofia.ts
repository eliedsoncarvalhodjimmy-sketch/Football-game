// Escritório → Filosofia (31/12/2026): escolher a filosofia do clube e obrigar o staff a segui-la.
import type { VistaFilosofiaClube } from '../jogo/vistaFilosofiaClube.ts';
import { esc } from './ecras.ts';
import { avatarPessoa } from './avatarPessoa.ts';
import { dobra } from './dobra.ts';

const NIVEL = (v: number): [string, string] => (v >= 62 ? ['serve bem', 'bom'] : v >= 40 ? ['serve em parte', 'aviso'] : ['serve mal', 'mau']);
const TREINADOR: Record<string, [string, string]> = { mesmo: ['é a ideia do treinador', 'bom'], proximo: ['próxima da do treinador', 'info'], distante: ['longe da do treinador', 'aviso'] };
const barra = (v: number, tom: string) => `<div class="fil-barra" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, v))}%;background:var(--${tom})"></i></div>`;

export function htmlFilosofiaClube(v: VistaFilosofiaClube | null): string {
  if (!v) return '<section class="c"><div class="rot">O clube ainda não tem uma filosofia de jogo.</div></section>';
  const [np, tp] = NIVEL(v.plantel);
  const opcao = (o: VistaFilosofiaClube['opcoes'][number]) => {
    const actual = o.id === v.id, [n, t] = NIVEL(o.plantel), tr = o.treinador ? TREINADOR[o.treinador] : null;
    return `<button class="fil-op ${actual ? 'on' : ''}" data-fil-escolher="${o.id}" data-nome="${esc(o.nome)}" ${actual ? 'disabled aria-current="true"' : ''}><span class="fil-n"><b>${esc(o.nome)}</b><small>${esc(o.esquema)}</small></span><span class="fil-i">${esc(o.ideia)}</span>
      <span class="fil-p">Plantel: <b style="color:var(--${t})">${n}</b></span>${barra(o.plantel, t)}${actual ? '<span class="chip bom">Actual</span>' : tr ? `<span class="fil-tr" style="color:var(--${tr[1]})">${tr[0]}</span>` : ''}</button>`;
  };
  const pessoa = (p: VistaFilosofiaClube['pessoas'][number]) => `<div class="fil-pessoa"><span class="clic" data-membro-staff="${esc(p.id)}" role="link" tabindex="0" title="Ver o perfil">${avatarPessoa(p.nome, 40, p.foto, p.rosto)}</span>
    <div class="fil-quem"><b>${esc(p.nome)}</b><small>${esc(p.cargo)}</small></div>
    <div class="fil-est"><b>${esc(p.estilo)}</b>${p.encaixe === 'mesmo' ? '<small style="color:var(--bom)">Segue o clube</small>' : p.estado ? `<small>${esc(p.estado)}</small>` : `<small>Perante uma ordem: <b style="color:var(--${p.tom})">${p.animo.toLowerCase()}</b></small>`}</div>
    ${p.progresso !== null ? `<div class="fil-prog">${barra(p.progresso, 'info')}</div>` : ''}</div>`;
  return `<div class="grelha">
    <section class="c s12 fil-topo"><div class="rot">Filosofia do clube</div><h1>${esc(v.nome)}</h1><p>${esc(v.ideia)}</p>
      <div class="fil-kv"><span><small>Esquemas</small><b>${v.esquemas.map(esc).join(' · ')}</b></span><span><small>O plantel</small><b style="color:var(--${tp})">${np}</b></span><span><small>No staff</small><b>${v.seguem} de ${v.pessoas.length} seguem-na</b></span></div>
      <div class="rot">Risco: ${esc(v.risco)}</div></section>
    <section class="c s12"><h2>Quem a segue</h2>${v.pessoas.map(pessoa).join('')}
      <button class="btn prim fil-ordem" data-fil-impor="1" ${v.impedimento ? 'disabled' : ''}>Obrigar o staff a seguir</button>
      <div class="rot">${v.impedimento ? esc(v.impedimento) : 'Cada um responde à sua maneira: aceita, aceita só em parte ou recusa. Quem aceita demora semanas a mudar. Uma ordem gasta a tua relação com o treinador e, contrariado, ele perde moral.'}</div></section>
    ${dobra('fil-mudar', 'Mudar a filosofia do clube', `<div class="fil-grelha">${v.opcoes.map(opcao).join('')}</div><div class="rot" style="margin-top:10px">A filosofia guia a escolha dos próximos treinadores e pesa no entrosamento. Mudar de ideias muitas vezes sai caro: a equipa volta a aprender.</div>`, { resumo: `${v.opcoes.length} estilos, com o que o plantel dá para cada um` })}
  </div>`;
}
