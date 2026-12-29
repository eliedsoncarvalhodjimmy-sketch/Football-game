// Galeria de rostos do editor (Prompt 34): os 384 rostos do pacote 2 e os 804 antigos, com filtros por papel, perfil, tom de pele,
// cabelo e barba. As imagens só carregam quando aparecem. Um rosto reservado mostra um cadeado e o nome do dono; escolhê-lo
// pede para o libertar (o dono volta ao rosto automático).
import { esc } from './ecras.ts';
import { ficheiroRosto2, ROSTOS_ANTIGOS, ROSTOS_NOVOS, type EtiquetaRosto } from '../players/rostosPacote2.ts';

const NOMES: Record<string, string> = {
  j: 'Jogador', s: 'Staff', arabe_magrebino: 'Árabe / magrebino', asia_oriental: 'Ásia oriental', claro_louro_ruivo: 'Claro, louro ou ruivo', claro_moreno: 'Claro, moreno', latino_mediterranico: 'Latino / mediterrânico',
  misto: 'Misto', negro: 'Negro', sudeste_asiatico: 'Sudeste asiático', sul_asiatico: 'Sul asiático', caracois: 'Caracóis', curto_liso: 'Curto liso', ondulado: 'Ondulado', rapado: 'Rapado', crespo_curto: 'Crespo curto', franja: 'Franja',
  trancas: 'Tranças', careca: 'Careca', dreads: 'Dreads', comprido: 'Comprido', afro: 'Afro', entradas: 'Entradas', moicano: 'Moicano', sem: 'Sem barba', por_fazer: 'Por fazer', cheia: 'Cheia', comprida: 'Comprida', bigode: 'Bigode', pera: 'Pêra',
};
const FILTROS = [['papel', 'Papel'], ['perfil', 'Perfil'], ['tom', 'Tom de pele'], ['cabelo', 'Cabelo'], ['barba', 'Barba']] as const;
const POR_PAGINA = 60;

/** Abre a galeria; devolve o caminho do rosto escolhido (`rostos2/…webp`) ou null. `donos`: rosto reservado → nome do dono. */
export function abrirGaleriaRostos(papel: 'j' | 's', donos: Record<string, string>): Promise<string | null> {
  return new Promise((ok) => {
    const todos: EtiquetaRosto[] = [...ROSTOS_NOVOS, ...ROSTOS_ANTIGOS];
    const f: Record<string, string> = { papel, perfil: '', tom: '', cabelo: '', barba: '', origem: 'novos' };
    let mostrar = POR_PAGINA;
    const fundo = document.createElement('div');
    fundo.className = 'ed-modal';
    fundo.setAttribute('role', 'dialog');
    fundo.setAttribute('aria-label', 'Escolher rosto');
    const fim = (r: string | null) => { fundo.remove(); ok(r); };
    const opcoes = (k: string) => [...new Set(todos.map((r) => String(r[k as keyof EtiquetaRosto])).filter(Boolean))].sort((a, b) => (NOMES[a] ?? a).localeCompare(NOMES[b] ?? b, 'pt'));
    const desenhar = () => {
      const l = todos.filter((r) => (f.origem === 'todos' || (f.origem === 'novos') === (r.id[0] === 'c')) && FILTROS.every(([k]) => !f[k] || String(r[k]) === f[k]));
      const rolo = fundo.querySelector('.gr-lista')?.scrollTop ?? 0;
      fundo.innerHTML = `<div class="ed-caixa gr-caixa"><div class="ed-topo"><h3>Escolher rosto</h3><span class="rot">${l.length} rostos</span><span style="flex:1"></span><button class="btn" id="gr-fechar">Fechar</button></div>
        <div class="gr-filtros"><label>Pacote<select data-gr="origem">${[['novos', 'Novos'], ['antigos', 'Antigos'], ['todos', 'Todos']].map(([v, t]) => `<option value="${v}" ${f.origem === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          ${FILTROS.map(([k, rot]) => `<label>${rot}<select data-gr="${k}"><option value="">Todos</option>${opcoes(k).map((v) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(NOMES[v] ?? v)}</option>`).join('')}</select></label>`).join('')}</div>
        <div class="gr-lista">${l.slice(0, mostrar).map((r) => `<button class="gr-rosto${r.reservado ? ' gr-res' : ''}" data-rosto="${r.id}" aria-label="Rosto ${r.id}${r.reservado ? `, reservado${donos[r.id] ? ` para ${esc(donos[r.id])}` : ''}` : ''}"><img src="${ficheiroRosto2(r.id)}" alt="" loading="lazy" decoding="async" width="72" height="86">${r.reservado ? `<span class="gr-dono">🔒 ${esc(donos[r.id] ?? 'Reservado')}</span>` : ''}</button>`).join('') || '<p class="rot">Nenhum rosto com estes filtros.</p>'}
          ${l.length > mostrar ? '<button class="btn gr-mais" id="gr-mais">Mostrar mais</button>' : ''}</div></div>`;
      fundo.querySelector('.gr-lista')!.scrollTop = rolo;
      fundo.querySelector('#gr-fechar')!.addEventListener('click', () => fim(null));
      fundo.querySelector('#gr-mais')?.addEventListener('click', () => { mostrar += POR_PAGINA; desenhar(); });
      fundo.querySelectorAll<HTMLSelectElement>('[data-gr]').forEach((s) => s.addEventListener('change', () => { f[s.dataset.gr!] = s.value; mostrar = POR_PAGINA; desenhar(); }));
      fundo.querySelectorAll<HTMLElement>('[data-rosto]').forEach((b) => b.addEventListener('click', () => {
        const r = todos.find((x) => x.id === b.dataset.rosto)!;
        if (r.reservado && !confirm(donos[r.id] ? `Este rosto está reservado para ${donos[r.id]}. Libertar e usar aqui? ${donos[r.id]} volta ao rosto automático.` : 'Este rosto está reservado. Libertar e usar aqui?')) return;
        fim(ficheiroRosto2(r.id));
      }));
    };
    document.body.appendChild(fundo);
    desenhar();
  });
}
