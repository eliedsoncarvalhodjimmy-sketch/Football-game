// Prompt 27: progresso da cerimónia no aparelho (localStorage, nunca no save de jogo). Se a aplicação fechar a meio, a
// cerimónia retoma no início do mesmo bloco; depois de chegar ao quadro-resumo (ou de a saltar) fica vista.
import { CERIMONIA_CUTSCENE as CC } from '../../config/cerimonia.ts';

export interface Armazenamento { getItem(k: string): string | null; setItem(k: string, v: string): void }
interface Estado { chave: string; passo: number; vistas: string[] }

const arm = (a?: Armazenamento): Armazenamento | null => a ?? (typeof localStorage !== 'undefined' ? localStorage : null);
function ler(a?: Armazenamento): Estado {
  try { const x = JSON.parse(arm(a)?.getItem(CC.chave_progresso) ?? 'null') as Estado | null; if (x && Array.isArray(x.vistas)) return { chave: String(x.chave ?? ''), passo: Number.isFinite(x.passo) ? x.passo : 0, vistas: x.vistas.filter((k) => typeof k === 'string') }; } catch { /* estado estragado: começa do zero */ }
  return { chave: '', passo: 0, vistas: [] };
}
function gravar(e: Estado, a?: Armazenamento) { try { arm(a)?.setItem(CC.chave_progresso, JSON.stringify({ ...e, vistas: e.vistas.slice(-40) })); } catch { /* sem armazenamento: não retoma */ } }

/** Passo onde ia a cerimónia `chave` (0 se não ia a meio). */
export function passoGuardado(chave: string, a?: Armazenamento): number { const e = ler(a); return e.chave === chave ? e.passo : 0; }
export function guardarPasso(chave: string, passo: number, a?: Armazenamento) { const e = ler(a); gravar({ ...e, chave, passo }, a); }
/** A cerimónia já foi vista (chegou ao quadro-resumo)? */
export function cerimoniaVista(chave: string, a?: Armazenamento): boolean { return ler(a).vistas.includes(chave); }
/** Carreira nova numa ranhura: esquece o que lá foi visto antes (chaves com este prefixo). */
export function esquecerCerimonias(prefixo: string, a?: Armazenamento) {
  const e = ler(a), meu = e.chave.startsWith(prefixo);
  gravar({ chave: meu ? '' : e.chave, passo: meu ? 0 : e.passo, vistas: e.vistas.filter((k) => !k.startsWith(prefixo)) }, a);
}
export function marcarVista(chave: string, a?: Armazenamento) {
  const e = ler(a);
  gravar({ chave: '', passo: 0, vistas: e.vistas.includes(chave) ? e.vistas : [...e.vistas, chave] }, a);
}
