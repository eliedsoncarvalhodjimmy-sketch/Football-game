// Curso de Gestor (25/12/2026, pedido do utilizador): o ecrã de formação do Escritório. Datas da época do clube (ligas,
// janelas, finais, prémios, contas e impostos) e lições sobre tudo o que é preciso saber para gerir o clube. As datas e os
// números lêem-se das configurações e do calendário real da época: se uma regra mudar, a lição muda com ela. Só lê.
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { CALENDARIO } from '../config/calendario.ts';
import { CUSTOS_CLUBE, SAUDE } from '../config/economia.ts';
import { OBJECTIVOS_EPOCA } from '../config/objectivos.ts';
import { OBJ_AREAS } from '../config/objectivosAreas.ts';
import { CALENDARIO_PREMIOS } from '../config/premios.ts';
import { PROPOSTAS_PATROCINIO } from '../config/patrocinios.ts';
import { CONTRATO } from '../config/contratosJogador.ts';
import { E22 } from '../config/economia22.ts';
import { NXGN } from '../config/nxgn.ts';
import { INTAKE } from '../config/academia.ts';
import { TREINO_POSICAO } from '../config/treinoPosicao.ts';
import { ENTROSAMENTO } from '../config/entrosamento.ts';
import { JANELAS_FIFA } from '../config/competicoesSelecoes.ts';
import { SUPERTACAS } from '../config/supertacas.ts';
import { COMPS_FINAL, NOME_COMP_FINAL } from '../config/finais_uefa.ts';
import { diaFinal, anoFinal } from '../competicoes/finaisUefa/estado.ts';
import { diaCerimonia } from '../premios/premios.ts';
import FAIR_PLAY from '../config/fair_play.json';

export type TemaCurso = 'mercado' | 'jogos' | 'premios' | 'contas' | 'gestao' | 'selecoes';
export interface DataCurso { dia: number; ate?: number; tema: TemaCurso; titulo: string; texto: string }
export interface LicaoCurso { id: string; titulo: string; resumo: string; pontos: { t: string; d: string }[]; atalho?: { ecra: string; nome: string } }
export interface VistaCurso { clube: string; cores: [string, string]; epoca: string; hoje: number; datas: DataCurso[]; licoes: LicaoCurso[] }

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-PT')}%`;
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dm = (x: { mes: number; dia: number }) => `${x.dia} de ${MES[x.mes]}`;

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
    if (id === minha) add(b, 'jogos', `Última jornada: ${L.regras.nome}`, 'Fecham-se as contas do título, da Europa e da descida; o resto da TV paga-se pela classificação final.');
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
  // Contas.
  const T = CUSTOS_CLUBE.imposto, taxa = T.por_pais[w.clubes[c]?.pais ?? ''] ?? T.padrao;
  add(na(T.mes, T.dia), 'contas', 'Balanço anual e imposto sobre o lucro', `Fecha o ano económico. Se as receitas passarem as despesas, pagas ${pct(taxa)} do lucro.`);
  for (const x of FAIR_PLAY.GLOBAL.datas) { const [d, mm] = x.split('-').map(Number); add(na(mm - 1, d), 'contas', 'Controlo do fair play financeiro', `O custo do plantel não pode passar ${pct(FAIR_PLAY.GLOBAL.squad_cost_max)} das receitas.`); }
  if (w.economia?.clubes.paraquedasAnos[c]) for (const mm of [8, 11, 2, 5]) add(na(mm, 1), 'contas', 'Pagamento de pára-quedas', 'Uma das quatro prestações da ajuda por descida de divisão.');
  // Selecções.
  for (const f of JANELAS_FIFA) add(base + f.semana * 7, 'selecoes', `Janela das selecções: ${f.nome}`, 'Os internacionais saem do clube e podem voltar cansados ou lesionados.', base + f.semana * 7 + f.dias - 1);
  return out.filter((x) => x.dia >= base && x.dia <= fim + 7).sort((a, b) => a.dia - b.dia || a.titulo.localeCompare(b.titulo));
}

export function licoesCurso(w: World, c: number): LicaoCurso[] {
  const T = CUSTOS_CLUBE.imposto, B = E22.base, sazo = E22.camisolas.sazonalidade, soma = sazo.reduce((a, b) => a + b, 0);
  const fortes = sazo.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, k]) => `${MES[k]} (${Math.round((100 * v) / soma)}%)`).join(', ');
  const ps = ENTROSAMENTO.pesos;
  return [
    { id: 'primeiros', titulo: 'Os primeiros dias', resumo: 'Por onde começar num clube novo.', atalho: { ecra: 'reunioes', nome: 'Reuniões' }, pontos: [
      { t: 'Conhece o clube', d: 'Vê a caixa, a dívida, a folha salarial e os contratos que acabam. São eles que dizem o que podes prometer.' },
      { t: 'Fixa objectivos possíveis', d: 'Objectivos acima da força do plantel custam confiança quando falham; abaixo dela, a direcção e os adeptos cobram ambição.' },
      { t: 'Ouve a equipa técnica', d: 'Treinador, chefe de recrutamento, director financeiro e director comercial trazem propostas às Reuniões. Sem resposta no prazo, avança a recomendação deles.' },
    ] },
    { id: 'receitas', titulo: 'De onde vem o dinheiro', resumo: 'TV, bilheteira, comercial, prémios e vendas.', atalho: { ecra: 'financas', nome: 'Finanças' }, pontos: [
      { t: 'Televisão', d: 'Depende da liga. Uma parte é igual para todos e paga-se ao longo da época; outra vem da audiência, e a da classificação só chega no fim.' },
      { t: 'Bilheteira', d: 'Lotação × preço × procura. A forma da equipa, o adversário e a satisfação dos adeptos enchem o estádio; bilhetes caros esvaziam-no.' },
      { t: 'Comercial', d: 'Patrocínio principal, secundários, equipamento, camisolas e lojas. Cresce com a reputação, os títulos, a Europa e o número de adeptos.' },
      { t: 'Prémios', d: 'As provas europeias podem valer mais do que a TV da liga. Falhar a Europa abre um buraco: não gastes esse dinheiro antes de o garantir.' },
      { t: 'Venda de jogadores', d: 'É receita irregular. Usa-a para investir, não para pagar salários de todos os anos. Uma percentagem de futura venda rende anos depois.' },
    ] },
    { id: 'despesas', titulo: 'Para onde vai o dinheiro', resumo: 'Salários, custos fixos, juros e impostos.', atalho: { ecra: 'financas', nome: 'Finanças' }, pontos: [
      { t: 'Salários', d: `É a maior despesa. O custo do plantel não pode passar ${pct(FAIR_PLAY.GLOBAL.squad_cost_max)} das receitas, sob pena de multa e restrições no mercado.` },
      { t: 'Custos operacionais', d: 'Três partes. Funcionamento (energia, seguros, sistemas, serviços) e comercial e marketing ficam fixos no início da época: um prémio ou uma venda não os muda. O dia de jogo (segurança, limpeza, pessoal) depende do público e dos lugares. À parte pagas os encargos sociais: a Segurança Social dos salários, que muda de país para país.' },
      { t: 'Estádio e instalações', d: 'A manutenção paga-se sempre; adiá-la baixa o estado das instalações e sai mais caro depois.' },
      { t: 'Juros e prestações', d: 'Um clube grande financia-se mais barato do que um pequeno. Renegociar alivia o mês, mas aumenta o total a pagar.' },
      { t: 'Imposto sobre o lucro', d: `Paga-se a ${dm(T)}, no fecho do ano económico, só se houver lucro. No teu país são ${pct(T.por_pais[w.clubes[c]?.pais ?? ''] ?? T.padrao)}.` },
    ] },
    { id: 'saude', titulo: 'Saúde financeira', resumo: 'Os sinais de alarme antes da crise.', atalho: { ecra: 'financas', nome: 'Finanças' }, pontos: [
      { t: 'Reserva', d: `Com menos de ${SAUDE.apertado_meses === 1 ? 'um mês' : `${SAUDE.apertado_meses} meses`} de despesas em caixa, o clube está apertado.` },
      { t: 'Peso da dívida', d: `Prestações acima de ${pct(SAUDE.apertado_servico)} das receitas apertam; acima de ${pct(SAUDE.crise_servico)} é crise.` },
      { t: 'O que acontece em crise', d: 'Os bancos fecham a torneira, os salários atrasam-se, a moral cai e podes perder pontos ou jogadores.' },
      { t: 'Como sair', d: 'Vende quem não joga, baixa a folha, renegoceia a dívida e só depois pede dinheiro ao dono.' },
    ] },
    { id: 'mercado', titulo: 'Comprar e vender bem', resumo: 'Alvos, negociação, livres e excedentes.', atalho: { ecra: 'mercado', nome: 'Mercado' }, pontos: [
      { t: 'Plano antes do mercado', d: 'O número de alvos depende do dinheiro, do treinador, dos objectivos e de quem sai. Reforça primeiro as posições sem alternativa.' },
      { t: 'Conhecer antes de comprar', d: 'Quanto mais os olheiros vêem um jogador, menos te enganas no nível e no preço.' },
      { t: 'Negociar', d: 'Uma oferta muito baixa pode acabar com a conversa. Usa parcelas, bónus, troca de jogadores e percentagem de futura venda.' },
      { t: 'Sem pressa de vender', d: `Um reforço só pode ser vendido ao fim de ${Math.round(CONTRATO.venda_minima_dias / 30.4)} meses. Um excedente parado desvaloriza e fica descontente: vende-o ou empresta-o cedo.` },
      { t: 'Inscrições', d: 'Verifica as vagas da liga e da UEFA (formados localmente, extracomunitários) antes de fechar o negócio.' },
    ] },
    { id: 'contratos', titulo: 'Contratos e cláusulas', resumo: 'Renovar a tempo e proteger os melhores.', atalho: { ecra: 'escritorio', nome: 'Escritório' }, pontos: [
      { t: 'Renovar a tempo', d: 'Os agentes só aceitam falar a dois anos do fim. No último ano o jogador vale menos e pede mais.' },
      { t: 'Pré-contrato', d: `Nos últimos ${CONTRATO.pre_contrato_meses} meses, um jogador pode assinar de graça por outro clube. Aproveita os dos outros e protege os teus.` },
      { t: 'Cláusula de rescisão', d: 'Quem a paga não precisa da tua licença, mas o jogador pode recusar o clube. Em Espanha quase todos têm; noutros países negoceia-se. Os titulares e reservas imediatos dos principais clubes não a têm. Retirá-la na renovação custa salário.' },
      { t: 'Estrutura salarial', d: `Um salário acima de ${CONTRATO.estrutura_limite.toLocaleString('pt-PT')}× o mais alto do plantel incomoda os outros titulares.` },
    ] },
    { id: 'balneario', titulo: 'Moral e balneário', resumo: 'Porque um jogador pede para sair.', atalho: { ecra: 'plantel', nome: 'Plantel' }, pontos: [
      { t: 'Promessas de minutos', d: 'Cada estatuto promete tempo de jogo. Quem joga muito menos do que lhe foi prometido fica descontente; lesões e férias não contam.' },
      { t: 'O pedido tem um motivo', d: 'Minutos, salário, promessa falhada ou ambição. Resolve o motivo e o pedido desaparece.' },
      { t: 'Efeito em campo', d: 'Um jogador infeliz rende menos. Se for influente, arrasta os colegas; um suplente pouco influente não.' },
      { t: 'Capitão e números', d: 'O capitão ajuda o grupo. Tirar o número a alguém custa moral, e só se muda com a janela aberta.' },
    ] },
    { id: 'equipa', titulo: 'Treinador e equipa', resumo: 'Onze, rotação, estilo e entrosamento.', atalho: { ecra: 'plantel', nome: 'Plantel' }, pontos: [
      { t: 'Quem escolhe é o treinador', d: 'Ele pesa nível, forma, moral, condição física e promessas. Roda mais na taça do que na liga.' },
      { t: 'Estilo', d: 'Contrata jogadores e treinadores que sirvam a filosofia do clube. Mudar de estilo todos os anos sai caro.' },
      { t: 'Entrosamento', d: `É feito de táctica (${pct(ps.tactica)}), química (${pct(ps.quimica)}), filosofia (${pct(ps.filosofia)}) e resultados (${pct(ps.resultados)}). Muitas entradas de uma vez baixam-no.` },
      { t: 'Condição física', d: 'Calendário apertado cansa e lesiona. Um plantel curto paga-se na Primavera.' },
      { t: 'Mudar de posição', d: `Ensinar uma posição nova demora ${TREINO_POSICAO.semanas[0]} a ${TREINO_POSICAO.semanas[1]} semanas.` },
    ] },
    { id: 'academia', titulo: 'Academia', resumo: 'Formar para jogar ou para vender.', atalho: { ecra: 'academia', nome: 'Academia' }, pontos: [
      { t: 'Nova geração', d: `Os juniores chegam em ${MES[INTAKE.mes]}. A qualidade depende do país, das instalações, da captação e da reputação.` },
      { t: 'Minutos fazem jogadores', d: 'Um jovem parado não cresce. Se não joga contigo, empresta-o a um clube onde jogue.' },
      { t: 'Formados no clube', d: 'Contam para as inscrições e, quando se vendem, são quase só lucro.' },
    ] },
    { id: 'adeptos', titulo: 'Adeptos e camisolas', resumo: 'Uma base que leva anos a crescer.', atalho: { ecra: 'financas', nome: 'Finanças' }, pontos: [
      { t: 'Crescer leva tempo', d: `A base segue a reputação do clube: anda cerca de ${pct(B.casuais.k)} do caminho por época, ou seja, 3 a 5 anos para crescer ou para cair.` },
      { t: 'Satisfação', d: 'Resultados, preço dos bilhetes e saúde do clube. Muito baixa, dá protestos e boicotes.' },
      { t: 'Quando se vendem camisolas', d: `Os meses mais fortes são ${fortes}.` },
      { t: 'O que faz vender', d: 'Bons resultados, um reforço de nome, um jogador em grande forma e um número novo, sobretudo o 7, o 9 ou o 10.' },
    ] },
    { id: 'reputacao', titulo: 'Reputação', resumo: 'O que abre portas a jogadores e patrocínios.', atalho: { ecra: 'classificacao', nome: 'Competições' }, pontos: [
      { t: 'Como sobe', d: 'Classificação acima do esperado, títulos e boas campanhas europeias, época após época.' },
      { t: 'Como desce', d: 'Épocas seguidas abaixo do esperado e descidas. Um clube histórico aguenta mais tempo.' },
      { t: 'Para que serve', d: 'Atrai jogadores, treinadores e patrocinadores, e aumenta a base de adeptos.' },
    ] },
    { id: 'erros', titulo: 'Erros que saem caros', resumo: 'O que derruba bons projectos.', pontos: [
      { t: 'Gastar a Europa antes de lá chegar', d: 'Faz o orçamento sem os prémios europeus; se vierem, são folga.' },
      { t: 'Contratos longos a veteranos', d: 'O valor cai depressa e o salário fica.' },
      { t: 'Trocar meia equipa num Verão', d: 'O entrosamento demora meses. Prefere poucos reforços que joguem.' },
      { t: 'Deixar tudo para o último dia', d: 'Os exames, os papéis e as inscrições também demoram.' },
    ] },
  ];
}

export function vistaCurso(w: World, c: number, dia: number, t: Temporada | null): VistaCurso {
  const ano = t?.ano ?? new Date(dia * 864e5).getUTCFullYear();
  return { clube: w.clubes[c]?.nome ?? '', cores: w.clubes[c]?.cores ?? ['#555', '#ddd'], epoca: `${ano}/${String((ano + 1) % 100).padStart(2, '0')}`, hoje: dia, datas: datasCurso(w, c, dia, t), licoes: c >= 0 ? licoesCurso(w, c) : [] };
}
