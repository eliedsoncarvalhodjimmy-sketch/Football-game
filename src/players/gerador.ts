// Gerador de plantéis fictícios (determinístico, marcados "gerado").
// A qualidade de cada plantel vem da mesma força da Fase 1 (reputação × força desportiva
// da liga), para manter a hierarquia entre clubes e entre ligas.
import { Rng } from '../core/rng.ts';
import { ATRIBUTOS, N_ATR, N_OCU, N_ATR_BASE, N_OCU_BASE, IDX } from '../config/atributos.ts';
import { GRUPO_OVR, ESCALA_OVR } from '../config/ovr.ts';
import { OVR_FM } from '../config/fm27.ts';
import { PERFIL_NOVOS, PE_FRACO_DIST, PE_FRACO_AMBOS, OCULTOS_FM } from '../config/perfilAtributos.ts';
import { PAPEIS_DA_POSICAO, IDX_POS, N_POS, POSICOES, VIZINHANCA, type Posicao } from '../config/papeis.ts';
import { GERACAO_JOGADORES as G } from '../config/geracaoJogadores.ts';
import { FORCA } from '../config/forca.ts';
import { PlayerStore, PESOS_PAPEL, PESOS_OVR_POS, ovrContinuo } from './store.ts';
import { nomePessoa, nomeOrigem } from './nomesPessoas.ts';
import { PAISES_SCOUT, PERFIS_PAIS, QUALIDADES, EFEITO_PERFIL } from '../config/scoutingJovem.ts';
import type { World } from '../engine/world.ts';

const E_GR = new Uint8Array(N_ATR);
ATRIBUTOS.forEach((a, i) => { if (a.grupo === 'guarda_redes') E_GR[i] = 1; });

/** Vector de relevância (0–1) dos atributos para uma posição, com ênfase no papel preferido. */
const RELEVANCIA = new Map<number, Float32Array>();
function relevancia(pos: Posicao, papel: number): Float32Array {
  const chave = IDX_POS[pos] * 256 + papel, feita = RELEVANCIA.get(chave);
  if (feita) return feita;
  const papeis = PAPEIS_DA_POSICAO[pos];
  const v = new Float32Array(N_ATR);
  for (const r of papeis) for (let k = 0; k < N_ATR; k++) v[k] += (0.5 * PESOS_PAPEL[r][k]) / papeis.length;
  for (let k = 0; k < N_ATR; k++) v[k] += 0.5 * PESOS_PAPEL[papel][k];
  let m = 0;
  for (let k = 0; k < N_ATR; k++) m = Math.max(m, v[k]);
  for (let k = 0; k < N_ATR; k++) v[k] /= m;
  RELEVANCIA.set(chave, v);
  return v;
}

/** Pesos não nulos de cada papel (a soma dá exactamente o mesmo). */
const ESPARSOS = PESOS_PAPEL.map((v) => { const idx: number[] = [], p: number[] = []; for (let k = 0; k < N_ATR; k++) if (v[k] !== 0) { idx.push(k); p.push(v[k]); } return { idx: Int32Array.from(idx), p: Float64Array.from(p) }; });

/** Adequação média (1–20, contínua) aos papéis da posição. */
function adequacaoPosicao(atr: Float32Array, pos: Posicao): number {
  const papeis = PAPEIS_DA_POSICAO[pos];
  let s = 0;
  for (const r of papeis) {
    const { idx, p } = ESPARSOS[r];
    let x = 0;
    for (let k = 0; k < idx.length; k++) x += p[k] * atr[idx[k]];
    s += x;
  }
  return s / papeis.length;
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Pé fraco (1–20) sorteado da distribuição do FM27: só ≥ 15 nos ambidestros, só < 15 nos outros. */
function sortearPeFraco(r: Rng, ambos: boolean): number {
  let tot = 0;
  for (let v = 1; v <= 20; v++) if ((v >= PE_FRACO_AMBOS) === ambos) tot += PE_FRACO_DIST[v - 1];
  let u = r.next() * tot;
  for (let v = 1; v <= 20; v++) if ((v >= PE_FRACO_AMBOS) === ambos && (u -= PE_FRACO_DIST[v - 1]) < 0) return v;
  return ambos ? PE_FRACO_AMBOS : 8;
}

export interface OpcoesJogador {
  id: string;
  pais: string;
  pos: Posicao;
  /** Papel preferido (índice); por defeito um dos papéis da posição ao acaso. */
  papel?: number;
  idade: number;
  /** Dia de referência para a idade. */
  dia: number;
  /** OVR actual pretendido na posição natural. */
  ovr: number;
  potencial: number;
  clube: number;
  /** Jovens da academia e das missões: segue o perfil típico do país (tendência, não regra), sem subir o OVR. */
  perfilPais?: boolean;
  /** Prompt 24: país do banco de nomes (herança: origem da família), se diferente de `pais`. */
  paisNome?: string;
  /** Prompt 36: nome já conhecido (jovem que o olheiro viu antes de entrar no mundo). */
  nome?: string;
}

/** Qualidades típicas do país que o jogador segue (nenhuma em ~40% dos casos). Sorteio próprio por id (não mexe no rng). */
export function qualidadesPerfil(id: string, pais: string): string[] {
  const ps = PAISES_SCOUT[pais];
  if (!ps) return [];
  const r = Rng.de(0, 'perfil-pais', id);
  if (!r.chance(EFEITO_PERFIL.prob)) return [];
  const q = [...PERFIS_PAIS[ps.perfil]];
  r.shuffle(q);
  return q.slice(0, r.int(EFEITO_PERFIL.qualidades[0], EFEITO_PERFIL.qualidades[1]));
}

/** Atributos novos do modo gerado, com os índices já resolvidos. */
const NOVOS_GERADO = Object.entries(G.atributos_novos).map(([id, x]) => ({ k: IDX[id as keyof typeof IDX], c: x.c, desvio: x.desvio, de: Object.entries(x.de).map(([b, p]) => [IDX[b as keyof typeof IDX], p as number] as const) }));
const VIZINHOS = Object.fromEntries(POSICOES.map((p) => [p, Object.entries(VIZINHANCA[p] ?? {}).map(([q, x]) => [IDX_POS[q as Posicao], x![0], x![1]] as const)]));

/** Cria um jogador com atributos ajustados para o OVR pretendido. Devolve o índice. */
export function gerarJogador(st: PlayerStore, rng: Rng, o: OpcoesJogador): number {
  const i = st.novo(o.id, o.nome !== undefined ? o.nome : o.paisNome ? nomeOrigem(o.paisNome, rng) : nomePessoa(o.pais, rng), o.pais);
  const papeis = PAPEIS_DA_POSICAO[o.pos];
  const papel = o.papel ?? rng.pick(papeis);
  const rel = relevancia(o.pos, papel);
  const A = 1 + (19 * (clamp(o.ovr, 1, 100) - 1)) / 99;
  let mediaRel = 0, nRel = 0;
  for (let k = 0; k < N_ATR; k++) if (rel[k] > 0) { mediaRel += rel[k]; nRel++; }
  mediaRel /= nRel;
  const gr = o.pos === 'GR';
  const atr = new Float32Array(N_ATR);
  // Os 39 atributos de antes do Prompt 13 sorteiam-se como sempre (mesma ordem, mesmo gerador aleatório).
  for (let k = 0; k < N_ATR_BASE; k++) {
    if (rel[k] > 0) atr[k] = A + G.dispersao_chave * (rel[k] - mediaRel) * 2 + rng.normal(0, G.ruido_atributo);
    else if (!gr && E_GR[k]) atr[k] = rng.int(G.atributos_fora_de_posicao[0], G.atributos_fora_de_posicao[1]);
    else if (gr) atr[k] = A * 0.55 + rng.normal(0, G.ruido_atributo);
    else atr[k] = A - G.dispersao_chave * G.desconto_irrelevantes + rng.normal(0, G.ruido_atributo);
  }
  // Idade: jovens com menos força; veteranos com menos velocidade e aceleração.
  if (o.idade < 20) { atr[IDX.for] -= 2; atr[IDX.equ] -= 1; }
  if (o.idade > 30) for (const k of [IDX.ace, IDX.vel, IDX.agi]) atr[k] -= (o.idade - 30) * 0.6;
  // Perfil do país (só jovens da academia e das missões): soma pontos às qualidades típicas; o ajuste a seguir repõe o OVR.
  if (o.perfilPais) {
    const r = Rng.de(0, 'perfil-pontos', o.id);
    for (const q of qualidadesPerfil(o.id, o.pais)) for (const id of QUALIDADES[q] ?? []) { const k = ATRIBUTOS.findIndex((a) => a.id === id); if (k >= 0) atr[k] += r.int(EFEITO_PERFIL.pontos[0], EFEITO_PERFIL.pontos[1]); }
  }
  for (let k = 0; k < N_OCU_BASE; k++) st.ocu[i * N_OCU + k] = clamp(Math.round(rng.normal(G.ocultos.media, G.ocultos.desvio)), 1, 20);
  // Familiaridade.
  const nat = IDX_POS[o.pos];
  for (let p = 0; p < N_POS; p++) st.fam[i * N_POS + p] = gr || POSICOES[p] === 'GR' ? 1 : rng.int(1, 8);
  for (const [p, a, b] of VIZINHOS[o.pos]) st.fam[i * N_POS + p] = rng.int(a, b);
  st.fam[i * N_POS + nat] = rng.int(18, 20);
  st.posNat[i] = nat;
  st.papelPref[i] = papel;
  const u = rng.next();
  st.pe[i] = u < G.pe.direito ? 0 : u < G.pe.direito + G.pe.esquerdo ? 1 : 2;
  if (o.pos === 'DE' || o.pos === 'ALE' || (o.pos === 'EE' && papel === PAPEIS_DA_POSICAO.EE[0])) st.pe[i] = rng.chance(0.75) ? 1 : st.pe[i];
  if (!OVR_FM) {
    // Modo gerado: ajuste de sempre — desloca os atributos relevantes até a adequação média à posição bater no alvo.
    for (let it = 0; it < 8; it++) {
      for (let k = 0; k < N_ATR_BASE; k++) atr[k] = clamp(Math.round(atr[k]), 1, 20);
      const d = A - adequacaoPosicao(atr, o.pos);
      if (Math.abs(d) < 0.12) break;
      for (let k = 0; k < N_ATR_BASE; k++) if (rel[k] > 0) atr[k] += d;
    }
  }
  // Prompt 13 — o que o gerador antigo não tinha, com um sorteio próprio por id (não mexe no rng do mundo):
  // atributos novos, pés 1–20 e os ocultos novos.
  const r13 = Rng.de(0, 'atributos-p13', o.id);
  const alvo = clamp(o.ovr, 1, 100);
  const ca = (alvo - ESCALA_OVR.alfa) / ESCALA_OVR.beta;
  let fraco: number;
  if (OVR_FM) {
    // Modo fm27: perfil do FM27 por grupo de posições, em função do CA equivalente ao OVR pretendido.
    for (const [id, [a, b, dp]] of Object.entries(PERFIL_NOVOS[GRUPO_OVR[o.pos]])) atr[IDX[id as keyof typeof IDX]] = a + b * ca + r13.normal(0, dp);
    // Cantos e livres seguem as bolas paradas do gerador (o motor ainda lê "bolas paradas").
    if (!gr) { atr[IDX.can] = atr[IDX.bpa] + r13.normal(0, 1.5); atr[IDX.liv] = atr[IDX.bpa] + r13.normal(0, 1.5); }
    fraco = sortearPeFraco(r13, st.pe[i] === 2);
    for (let k = N_OCU_BASE; k < N_OCU; k++) {
      const [m, dp] = OCULTOS_FM[(['jsu', 'jim', 'ver'] as const)[k - N_OCU_BASE]];
      st.ocu[i * N_OCU + k] = clamp(Math.round(m + r13.normal(0, dp)), 1, 20);
    }
  } else {
    // Modo gerado: a partir dos atributos que já existem (regras em config/geracaoJogadores.ts), sem números do FM.
    for (const x of NOVOS_GERADO) {
      const k = x.k;
      if (!gr && E_GR[k]) { atr[k] = r13.int(G.atributos_fora_de_posicao[0], G.atributos_fora_de_posicao[1]); continue; }
      let v = x.c;
      for (const [b, p] of x.de) v += p * clamp(Math.round(atr[b]), 1, 20);
      atr[k] = v + r13.normal(0, x.desvio);
    }
    const pf = G.pe_fraco;
    fraco = st.pe[i] === 2 ? r13.int(pf.ambidestro[0], pf.ambidestro[1]) : clamp(Math.round(r13.normal(pf.media, pf.desvio)), 1, pf.maximo_nao_ambidestro);
    for (let k = N_OCU_BASE; k < N_OCU; k++) st.ocu[i * N_OCU + k] = clamp(Math.round(r13.normal(G.ocultos.media, G.ocultos.desvio)), 1, 20);
  }
  st.peEsq[i] = st.pe[i] === 1 ? 20 : fraco;
  st.peDir[i] = st.pe[i] === 1 ? fraco : 20;
  if (OVR_FM) {
    // Modo fm27 (fórmula do Prompt 13): desloca por igual todos os atributos (nos jogadores de campo, os de
    // guarda-redes ficam baixos), mantendo o perfil do papel, até o OVR contínuo bater no alvo.
    const q = PESOS_OVR_POS[nat];
    const livre = (k: number) => gr || !E_GR[k];
    let sens = 0;
    for (let k = 0; k < q.idx.length; k++) if (livre(q.idx[k])) sens += q.w[k];
    sens *= ESCALA_OVR.beta;
    for (let it = 0; it < 12; it++) {
      for (let k = 0; k < N_ATR; k++) atr[k] = clamp(Math.round(atr[k]), 1, 20);
      const d = alvo - ovrContinuo(atr, 0, fraco, nat);
      if (Math.abs(d) < 0.5) break;
      for (let k = 0; k < N_ATR; k++) if (livre(k)) atr[k] += d / sens;
    }
  }
  for (let k = 0; k < N_ATR; k++) st.atr[i * N_ATR + k] = clamp(Math.round(atr[k]), 1, 20);
  st.nasc[i] = Math.round(o.dia - o.idade * 365.25);
  st.clube[i] = o.clube;
  st.recalcular(i);
  st.pot[i] = clamp(Math.max(st.ovrNat(i), Math.round(o.potencial)), 1, 99);
  return i;
}

function idadeAleatoria(rng: Rng): number {
  const idades: number[] = [];
  const pesos: number[] = [];
  for (let a = G.idade_min; a <= G.idade_max; a++) { idades.push(a); pesos.push(G.peso_idade(a)); }
  let r = rng.next() * pesos.reduce((s, x) => s + x, 0);
  for (let k = 0; k < idades.length; k++) if ((r -= pesos[k]) < 0) return idades[k] + rng.next();
  return 26;
}

/** OVR-alvo dos titulares de um clube: a mesma força da Fase 1, numa escala de OVR. */
export function ovrAlvoClube(w: World, c: number): number {
  const l = w.liga[c];
  const fd = l >= 0 ? w.ligas[l].regras.forca_desportiva : 40;
  const forca = w.reputacao[c] * (FORCA.base + (FORCA.peso_forca_desportiva * fd) / 100);
  const alvo = G.ovr_base + G.ovr_por_forca * forca;
  const aj = l >= 0 && w.fonte === 'fm27' ? G.ajuste_liga[w.ligas[l].regras.id] : undefined;
  return aj ? aj.alvo_ref + (alvo - aj.ref) * aj.fator : alvo;
}

function paisEstrangeiro(rng: Rng, proprio: string): string {
  const ent = Object.entries(G.paises_estrangeiros).filter(([p, w]) => p !== proprio && w > 0);
  let r = rng.next() * ent.reduce((s, [, w]) => s + w, 0);
  for (const [p, w] of ent) if ((r -= w) < 0) return p;
  return ent[0][0];
}

/** Gera o plantel (~25) de um clube. Devolve os índices dos jogadores. */
export function gerarPlantel(w: World, st: PlayerStore, c: number, dia: number, rng: Rng, prefixo = w.clubes[c].id): number[] {
  const clube = w.clubes[c];
  const l = w.liga[c];
  const regras = l >= 0 ? w.ligas[l].regras : null;
  const L = ovrAlvoClube(w, c);
  const n = G.composicao.length;
  // Nacionalidades: mínimo de nacionais da liga; o resto estrangeiros conforme a riqueza.
  const minNac = regras?.plantel.minimo_nacionais ?? 0;
  const fracEstr = G.estrangeiros.base + (G.estrangeiros.peso_riqueza * (regras?.indice_riqueza ?? 0)) / 100;
  const nEstr = Math.min(n - minNac, Math.round(n * fracEstr));
  const estrangeiro = rng.shuffle(Array.from({ length: n }, (_, k) => k < nEstr));
  const ordem = new Map<string, number>();
  const out: number[] = [];
  G.composicao.forEach((slot, k) => {
    const pos: Posicao = slot === 'ED|EE' ? (rng.chance(0.5) ? 'ED' : 'EE') : slot;
    const o = ordem.get(pos) ?? 0;
    ordem.set(pos, o + 1);
    const idade = idadeAleatoria(rng);
    let t0 = L + (G.desvio_por_ordem[o] ?? G.desvio_por_ordem[G.desvio_por_ordem.length - 1]) + rng.normal(0, G.ruido_ovr);
    if (rng.chance(G.prob_craque)) t0 += G.bonus_craque;
    const t = clamp(t0 - G.atraso_jovem(idade) - G.atraso_veterano(idade), 15, 97);
    const pot = clamp(Math.max(t, t0 + 0.5 * G.margem_potencial(idade) + rng.normal(0, G.ruido_potencial)), t, 99);
    const pais = estrangeiro[k] ? paisEstrangeiro(rng, clube.pais) : clube.pais;
    out.push(gerarJogador(st, rng, { id: `${prefixo}_j${k + 1}`, pais, pos, idade, dia, ovr: t, potencial: pot, clube: c }));
  });
  return out;
}
