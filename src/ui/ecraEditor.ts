// Editor de base de dados (Prompt 17, Paragem 1): pesquisa de jogadores e ficha editável, com o OVR, o valor e os avisos a
// recalcular em directo (prévia no worker, sem aplicar). Funciona antes da carreira (camada de edições) e dentro dela (comando,
// que marca o save como editado). Abre como folha sobre o ecrã actual, por isso serve telemóvel, tablet e PC.
import { pedir } from './motor.ts';
import { esc } from './ecras.ts';
import { recortarFoto } from './recorteFoto.ts';
import { verificarSenhaEditor, mudarSenhaEditor } from '../storage/edicoes.ts';
import { EDITOR } from '../config/editor.ts';
import type { Comando, Vista } from '../jogo/sessao.ts';
import type { EdicaoJogador } from '../editor/camada.ts';
import type { VistaEditorJogador, VistaEditorLista, FiltrosEditor } from '../editor/vistas.ts';

export interface ContextoEditor {
  /** Em carreira (comando que fica no registo e marca o save) ou antes dela (camada de edições). */
  carreira: boolean;
  /** Envia o comando ao worker; devolve false se falhou (o erro já foi mostrado). */
  comandar: (c: Comando) => Promise<boolean>;
  /** Abrir directamente a ficha deste jogador. */
  jogador?: string;
  /** A palavra-passe já foi pedida nesta abertura (antes de montar o mundo): não a pedir duas vezes seguidas. */
  desbloqueado?: boolean;
}

const NOME_GRUPO: Record<string, string> = { tecnico: 'Técnicos', bolas_paradas: 'Bolas paradas', mental: 'Mentais', fisico: 'Físicos', guarda_redes: 'Guarda-redes' };
const fE = (v: number) => `€${Math.round(v).toLocaleString('pt-PT')}`;
const fM = (v: number) => (Math.abs(v) >= 1e6 ? `€${(v / 1e6).toFixed(1).replace('.', ',')} M` : fE(v));

/** Pede a palavra-passe (sempre: o desbloqueio vale só para esta edição). Devolve true se estiver certa. */
export async function garantirDesbloqueio(): Promise<boolean> {
  return new Promise((ok) => {
    const fundo = document.createElement('div');
    fundo.className = 'ed-modal';
    const desenhar = (erro = '') => {
      fundo.innerHTML = `<form class="ed-caixa" autocomplete="off"><h3>Editor de base de dados</h3><p class="rot">Palavra-passe do editor (pedida sempre; guardar ou sair volta a trancar).</p>
        <input type="password" id="ed-senha" required autocomplete="off" aria-label="Palavra-passe do editor">${erro ? `<div class="en-erro" role="alert">${erro}</div>` : ''}
        <div class="ed-nav"><button type="button" class="btn" id="ed-cancela">Cancelar</button><button class="btn prim" type="submit">Abrir</button></div></form>`;
      const senha = fundo.querySelector<HTMLInputElement>('#ed-senha')!;
      senha.focus();
      fundo.querySelector('#ed-cancela')!.addEventListener('click', () => { fundo.remove(); ok(false); });
      fundo.querySelector('form')!.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (await verificarSenhaEditor(senha.value)) { fundo.remove(); ok(true); } else desenhar('Palavra-passe errada.');
      });
    };
    document.body.appendChild(fundo);
    desenhar();
  });
}

/** Janela para mudar a palavra-passe do editor. */
export function mudarSenhaUi() {
  const fundo = document.createElement('div');
  fundo.className = 'ed-modal';
  fundo.innerHTML = `<form class="ed-caixa" autocomplete="off"><h3>Mudar a palavra-passe do editor</h3>
    <label>Actual<input type="password" id="s-a" required></label><label>Nova (mínimo 4 caracteres)<input type="password" id="s-n" required minlength="4"></label><div class="en-erro" id="s-e" role="alert" hidden></div>
    <div class="ed-nav"><button type="button" class="btn" id="s-c">Cancelar</button><button class="btn prim" type="submit">Mudar</button></div></form>`;
  document.body.appendChild(fundo);
  fundo.querySelector('#s-c')!.addEventListener('click', () => fundo.remove());
  fundo.querySelector('form')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await mudarSenhaEditor((fundo.querySelector('#s-a') as HTMLInputElement).value, (fundo.querySelector('#s-n') as HTMLInputElement).value);
    if (ok) { fundo.remove(); alert('Palavra-passe do editor mudada.'); } else { const er = fundo.querySelector<HTMLElement>('#s-e')!; er.hidden = false; er.textContent = 'A palavra-passe actual está errada.'; }
  });
}

export async function abrirEditor(ctx: ContextoEditor) {
  if (!ctx.desbloqueado && !(await garantirDesbloqueio())) return;
  const fundo = document.createElement('div');
  fundo.className = 'ed-folha';
  fundo.setAttribute('role', 'dialog'); fundo.setAttribute('aria-label', 'Editor de base de dados');
  document.body.appendChild(fundo);
  document.body.classList.add('ed-aberto');
  const fechar = () => { fundo.remove(); document.body.classList.remove('ed-aberto'); };

  const filtros: FiltrosEditor = { tipo: 'jogador', pagina: 0 };
  const vista = async <T extends Vista['ecra']>(pedido: Parameters<typeof pedir<'vista'>>[0] extends infer P ? P extends { pedido: infer Q } ? Q : never : never) =>
    (await pedir<'vista'>({ tipo: 'vista', pedido })).vista as Extract<Vista, { ecra: T }>;

  // ------------------------------------------------------------------ lista
  async function lista() {
    const v = (await vista<'editorLista'>({ ecra: 'editorLista', filtros })).dados as VistaEditorLista;
    const num = (n: number | undefined) => (n === undefined ? '' : String(n));
    fundo.innerHTML = `<div class="ed-topo"><h2>Editor de base de dados</h2>${ctx.carreira ? '<span class="chip aviso" title="As edições em carreira marcam o save como editado (sem conquistas nem Hall da Fama).">Em carreira: save editado</span>' : '<span class="chip">Antes da carreira</span>'}
      <span style="flex:1"></span><button class="btn" id="ed-senha">Mudar palavra-passe</button><button class="btn" id="ed-fechar">Fechar</button></div>
      <div class="ed-filtros">
        <input id="f-q" type="search" placeholder="Nome…" value="${esc(filtros.q ?? '')}" aria-label="Nome">
        <select id="f-tipo" aria-label="Tipo"><option>Jogador</option><option disabled>Treinador (em breve)</option><option disabled>Staff (em breve)</option><option disabled>Clube (em breve)</option></select>
        <select id="f-pais" aria-label="País"><option value="">País</option>${v.paises.map((p) => `<option ${p === filtros.pais ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
        <select id="f-liga" aria-label="Liga"><option value="">Liga</option>${v.ligas.map((l) => `<option value="${esc(l.id)}" ${l.id === filtros.liga ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select>
        <input id="f-clube" type="search" placeholder="Clube…" value="${esc(filtros.clube ?? '')}" aria-label="Clube">
        <select id="f-pos" aria-label="Posição"><option value="">Posição</option>${['GR', 'DC', 'DD', 'DE', 'ALD', 'ALE', 'MDC', 'MC', 'MO', 'ED', 'EE', 'PL'].map((p) => `<option ${p === filtros.pos ? 'selected' : ''}>${p}</option>`).join('')}</select>
        <input id="f-imin" type="number" min="14" max="50" placeholder="Idade ≥" value="${num(filtros.idadeMin)}" aria-label="Idade mínima"><input id="f-imax" type="number" min="14" max="50" placeholder="Idade ≤" value="${num(filtros.idadeMax)}" aria-label="Idade máxima">
      </div>
      <div class="ed-conta">${v.total.toLocaleString('pt-PT')} jogadores · página ${v.pagina + 1} de ${v.paginas}</div>
      <div class="ed-tabela"><table><thead><tr><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th class="r">OVR</th><th>Clube</th><th>País</th><th></th></tr></thead><tbody>
      ${v.linhas.map((l) => `<tr class="clic" data-edita="${esc(l.id)}"><td><b>${esc(l.nome)}</b>${l.editado ? ' <span class="chip aviso">editado</span>' : ''}${l.foto ? ' <span class="chip">foto</span>' : ''}</td><td>${l.pos}</td><td class="r">${l.idade}</td><td class="r">${l.ovr}</td><td>${esc(l.clube)}</td><td>${esc(l.pais)}</td><td class="r"><button class="btn" data-edita="${esc(l.id)}">Editar</button></td></tr>`).join('') || '<tr><td colspan="7" class="muted">Nenhum jogador com estes filtros.</td></tr>'}
      </tbody></table></div>
      <div class="ed-nav"><button class="btn" id="ed-ant" ${v.pagina === 0 ? 'disabled' : ''}>‹ Anterior</button><button class="btn" id="ed-seg" ${v.pagina >= v.paginas - 1 ? 'disabled' : ''}>Seguinte ›</button></div>`;
    fundo.querySelector('#ed-fechar')!.addEventListener('click', fechar);
    fundo.querySelector('#ed-senha')!.addEventListener('click', mudarSenhaUi);
    const txt = (id: string) => (fundo.querySelector<HTMLInputElement>(id)!).value.trim();
    const int = (id: string) => { const t = txt(id); return t ? Number(t) : undefined; };
    let tempo = 0;
    const refiltrar = (agora = false) => {
      clearTimeout(tempo);
      tempo = window.setTimeout(() => {
        Object.assign(filtros, { q: txt('#f-q') || undefined, pais: txt('#f-pais') || undefined, liga: txt('#f-liga') || undefined, clube: txt('#f-clube') || undefined, pos: txt('#f-pos') || undefined, idadeMin: int('#f-imin'), idadeMax: int('#f-imax'), pagina: 0 });
        void lista().then(() => { if (!agora) (fundo.querySelector('#f-q') as HTMLInputElement | null)?.focus(); });
      }, agora ? 0 : 300);
    };
    for (const id of ['#f-q', '#f-clube', '#f-imin', '#f-imax']) fundo.querySelector(id)!.addEventListener('input', () => refiltrar());
    for (const id of ['#f-pais', '#f-liga', '#f-pos']) fundo.querySelector(id)!.addEventListener('change', () => refiltrar(true));
    fundo.querySelector('#ed-ant')!.addEventListener('click', () => { filtros.pagina = (filtros.pagina ?? 0) - 1; void lista(); });
    fundo.querySelector('#ed-seg')!.addEventListener('click', () => { filtros.pagina = (filtros.pagina ?? 0) + 1; void lista(); });
    fundo.querySelectorAll<HTMLElement>('[data-edita]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); void ficha(b.dataset.edita!); }));
  }

  // ------------------------------------------------------------------ ficha
  async function ficha(id: string) {
    const v = (await vista<'editorJogador'>({ ecra: 'editorJogador', id })).dados as VistaEditorJogador;
    const orig = v.valores;
    let foto: string | undefined; // undefined = não mexer; '' = remover; resto = nova foto
    let potLivre = false;
    const emFm = v.fonte === 'fm27';
    const campo = (rot: string, corpo: string) => `<label class="ed-c"><span>${rot}</span>${corpo}</label>`;
    const num = (k: string, val: number, min: number, max: number, extra = '') => `<input type="number" data-f="${k}" value="${val}" min="${min}" max="${max}" inputmode="numeric" ${extra}>`;
    const grupos = ['tecnico', 'bolas_paradas', 'mental', 'fisico', 'guarda_redes'];
    fundo.innerHTML = `<div class="ed-topo"><button class="btn" id="ed-volta">‹ Lista</button><h2>${esc(v.nome)}</h2><span class="rot">${esc(v.clube)}</span><span style="flex:1"></span><button class="btn" id="ed-fechar">Fechar</button></div>
      <div class="ed-ficha">
        <div class="ed-form">
          <section class="ed-sec"><h3>Foto</h3><div class="ed-foto"><div class="ed-fotoprev" id="ed-fp">${v.foto ? `<img src="${esc(v.foto)}" alt="">` : '<span class="rot">sem foto</span>'}</div>
            <div class="ed-fotobtn">${emFm ? `<label class="btn" style="cursor:pointer">Mudar foto<input type="file" accept="image/*" id="ed-ficheiro" hidden></label><button class="btn" id="ed-tirafoto">Remover foto</button>` : '<span class="rot">As fotos só se usam com os dados privados (FM27). No modo publicável o jogo mostra os rostos genéricos.</span>'}</div></div></section>
          <section class="ed-sec"><h3>Dados</h3><div class="ed-grelha">
            ${campo('Nome', `<input type="text" data-f="nome" value="${esc(orig.nome)}" maxlength="60">`)}
            ${campo('Nacionalidade', `<select data-f="nacionalidade">${v.paises.map((p) => `<option ${p === orig.nacionalidade ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>`)}
            ${campo('Data de nascimento', `<input type="date" data-f="nascimento" value="${orig.nascimento}">`)}
            ${campo('Altura (cm)', num('altura_cm', orig.altura_cm, 120, 230))}
            ${campo('Peso (kg)', num('peso_kg', orig.peso_kg, 35, 150))}
            ${campo('Pé esquerdo (1–20)', num('pe_esquerdo', orig.pe_esquerdo, 1, 20))}
            ${campo('Pé direito (1–20)', num('pe_direito', orig.pe_direito, 1, 20))}
            ${campo('Posição natural', `<select data-f="posicao">${v.posicoes.map((p) => `<option value="${p.id}" ${p.id === orig.posicao ? 'selected' : ''}>${p.id} · ${esc(p.nome)}</option>`).join('')}</select>`)}
            ${campo(`Potencial (1–100)${v.potencialBloqueado ? ' · bloqueado em carreira' : ''}`, `${num('potencial', orig.potencial, 1, 100, v.potencialBloqueado ? 'disabled' : '')}${v.potencialBloqueado ? '<label class="ed-pl"><input type="checkbox" id="ed-potlivre"> Desbloquear o potencial</label>' : ''}`)}
          </div></section>
          <section class="ed-sec"><h3>Familiaridade com as posições (1–20)</h3><div class="ed-grelha ed-peq">${v.posicoes.map((p) => campo(p.id, num(`fam:${p.id}`, orig.fam[p.id] ?? 1, 1, 20))).join('')}</div></section>
          ${grupos.map((g) => `<section class="ed-sec"><h3>${NOME_GRUPO[g]}</h3><div class="ed-grelha ed-peq">${v.atributos.filter((a) => a.grupo === g).map((a) => campo(esc(a.nome) + (a.derivado ? ' <small>(calculado)</small>' : ''), num(`atr:${a.id}`, orig.atr[a.id], 1, 20, a.derivado ? 'disabled' : ''))).join('')}</div></section>`).join('')}
          <section class="ed-sec"><h3>Atributos ocultos</h3><div class="ed-grelha ed-peq">${v.ocultos.map((o) => campo(esc(o.nome), num(`ocu:${o.id}`, orig.ocu[o.id], 1, 20))).join('')}</div></section>
        </div>
        <aside class="ed-res" id="ed-res" aria-live="polite"></aside>
      </div>
      <div class="ed-nav ed-fim"><span class="en-erro" id="ed-erro" role="alert" hidden></span><button class="btn" id="ed-cancela">Cancelar</button><button class="btn prim" id="ed-grava">Guardar</button></div>`;
    const ler = (): EdicaoJogador => {
      const e: EdicaoJogador = {}, atr: Record<string, number> = {}, ocu: Record<string, number> = {}, fam: Record<string, number> = {};
      fundo.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-f]').forEach((el) => {
        const k = el.dataset.f!;
        if (k.startsWith('atr:') || k.startsWith('ocu:') || k.startsWith('fam:')) {
          const [t, id] = k.split(':'), val = Number(el.value);
          const antes = t === 'atr' ? orig.atr[id] : t === 'ocu' ? orig.ocu[id] : orig.fam[id];
          if (!el.disabled && val !== antes) (t === 'atr' ? atr : t === 'ocu' ? ocu : fam)[id] = val;
        } else if (!el.disabled) {
          const val: string | number = el.type === 'number' ? Number(el.value) : el.value;
          if (val !== (orig as unknown as Record<string, string | number>)[k]) (e as Record<string, unknown>)[k] = val;
        }
      });
      if (Object.keys(atr).length) e.atr = atr;
      if (Object.keys(ocu).length) e.ocu = ocu;
      if (Object.keys(fam).length) e.fam = fam;
      if (foto !== undefined) e.foto = foto;
      return e;
    };
    // Prévia em directo: o worker calcula sem aplicar.
    let seq = 0, tempo = 0;
    const desenharRes = (r: VistaEditorJogador) => {
      const ovr = r.resultado.ovr, melhor = Math.max(...Object.values(ovr));
      fundo.querySelector('#ed-res')!.innerHTML = `<div class="ed-ovr"><b>${r.resultado.ovrNat}</b><span>OVR natural</span></div>
        <div class="ed-lin">Potencial <b>${r.resultado.potencial}</b></div><div class="ed-lin">Idade <b>${Math.floor(r.idade)}</b></div><div class="ed-lin">Valor de mercado <b>${fM(r.resultado.valor)}</b> <small>(calculado)</small></div>
        <h4>OVR por posição</h4><div class="ed-barras">${Object.entries(ovr).map(([p, o]) => `<div><span>${p}</span><i style="width:${Math.round((o / Math.max(melhor, 1)) * 100)}%"></i><b>${o}</b></div>`).join('')}</div>
        ${r.avisos.length ? `<h4>Avisos</h4><ul class="ed-av">${r.avisos.map((a) => `<li>${esc(a)}</li>`).join('')}</ul><div class="rot">Avisos não bloqueiam: podes guardar na mesma.</div>` : ''}
        <h4>Só leitura</h4><div class="ed-lin">Contrato até <b>${r.leitura.contrato ?? '—'}</b></div><div class="ed-lin">Salário anual <b>${fE(r.leitura.salario)}</b></div><div class="ed-lin">Clube <b>${esc(r.clube)}</b></div>`;
    };
    const prever = () => {
      clearTimeout(tempo);
      tempo = window.setTimeout(async () => {
        const n = ++seq, previa = ler();
        delete previa.foto;
        try {
          const r = (await vista<'editorJogador'>({ ecra: 'editorJogador', id, previa })).dados as VistaEditorJogador;
          if (n === seq) desenharRes(r);
        } catch (e) { const er = fundo.querySelector<HTMLElement>('#ed-erro')!; er.hidden = false; er.textContent = (e as Error).message; }
      }, 150);
    };
    desenharRes(v);
    fundo.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('input', () => { fundo.querySelector<HTMLElement>('#ed-erro')!.hidden = true; prever(); }));
    fundo.querySelector('#ed-potlivre')?.addEventListener('change', (e) => {
      potLivre = (e.target as HTMLInputElement).checked;
      if (potLivre && !confirm('Alterar o potencial em carreira marca o save como editado. Continuar?')) { potLivre = false; (e.target as HTMLInputElement).checked = false; return; }
      fundo.querySelector<HTMLInputElement>('[data-f="potencial"]')!.disabled = !potLivre;
    });
    fundo.querySelector('#ed-ficheiro')?.addEventListener('change', async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      (e.target as HTMLInputElement).value = '';
      if (!f) return;
      const url = await recortarFoto(f);
      if (url) { foto = url; fundo.querySelector('#ed-fp')!.innerHTML = `<img src="${url}" alt="">`; }
    });
    fundo.querySelector('#ed-tirafoto')?.addEventListener('click', () => { foto = ''; fundo.querySelector('#ed-fp')!.innerHTML = '<span class="rot">sem foto</span>'; });
    fundo.querySelector('#ed-fechar')!.addEventListener('click', fechar);
    for (const b of ['#ed-volta', '#ed-cancela']) fundo.querySelector(b)!.addEventListener('click', () => void lista());
    fundo.querySelector('#ed-grava')!.addEventListener('click', async () => {
      const campos = ler();
      if (!Object.keys(campos).length) { void lista(); return; }
      if (ctx.carreira && !confirm('Editar em carreira marca este save como editado (sem conquistas nem Hall da Fama). Continuar?')) return;
      // Guardar volta a trancar: fecha o editor; a edição seguinte pede de novo a palavra-passe.
      if (await ctx.comandar({ tipo: 'editarJogador', id, campos, ...(potLivre ? { potencialLivre: true } : {}) })) { fechar(); alert('Edição guardada. O editor voltou a trancar.'); }
    });
  }

  if (ctx.jogador) await ficha(ctx.jogador); else await lista();
}

export { EDITOR };

/** Definições → Editor: abrir o editor (em carreira) e mudar a palavra-passe. */
export const htmlDefinicoesEditor = () => `<section class="c s12 ed-def"><h3>Editor de base de dados</h3>
  <p class="rot">Altera jogadores (atributos, dados, foto) por cima da base. As edições marcam o save como editado. Pede a palavra-passe sempre que abres o editor; guardar ou sair volta a trancar.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn prim" id="ed-abrir">Abrir o editor</button><button class="btn" id="ed-mudar">Mudar a palavra-passe</button></div></section>`;

export function ligarDefinicoesEditor(el: HTMLElement, ctx: ContextoEditor, depois: () => void) {
  el.querySelector('#ed-abrir')?.addEventListener('click', () => void abrirEditor(ctx));
  el.querySelector('#ed-mudar')?.addEventListener('click', () => { mudarSenhaUi(); depois(); });
}
