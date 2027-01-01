// Passagem de época: classificações finais, subidas e descidas (incluindo
// play-offs, barragens e clubes exteriores), vagas continentais da época
// seguinte e actualização da reputação. Só corre depois de TODAS as
// competições terminarem.
import { Rng, hash32 } from '../../core/rng.ts';
import { REPUTACAO } from '../../config/reputacao.ts';
import { GERACAO } from '../../config/geracao.ts';
import type { World } from '../world.ts';
import type { Temporada } from './temporada.ts';
import { atribuirVagas, type EntradaLiga } from './qualify.ts';
import { coeficientesUEFA, rankingCoeficientes } from './coeficiente.ts';
import { FORA_DO_RANKING } from '../../config/coeficiente.ts';
import { gerarPlantel } from '../../players/gerador.ts';
import { gerarTreinador } from '../../coaches/gerador.ts';
import { afinarPlantel, corrigirDeriva } from '../../players/afinacao.ts';
import { renovarPlantel, registarReferencia } from '../../players/evolucao.ts';
import { exJogador } from '../../pessoas/carreira.ts';
import { bandaReputacao, gerarClube, clamp } from '../../gen/mundoFicticio.ts';
import { empacotarJogos, textoResultado, type Movimento, type RegistoEpoca, type RegistoContinental } from '../history.ts';
import { FaseLigaUEFA } from '../competitions/leaguePhase.ts';
import { SUPERTACAS } from '../../config/supertacas.ts';
import { actualizarBaseSupertacas } from './supertacas.ts';
import type { RegrasLiga } from '../../data/types.ts';
import type { MataMata } from '../competitions/matamata.ts';

function curva(u: number): number {
  const { a, p } = GERACAO.reputacao;
  return (1 - a) * (1 - u) + a * Math.pow(1 - u, p);
}

/** Alvo de reputação pela posição final, com reversão à média da banda da liga. */
function alvoPosicao(regras: RegrasLiga, pos: number, n: number): number {
  const [tecto, piso] = bandaReputacao(regras);
  const u = n === 1 ? 0 : (pos - 1) / (n - 1);
  let media = 0;
  for (let i = 0; i < n; i++) media += curva(n === 1 ? 0 : i / (n - 1));
  media /= n;
  const lambda = REPUTACAO.reversao_media;
  return piso + (tecto - piso) * ((1 - lambda) * curva(u) + lambda * media);
}

/** Alvo de reputação com o património (25/12/2026): abaixo dele, sobe uma fracção da diferença (só os grandes). */
export function alvoComPatrimonio(alvo: number, patrimonio: number, topoMundo = false): number {
  const H = REPUTACAO.historia;
  const peso = topoMundo ? REPUTACAO.topo_mundo.peso : H.peso_max * clamp((patrimonio - H.de) / (H.ate - H.de), 0, 1);
  return alvo >= patrimonio ? alvo : alvo + peso * (patrimonio - alvo);
}

/** Índices dos clubes com mais reputação (em caso de empate no último lugar, o de índice menor). */
export function topoDoMundo(reputacao: ArrayLike<number>, n = REPUTACAO.topo_mundo.clubes): Set<number> {
  return new Set(Array.from(reputacao, (r, x) => [r, x] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map((x) => x[1]));
}

/** Pontos por jogo nas últimas `epocas` épocas nesta liga (inclui a actual). */
function mediaPontos(clube: number, liga: string, epocas: number, actual: { pts: number; pj: number }, hist: RegistoEpoca[]): number {
  let pts = actual.pts, pj = actual.pj;
  for (const r of hist.slice(-(epocas - 1))) {
    const l = r.tabelas[liga]?.find((x) => x.clube === clube);
    if (l) { pts += l.pts; pj += l.pj; }
  }
  return pj ? pts / pj : 0;
}

const resMM = (m: MataMata) => ({ vencedor: m.vencedorFinal!, finalista: m.finalista!, final: textoResultado(m.jogoFinal, m.jogoFinal?.neutro === true) });

/** Registo de uma prova continental terminada (também para pagar os prémios antes do fecho da época). */
export function registoContinental(t: Temporada, id: string): RegistoContinental {
  const cc = t.continentais.get(id)!, fases: Record<number, string> = {};
  for (const e of cc.equipas) fases[e.clube] = cc.faseDe(e.clube);
  return {
    ...resMM(cc instanceof FaseLigaUEFA ? cc.final : cc.ko), fases,
    tabela: cc instanceof FaseLigaUEFA ? [cc.classificacao()] : cc.grupos.map((g) => cc.classificacao(g)),
    qualificados: t.participantes.get(id) ?? [],
  };
}

/** O que os prémios de uma época precisam de saber: tabelas, taças e provas continentais. */
export type ProvasDaEpoca = Pick<RegistoEpoca, 'tabelas' | 'continentais'> & { tacas: Record<string, { vencedor: number }>; acesso: Record<string, { participantes: number[] }> };

/** As ligas, taças e provas continentais já acabadas; `null` se ainda falta alguma (os play-offs de subida não contam). */
export function provasDaEpoca(t: Temporada): ProvasDaEpoca | null {
  if ([...t.ligas.values(), ...t.tacas.values(), ...t.continentais.values(), ...t.acesso.values()].some((c) => !c.terminada())) return null;
  return {
    tabelas: Object.fromEntries([...t.ligas].map(([id, c]) => [id, c.classificacao()])),
    tacas: Object.fromEntries([...t.tacas].map(([id, c]) => [id, { vencedor: c.vencedorFinal! }])),
    continentais: Object.fromEntries([...t.continentais.keys()].map((id) => [id, registoContinental(t, id)])),
    acesso: Object.fromEntries([...t.acesso].map(([id, m]) => [id, { participantes: m.participantes ?? [] }])),
  };
}

export function fecharEpoca(w: World, t: Temporada, guardarJogos = true, historico: RegistoEpoca[] = []): RegistoEpoca {
  if (t.comps.some((c) => !c.terminada())) throw new Error('passagem de época com competições por terminar');
  const ep = t.ano;
  const grupo = t.grupo;
  const hist = historico.filter((r) => r.grupo === grupo);
  const reg: RegistoEpoca = {
    grupo, epoca: ep, tabelas: {}, campeoes: {}, playoffsCampeao: {}, playoffsSubida: {}, barragens: {}, movimentos: [],
    tacas: {}, supertacas: {}, continentais: {}, acesso: {}, jogadores: {}, coeficientes: {}, bonusProxima: [], detentoresProxima: {},
    qualificadosProxima: {}, repAntes: Array.from(w.reputacao), repDepois: [], estatLiga: t.estatLiga, jogos: null, impressao: 0,
  };
  const pac = empacotarJogos(t.jogos);
  let h = hash32(ep);
  for (let i = 0; i < pac.dados.length; i++) h = Math.imul(h ^ pac.dados[i], 0x01000193) >>> 0;
  reg.impressao = hash32(h, pac.comps.join(','));
  if (guardarJogos) reg.jogos = pac;
  const bonus = new Map<number, number>();
  const somar = (c: number, b: number) => bonus.set(c, (bonus.get(c) ?? 0) + b);

  // 1. Classificações, campeões, play-offs.
  for (const [id, c] of t.ligas) {
    reg.tabelas[id] = c.classificacao();
    const pc = t.playoffsCampeao.get(id);
    reg.campeoes[id] = pc ? pc.vencedorFinal! : c.posicao(1);
    if (pc) reg.playoffsCampeao[id] = resMM(pc);
    somar(reg.campeoes[id], REPUTACAO.bonus.campeao);
  }
  for (const [id, m] of t.playoffsSubida) reg.playoffsSubida[id] = { ...resMM(m), participantes: m.participantes! };
  for (const [id, m] of t.barragens) reg.barragens[id] = { ...resMM(m), participantes: m.participantes! };
  for (const [id, tc] of t.tacas) {
    reg.tacas[id] = { vencedor: tc.vencedorFinal!, finalista: tc.finalista!, final: textoResultado(tc.jogoFinal, tc.jogoFinal?.neutro === true) };
    somar(tc.vencedorFinal!, REPUTACAO.bonus.taca_vencedor);
    somar(tc.finalista!, REPUTACAO.bonus.taca_finalista);
  }
  for (const [id, sp] of t.supertacas) {
    if (sp.vencedorFinal === null) continue;
    reg.supertacas![id] = { vencedor: sp.vencedorFinal, finalista: sp.finalista!, final: textoResultado(sp.jogoFinal, sp.jogoFinal?.neutro === true) };
    somar(sp.vencedorFinal, SUPERTACAS.reputacao.vencedor);
  }
  for (const [id, cc] of t.continentais) {
    const rc = reg.continentais[id] = registoContinental(t, id);
    for (const e of cc.equipas) somar(e.clube, (REPUTACAO.continental_fase[rc.fases[e.clube]] ?? 0) * (REPUTACAO.continental_prestigio[id] ?? 0.5));
  }
  for (const [id, m] of t.acesso) {
    const venc = m.sobreviventes();
    reg.acesso[id] = { participantes: m.participantes ?? [], vencedores: venc };
    for (const x of venc) somar(x, (REPUTACAO.continental_fase.playoff ?? 0) * (REPUTACAO.continental_prestigio[id.replace('_PO', '')] ?? 0.5));
  }
  // Coeficiente UEFA da época (por associação = liga que deu a vaga), só no calendário das competições UEFA.
  if ([...t.continentais.values()].some((cc) => cc instanceof FaseLigaUEFA)) {
    reg.coeficientes = coeficientesUEFA(t);
    const bonusCfg = w.continental?.vagas.especiais?.bonus_ranking;
    reg.bonusProxima = rankingCoeficientes(reg.coeficientes).filter(([l]) => !FORA_DO_RANKING.includes(l)).slice(0, bonusCfg?.paises ?? 0).map(([l]) => l);
    for (const d of w.continental?.vagas.especiais?.detentores ?? []) {
      const cc = t.continentais.get(d.de);
      const ko = cc instanceof FaseLigaUEFA ? cc.final : cc?.ko;
      if (ko?.vencedorFinal != null) reg.detentoresProxima[d.de] = ko.vencedorFinal;
    }
    w.detentores = new Map(Object.entries(reg.detentoresProxima));
    w.bonusRanking = reg.bonusProxima;
  }

  // 2. Alvos de reputação (pela liga em que jogaram).
  const alvo = new Map<number, number>();
  for (const [id, c] of t.ligas) {
    const cl = c.classificacao();
    cl.forEach((l, i) => alvo.set(l.clube, alvoPosicao(c.regras, i + 1, cl.length)));
  }

  // 3. Movimentos entre divisões.
  const novaLiga = new Map<number, number>();
  const movs: Movimento[] = [];
  for (const p of t.pacotes) {
    const ligas = p.ligas.map((li) => t.ligas.get(w.ligas[li].regras.id)!);
    ligas.forEach((c, i) => { for (const x of c.clubes) novaLiga.set(x, p.ligas[i]); });
    ligas.forEach((c, i) => {
      const r = c.regras;
      const ordem = c.classificacao().map((l) => l.clube);
      const n = ordem.length;
      const baixo = ligas[i + 1];
      const desce = (x: number, via: Movimento['via']) => {
        if (baixo) { novaLiga.set(x, p.ligas[i + 1]); movs.push({ clube: x, de: r.id, para: baixo.regras.id, via }); somar(x, REPUTACAO.bonus.descida); }
        else { novaLiga.set(x, -1); movs.push({ clube: x, de: r.id, para: 'exterior', via: 'exterior' }); }
      };
      const sobe = (x: number, via: Movimento['via']) => {
        novaLiga.set(x, p.ligas[i - 1]);
        movs.push({ clube: x, de: r.id, para: ligas[i - 1].regras.id, via });
        somar(x, REPUTACAO.bonus.subida);
      };
      if (r.descida_media_epocas && r.descidas.directas > 0) {
        // Descida pela média de pontos das últimas N épocas na liga (ex.: Colômbia).
        const linhas = c.classificacao();
        const med = new Map(linhas.map((l) => [l.clube, mediaPontos(l.clube, r.id, r.descida_media_epocas!, l, hist)]));
        const pos = new Map(ordem.map((x, k) => [x, k]));
        const porMedia = [...ordem].sort((a, b) => med.get(a)! - med.get(b)! || pos.get(b)! - pos.get(a)!);
        for (let k = 0; k < r.descidas.directas; k++) desce(porMedia[k], 'directa');
      } else for (let k = 0; k < r.descidas.directas; k++) desce(ordem[n - 1 - k], 'directa');
      if (i > 0) {
        for (let k = 0; k < r.subidas.directas; k++) sobe(ordem[k], 'directa');
        const po = t.playoffsSubida.get(r.id);
        if (po && r.subidas.playoff?.destino === 'subida') sobe(po.vencedorFinal!, 'playoff');
      }
      const bar = t.barragens.get(r.id);
      if (bar) {
        const [cima, rival] = bar.participantes!;
        if (bar.vencedorFinal === rival) {
          desce(cima, 'barragem');
          novaLiga.set(rival, p.ligas[i]);
          movs.push({ clube: rival, de: baixo!.regras.id, para: r.id, via: 'barragem' });
          somar(rival, REPUTACAO.bonus.subida);
        }
      }
    });
  }
  reg.movimentos = movs;

  // 4. Vagas continentais da próxima época (com a liga já actualizada, para excluir quem saiu do jogo).
  for (const [x, l] of novaLiga) w.liga[x] = l;
  // Última classificação conhecida das ligas deste calendário; as do outro calendário mantêm-se.
  const entradas = w.entradasVagas;
  for (const p of t.pacotes) {
    const id1 = w.ligas[p.ligas[0]].regras.id;
    const tabela = reg.tabelas[id1].map((l) => l.clube);
    const camp = reg.campeoes[id1];
    const vencedoresTaca = new Map<string, number>();
    for (const tc of p.tacas) if (tc.vaga_vencedor && reg.tacas[tc.id]) vencedoresTaca.set(tc.vaga_vencedor, reg.tacas[tc.id].vencedor);
    entradas.set(id1, { liga: id1, ordem: [camp, ...tabela.filter((x) => x !== camp)], pos: new Map(tabela.map((x, i) => [x, i + 1])), campeao: camp, vencedoresTaca });
  }
  actualizarBaseSupertacas(w, t, reg);
  const todas = atribuirVagas(w, entradas, { detentores: w.detentores, bonus: w.bonusRanking });
  // Só se actualizam as competições deste calendário (e os seus play-offs de acesso).
  const minhas = new Set((w.continental?.competicoes ?? []).filter((c) => (c.calendario ?? 'ago_mai') === grupo).flatMap((c) => [c.id, `${c.id}_PO`]));
  for (const [comp, q] of todas) if (minhas.has(comp)) { w.qualificados.set(comp, q); reg.qualificadosProxima[comp] = q; }

  // 5. Reputação.
  const novaRep = (x: number, delta: number) => {
    w.reputacao[x] = clamp(Math.round((w.reputacao[x] + delta) * 10) / 10, 1, 100);
    w.clubes[x].reputacao = w.reputacao[x];
  };
  // Património (25/12/2026): a história dos grandes amortece as épocas más (o alvo fica entre o desempenho e o
  // património); o património acompanha devagar a reputação. Sem valor (gravações antigas): a reputação inicial.
  const H = REPUTACAO.historia, inicial = historico[0]?.repAntes;
  // O topo do mundo fixa-se no primeiro fecho de época (de qualquer calendário) com a reputação do início da carreira.
  if (!w.clubes.some((k) => k.topoMundo)) for (const x of topoDoMundo(inicial ?? reg.repAntes)) if (w.clubes[x]) w.clubes[x].topoMundo = true;
  for (const [x, a] of alvo) {
    const k = w.clubes[x], pat = (k.patrimonio ??= Math.max(w.reputacao[x], inicial?.[x] ?? 0));
    const t = alvoComPatrimonio(a + (bonus.get(x) ?? 0), pat, k.topoMundo);
    novaRep(x, clamp(REPUTACAO.alfa * (t - w.reputacao[x]), -REPUTACAO.max_variacao, REPUTACAO.max_variacao));
    k.patrimonio = Math.round((pat + (k.topoMundo ? REPUTACAO.topo_mundo.memoria : H.memoria) * (w.reputacao[x] - pat)) * 10) / 10;
  }
  // Clubes de ligas do outro calendário com bónus continental (ex.: noruegueses na UEFA): só o bónus.
  for (const [x, b] of bonus) if (!alvo.has(x) && w.liga[x] >= 0) novaRep(x, clamp(REPUTACAO.alfa * b, -REPUTACAO.max_variacao, REPUTACAO.max_variacao));

  // 6. Listas das ligas e clubes do exterior.
  for (const li of t.pacotes.flatMap((p) => p.ligas)) w.ligas[li].clubes = [];
  for (const [x, l] of novaLiga) {
    if (l >= 0) { w.ligas[l].clubes.push(x); w.clubes[x].liga = w.ligas[l].regras.id; }
    else w.clubes[x].liga = 'exterior';
  }
  for (const p of t.pacotes) {
    const li = p.ligas[p.ligas.length - 1];
    const l = w.ligas[li];
    const falta = l.regras.formato.equipas - l.clubes.length;
    if (falta <= 0) continue;
    const rng = Rng.de(w.semente, 'exterior', p.manifest.id, ep);
    const [, piso] = bandaReputacao(l.regras);
    const novos = [];
    for (let k = 0; k < falta; k++) {
      const rep = clamp(Math.round(piso - GERACAO.exterior.desconto_reputacao + rng.normal(0, GERACAO.exterior.ruido)), 1, 100);
      const id = `${p.manifest.id}_x${ep}_${k + 1}`;
      novos.push(gerarClube(w.ctx, rng, p.manifest.perfil_nomes, p.manifest.pais!, l.regras.id, id, rep, w.modo));
    }
    const n0 = w.clubes.length;
    w.adicionarClubes(novos);
    // Plantéis dos clubes que entram do exterior.
    if (w.jogadores) for (let k = 0; k < novos.length; k++) w.plantel[n0 + k] = gerarPlantel(w, w.jogadores, n0 + k, t.base + 51 * 7, Rng.de(w.semente, 'plantel', novos[k].id));
    if (w.motor) for (let k = 0; k < novos.length; k++) w.motor.treinadores[n0 + k] = gerarTreinador(w, n0 + k, Rng.de(w.semente, 'treinador', novos[k].id));
    if (w.jogadores && w.motor) for (let k = 0; k < novos.length; k++) { afinarPlantel(w, n0 + k, w.motor.treinadores[n0 + k], t.base + 51 * 7, Rng.de(w.semente, 'afinacao', novos[k].id)); registarReferencia(w, w.jogadores, n0 + k); }
    for (let k = 0; k < novos.length; k++) movs.push({ clube: n0 + k, de: 'exterior', para: l.regras.id, via: 'exterior' });
  }
  reg.repDepois = Array.from(w.reputacao);

  // 6b. Jogadores: estatísticas da época (melhores por liga), aposentações e reposição.
  if (w.jogadores) {
    const dia = t.base + 51 * 7;
    const st = w.jogadores;
    // (Os prémios individuais calculam-se a 29 de Julho com a janela de avaliação, no simulador: Prompt 8.)
    // Potencial dinâmico (Bloco C), com os minutos da época que acaba.
    w.academia?.ajustarPotenciais([...t.ligas.values()].flatMap((c) => c.clubes), dia);
    // Carreira (18/12/2026): a linha da época de cada jogador (clube e selecção), antes de as estatísticas se zerarem.
    w.carreiras?.fecharEpoca(st, ep, new Set([...t.ligas.values()].flatMap((c) => c.clubes.flatMap((x) => w.plantel[x] ?? []))), grupo === 'ago_mai', w.passagens);
    for (const [id, c] of t.ligas) {
      if (w.carga && w.motor) w.carga.fecharEpoca(w, ep, c.clubes, w.motor.clubeUtilizador, id);
      const js = c.clubes.flatMap((x) => w.plantel[x] ?? []);
      // Só o que fizeram nesta liga (29/12/2026: antes contavam todas as provas e os jogos feitos noutras ligas).
      reg.jogadores[id] = (w.passagens?.daProva(id) ?? []).filter((x) => x.jogos > 0).sort((a, b) => b.golos - a.golos || b.assist - a.assist || a.jogos - b.jogos || a.j - b.j).slice(0, 10)
        .map((x) => ({ j: x.j, nome: st.nomes[x.j], clube: x.clubes[x.clubes.length - 1], golos: x.golos, assist: x.assist, jogos: x.jogos, nota: x.notas / x.jogos / 10 }));
      st.zerarEstatisticas(js, ep);
    }
    if (grupo === 'ago_mai') w.passagens?.limpar();
    if (w.mercado) w.mercado.fimDeContratos(t, dia);
    else w.economia?.renovarContratos(t, dia);
    const rngJ = Rng.de(w.semente, 'renovacao', grupo, ep);
    for (const li of t.pacotes.flatMap((p) => p.ligas)) for (const c of w.ligas[li].clubes) {
      const { aposentados } = renovarPlantel(w, w.jogadores, c, dia, rngJ, ep, !w.academia);
      // Alguns reformados continuam no futebol como treinadores ou staff (livres; DECISIONS 278).
      for (const j of aposentados) exJogador(w, w.jogadores, j, c, dia);
      w.academia?.fimDeEpoca(c, dia);
    }
    w.academia?.limparExterior(dia);
  }

  // 7. Nova época deste calendário.
  w.epocaPorGrupo[grupo] = ep + 1;
  if (grupo === 'ago_mai') w.epoca = ep + 1;
  w.recalcularForca(0, grupo);
  // Correcção provisória da deriva dos plantéis (com a reputação já actualizada).
  if (w.jogadores && w.motor) corrigirDeriva(w, t.pacotes.flatMap((p) => p.ligas).flatMap((li) => w.ligas[li].clubes), t.base + 51 * 7);
  return reg;
}
