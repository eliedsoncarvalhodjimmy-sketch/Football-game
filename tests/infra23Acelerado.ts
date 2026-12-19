// Prompt 23, secção 8: simulação acelerada das infraestruturas (só o motor das infraestruturas, sem jogos): 52 semanas de
// custos, obras e projectos, 12 meses de licenciamento e IA das instalações, procura dos jogos pelo modelo do Prompt 22
// (adversário médio) e o fecho da época. A caixa recebe de volta a manutenção (paga pela receita corrente, que esta
// simulação não corre) e o excedente típico do clube (3% da receita) por ano.
import type { World } from '../src/engine/world.ts';
import { Rng } from '../src/core/rng.ts';
import { N_F, F } from '../src/economia/adeptos22.ts';
import { G, N23, N_BLOCOS, PROJECTO, LIC, registarPressao, factorCapacidade } from '../src/economia/infra23.ts';
import { semana23, licenca23, fecharEpoca23, decidirObraIA, obraBloco } from '../src/economia/infra23Motor.ts';
import { factorCustoInfra } from '../src/club/controlador.ts';
import { indiceRiqueza } from '../src/economia/contratos.ts';
import { IA_OBRAS } from '../src/config/infraestruturas/obras.ts';
import { IDX_RUBRICA, N_RUB } from '../src/club/store.ts';

export interface Estat23 {
  novos: Map<string, number[]>; ampliacoes: Map<string, number[]>; renovacoes: Map<string, number[]>; reducoes: number;
  licencasPerdidas: number; sancoes: number; avisos: number; cancelados: number; atrasados: number; projectos: number;
  qcPorEscalao: Map<number, { q: number; c: number; n: number }[]>; pressaoMax: number; capMaxPequeno: number;
  ocupacao0: Map<string, number>; ocupacaoFim: Map<string, number>; ms: number;
  /** Projectos lançados por origem: 0 IA, 1 utilizador, 2 licença. */
  porOrigem: number[];
  /** Avisos de licença por motivo (bit → n). */
  motivos: Map<number, number>;
  /** Capacidade máxima de um clube pequeno no arranque (para comparar com `capMaxPequeno`). */
  capMaxPequeno0: number;
  subidas: number;
}

const decada = (a: number, a0: number) => Math.floor((a - a0) / 10);

export function simularInfra(w: World, anos: number): Estat23 {
  const e = w.economia!, s = e.clubes, x = s.p23, ano0 = w.epoca;
  const st: Estat23 = { novos: new Map(), ampliacoes: new Map(), renovacoes: new Map(), reducoes: 0, licencasPerdidas: 0, sancoes: 0, avisos: 0, cancelados: 0, atrasados: 0, projectos: 0,
    qcPorEscalao: new Map(), pressaoMax: 0, capMaxPequeno: 0, ocupacao0: new Map(), ocupacaoFim: new Map(), ms: 0, porOrigem: [0, 0, 0], motivos: new Map(), capMaxPequeno0: 0, subidas: 0 };
  const ligas = w.ligas.map((L) => ({ id: L.regras.id, nivel: L.regras.nivel, clubes: L.clubes.filter((c) => c < s.n) }));
  const ocupLiga = () => new Map(ligas.map((L) => [L.id, L.clubes.reduce((a, c) => a + e.ocupacaoJogo(c, -1, 'liga'), 0) / Math.max(1, L.clubes.length)]));
  st.ocupacao0 = ocupLiga();
  const conta = (m: Map<string, number[]>, liga: string, d: number) => { const v = m.get(liga) ?? []; v[d] = (v[d] ?? 0) + 1; m.set(liga, v); };
  const visto = new Map<number, number>();
  const novoProjecto = (liga: string, c: number, ano: number) => {
    const o = c * N23, ini = x[o + G.PJ_INI], tipo = x[o + G.PJ_TIPO];
    if (!tipo || visto.get(c) === ini) return;
    visto.set(c, ini); st.projectos++; st.porOrigem[x[o + G.PJ_ORIGEM]]++;
    const d = decada(ano, ano0);
    conta(tipo === PROJECTO.NOVO ? st.novos : tipo === PROJECTO.AMPLIACAO ? st.ampliacoes : st.renovacoes, liga, d);
  };
  for (const L of ligas) for (const c of L.clubes) if (w.reputacao[c] < IA_OBRAS.pequeno) st.capMaxPequeno0 = Math.max(st.capMaxPequeno0, s.capacidade[c]);
  // Subidas e descidas simplificadas entre o 1.º e o 2.º escalão do mesmo país: 2 clubes do quarto de baixo (reputação)
  // trocam com 2 do quarto de cima, ao acaso.
  const pares: [number, number][] = [];
  ligas.forEach((L, i) => { if (L.nivel === 1) { const j = ligas.findIndex((M) => M.nivel === 2 && M.id.slice(0, -1) === L.id.slice(0, -1)); if (j >= 0) pares.push([i, j]); } });
  const desceram = new Set<number>();
  // Composição inicial das ligas: reposta no fim para medir a ocupação dos mesmos clubes (não a da mistura de subidas).
  const liga0 = Int32Array.from(w.liga), clubes0 = w.ligas.map((L) => [...L.clubes]), meus0 = ligas.map((L) => [...L.clubes]);
  const trocar = (ano: number) => {
    desceram.clear();
    const rng = Rng.de(w.semente, 'sim23-subidas', ano);
    for (const [i, j] of pares) {
      const A = ligas[i], B = ligas[j];
      const qa = [...A.clubes].sort((a, b) => w.reputacao[a] - w.reputacao[b]).slice(0, Math.max(2, A.clubes.length >> 2));
      const qb = [...B.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a]).slice(0, Math.max(2, B.clubes.length >> 2));
      for (let n = 0; n < 2 && qa.length && qb.length; n++) {
        const d = qa.splice(rng.int(0, qa.length - 1), 1)[0], u = qb.splice(rng.int(0, qb.length - 1), 1)[0];
        A.clubes[A.clubes.indexOf(d)] = u; B.clubes[B.clubes.indexOf(u)] = d;
        const la = w.liga[d], lb = w.liga[u];
        const ca = w.ligas[la].clubes, cb = w.ligas[lb].clubes;
        ca[ca.indexOf(d)] = u; cb[cb.indexOf(u)] = d;
        w.liga[d] = lb; w.liga[u] = la;
        desceram.add(d); st.subidas++;
      }
    }
  };
  const t0 = performance.now();
  const util = w.motor?.clubeUtilizador ?? -1;
  for (let a = 0; a < anos; a++) {
    const ano = ano0 + a, base = Math.floor(Date.UTC(ano, 7, 1) / 864e5);
    const manut0 = new Map<number, number>();
    for (const L of ligas) for (const c of L.clubes) manut0.set(c, s.contas[c * N_RUB + IDX_RUBRICA.manutencao]);
    for (let k = 0; k < 52; k++) {
      const dia = base + 7 * k;
      for (const L of ligas) for (const c of L.clubes) {
        const ind = indiceRiqueza(w, c);
        semana23(e, c, dia, factorCustoInfra(ind));
        // Metade das semanas tem jogo em casa (liga): procura do adversário médio.
        if (k % 2 === 0 && k < 40) {
          const oc = e.ocupacaoJogo(c, -1, 'liga'), o = c * N_F;
          registarPressao(x, c * N23, e.procuraJogo(c, -1, 'liga'), Math.max(1, s.capacidade[c] * factorCapacidade(x, c * N23)));
          s.p22[o + F.JOGOS]++; s.p22[o + F.OCUP_SOMA] += oc; if (oc >= 0.98) s.p22[o + F.ESG]++;
        }
      }
      if (k % 4 === 0) for (const L of ligas) for (const c of L.clubes) {
        const ob = c === util ? null : decidirObraIA(e, c, dia);
        if (ob && !('scouting' in ob)) obraBloco(e, c, ob.bloco, ob.modo, dia);
        const l0 = x[c * N23 + G.LIC_EST];
        licenca23(e, c, dia);
        const l1 = x[c * N23 + G.LIC_EST];
        novoProjecto(L.id, c, ano);
        if (l1 !== l0) { if (l1 === LIC.AVISO && l0 === LIC.OK) { st.avisos++; for (let b = 1; b <= 16; b *= 2) if (x[c * N23 + G.LIC_MOTIVO] & b) st.motivos.set(b, (st.motivos.get(b) ?? 0) + 1); } if (l1 === LIC.OUTRO_ESTADIO) st.licencasPerdidas++; if (l1 === LIC.SANCAO) st.sancoes++; }
      }
    }
    const fim = base + 51 * 7;
    trocar(ano);
    for (const L of ligas) for (const c of L.clubes) {
      const cap0 = s.capacidade[c], fech0 = x[c * N23 + G.CAP_FECHADA];
      fecharEpoca23(e, c, ano, fim, desceram.has(c), c === util);
      if (x[c * N23 + G.CAP_FECHADA] > fech0) st.reducoes++;
      void cap0;
      novoProjecto(L.id, c, ano);
      st.pressaoMax = Math.max(st.pressaoMax, x[c * N23 + G.P3A]);
      if (w.reputacao[c] < IA_OBRAS.pequeno) st.capMaxPequeno = Math.max(st.capMaxPequeno, s.capacidade[c]);
      // Excedente típico do clube no ano (o resto da economia fica de fora desta simulação).
      s.mover(c, 0.03 * s.receitaPrevista[c] + s.contas[c * N_RUB + IDX_RUBRICA.manutencao] - (manut0.get(c) ?? 0), 'ajustes');
      const o = c * N_F; s.p22[o + F.JOGOS] = 0; s.p22[o + F.OCUP_SOMA] = 0; s.p22[o + F.ESG] = 0;
    }
    if (a % 10 === 9 || a === anos - 1) {
      const m = new Map<number, { q: number; c: number; n: number }>();
      for (const L of ligas) for (const c of L.clubes) {
        const v = m.get(L.nivel) ?? { q: 0, c: 0, n: 0 };
        for (let b = 0; b < N_BLOCOS; b++) { v.q += x[c * N23 + G.Q + b]; v.c += x[c * N23 + G.C + b]; }
        v.n += N_BLOCOS; m.set(L.nivel, v);
      }
      for (const [nv, v] of m) { const arr = st.qcPorEscalao.get(nv) ?? []; arr.push({ q: v.q / v.n, c: v.c / v.n, n: v.n }); st.qcPorEscalao.set(nv, arr); }
    }
  }
  st.ms = performance.now() - t0;
  st.cancelados = e.projectos23.cancelados; st.atrasados = e.projectos23.atrasados;
  w.liga.set(liga0); w.ligas.forEach((L, i) => { L.clubes.splice(0, L.clubes.length, ...clubes0[i]); }); ligas.forEach((L, i) => { L.clubes = meus0[i]; });
  st.ocupacaoFim = ocupLiga();
  void Rng;
  return st;
}
