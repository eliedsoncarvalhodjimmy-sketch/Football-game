// Aplica a camada de edições ao mundo (Prompt 17; DECISIONS 275). Corre no worker, depois de construir o mundo ou ao
// executar o comando `editarJogador`. Só mexe nos campos presentes na edição; recalcula adequação, OVR por posição e caches.
// O valor de mercado nunca se edita: sai sempre da fórmula do jogo.
import { ATRIBUTOS, IDX, IDX_OCU, N_ATR, N_OCU, OCULTOS, type IdAtributo } from '../config/atributos.ts';
import { IDX_POS, N_POS, N_PAPEIS, POSICOES } from '../config/papeis.ts';
import { PE_AMBOS_MIN, OVR_FM } from '../config/fm27.ts';
import { derivar } from '../fm27/jogador.ts';
import type { World } from '../engine/world.ts';
import type { PlayerStore } from '../players/store.ts';
import { valorMercado } from '../mercado/valor.ts';
import { fisicoEditado, fotosGaleria } from './runtime.ts';
import { validarJogador, type CamadaEdicoes, type EdicaoJogador } from './camada.ts';
import { aplicarEntidade, existeEntidade } from './entidades.ts';

const diaDe = (iso: string) => Math.round(new Date(`${iso}T00:00:00Z`).getTime() / 86400000);
const isoDe = (dia: number) => new Date(dia * 86400000).toISOString().slice(0, 10);
const ID_ATR = new Set<string>(ATRIBUTOS.map((a) => a.id));
const ID_OCU = new Set<string>(OCULTOS.map((o) => o.id));

/** Aplica uma edição a um jogador. Lança erro se o id não existir ou a edição for inválida (nada muda). */
export function aplicarJogador(w: World, id: string, e: EdicaoJogador): number {
  const st = w.jogadores!, j = st.idx(id);
  if (j === undefined) throw new Error(`Jogador desconhecido: ${id}.`);
  const erros = validarJogador(e);
  for (const k of Object.keys(e.atr ?? {})) if (!ID_ATR.has(k)) erros.push(`Atributo desconhecido: ${k}.`);
  for (const k of Object.keys(e.ocu ?? {})) if (!ID_OCU.has(k)) erros.push(`Atributo oculto desconhecido: ${k}.`);
  for (const k of [...Object.keys(e.fam ?? {}), ...(e.posicao ? [e.posicao] : [])]) if (!(k in IDX_POS)) erros.push(`Posição desconhecida: ${k}.`);
  if (erros.length) throw new Error(erros[0]);
  if (e.nome !== undefined) st.nomes[j] = e.nome.trim();
  if (e.nacionalidade !== undefined) st.pais[j] = st.codigoPais(e.nacionalidade);
  if (e.nascimento !== undefined) st.nasc[j] = diaDe(e.nascimento);
  if (e.altura_cm !== undefined || e.peso_kg !== undefined) fisicoEditado.set(id, { ...fisicoEditado.get(id), ...(e.altura_cm !== undefined ? { altura: e.altura_cm } : {}), ...(e.peso_kg !== undefined ? { peso: e.peso_kg } : {}) });
  if (e.pe_esquerdo !== undefined) st.peEsq[j] = e.pe_esquerdo;
  if (e.pe_direito !== undefined) st.peDir[j] = e.pe_direito;
  if (e.pe_esquerdo !== undefined || e.pe_direito !== undefined) st.pe[j] = Math.min(st.peEsq[j], st.peDir[j]) >= PE_AMBOS_MIN ? 2 : st.peEsq[j] > st.peDir[j] ? 1 : 0;
  if (e.atr) {
    for (const [k, v] of Object.entries(e.atr)) st.atr[j * N_ATR + IDX[k as IdAtributo]] = Math.round(v);
    if (OVR_FM) { const fatia = st.atr.slice(j * N_ATR, (j + 1) * N_ATR); derivar(fatia); st.atr.set(fatia, j * N_ATR); }
  }
  if (e.ocu) for (const [k, v] of Object.entries(e.ocu)) st.ocu[j * N_OCU + IDX_OCU[k as keyof typeof IDX_OCU]] = Math.round(v);
  if (e.posicao !== undefined) { st.posNat[j] = IDX_POS[e.posicao as keyof typeof IDX_POS]; st.fam[j * N_POS + st.posNat[j]] = 20; }
  if (e.fam) for (const [k, v] of Object.entries(e.fam)) st.fam[j * N_POS + IDX_POS[k as keyof typeof IDX_POS]] = Math.round(v);
  if (e.foto !== undefined && w.fonte === 'fm27') { if (e.foto) fotosGaleria.set(id, e.foto); else fotosGaleria.delete(id); }
  st.recalcular(j);
  // O potencial nunca fica abaixo do OVR natural; o tecto editado é o do utilizador (sem a regra do OVR, que o puxava para cima).
  if (e.potencial !== undefined) st.pot[j] = Math.max(1, Math.min(100, Math.round(e.potencial)));
  // Prompt 25: a edição do utilizador tem prioridade: o valor guardado é refeito já (sem esperar pela actualização
  // trimestral nem pela suavização).
  const vm = w.mercado?.valores;
  if (vm && j < vm.cap) vm.valor[j] = 0;
  w.motor?.cache.limpar();
  return j;
}

/** Aplica toda a camada (ao construir o mundo). Ids que já não existem, ou pessoas geradas noutra semente, ficam de fora e
 *  são devolvidos (quarentena: ficam na camada, não se perdem nem se ligam a outra pessoa). */
export function aplicarCamada(w: World, c: CamadaEdicoes | null | undefined, dia: number): string[] {
  const fora: string[] = [];
  for (const [id, e] of Object.entries(c?.jogador ?? {})) {
    if (w.jogadores!.idx(id) === undefined || (e._semente !== undefined && e._semente !== w.semente)) { fora.push(id); continue; }
    const { _semente: _s, ...sem } = e;
    aplicarJogador(w, id, sem);
  }
  // Clubes primeiro (as pessoas não dependem deles, mas a ordem fica fixa para o determinismo).
  for (const alvo of ['clube', 'treinador', 'staff'] as const) for (const [id, e] of Object.entries(c?.[alvo] ?? {})) {
    if (!existeEntidade(w, alvo, id, e)) { fora.push(`${alvo}:${id}`); continue; }
    aplicarEntidade(w, alvo, id, e, dia);
  }
  return fora;
}

/** Valores actuais do jogador, no formato da edição (para o formulário e para repor). */
export function valoresJogador(w: World, j: number): Required<Omit<EdicaoJogador, 'foto' | '_semente'>> {
  const st = w.jogadores!;
  const atr: Record<string, number> = {}, ocu: Record<string, number> = {}, fam: Record<string, number> = {};
  for (const a of ATRIBUTOS) atr[a.id] = st.atr[j * N_ATR + IDX[a.id]];
  for (const o of OCULTOS) ocu[o.id] = st.ocu[j * N_OCU + IDX_OCU[o.id]];
  for (let p = 0; p < N_POS; p++) fam[POSICOES[p]] = st.fam[j * N_POS + p];
  return {
    nome: st.nomes[j], nacionalidade: st.paises[st.pais[j]] ?? '', nascimento: isoDe(st.nasc[j]), altura_cm: 0, peso_kg: 0,
    pe_esquerdo: st.peEsq[j], pe_direito: st.peDir[j], atr, ocu, potencial: st.pot[j], posicao: POSICOES[st.posNat[j]], fam,
  };
}

interface Copia { atr: Uint8Array; ocu: Uint8Array; fam: Uint8Array; adeq: Uint8Array; ovr: Uint8Array; adeqMax: Uint8Array; nasc: number; pot: number; posNat: number; pe: number; peEsq: number; peDir: number }
const copiar = (st: PlayerStore, j: number): Copia => ({
  atr: st.atr.slice(j * N_ATR, (j + 1) * N_ATR), ocu: st.ocu.slice(j * N_OCU, (j + 1) * N_OCU), fam: st.fam.slice(j * N_POS, (j + 1) * N_POS),
  adeq: st.adeq.slice(j * N_PAPEIS, (j + 1) * N_PAPEIS), ovr: st.ovr.slice(j * N_POS, (j + 1) * N_POS), adeqMax: st.adeqMaxPos.slice(j * N_POS, (j + 1) * N_POS),
  nasc: st.nasc[j], pot: st.pot[j], posNat: st.posNat[j], pe: st.pe[j], peEsq: st.peEsq[j], peDir: st.peDir[j],
});
const repor = (st: PlayerStore, j: number, c: Copia) => {
  st.atr.set(c.atr, j * N_ATR); st.ocu.set(c.ocu, j * N_OCU); st.fam.set(c.fam, j * N_POS);
  st.adeq.set(c.adeq, j * N_PAPEIS); st.ovr.set(c.ovr, j * N_POS); st.adeqMaxPos.set(c.adeqMax, j * N_POS);
  st.nasc[j] = c.nasc; st.pot[j] = c.pot; st.posNat[j] = c.posNat; st.pe[j] = c.pe; st.peEsq[j] = c.peEsq; st.peDir[j] = c.peDir;
};

/** Resultado de uma edição sem a aplicar: OVR por posição, OVR natural, valor de mercado, idade e potencial. */
export function previaJogador(w: World, id: string, e: EdicaoJogador, dia: number) {
  const st = w.jogadores!, j = st.idx(id);
  if (j === undefined) throw new Error(`Jogador desconhecido: ${id}.`);
  const guardada = copiar(st, j), nome = st.nomes[j], pais = st.pais[j], fis = fisicoEditado.get(id), foto = fotosGaleria.get(id);
  const vm = w.mercado?.valores, valorGuardado = vm && j < vm.cap ? vm.valor[j] : 0;
  try {
    const { foto: _f, ...sem } = e;
    aplicarJogador(w, id, sem);
    return lerResultado(w, j, dia);
  } finally {
    repor(st, j, guardada); st.nomes[j] = nome; st.pais[j] = pais;
    if (vm && j < vm.cap) vm.valor[j] = valorGuardado;
    if (fis) fisicoEditado.set(id, fis); else fisicoEditado.delete(id);
    if (foto) fotosGaleria.set(id, foto); else fotosGaleria.delete(id);
    w.motor?.cache.limpar();
  }
}

export function lerResultado(w: World, j: number, dia: number) {
  const st = w.jogadores!;
  const ovr: Record<string, number> = {};
  for (let p = 0; p < N_POS; p++) ovr[POSICOES[p]] = st.ovr[j * N_POS + p];
  return { ovr, ovrNat: st.ovrNat(j), potencial: st.pot[j], valor: Math.round(valorMercado(w, j, dia)), idade: st.idade(j, dia) };
}
