// Linhas vivas (DECISIONS 241): sair da linha para marcar, reorganização dos colegas, erro de posição pelo Posicionamento
// e o número de jogadores que atacam a área ao cruzamento.
import { LINHAS_VIVAS as LV } from '../../config/match2d/fase3.ts';
import { TICK_S, CAMPO_2D as C } from '../../config/match2d/fisica.ts';
import { aleatorio } from '../decision/rng.ts';
import { paraEquipa, paraAbsoluto, dist } from './referencial.ts';
import type { Equipa, Estado2D, Jogador2D, V2 } from './tipos.ts';
import { EFEITOS as EF } from '../../config/accoes.ts';

const at = (j: Jogador2D, k: string) => (j.attrs as Record<string, number | undefined>)[k] ?? 10;
/** Jogadores da última linha (defesas e alas de uma linha de 5). */
export const daLinha = (j: Jogador2D) => /^(DD|DE|DC|AD|AE)/.test(j.chave);
/** Fora da linha agora (a marcar, pressionar ou cobrir longe da âncora). */
export const foraDaLinha = (j: Jogador2D) => daLinha(j) && (j.accao === 'MARCAR' || j.accao === 'PRESSIONAR' || j.accao === 'COBRIR') && dist(j.p, j.ancora) > LV.fora_m;

/** Erro de posição pelo Posicionamento (desliza devagar; 0 com Posicionamento 20). No referencial absoluto. */
export function erroPosicionamento(semente: string, tick: number, j: Jogador2D, factor = 1): V2 {
  if (j.chave === 'GR') return { x: 0, y: 0 };
  // Prompt 13: `factor` = comunicação do GR (erros colectivos) × concentração do jogador nos últimos 15 minutos.
  const m = (LV.erro_pos_m * Math.max(0, 20 - at(j, 'pos'))) / 19 * factor * (tick * TICK_S >= EF.concentracao.fim_jogo_minuto * 60 ? 1 + (EF.concentracao.fim_jogo_factor - 1) * Math.max(0, Math.min(1.5, (20 - at(j, 'con')) / 10)) : 1);
  if (m <= 0) return { x: 0, y: 0 };
  const per = Math.round(LV.erro_periodo_s / TICK_S), k = Math.floor(tick / per), f = (tick % per) / per;
  const r = (n: number, eixo: string) => aleatorio(`${semente}|pos|${j.id}|${eixo}|${n}`) * 2 - 1;
  return { x: m * (r(k, 'x') * (1 - f) + r(k + 1, 'x') * f), y: 0.6 * m * (r(k, 'y') * (1 - f) + r(k + 1, 'y') * f) };
}

/**
 * Avançado livre na zona de um defesa (para sair da linha a marcá-lo): sem ninguém da equipa a menos de livre_m, à
 * frente da linha (até frente_max_m) e perto da âncora do defesa. Devolve o avançado e a ameaça da posição dele.
 */
export function avancadoLivre(s: Estado2D, j: Jogador2D): Jogador2D | null {
  const e = j.equipa, eq = s.equipas[e];
  if (!daLinha(j) || s.posse === e || eq.fase !== 'DEF_ORGANIZADA') return null;
  // Só um fora de cada vez (dois numa linha de 5).
  const linha = s.jogadores.filter((o) => o.equipa === e && daLinha(o));
  if (linha.filter((o) => o !== j && foraDaLinha(o)).length >= (linha.length >= 5 ? 2 : 1)) return null;
  const anc = paraEquipa(e, j.ancora), linhaX = eq.bloco.linhaDefX;
  let melhor: Jogador2D | null = null, dm = Infinity;
  for (const o of s.jogadores) {
    if (o.equipa === e || o.chave === 'GR' || o.id === s.bola.dono) continue;
    const q = paraEquipa(e, o.p);
    if (q.x < linhaX - 2 || q.x > linhaX + LV.frente_max_m || Math.abs(q.y - anc.y) > LV.zona_m || dist(o.p, s.bola.p) > LV.bola_max_m) continue;
    if (s.jogadores.some((c) => c.equipa === e && c !== j && dist(c.p, o.p) < LV.livre_m)) continue;
    const d = dist(o.p, j.ancora);
    if (d < dm) { dm = d; melhor = o; }
  }
  return melhor;
}

/**
 * Reorganização da linha (depois de calcular as âncoras): para cada defesa fora da linha, os colegas da linha fecham o
 * espaço (o vizinho mais, os outros menos), com o atraso e a qualidade do Posicionamento de cada um; se sai um central,
 * o médio defensivo mais perto baixa para o espaço.
 */
export function reorganizarLinha(s: Estado2D, e: Equipa) {
  const eq = s.equipas[e];
  if (s.posse === e || eq.mistura >= 0.5 || s.reposicao) return;
  const linha = s.jogadores.filter((j) => j.equipa === e && daLinha(j));
  const fora = linha.filter(foraDaLinha);
  if (!fora.length) return;
  for (const o of fora) {
    const t = (s.tick - o.accaoDesde) * TICK_S;
    const gap = paraEquipa(e, o.ancora);
    const resto = linha.filter((r) => !fora.includes(r)).sort((a, b) => Math.abs(paraEquipa(e, a.ancora).y - gap.y) - Math.abs(paraEquipa(e, b.ancora).y - gap.y));
    resto.forEach((r, k) => {
      if (t < LV.reage_base_s + (20 - at(r, 'pos')) * LV.reage_pos_s) return; // ainda não leu
      const a = paraEquipa(e, r.ancora), d = gap.y - a.y;
      const f = (k === 0 ? LV.fecha_vizinho : LV.fecha_outros) * (0.5 + 0.025 * at(r, 'pos'));
      const dy = Math.sign(d) * Math.min(Math.abs(d) * f, LV.fecha_max_m);
      // Quem fecha por dentro fica ligeiramente atrás (cobre as costas de quem saiu).
      r.ancora = paraAbsoluto(e, { x: a.x - (k === 0 ? 1 : 0), y: Math.max(1.5, Math.min(C.largura - 1.5, a.y + dy)) });
    });
    if (/^DC/.test(o.chave)) {
      const meds = s.jogadores.filter((m) => m.equipa === e && /^(MDC|MC)/.test(m.chave) && m.accao !== 'PRESSIONAR');
      const m = meds.sort((a, b) => dist(a.ancora, o.ancora) - dist(b.ancora, o.ancora))[0];
      if (m && t >= LV.reage_base_s + (20 - at(m, 'pos')) * LV.reage_pos_s) {
        const a = paraEquipa(e, m.ancora);
        m.ancora = paraAbsoluto(e, { x: a.x + (gap.x + 1 - a.x) * LV.trinco_baixa, y: a.y + (gap.y - a.y) * LV.trinco_baixa });
      }
    }
  }
}

/** Quantos atacam a área ao cruzamento: estilo (jogadores de ataque, quanto cruza), momento do jogo (mentalidade) e CT na fase. */
export function vagasArea(s: Estado2D, e: Equipa): number {
  const eq = s.equipas[e], ja = (eq.param.jogadoresAtaque[0] + eq.param.jogadoresAtaque[1]) / 2;
  const n = LV.area_base + LV.area_por_atacante * ja + LV.area_cruzamento * (eq.param.pesoCruzamento - 1) + LV.area_mentalidade * eq.mentalidade - LV.area_ct * eq.defice;
  return Math.max(1, Math.min(5, Math.round(n)));
}
