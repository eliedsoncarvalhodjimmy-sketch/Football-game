// Prompt 27: HTML de cada passo da cerimónia (puro: sem DOM, testável). Aspecto do protótipo aprovado: fundo preto e
// dourado, tipografia elegante, cartões com rosto, bandeira e escudo; linhas compactas para os ecrãs de 10.
import type { Passo, Fundo } from './guiao.ts';
import type { VistaCerimonia, NomeadoVista, PremioCerimonia } from '../../jogo/vistaCerimonia.ts';
import { CERIMONIA_CUTSCENE as CC } from '../../config/cerimonia.ts';

const EM = CC.emblema;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NOME_POS: Record<string, string> = { GR: 'Guarda-redes', DC: 'Defesa central', DD: 'Lateral direito', DE: 'Lateral esquerdo', ALD: 'Ala direito', ALE: 'Ala esquerdo', MDC: 'Médio defensivo', MC: 'Médio centro', MO: 'Médio ofensivo', ED: 'Extremo direito', EE: 'Extremo esquerdo', PL: 'Ponta-de-lança' };

/** Escudo: a interface passa a sua função (logo real ou genérico); por omissão um círculo com as cores do clube. */
export type FnEscudo = (cores: [string, string], w: number) => string;
const escudoSimples: FnEscudo = (c, w) => `<span class="cer-esc" style="width:${w}px;height:${w}px;background:linear-gradient(135deg,${c[0]} 50%,${c[1]} 50%)"></span>`;

/** Troféus desenhados em código (Golden Boy, Lev Yashin; a Bola de Ouro sem fotografia). */
export function trofeuSvg(premio: string | null, w = 120): string {
  const id = `g${premio ?? 'x'}`;
  if (premio === 'guarda_redes') return `<svg class="cer-trofeu" width="${w}" height="${w * 1.25}" viewBox="0 0 100 125" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#8d96a6"/><stop offset=".45" stop-color="#f4f7fb"/><stop offset="1" stop-color="#7a8292"/></linearGradient></defs>
    <path d="M30 20c0-8 40-8 40 0v34c0 14-9 22-20 22S30 68 30 54z" fill="url(#${id})"/><path d="M36 28h28M36 38h28M36 48h28M42 22v40M50 22v44M58 22v40" stroke="#5d6574" stroke-width="1.4" opacity=".6"/>
    <path d="M30 30c-10 0-14 6-12 14 2 7 8 10 12 10M70 30c10 0 14 6 12 14-2 7-8 10-12 10" fill="none" stroke="url(#${id})" stroke-width="4"/><rect x="44" y="76" width="12" height="18" fill="url(#${id})"/><path d="M28 94h44l6 16H22z" fill="url(#${id})"/><rect x="18" y="110" width="64" height="9" rx="2" fill="#2b2f37"/></svg>`;
  if (premio === 'golden_boy') return `<svg class="cer-trofeu" width="${w}" height="${w * 1.25}" viewBox="0 0 100 125" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#b0822a"/><stop offset=".5" stop-color="#fff0b8"/><stop offset="1" stop-color="#a77a22"/></linearGradient></defs>
    <circle cx="50" cy="16" r="8" fill="url(#${id})"/><path d="M38 34c4-8 20-8 24 0l6 26c-6 4-30 4-36 0z" fill="url(#${id})"/><path d="M40 36l-12 14M60 36l10-16" stroke="url(#${id})" stroke-width="5" stroke-linecap="round"/><path d="M44 60l-6 30M56 60l8 28" stroke="url(#${id})" stroke-width="6" stroke-linecap="round"/><circle cx="70" cy="94" r="7" fill="url(#${id})"/>
    <path d="M24 98h52l6 14H18z" fill="#2a2210"/><rect x="14" y="112" width="72" height="8" rx="2" fill="url(#${id})"/></svg>`;
  return `<svg class="cer-trofeu" width="${w}" height="${w * 1.25}" viewBox="0 0 100 125" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6cf"/><stop offset=".35" stop-color="#e8b83e"/><stop offset="1" stop-color="#6b4a0e"/></radialGradient></defs>
    <circle cx="50" cy="44" r="34" fill="url(#${id})"/><path d="M50 22l10 7-4 12H44l-4-12zM24 40l10-6 6 11-5 10-11-2zM76 40l-10-6-6 11 5 10 11-2zM38 66l6-9h12l6 9-6 8H44z" fill="#7a5512" opacity=".55"/>
    <path d="M26 84c6-8 42-8 48 0l8 24H18z" fill="#cfc3a0"/><path d="M30 88l6 8 6-6 8 10 8-9 6 7 6-8" stroke="#8b7d58" stroke-width="2" fill="none"/><rect x="14" y="108" width="72" height="10" rx="2" fill="#2a2210"/></svg>`;
}

/** Fundo do passo: fotografia (se existir no aparelho: build com os dados reais) com o troféu em código por baixo. */
export function htmlFundo(f: Fundo, premio: string | null, base: string, comFotos: boolean): string {
  if (!f) return '';
  const desenho = `<div class="cer-fundo-svg">${trofeuSvg(premio ?? 'melhor_do_mundo', 220)}</div>`;
  // As fotografias são da Bola de Ouro: nos outros prémios fica o troféu desenhado.
  const foto = comFotos && (premio === null || premio === 'melhor_do_mundo') ? `<img class="cer-foto cer-foto-${f}" src="${base}premios/${f}.jpg" alt="">` : '';
  return desenho + foto;
}

const st = (v: number | string | null, l: string) => `<div class="cer-st"><b>${v ?? '—'}</b><span>${l}</span></div>`;
const titulos = (p: NomeadoVista) => (p.titulos.length ? p.titulos.map((t) => `<i>🏆 ${esc(t)}</i>`).join('') : '<i>Sem títulos</i>');
const av = (p: NomeadoVista, cls = '') => `<span class="cer-av ${cls}">${p.rosto || ''}</span>`;
const pos = (p: NomeadoVista) => NOME_POS[p.pos] ?? p.pos;

/** Cartão completo de um jogador (rosto, bandeira, escudo; nome, idade, clube, posição; estatísticas e títulos). */
export function cartao(p: NomeadoVista, rotulo: string, escudo: FnEscudo = escudoSimples): string {
  const gr = p.gr;
  return `<div class="cer-card a${p.me ? ' me' : ''}"><div class="cer-rank cine"${rotulo.length > 3 ? ' style="font-size:28px"' : ''}>${rotulo}</div>
    <div class="cer-cara">${av(p)}<span class="cer-band" title="${esc(p.pais)}">${p.bandeira || esc(p.pais)}</span><span class="cer-escudo">${escudo(p.cores, EM.cartao)}</span></div>
    <div class="cer-nome">${esc(p.nome)}</div>
    <div class="cer-meta">${p.idade !== null ? `${p.idade} anos · ` : ''}${esc(p.clube)} · ${esc(pos(p))}</div>
    <div class="cer-stats${gr ? ' gr' : ''}">${st(p.j, 'Jogos')}${st(p.g, 'Golos')}${st(p.a, 'Assist.')}${gr ? st(gr.cs, 'Sem sofrer') + st(gr.gs, 'Sofridos') + st(gr.df, 'Defesas') + st(gr.pen, 'Pen. def.') : ''}</div>
    <div class="cer-tit">${titulos(p)}</div></div>`;
}

/** Linha compacta (ecrãs de 10 e pódios): posição, rosto, nome, idade, clube, posição em campo, J/G/A e títulos. */
export function linha(p: NomeadoVista, atraso = 0, escudo: FnEscudo = escudoSimples, comLugar = true): string {
  return `<div data-k="${esc(p.k)}" class="cer-row a${p.me ? ' me' : ''}" style="animation-delay:${atraso}s">${comLugar ? `<span class="p">${p.lugar}</span>` : ''}${av(p)}
    <div class="d"><div class="n">${p.bandeira ? `${p.bandeira} ` : ''}${esc(p.nome)}</div><small>${p.idade !== null ? `${p.idade} anos · ` : ''}${escudo(p.cores, EM.linha)} ${esc(p.clube)}</small><small>${esc(pos(p))}${p.titulos.length ? ` · ${p.titulos.map(esc).join(', ')}` : ''}</small></div>
    <div class="s">${p.j ?? '—'} J<br>${p.g ?? '—'} G · ${p.a ?? '—'} A<br>🏆 ${p.titulos.length}</div></div>`;
}

/** HTML do passo. `fotos`: há fotografias do troféu no aparelho. */
export function htmlPasso(S: Passo, v: VistaCerimonia, escudo: FnEscudo = escudoSimples): string {
  const pr: PremioCerimonia | undefined = v.premios.find((p) => p.id === S.premio);
  const L = pr?.lista ?? [];
  const em = (lugar: number) => L[lugar - 1];
  switch (S.t) {
    case 'titulo':
      return `<div class="in a"><div class="cer-sub">${esc(S.sub)}</div><h1 class="cine">${S.titulo}</h1>${S.premio && S.premio !== 'melhor_do_mundo' ? `<div class="cer-trofeu-t">${trofeuSvg(S.premio, 110)}</div>` : ''}</div>`;
    case 'transicao':
      return `<div class="in cer-transicao"><h2 class="cine a" style="animation-delay:.8s">Agora, o momento<br>mais alto da noite...</h2></div>`;
    case 'nomeados': {
      const az = [...L].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
      const muitos = az.length > 5;
      return `<div class="in"><h2 class="cine">Os ${az.length} nomeados</h2><div class="cer-sub">${esc(pr?.nome ?? '')}</div><div class="${muitos ? 'cer-grid' : ''}">${az.map((p, i) => `<div data-k="${esc(p.k)}" data-nom="1" class="cer-row a${p.me ? ' me' : ''}" style="animation-delay:${(i * (muitos ? 0.08 : 0.4)).toFixed(2)}s">${av(p)}<div class="d"><div class="n">${p.bandeira ? `${p.bandeira} ` : ''}${esc(p.nome)}</div><small>${p.idade !== null ? `${p.idade} anos · ` : ''}${esc(pos(p))}</small><small>${escudo(p.cores, EM.linha)} ${esc(p.clube)}</small></div></div>`).join('')}</div></div>`;
    }
    case 'lista': {
      const xs: NomeadoVista[] = [];
      for (let l = S.ate; l >= S.de; l--) if (em(l)) xs.push(em(l));
      return `<div class="in"><h2 class="cine">${esc(S.titulo)}</h2>${xs.map((p, i) => linha(p, i * CC.tempos.entrada_linha, escudo)).join('')}</div>`;
    }
    case 'cartao':
      return em(S.lugar) ? `<div class="in">${cartao(em(S.lugar), `${S.lugar}.º`, escudo)}</div>` : '<div class="in"></div>';
    case 'suspense': {
      const dois = S.lugares.length === 2;
      // Ordem dos lugares no ecrã sem revelar nada: o 1.º nunca fica sempre no mesmo sítio.
      const ordem = dois ? ((em(1)?.nome ?? '') < (em(2)?.nome ?? '') ? [1, 2] : [2, 1]) : [2, 1, 3];
      const slot = (l: number) => { const p = em(l); if (!p) return ''; return `<div class="cer-slot${dois ? ' dois' : ' pulse'}">${av(p)}<b>${dois ? `${esc(p.nome)}<br><small>${escudo(p.cores, EM.linha)} ${esc(p.clube)}</small>` : '?'}</b></div>`; };
      return `<div class="in"><h2 class="cine">${esc(S.texto)}</h2><div class="cer-slots">${ordem.map(slot).join('')}</div></div>`;
    }
    case 'vence':
      return `<div class="in"><h2 class="cine a">${esc(pr?.nome ?? '')} ${v.ano}</h2><div class="cer-sub a">O vencedor é...</div>${em(1) ? cartao(em(1), '★', escudo) : ''}${em(2) ? `<div class="cer-sub a">2.º lugar</div>${linha(em(2), 0.6, escudo)}` : ''}</div>`;
    case 'resumo':
      return `<div class="in"><h2 class="cine" style="margin-bottom:12px">Vencedores ${v.ano}</h2>${[...v.premios].reverse().map((p) => `<div class="cer-card cer-podio a" style="--ac:${p.cor}"><h2 class="cine">${esc(p.nome)}</h2>${p.lista.slice(0, 3).map((x) => linha(x, 0, escudo)).join('')}</div>`).join('')}
        <div class="cer-fim"><button class="cer-btn" data-cer="rever">Rever cerimónia</button><button class="cer-btn main" data-cer="fechar">Fechar</button></div></div>`;
  }
}
