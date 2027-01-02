// Blocos que abrem e fecham (31/12/2026, pedido do utilizador): Scout, Mensagens, Staff e Plantel usam o mesmo. O que ele
// abriu ou fechou fica como estava quando o ecrã se redesenha e quando volta ao jogo (só no aparelho; não entra na gravação).
import { esc } from './ecras.ts';

const CHAVE = 'futceo-dobras', MAXIMO = 400;
const estado = new Map<string, boolean>();
try { for (const [k, v] of JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? '[]') as [string, boolean][]) estado.set(k, v); } catch { /* sem memória do aparelho: fica como de origem */ }
function guardar() {
  while (estado.size > MAXIMO) estado.delete(estado.keys().next().value!);
  try { globalThis.localStorage?.setItem(CHAVE, JSON.stringify([...estado])); } catch { /* idem */ }
}

export interface OpcoesDobra {
  /** Aberto de origem (enquanto o utilizador não mexer). */
  aberta?: boolean;
  /** Uma linha por baixo do título, visível com o bloco fechado. */
  resumo?: string;
  /** Etiqueta à direita (contagem, «nova»…), já em HTML. */
  chip?: string;
  /** Classes do bloco (de origem, um cartão a toda a largura). */
  classe?: string;
  /** O que fica à esquerda do título, já em HTML (rosto, ícone). */
  antes?: string;
}

export const dobraAberta = (id: string, omissao = false) => estado.get(id) ?? omissao;

/** O texto de um pedaço de HTML: uma etiqueta comprida passa para baixo do título no telemóvel. */
const textoDe = (h = '') => h.replace(/<[^>]*>/g, '').trim();

/** `titulo` e `resumo` em texto simples; `corpo` em HTML. */
export function dobra(id: string, titulo: string, corpo: string, o: OpcoesDobra = {}): string {
  return `<details class="dobra ${o.classe ?? 'c s12'}${textoDe(o.chip).length > 7 ? ' chip-longo' : ''}" data-dobra="${esc(id)}" ${dobraAberta(id, o.aberta) ? 'open' : ''}><summary>${o.antes ?? ''}<span class="dobra-t"><b>${esc(titulo)}</b>${o.resumo ? `<small>${esc(o.resumo)}</small>` : ''}</span>${o.chip ?? ''}<i class="dobra-s" aria-hidden="true"></i></summary><div class="dobra-c">${corpo}</div></details>`;
}

/** Botões «Abrir tudo» e «Fechar tudo» para os blocos cujo id começa por `prefixo`. */
export const botoesDobras = (prefixo: string) => `<span class="dobra-todas"><button class="btn mini" data-dobra-todas="${esc(prefixo)}|1">Abrir tudo</button><button class="btn mini" data-dobra-todas="${esc(prefixo)}|0">Fechar tudo</button></span>`;

/** Liga a memória dos blocos ao ecrã (uma vez por ecrã montado). */
export function ligarDobras(alvo: HTMLElement) {
  alvo.addEventListener('click', (ev) => {
    const cab = (ev.target as HTMLElement).closest('summary'), d = cab?.parentElement as HTMLDetailsElement | null | undefined;
    if (!d?.dataset.dobra) return;
    // O clique corre antes de o bloco mudar: fica o contrário do que está.
    estado.delete(d.dataset.dobra); estado.set(d.dataset.dobra, !d.open); guardar();
  });
  alvo.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-dobra-todas]');
    if (!b) return;
    const [prefixo, v] = b.dataset.dobraTodas!.split('|');
    alvo.querySelectorAll<HTMLDetailsElement>('details[data-dobra]').forEach((d) => { if (d.dataset.dobra!.startsWith(prefixo)) { d.open = v === '1'; estado.delete(d.dataset.dobra!); estado.set(d.dataset.dobra!, d.open); } });
    guardar();
  });
}
