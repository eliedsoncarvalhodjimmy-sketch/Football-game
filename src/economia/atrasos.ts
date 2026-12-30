// Consequências dos atrasos (Prompt 12, Bloco 6). No fim do mês, depois de o clube procurar financiamento, as prestações
// que deixaram a caixa negativa ficam em atraso. 1.º mês: aviso do credor (o que acontece se não regularizar).
// A partir do 2.º mês seguido: as consequências do Bloco 1, por credor. Acabam quando a caixa volta a positiva.
// Lógica pura e determinística (sementes por clube, contrato e dia).
import { diaDeJogo } from '../club/store.ts';
import { Rng } from '../core/rng.ts';
import { PROIBICAO_CONTRATAR } from '../config/divida.ts';
import { ATRASOS as A, DEF_CREDOR, type Credor } from '../config/dividas.ts';
import { prestacao, amortizarContrato, type ContratoDivida } from './dividas.ts';
import type { Economia } from './motorEconomico.ts';

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);

/** O que o credor faz a partir do 2.º mês seguido em atraso (texto do aviso e do ecrã). */
export function consequenciaTexto(credor: Credor): string {
  return DEF_CREDOR[credor].falha;
}

/** Fim do mês de um clube: actualiza os atrasos e aplica avisos e consequências. */
export function atrasosMes(e: Economia, c: number, dia: number) {
  const s = e.clubes;
  const lista = e.dividas.de(c);
  if (!lista.length) return;
  const regularizado = s.caixa[c] >= 0;
  for (const k of lista) {
    // Os empréstimos do Presidente (carteira) não têm sanções: o credor é o utilizador.
    if (k.origem === 'carteira') { k.porPagar = false; k.emAtraso = 0; continue; }
    const antes = k.emAtraso ?? 0;
    if (regularizado || !k.porPagar) {
      if (antes >= A.sancao_meses) evento(e, c, dia, `${DEF_CREDOR[k.credor].nome}: prestações regularizadas, acabam as sanções`);
      k.emAtraso = 0;
      k.porPagar = false;
      continue;
    }
    k.porPagar = false;
    k.atrasos++;
    const n = (k.emAtraso = antes + 1);
    if (n < A.sancao_meses) {
      evento(e, c, dia, `Aviso de ${DEF_CREDOR[k.credor].nome}: prestação de ${M(k.prestacao)} em atraso. Se não regularizar até ao fim do próximo mês: ${consequenciaTexto(k.credor)}`);
      continue;
    }
    sancionar(e, c, k, n, dia);
  }
  e.dividas.sincronizar(s, c);
}

function sancionar(e: Economia, c: number, k: ContratoDivida, n: number, dia: number) {
  const s = e.clubes, w = e.w;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const nome = DEF_CREDOR[k.credor].nome;
  const primeira = n === A.sancao_meses;
  switch (k.credor) {
    case 'banco': {
      // Juro de mora: acresce ao capital e a prestação recalcula-se no prazo que falta.
      const mora = k.capital * A.banco_mora;
      k.capital += mora;
      if (k.meses > k.carencia) k.prestacao = Math.max(0, prestacao(k.capital, k.juro, k.meses - k.carencia, Math.min(k.final, k.capital * Math.pow(1 + k.juro, k.meses))));
      let txt = `juro de mora de ${M(mora)}`;
      if (n >= A.banco_penhora_meses) {
        const tv = (s.balancos[c].at(-1)?.receitas.tv ?? receita * 0.3) / 12;
        const v = Math.min(k.capital, A.banco_penhora_tv * tv);
        if (v > 0) { s.mover(c, -v, 'amortizacao', 'penhora das receitas de TV — Banco'); amortizarContrato(k, v, 'prestacao'); txt += `; penhora de ${M(v)} das receitas de TV`; }
      }
      evento(e, c, dia, `${nome}: ${n} meses em atraso — ${txt}`);
      break;
    }
    case 'clubes':
      // Queixa do credor; a proibição de contratar só vem com a dívida a clubes e atletas acima de 1,5× a receita (src/club/proibicao.ts).
      if (primeira) evento(e, c, dia, `${nome}: queixa por falta de pagamento — acima de ${String(PROIBICAO_CONTRATAR.divida_clubes_atletas).replace('.', ',')}× a receita em dívida a clubes e atletas, o clube fica proibido de contratar`);
      break;
    case 'laboral': {
      const st = w.jogadores;
      const pl = st ? w.plantel[c].filter((j) => st.clube[j] === c) : [];
      if (st) for (const j of pl) st.moral[j] = Math.max(1, st.moral[j] - A.laboral_moral);
      const multa = A.laboral_multa * k.capital;
      s.lancar(c, 'multas', multa);
      let txt = `greve (moral do plantel −${A.laboral_moral}) e sanção de ${M(multa)}`;
      if (st && w.mercado && n >= A.laboral_rescisao_meses && Rng.de(w.semente, 'rescisao-atraso', w.clubes[c].id, dia).chance(A.laboral_rescisao)) {
        const melhores = new Set([...pl].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 3));
        const j = pl.filter((x) => !melhores.has(x) && !w.mercado!.contratos.emprestimo.has(x)).sort((a, b) => st.salario[b] - st.salario[a])[0];
        if (j !== undefined && pl.length > 18) {
          w.plantel[c] = w.plantel[c].filter((x) => x !== j);
          w.mercado.tornarLivre(j, dia);
          w.mercado.recalcularFolha(c);
          txt += `; ${st.nomes[j] ?? 'um jogador'} rescinde por salários em atraso`;
        }
      }
      evento(e, c, dia, `${nome}: ${n} meses em atraso — ${txt}`);
      break;
    }
    case 'fisco': {
      const v = Math.min(k.capital, A.fisco_penhora * k.prestacao);
      if (v > 0) { s.mover(c, -v, 'amortizacao', 'penhora do fisco'); amortizarContrato(k, v, 'prestacao'); }
      let txt = `penhora de ${M(v)}`;
      const epoca = Math.floor(dia / 365);
      // O licenciamento não castiga duas vezes: quem já perdeu pontos pela caixa negativa nos últimos 12 meses fica por aí.
      const jaCastigado = s.avisoUltimo[c] > 0 && dia - s.avisoUltimo[c] < 365 && s.avisosN[c] >= 2;
      if (n >= A.fisco_pontos_meses && e.licenciamentoPenalizado.get(c) !== epoca && !jaCastigado && epocaEmCurso(e, c)) {
        e.licenciamentoPenalizado.set(c, epoca);
        e.penalizar(c, A.fisco_pontos, 'licenciamento: dívidas ao fisco', dia);
        txt += `; −${A.fisco_pontos} pontos no licenciamento`;
      }
      evento(e, c, dia, `${nome}: ${n} meses em atraso — ${txt}`);
      break;
    }
    case 'camara': {
      const apoios = (A.camara_apoios * receita) / 12;
      s.lancar(c, 'manutencao', apoios);
      let txt = `perda de apoios (${M(apoios)}/mês)`;
      if (n >= A.camara_estadio_meses) {
        const renda = (A.camara_estadio * ((s.balancos[c].at(-1) && diaDeJogo(s.balancos[c].at(-1)!.receitas)) || receita * 0.2)) / 12;
        s.lancar(c, 'manutencao', renda);
        txt += `; sem o estádio municipal: renda de ${M(renda)} noutro estádio`;
      }
      if (primeira || n === A.camara_estadio_meses) evento(e, c, dia, `${nome}: ${n} meses em atraso — ${txt}`);
      break;
    }
    case 'dono':
      // O dono é o último a receber: só corta nas injecções com o atraso já longo (senão o socorro dele falhava sempre na crise).
      if (n < A.dono_meses) break;
      e.donoRetrai.set(c, Math.floor(dia / 365));
      if (n === A.dono_meses) evento(e, c, dia, `${nome}: o dono não recebe — corta nas injecções desta época e pondera vender o clube`);
      break;
  }
}

/** A liga do clube está a meio da época (a perda de pontos do licenciamento só se aplica aí; fora da época espera). */
function epocaEmCurso(e: Economia, c: number): boolean {
  const l = e.w.liga[c];
  if (l < 0 || !e.temporadas) return false;
  const L = e.w.ligas[l].regras;
  const comp = e.temporadas.get(L.epoca.calendario)?.ligas.get(L.id);
  return !!comp && !comp.terminada();
}

function evento(e: Economia, c: number, dia: number, texto: string) {
  e.eventos.push({ dia, clube: c, tipo: 'atraso', texto });
}
