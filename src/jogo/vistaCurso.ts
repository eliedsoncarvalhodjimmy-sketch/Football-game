// Curso de Gestor (25/12/2026, pedido do utilizador): o ecrã de formação do Escritório. Datas da época do clube (ligas,
// janelas, finais, prémios, contas e impostos) e lições sobre tudo o que é preciso saber para gerir o clube. As datas e os
// números lêem-se das configurações e do calendário real da época: se uma regra mudar, a lição muda com ela. Só lê.
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { CALENDARIO } from '../config/calendario.ts';
import { CUSTOS_CLUBE } from '../config/economia.ts';
import { OBJECTIVOS_EPOCA } from '../config/objectivos.ts';
import { OBJ_AREAS } from '../config/objectivosAreas.ts';
import { CALENDARIO_PREMIOS } from '../config/premios.ts';
import { PROPOSTAS_PATROCINIO } from '../config/patrocinios.ts';
import { NXGN } from '../config/nxgn.ts';
import { INTAKE } from '../config/academia.ts';
import { JANELAS_FIFA } from '../config/competicoesSelecoes.ts';
import { SUPERTACAS } from '../config/supertacas.ts';
import { COMPS_FINAL, NOME_COMP_FINAL } from '../config/finais_uefa.ts';
import { diaFinal, anoFinal } from '../competicoes/finaisUefa/estado.ts';
import { diaCerimonia } from '../premios/premios.ts';
import FAIR_PLAY from '../config/fair_play.json';
import { datasVenda } from '../economia/bilhetes35Motor.ts';
import { F, N_F } from '../economia/adeptos22.ts';
import { BILHETES } from '../config/bilhetesEpoca.ts';
import { CALENDARIO_PAGAMENTOS } from '../config/custos37.ts';
import { licoesCurso, type LicaoCurso } from './licoesCurso.ts';
export { licoesCurso, type LicaoCurso } from './licoesCurso.ts';

export type TemaCurso = 'mercado' | 'jogos' | 'premios' | 'contas' | 'gestao' | 'selecoes';
export interface DataCurso { dia: number; ate?: number; tema: TemaCurso; titulo: string; texto: string }
export interface VistaCurso { clube: string; cores: [string, string]; epoca: string; hoje: number; datas: DataCurso[]; licoes: LicaoCurso[] }

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-PT')}%`;
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dm = (x: { mes: number; dia: number }) => `${x.dia} de ${MES[x.mes]}`;
const diaMes = (d: number) => { const x = new Date(d * 864e5); return dm({ mes: x.getUTCMonth(), dia: x.getUTCDate() }); };

/** Ligas cujo início interessa a toda a gente (além da do clube). */
const LIGAS_GRANDES = ['ENG1', 'ESP1', 'ITA1', 'GER1', 'FRA1'];

export function datasCurso(w: World, c: number, dia: number, t: Temporada | null): DataCurso[] {
  const base = t?.base ?? dia, ano = t?.ano ?? new Date(dia * 864e5).getUTCFullYear(), fim = base + CALENDARIO.semanas_por_epoca * 7;
  const out: DataCurso[] = [];
  const add = (d: number, tema: TemaCurso, titulo: string, texto: string, ate?: number) => { out.push({ dia: d, tema, titulo, texto, ...(ate !== undefined ? { ate } : {}) }); };
  /** Dia do ano (mês 0-based) dentro da época. */
  const na = (mes: number, d: number) => { const x = Date.UTC(ano, mes, d) / 864e5; return x >= base ? x : Date.UTC(ano + 1, mes, d) / 864e5; };
  const li = w.liga[c], minha = li >= 0 ? w.ligas[li].regras.id : '';
  // Ligas: 1.ª e última jornada.
  if (t) for (const id of new Set([minha, ...LIGAS_GRANDES])) {
    const L = w.ligas.find((x) => x.regras.id === id);
    if (!L) continue;
    let a = Infinity, b = -Infinity;
    for (const j of t.ligas.get(id)?.jogos ?? []) { const d = j.diaAbs ?? t.base + j.semana * 7 + j.dia; if (d < a) a = d; if (d > b) b = d; }
    if (a === Infinity) continue;
    add(a, 'jogos', `Começa: ${L.regras.nome}`, id === minha ? 'A 1.ª jornada do teu campeonato. Chega com o plantel fechado e o entrosamento em dia.' : 'Arranca uma das cinco grandes ligas.');
    if (id === minha) add(b, 'jogos', `Última jornada: ${L.regras.nome}`, 'Fecham-se as contas do título, da Europa e da descida.');
  }
  // Janelas de transferências do clube.
  const m = w.mercado;
  if (m && c >= 0) {
    let ini = -1;
    for (let d = base; d <= fim; d++) {
      const ab = m.janelaAberta(c, d);
      if (ab && ini < 0) ini = d;
      if (ini >= 0 && (!ab || d === fim)) {
        const f = ab ? d : d - 1;
        add(ini, 'mercado', 'Janela de transferências aberta', 'Compras, vendas, empréstimos e troca de números das camisolas.', f);
        add(f, 'mercado', 'Fecha a janela', 'Último dia para inscrever reforços, vender e mudar números. Os preços e a pressa sobem nas últimas semanas.');
        ini = -1;
      }
    }
  }
  // Gestão.
  const O = OBJECTIVOS_EPOCA.reuniao, P = OBJ_AREAS.planeamento, G = CALENDARIO.inicio_gestao;
  add(na(G.mes, G.dia + 2), 'gestao', 'Passagem de época', 'Fecha a época e começa o planeamento da seguinte. Quem acaba contrato e não renovou sai a custo zero.');
  add(na(O.mes, O.dia), 'gestao', 'Reunião de objectivos', `Fixas os objectivos da época com a equipa. Tens ${OBJECTIVOS_EPOCA.prazo_dias} dias; sem resposta ficam as recomendações.`);
  add(na(P.mes, P.dia), 'gestao', 'Planeamento de mercado', `O chefe de recrutamento diz que posições faltam e escolhes a abordagem de mercado. Tens ${P.prazo_dias} dias.`);
  add(na(PROPOSTAS_PATROCINIO.aviso.mes, PROPOSTAS_PATROCINIO.aviso.dia), 'gestao', 'Propostas de patrocínio', 'Se um contrato comercial acabar nesta época, o director comercial traz as opções.');
  add(na(INTAKE.mes, 1), 'gestao', 'Nova geração da academia', 'Chegam os novos juniores ao Sub-18.');
  add(na(NXGN.mes, NXGN.dia), 'premios', 'Lista NXGN', 'Os melhores jovens do mundo: óptima lista para os olheiros.');
  // Prémios individuais (mês 1–12).
  { const K = CALENDARIO_PREMIOS.cerimonia; add(Math.max(diaCerimonia(w, ano), Date.UTC(ano, K.mes - 1, K.dia) / 864e5), 'premios', 'Cerimónia: Bola de Ouro, Lev Yashin e Golden Boy', `Conta o que se jogou de ${dm({ mes: CALENDARIO_PREMIOS.inicio.mes - 1, dia: CALENDARIO_PREMIOS.inicio.dia })} a ${dm({ mes: CALENDARIO_PREMIOS.fim.mes - 1, dia: CALENDARIO_PREMIOS.fim.dia })}. Se houver final de selecções nessa altura, passa para uns dias depois.`); }
  // Finais.
  for (const k of COMPS_FINAL) { const a = anoFinal(k, ano), s = w.finais?.sedes.find((x) => x.comp === k && x.ano === a && x.estado !== 'retirada'); add(diaFinal(k, a), 'jogos', `Final: ${NOME_COMP_FINAL[k]}`, s ? `${s.nome}, ${s.cidade}.` : 'Em campo neutro.'); }
  add(base + CALENDARIO.modelos.ago_mai.final_taca * 7 + 5, 'jogos', 'Fim-de-semana das finais das taças nacionais', 'Jogo único: taça, prémio e, em muitos países, lugar na Europa.');
  const sup = SUPERTACAS.nacionais.find((x) => x.liga === minha);
  if (sup) { const r = (t?.supertacas.get(sup.id)?.rondas ?? sup.rondas).at(-1)!; add(base + r.semana * 7 + r.dias[0], 'jogos', sup.nome, sup.formato === 'final' ? 'Campeão da liga contra o vencedor da taça.' : 'Final da supertaça a quatro.'); }
  // Contas. Datas em que o dinheiro entra (Prompt 37) e preços dos bilhetes de época e das quotas (Prompt 35).
  if ((w.economia?.tvFixa[c] ?? 0) > 0) for (const [mm, d] of CALENDARIO_PAGAMENTOS.tv) add(na(mm - 1, d), 'contas', 'Entram os direitos de TV', 'Uma das quatro partes do ano. Entre elas vives do que tens em caixa.');
  for (const [mm, d] of CALENDARIO_PAGAMENTOS.patrocinios) add(na(mm - 1, d), 'contas', 'Entram os patrocínios', 'Metade do valor anual dos contratos comerciais.');
  if (li >= 0) {
    // Como em `diaBilhetes`: nas ligas de ano civil conta-se para trás do arranque da época; a primeira decisão do jogo é a 1 de Julho.
    const cal = w.ligas[li].regras.epoca.calendario, civil = cal !== 'ago_mai', jogou = !!w.economia?.clubes.p22[c * N_F + F.VENDA_ANO];
    for (const k of [0, 1]) {
      const v = datasVenda(cal, ano + k, civil ? base + k * 364 : undefined), abre = v.pedido >= base ? v.pedido : jogou ? base : Math.max(base, na(BILHETES.datas.inicio_jogo[0] - 1, BILHETES.datas.inicio_jogo[1]));
      if (v.prazo > abre) add(abre, 'contas', 'Bilhetes de época e quotas', `Escolhes os preços da época. Depois de ${diaMes(v.prazo)} valem os do director comercial.`, v.prazo);
      add(v.resultado, 'contas', 'Resultado dos bilhetes de época', 'Quantos renovaram, quantos entraram e porquê.');
    }
  }
  // Concurso das finais da UEFA (Prompt 28).
  for (const k of w.finais?.concursos ?? []) { add(k.abertura, 'jogos', 'UEFA abre o concurso das finais', 'Se o teu estádio cumprir os requisitos, podes candidatar-te a receber uma final.'); add(k.decisao, 'jogos', 'UEFA escolhe as sedes das finais', 'Sai a decisão do concurso em curso.'); }
  const T = CUSTOS_CLUBE.imposto, taxa = T.por_pais[w.clubes[c]?.pais ?? ''] ?? T.padrao;
  add(na(T.mes, T.dia), 'contas', 'Balanço anual e imposto sobre o lucro', `Fecha o ano económico. Se as receitas passarem as despesas, pagas ${pct(taxa)} do lucro. O director financeiro envia-te o resumo do exercício.`);
  for (const x of FAIR_PLAY.GLOBAL.datas) { const [d, mm] = x.split('-').map(Number); add(na(mm - 1, d), 'contas', 'Controlo do fair play financeiro', `O custo do plantel não pode passar ${pct(FAIR_PLAY.GLOBAL.squad_cost_max)} das receitas.`); }
  if (w.economia?.clubes.paraquedasAnos[c]) for (const mm of [8, 11, 2, 5]) add(na(mm, 1), 'contas', 'Pagamento de pára-quedas', 'Uma das quatro prestações da ajuda por descida de divisão.');
  // Selecções.
  for (const f of JANELAS_FIFA) add(base + f.semana * 7, 'selecoes', `Janela das selecções: ${f.nome}`, 'Os internacionais saem do clube e podem voltar cansados ou lesionados.', base + f.semana * 7 + f.dias - 1);
  return out.filter((x) => x.dia >= base && x.dia <= fim + 7).sort((a, b) => a.dia - b.dia || a.titulo.localeCompare(b.titulo));
}

export function vistaCurso(w: World, c: number, dia: number, t: Temporada | null): VistaCurso {
  const ano = t?.ano ?? new Date(dia * 864e5).getUTCFullYear();
  return { clube: w.clubes[c]?.nome ?? '', cores: w.clubes[c]?.cores ?? ['#555', '#ddd'], epoca: `${ano}/${String((ano + 1) % 100).padStart(2, '0')}`, hoje: dia, datas: datasCurso(w, c, dia, t), licoes: c >= 0 ? licoesCurso(w, c) : [] };
}
