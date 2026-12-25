// Supertaças (18/12/2026): quem joga cada uma, a partir da época anterior. Funções puras sobre o mundo.
import { SUPERTACAS, type CfgSupertaca } from '../../config/supertacas.ts';
import type { World } from '../world.ts';
import type { RegistoEpoca } from '../history.ts';
import type { Temporada } from './temporada.ts';
import type { RondaSupertaca } from '../competitions/supertaca.ts';

/**
 * 1.ª época: a classificação da última época real do histórico (campeão, vice, 3.º, 4.º, quando o nome existe no mundo),
 * completada pela reputação; a taça da época anterior não está no histórico (sem vencedor conhecido: entra o seguinte
 * da liga). No modo gerado não há histórico real: só a reputação.
 */
export function baseSupertacasInicial(w: World) {
  w.baseSupertacas.clear();
  for (const p of w.pacotes) {
    const l1 = w.ligas[p.ligas[0]];
    const id = l1.regras.id;
    const real = w.historico?.real.get(id)?.at(-1);
    const ordem: number[] = [];
    if (real) for (const n of [real.campeao, real.vice, real.terceiro, real.quarto]) {
      const c = n ? clubeDaLiga(w, n, l1.clubes) : null;
      if (c !== null && !ordem.includes(c)) ordem.push(c);
    }
    for (const c of [...l1.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])) if (!ordem.includes(c)) ordem.push(c);
    w.baseSupertacas.set(id, { ordem, taca: null });
  }
}

/** Clube da liga com este nome do histórico: o nome canónico, ou um nome do clube que o contenha (ex.: "Sporting" →
 *  "Sporting CP"); só entre os clubes da liga (evita homónimos de outros países, como o Barcelona do Equador). */
function clubeDaLiga(w: World, nome: string, clubes: number[]): number | null {
  const c = w.historico!.clubeDoNome(nome);
  if (c !== null && clubes.includes(c)) return c;
  const n = norm(nome);
  const cand = clubes.filter((x) => [w.clubes[x].nome, w.clubes[x].nome_curto].some((y) => y && (norm(y) === n || norm(y).split(' ').includes(n))));
  return cand.length === 1 ? cand[0] : null;
}
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Passagem de época: classificação final (campeão primeiro) e a final da taça principal de cada país deste calendário. */
export function actualizarBaseSupertacas(w: World, t: Temporada, reg: RegistoEpoca) {
  for (const p of t.pacotes) {
    const id = w.ligas[p.ligas[0]].regras.id;
    const tabela = reg.tabelas[id]?.map((l) => l.clube) ?? [];
    const camp = reg.campeoes[id];
    const principal = p.tacas.find((x) => !x.secundaria);
    const tc = principal ? reg.tacas[principal.id] : undefined;
    w.baseSupertacas.set(id, { ordem: camp === undefined ? tabela : [camp, ...tabela.filter((x) => x !== camp)], taca: tc ? [tc.vencedor, tc.finalista] : null });
  }
}

/**
 * Participantes por ordem [campeão, vencedor da taça, vice, finalista da taça] (formato a quatro) ou [campeão, vencedor da
 * taça] (final). Um lugar repetido ou desconhecido passa ao seguinte da classificação da liga. Só clubes ainda em jogo.
 */
export function participantesSupertaca(w: World, cfg: CfgSupertaca): number[] {
  const activo = (c: number | undefined): c is number => c !== undefined && c >= 0 && w.liga[c] >= 0;
  if (cfg.id === SUPERTACAS.europeia.id) {
    const [a, b] = SUPERTACAS.europeia.de.map((d) => w.detentores.get(d));
    return activo(a) && activo(b) && a !== b ? [a, b] : [];
  }
  const base = w.baseSupertacas.get(cfg.liga);
  if (!base) return [];
  const ordem = base.ordem.filter(activo);
  const quer = cfg.formato === 'quatro' ? [ordem[0], base.taca?.[0], ordem[1], base.taca?.[1]] : [ordem[0], base.taca?.[0]];
  const out: number[] = [];
  for (const c of quer) if (activo(c) && !out.includes(c)) out.push(c); else out.push(-1);
  // Lugares vagos: os seguintes da liga (pela ordem da classificação).
  let k = 0;
  for (let i = 0; i < out.length; i++) {
    if (out[i] >= 0) continue;
    while (k < ordem.length && out.includes(ordem[k])) k++;
    if (k < ordem.length) out[i] = ordem[k++];
  }
  return out.filter((c) => c >= 0).length === out.length ? out : [];
}

/** Supertaças do calendário de uma época: as nacionais dos pacotes da época e a europeia (se o calendário tiver UEFA). */
export function supertacasDaEpoca(w: World, ligas: Set<string>, comUEFA: boolean): { cfg: CfgSupertaca; participantes: number[] }[] {
  const out: { cfg: CfgSupertaca; participantes: number[] }[] = [];
  for (const cfg of [...(comUEFA ? [SUPERTACAS.europeia] : []), ...SUPERTACAS.nacionais.filter((s) => ligas.has(s.liga))]) {
    const p = participantesSupertaca(w, cfg);
    if (p.length >= 2) out.push({ cfg, participantes: p });
  }
  return out;
}

/**
 * Supertaças a meio da semana em que um participante já joga para a sua liga (as divisões de baixo têm jornadas à terça e à
 * quarta) ou outra supertaça passam para a semana livre seguinte. `livres`: semanas de meio da semana sem continentais nem
 * selecções, por ordem. Sem semana livre, fica a data do config. Altera `rondas`.
 */
export function adiarSupertacas(sups: { participantes: number[]; rondas: RondaSupertaca[] }[], jogosMeio: { casa: number; fora: number; semana: number }[], livres: number[]) {
  const quem = new Set(sups.flatMap((s) => s.participantes)), ocupadas = new Map<number, Set<number>>();
  const marcar = (c: number, s: number) => { let x = ocupadas.get(c); if (!x) ocupadas.set(c, (x = new Set())); x.add(s); };
  for (const j of jogosMeio) for (const c of [j.casa, j.fora]) if (quem.has(c)) marcar(c, j.semana);
  for (const x of sups) {
    // As outras supertaças dos mesmos clubes, na data em que estão neste momento.
    const outras = new Set(sups.filter((y) => y !== x && y.participantes.some((c) => x.participantes.includes(c))).flatMap((y) => y.rondas.map((r) => r.semana)));
    const cheia = (s: number) => x.participantes.some((c) => ocupadas.get(c)?.has(s));
    let anterior = -1;
    x.rondas = x.rondas.map((r) => {
      let s = r.semana;
      if (r.dias.every((d) => d < 5) && (cheia(s) || s <= anterior)) s = livres.find((l) => l > Math.max(r.semana, anterior) && !cheia(l) && !outras.has(l)) ?? s;
      anterior = s;
      return s === r.semana ? r : { ...r, semana: s };
    });
  }
}
