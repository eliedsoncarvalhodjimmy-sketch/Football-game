// Motor 2D táctico — jogadas ensaiadas por estilo (docs/tactics/estilos, secções x.4; IDs do guia). Não são guiões:
// quando o gatilho aparece (a situação: o adversário, quem tem a bola, onde, o momento), a jogada sobe durante uns segundos
// os pesos de certas acções sem bola (por grupo de lugar), de certas opções do portador e dos passes para certos colegas.
// Se a situação deixar de servir (perde-se/ganha-se a bola), é abandonada.
// O CT do treinador na fase da jogada não a liga nem desliga (decisão do utilizador): dois treinadores com o mesmo estilo
// fazem as mesmas jogadas, mas o de CT mais alto fá-las com mais eficiência (a equipa compromete-se mais com os
// movimentos) e eficácia (os atributos-chave dos executantes sobem enquanto dura; com CT baixo descem).
import { JOGADAS, JOGADA_CT, type Jogada, type GrupoLugar } from '../../config/match2d/fase5.ts';
import { CAMPO_2D, TICK_S } from '../../config/match2d/fisica.ts';
import { aleatorio } from '../decision/rng.ts';
import { paraEquipa, dist } from './referencial.ts';
import { especialistaLancamento } from './bolaParada.ts';
import type { Estado2D, EstadoEquipa, Jogador2D, Equipa, Reposicao2D } from './tipos.ts';

const C = CAMPO_2D, MEIO = C.largura / 2;
const POR_ID = new Map(JOGADAS.map((j) => [j.id, j]));
const BOLA_PARADA = new Set(JOGADAS.filter((j) => j.fase === 'BOLA_PARADA').map((j) => j.id));

export function grupo(chave: string): GrupoLugar | null {
  if (chave === 'GR') return 'GR';
  if (/^DC/.test(chave)) return 'DC';
  if (/^(DD|DE|AD|AE)$/.test(chave)) return 'LAT';
  if (/^MDC/.test(chave)) return 'MDC';
  if (/^MC/.test(chave)) return 'MC';
  if (chave === 'MO') return 'MO';
  if (/^(ED|EE|MD|ME)$/.test(chave)) return 'EXT';
  if (/^PL/.test(chave)) return 'PL';
  return null;
}

/** Jogada activa da equipa (ou null). */
export function jogadaActiva(s: Estado2D, e: Equipa): Jogada | null {
  const a = s.equipas[e].jogada;
  return a && s.tick < a.ate ? POR_ID.get(a.id) ?? null : null;
}

/** Qualidade da execução pelo CT (−1 … 1): (CT da fase da jogada − mínimo) ÷ escala; sem CT, 0. */
export function qualidadeJogada(eq: EstadoEquipa, jg: Jogada): number {
  const v = eq.ct?.[jg.fase];
  if (v === undefined) return 0;
  return Math.max(-1, Math.min(1, (v - jg.ct_min) / JOGADA_CT.escala));
}

/** Reforço de um peso pela eficiência: 1 + (w − 1) × (1 + eficiência × q). */
const reforco = (w: number, q: number) => (w === 1 ? 1 : Math.max(0.05, 1 + (w - 1) * (1 + JOGADA_CT.eficiencia * q)));

/** Peso extra de uma acção sem bola para j (1 sem jogada). */
export function pesoJogadaAccao(s: Estado2D, j: Jogador2D, accao: string): number {
  const jg = jogadaActiva(s, j.equipa), g = grupo(j.chave);
  const w = (jg && g && jg.accoes?.[g]?.[accao]) || 1;
  return w === 1 ? 1 : reforco(w, qualidadeJogada(s.equipas[j.equipa], jg!));
}

/** Peso extra de uma opção do portador (e do receptor do passe). */
export function pesoJogadaOpcao(s: Estado2D, e: Equipa, tipo: string, receptor?: Jogador2D): number {
  const jg = jogadaActiva(s, e);
  if (!jg) return 1;
  const q = qualidadeJogada(s.equipas[e], jg), g = receptor ? grupo(receptor.chave) : null;
  return reforco(jg.opcoes?.[tipo] ?? 1, q) * reforco((g && jg.receptores?.[g]) || 1, q);
}

/** Eficácia: mudança de atributos da jogada activa (pontos por atributo, por grupo de lugar), ou null. */
export function atributosJogada(s: Estado2D, e: Equipa): { atributos: Jogada['atributos']; delta: number } | null {
  const jg = jogadaActiva(s, e);
  if (!jg) return null;
  const delta = qualidadeJogada(s.equipas[e], jg) * JOGADA_CT.atributo;
  if (!delta) return null;
  const nucleo = jg.comBola ? JOGADA_CT.nucleo.comBola : JOGADA_CT.nucleo.semBola;
  return { atributos: { ...jg.atributos, TODOS: [...(jg.atributos.TODOS ?? []), ...nucleo] }, delta };
}

/** Contexto para os gatilhos. */
export interface ContextoJogada { passeAtrasAdv: boolean; bolaLongaNoAr: boolean }

/** O gatilho de cada jogada (a situação descrita no guia), para a equipa e. */
function gatilho(id: string, s: Estado2D, e: Equipa, cx: ContextoJogada): boolean {
  const eq = s.equipas[e], adv = s.equipas[e === 0 ? 1 : 0], comBola = s.posse === e;
  const dono = s.bola.dono ? s.jogadores.find((j) => j.id === s.bola.dono) ?? null : null;
  const b = paraEquipa(e, s.bola.p), largo = Math.abs(b.y - MEIO);
  const g = dono ? grupo(dono.chave) : null, meu = !!dono && dono.equipa === e, deles = !!dono && dono.equipa !== e;
  const advs = s.jogadores.filter((o) => o.equipa !== e && o.chave !== 'GR');
  const nossos = (gr: GrupoLugar) => s.jogadores.filter((p) => p.equipa === e && grupo(p.chave) === gr);
  const advPerto = (r: number, p = s.bola.p) => advs.filter((o) => dist(o.p, p) < r).length;
  const trans = eq.fase === 'TRANS_DEF_ATQ';
  const lateralAtras = () => nossos('LAT').some((l) => { const q = paraEquipa(e, l.p); return q.x < b.x && Math.sign(q.y - MEIO) === Math.sign(b.y - MEIO) && dist(l.p, s.bola.p) < 18; });
  const passeAdv = s.bola.passe && s.bola.equipaUltima !== e ? s.bola.passe : null;
  switch (id) {
    // Tiki-Taka
    case 'TIKI-01': return meu && (g === 'GR' || g === 'DC') && b.x < 30 && advPerto(25) >= 2;
    case 'TIKI-02': return meu && (g === 'MC' || g === 'MDC') && b.x > 40 && b.x < 75 && nossos('PL').some((p) => advPerto(3, p.p) > 0);
    case 'TIKI-03': return meu && g === 'EXT' && b.x > 65 && largo > 14 && lateralAtras();
    // Gegenpressen
    case 'GEGEN-01': return deles && g === 'LAT' && largo > MEIO - 8;
    case 'GEGEN-02': return deles && cx.passeAtrasAdv && (g === 'DC' || g === 'GR');
    case 'GEGEN-03': return comBola && trans && eq.xRecuperacao > C.comprimento - 35;
    case 'GEGEN-04': return meu && (g === 'EXT' || g === 'LAT') && b.x > 65 && largo > 16 && advPerto(5) === 0;
    // Contra-ataque
    case 'CONTRA-01': return comBola && trans && eq.xRecuperacao > 30 && eq.xRecuperacao < 70 && adv.bloco.linhaDefX > 40;
    case 'CONTRA-02': return meu && b.x > 65 && largo < 20 && nossos('PL').filter((p) => paraEquipa(e, p.p).x > 70).length >= 2;
    case 'CONTRA-03': return comBola && trans && (g === 'MC' || g === 'MDC') && adv.bloco.linhaDefX > 38;
    case 'CONTRA-04': return meu && (g === 'GR' || g === 'DC') && b.x < 35 && advPerto(8) >= 1;
    // Catenaccio
    case 'CATEN-01': { if (!deles || b.x > 35) return false; const linha = Math.min(...nossos('DC').map((d) => paraEquipa(e, d.p).x)); return advs.some((o) => paraEquipa(e, o.p).x < linha - 1); }
    case 'CATEN-02': return deles && b.x < 45 && advs.filter((o) => paraEquipa(e, o.p).x < 35).length >= 3;
    case 'CATEN-03': return comBola && trans && eq.xRecuperacao < 35;
    // Jogo Directo
    case 'DIRETO-01': return meu && (g === 'GR' || g === 'DC') && b.x < 40 && nossos('PL').some((p) => advPerto(4, p.p) === 0);
    case 'DIRETO-02': return meu && (g === 'EXT' || g === 'LAT') && b.x > 65 && largo > 14;
    case 'DIRETO-04': return meu && b.x < 60 && advs.some((o) => grupo(o.chave) === 'LAT' && paraEquipa(e, o.p).x < 52);
    // Pelas Alas
    case 'ALAS-01': return meu && g === 'EXT' && largo > 16 && b.x > 45 && b.x < 75 && lateralAtras();
    case 'ALAS-02': return meu && g === 'EXT' && b.x > 68 && largo > 8 && largo < 24 && advPerto(4) <= 1;
    case 'ALAS-03': return meu && (g === 'MC' || g === 'MDC' || g === 'DC') && Math.abs(adv.bloco.centroY - MEIO) > 6;
    case 'ALAS-04': return meu && (g === 'EXT' || g === 'LAT') && b.x > 88 && largo > 10;
    // Futebol Total
    case 'TOTAL-01': return meu && g === 'LAT' && b.x > 40 && advPerto(6) >= 1;
    case 'TOTAL-02': return meu && g === 'DC' && b.x < 50 && advPerto(10) === 0 && adv.bloco.linhaDefX < 35;
    case 'TOTAL-03': return meu && b.x > 60 && nossos('PL').some((p) => advPerto(4, p.p) >= 2);
    case 'TOTAL-04': return deles && (g === 'GR' || g === 'DC') && b.x > 65;
    // Bloco Médio-Baixo
    case 'BLOCO-01': return !comBola && passeAdv?.tipo === 'MUDANCA_FLANCO';
    case 'BLOCO-02': return !comBola && !!passeAdv && (passeAdv.tipo === 'PASSE_LONGO' || passeAdv.tipo === 'PASSE_PROGRESSIVO') && paraEquipa(e, passeAdv.destino).x < 40;
    case 'BLOCO-03': return comBola && trans && eq.xRecuperacao > 35 && eq.xRecuperacao < 65;
    default: return false;
  }
}

/** Avalia as jogadas da equipa e (a cada 0,5 s): termina a activa se deixou de servir; activa uma nova no início de um
 *  gatilho (uma vez por gatilho, com a probabilidade da jogada). Devolve a jogada activada, se houver. */
export function avaliarJogadas(s: Estado2D, e: Equipa, cx: ContextoJogada, semente: string, antes: Set<string>): Jogada | null {
  const eq = s.equipas[e];
  const act = jogadaActiva(s, e);
  if (act && (act.comBola ? s.posse !== e : s.posse === e)) eq.jogada = null;
  else if (!act && eq.jogada) eq.jogada = null;
  const agora = new Set<string>();
  let nova: Jogada | null = null;
  for (const jg of JOGADAS) {
    if (BOLA_PARADA.has(jg.id) || !jg.estilos.includes(eq.estilo)) continue;
    if (!gatilho(jg.id, s, e, cx)) continue;
    agora.add(jg.id);
    if (antes.has(jg.id) || eq.jogada || nova) continue;
    if (aleatorio(`${semente}|jogada|${e}|${jg.id}|${s.tick}`) < jg.prob) nova = jg;
  }
  antes.clear(); for (const k of agora) antes.add(k);
  if (nova) eq.jogada = { id: nova.id, ate: s.tick + Math.round(nova.duracao_s / TICK_S), desde: s.tick };
  return nova;
}

/** Jogadas de bola parada (no início da reposição): canto ou livre lateral a favor (TIKI-04, BLOCO-04), lançamento no
 *  terço final (DIRETO-03) e canto/livre lateral contra (CATEN-04). Activa-as e devolve-as (com a variante do canto). */
export function jogadasBolaParada(s: Estado2D, r: Reposicao2D, semente: string): { e: Equipa; jg: Jogada }[] {
  const out: { e: Equipa; jg: Jogada }[] = [];
  const loc = paraEquipa(r.equipa, r.local);
  const lateral = r.tipo === 'livre' && loc.x > 72 && Math.abs(loc.y - MEIO) > 14;
  for (const e of [0, 1] as Equipa[]) {
    const eq = s.equipas[e], nosso = r.equipa === e;
    for (const jg of JOGADAS) {
      if (!BOLA_PARADA.has(jg.id) || !jg.estilos.includes(eq.estilo)) continue;
      const serve = jg.id === 'CATEN-04' ? !nosso && (r.tipo === 'canto' || lateral)
        : jg.id === 'DIRETO-03' ? nosso && r.tipo === 'lancamento' && loc.x > 70 && !!especialistaLancamento(s, e) // Prompt 13: só com especialista
        : jg.id === 'BLOCO-04' ? nosso && (r.tipo === 'canto' || lateral)
        : nosso && r.tipo === 'canto';
      if (!serve || aleatorio(`${semente}|jogadaBP|${e}|${jg.id}|${s.tick}`) >= jg.prob) continue;
      eq.jogada = { id: jg.id, ate: s.tick + Math.round(jg.duracao_s / TICK_S), desde: s.tick };
      out.push({ e, jg });
      break;
    }
  }
  return out;
}

/** Linha defensiva: ajuste da jogada activa (m), reforçado ou atenuado pela eficiência. */
export function linhaJogada(s: Estado2D, e: Equipa): number {
  const jg = jogadaActiva(s, e);
  if (!jg?.linha_m) return 0;
  return jg.linha_m * (1 + JOGADA_CT.eficiencia * qualidadeJogada(s.equipas[e], jg));
}
