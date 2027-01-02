// Lições do Curso de Gestor (25/12/2026; refeitas a 02/01/2027, a pedido do utilizador, com tudo o que entrou até ao Prompt 37).
// Arrumadas em módulos. Os números vêm das configurações: se uma regra mudar, a lição muda com ela. Só lê.
import type { World } from '../engine/world.ts';
import { CUSTOS_CLUBE, SAUDE } from '../config/economia.ts';
import { OBJECTIVOS_EPOCA } from '../config/objectivos.ts';
import { CONTRATO } from '../config/contratosJogador.ts';
import { E22 } from '../config/economia22.ts';
import { INTAKE, LIMITES_JUVENIS, MAXIMO_JUVENIL } from '../config/academia.ts';
import { TREINO_POSICAO } from '../config/treinoPosicao.ts';
import { ENTROSAMENTO } from '../config/entrosamento.ts';
import { CALENDARIO_PAGAMENTOS, PREVISAO37 } from '../config/custos37.ts';
import { BILHETES } from '../config/bilhetesEpoca.ts';
import { LISTADOS } from '../config/listados.ts';
import { MISSOES } from '../config/scoutingJovem.ts';
import { ASSEDIO, CLAUSULA_TREINADOR } from '../config/assedio.ts';
import { JUVENTUDE_ONZE } from '../config/juventudeOnze.ts';
import { ORIENTACOES } from '../config/balneario.ts';
import { NIVEIS_VIAGEM, VIAGENS } from '../config/viagens.ts';
import { OBRAS_ESTADIO } from '../config/infraestruturas/obras.ts';
import { EQUIPA_TECNICA } from '../config/equipaTecnica.ts';
import { DIRECTOR } from '../config/directorDesportivo.ts';
import { NEG_CLUBE } from '../config/negociacaoUtilizador.ts';
import { encargo, sobreReceita } from '../economia/encargos.ts';
import FAIR_PLAY from '../config/fair_play.json';

export type ModuloCurso = 'inicio' | 'dinheiro' | 'mercado' | 'equipa' | 'pessoas' | 'clube';
/** `numeros`: os que convém saber de cor; `pontos`: a lição em si; `atalho`: o ecrã onde se aplica. */
export interface LicaoCurso {
  id: string; modulo: ModuloCurso; icone: string; titulo: string; resumo: string;
  numeros?: { v: string; t: string }[]; pontos: { t: string; d: string }[]; atalho?: { ecra: string; nome: string };
}

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-PT')}%`;
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dm = (x: { mes: number; dia: number }) => `${x.dia} de ${MES[x.mes]}`;
const d1 = (x: readonly [number, number]) => dm({ mes: x[0] - 1, dia: x[1] });
const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const mil = (x: number) => (x >= 1e6 ? `${(x / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M€` : `${Math.round(x / 1000).toLocaleString('pt-PT')} mil €`);

export function licoesCurso(w: World, c: number): LicaoCurso[] {
  const pais = w.clubes[c]?.pais ?? '', T = CUSTOS_CLUBE.imposto, taxa = pct(T.por_pais[pais] ?? T.padrao);
  const sazo = E22.camisolas.sazonalidade, soma = sazo.reduce((a, b) => a + b, 0);
  const fortes = lista(sazo.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, k]) => `${MES[k]} (${Math.round((100 * v) / soma)}%)`));
  const ps = ENTROSAMENTO.pesos, sr = sobreReceita(pais), enc = encargo(pais, 1e6), teto = pct(FAIR_PLAY.GLOBAL.squad_cost_max);
  const P = CALENDARIO_PAGAMENTOS, tv = lista(P.tv.map(d1)), pat = lista(P.patrocinios.map(d1)), rodar = ORIENTACOES.ordem.rodar.alteracoes, fifa = LISTADOS.fifa;
  const meses = (d: number) => Math.round(d / 30.4);
  const civil = w.liga[c] >= 0 && w.ligas[w.liga[c]].regras.epoca.calendario !== 'ago_mai';
  return [
    // ---------------------------------------------------------------- começar
    { id: 'primeiros', modulo: 'inicio', icone: 'inicio', titulo: 'Os primeiros dias', resumo: 'Por onde começar num clube novo.', atalho: { ecra: 'reunioes', nome: 'Reuniões' },
      numeros: [{ v: dm(OBJECTIVOS_EPOCA.reuniao), t: 'reunião de objectivos' }, { v: `${OBJECTIVOS_EPOCA.prazo_dias} dias`, t: 'para responderes' }], pontos: [
        { t: 'Conhece o clube', d: 'Vê a caixa, a dívida, a folha salarial e os contratos que acabam. São eles que dizem o que podes prometer.' },
        { t: 'Fixa objectivos possíveis', d: 'Objectivos acima da força do plantel custam confiança quando falham; abaixo dela, a direcção e os adeptos cobram ambição.' },
        { t: 'Ouve a tua equipa', d: 'Treinador, chefe de recrutamento, director financeiro e director comercial trazem propostas às Reuniões. Sem resposta no prazo, avança a recomendação deles.' },
      ] },
    { id: 'erros', modulo: 'inicio', icone: 'alerta', titulo: 'Erros que saem caros', resumo: 'O que derruba bons projectos.', pontos: [
      { t: 'Gastar a Europa antes de lá chegar', d: 'Faz o orçamento sem os prémios europeus; se vierem, são folga.' },
      { t: 'Contratos longos a veteranos', d: 'O valor cai depressa e o salário fica.' },
      { t: 'Trocar meia equipa num Verão', d: 'O entrosamento demora meses. Prefere poucos reforços que joguem.' },
      { t: 'Deixar tudo para o último dia', d: 'Os exames, os papéis e as inscrições também demoram.' },
    ] },
    // ---------------------------------------------------------------- dinheiro
    { id: 'receitas', modulo: 'dinheiro', icone: 'financas', titulo: 'De onde vem o dinheiro', resumo: 'TV, estádio, comercial, prémios e vendas.', atalho: { ecra: 'financas', nome: 'Finanças' }, pontos: [
      { t: 'Televisão', d: 'Depende da liga. Há uma parte fixa e, em muitas ligas, outra que depende do lugar em que acabas. Algumas não pagam pela classificação da época.' },
      { t: 'Estádio', d: 'Bilhetes de época, quotas, bilhetes avulsos e hospitalidade. A forma da equipa, o adversário e a satisfação dos adeptos enchem as bancadas.' },
      { t: 'Comercial', d: 'Patrocínio principal, secundários, equipamento, camisolas e lojas. Cresce com a reputação, os títulos, a Europa e o número de adeptos.' },
      { t: 'Prémios', d: 'As provas europeias podem valer mais do que a TV da liga. Falhar a Europa abre um buraco: não gastes esse dinheiro antes de o garantir.' },
      { t: 'Venda de jogadores', d: 'É receita irregular. Usa-a para investir, não para pagar salários de todos os anos. Uma percentagem de futura venda rende anos depois.' },
    ] },
    { id: 'despesas', modulo: 'dinheiro', icone: 'recibo', titulo: 'Para onde vai o dinheiro', resumo: 'Salários, encargos, custos fixos e impostos.', atalho: { ecra: 'financas', nome: 'Finanças' },
      numeros: [{ v: teto, t: 'das receitas, no máximo, para o plantel' }, sr ? { v: pct(sr.taxa), t: 'da receita em encargos sociais' } : { v: mil(enc), t: 'de encargos num salário de 1 M€' }, { v: taxa, t: 'de imposto sobre o lucro' }], pontos: [
        { t: 'Salários', d: `São a maior despesa. Se o custo do plantel passar ${teto} das receitas, há multa e restrições no mercado.` },
        { t: 'Encargos sociais', d: sr ? 'São a Segurança Social do clube. No teu país contam sobre a receita, e não sobre cada salário.' : 'São a Segurança Social que o clube paga por cima de cada salário de jogadores e equipa técnica. Mudam muito de país para país: conta com eles antes de contratar.' },
        { t: 'Custos operacionais', d: 'O funcionamento (energia, seguros, serviços) e o marketing ficam fixados no início da época: um prémio ou uma venda não os muda. O dia de jogo depende do público e do tamanho do estádio.' },
        { t: 'Instalações', d: 'A manutenção paga-se sempre; adiá-la baixa o estado das instalações e sai mais caro depois.' },
        { t: 'Juros e prestações', d: 'Um clube grande financia-se mais barato do que um pequeno. Renegociar alivia o mês, mas aumenta o total a pagar.' },
        { t: 'Imposto sobre o lucro', d: `Paga-se a ${dm(T)}, no fecho do ano económico, e só se houver lucro.` },
      ] },
    { id: 'pagamentos', modulo: 'dinheiro', icone: 'cal', titulo: 'Quando entra e quando sai', resumo: 'Ter lucro não é ter dinheiro hoje.', atalho: { ecra: 'financas', nome: 'Finanças' },
      numeros: [{ v: `${P.tv.length} vezes`, t: 'por ano entra a TV' }, { v: `${P.patrocinios.length} vezes`, t: 'por ano entram os patrocínios' }, { v: `${PREVISAO37.dias} dias`, t: 'à frente, a previsão da caixa' }], pontos: [
        { t: 'Televisão', d: `Entra a ${tv}.` },
        { t: 'Patrocínios', d: `Entram em duas partes: ${pat}.` },
        { t: 'Todos os meses', d: 'Salários, encargos e custos fixos saem no último dia do mês, haja ou não receita nesse mês.' },
        { t: 'Próximos pagamentos', d: 'Em Finanças tens a lista do que entra e sai a seguir. Vê-a antes de assinar uma compra à vista.' },
        { t: 'O aviso do director', d: 'Se a previsão ficar abaixo de um mês de salários, o director financeiro avisa-te. Por vezes é só uma questão de datas e não precisas de vender ninguém.' },
      ] },
    { id: 'saude', modulo: 'dinheiro', icone: 'liga', titulo: 'Saúde financeira', resumo: 'Os sinais de alarme antes da crise.', atalho: { ecra: 'financas', nome: 'Finanças' },
      numeros: [{ v: SAUDE.apertado_meses === 1 ? '1 mês' : `${SAUDE.apertado_meses} meses`, t: 'de despesas em caixa, no mínimo' }, { v: pct(SAUDE.apertado_servico), t: 'das receitas em prestações já aperta' }, { v: pct(SAUDE.crise_servico), t: 'é crise' }], pontos: [
        { t: 'O que acontece em crise', d: 'Os bancos fecham a torneira, os salários atrasam-se, a moral cai e podes perder pontos ou jogadores.' },
        { t: 'Como sair', d: 'Vende quem não joga, baixa a folha, renegoceia a dívida e só depois pede dinheiro ao dono.' },
        { t: 'Resumo do exercício', d: `A ${dm(T)} recebes os pontos fortes e fracos do ano e o balanço final, que fica guardado no Escritório.` },
      ] },
    { id: 'bilhetes', modulo: 'dinheiro', icone: 'bilhete', titulo: 'Bilhetes e quotas', resumo: 'Encher o estádio sem afastar os adeptos.', atalho: { ecra: 'financas', nome: 'Finanças' },
      numeros: [...(civil ? [{ v: `${BILHETES.ano_civil.pedido} dias`, t: 'antes da 1.ª jornada escolhes os preços' }, { v: `${BILHETES.ano_civil.prazo} dias`, t: 'antes dela acaba o prazo' }] : [{ v: d1(BILHETES.datas.pedido), t: 'escolhes os preços' }, { v: d1(BILHETES.datas.prazo), t: 'último dia' }]), { v: `${BILHETES.abuso.limite.toLocaleString('pt-PT')}×`, t: 'o recomendado já é abuso' }], pontos: [
        { t: 'Uma decisão por ano', d: 'O director comercial propõe os preços do bilhete de época e da quota, com a previsão de vendas. Aceitas, mudas ou deixas que ele decida.' },
        { t: 'Lugar vendido, dinheiro certo', d: 'O bilhete de época sai mais barato ao adepto, mas garante a receita mesmo nos jogos fracos.' },
        { t: 'Subir de mais custa anos', d: 'Uma subida muito acima da inflação baixa a satisfação. Com preços abusivos, parte dos sócios deixa de ir ao estádio nas épocas seguintes.' },
      ] },
    // ---------------------------------------------------------------- mercado
    { id: 'mercado', modulo: 'mercado', icone: 'mercado', titulo: 'Comprar bem', resumo: 'Plano, olheiros e negociação.', atalho: { ecra: 'mercado', nome: 'Mercado' },
      numeros: [{ v: `${meses(CONTRATO.venda_minima_dias)} meses`, t: 'até poderes vender um reforço' }, { v: `até ${Math.max(...NEG_CLUBE.parcelas.map((x) => x.n))}`, t: 'parcelas numa compra' }], pontos: [
        { t: 'Plano antes do mercado', d: 'O número de alvos depende do dinheiro, do treinador, dos objectivos e de quem sai. Reforça primeiro as posições sem alternativa.' },
        { t: 'Conhecer antes de comprar', d: 'Quanto mais os olheiros vêem um jogador, menos te enganas no nível e no preço.' },
        { t: 'Negociar', d: 'Uma oferta muito baixa pode acabar com a conversa. Usa parcelas, bónus, troca de jogadores e percentagem de futura venda.' },
        { t: 'O director desportivo', d: 'Podes dar-lhe um preço e um salário máximos e ele regateia por ti. Nunca passa do limite.' },
        { t: 'Inscrições', d: 'Verifica as vagas da liga e da UEFA (formados localmente, extracomunitários) antes de fechar o negócio.' },
      ] },
    { id: 'vendas', modulo: 'mercado', icone: 'troca', titulo: 'Vender e emprestar', resumo: 'Ofertas, futuras vendas e excedentes.', atalho: { ecra: 'mercado', nome: 'Mercado' },
      numeros: [{ v: `${NEG_CLUBE.venda_futura_comprador.maximo}%`, t: 'de futura venda, no máximo' }, { v: `${fifa.cedidos} + ${fifa.recebidos}`, t: 'empréstimos para fora e de fora, por época' }], pontos: [
        { t: 'Contra-proposta', d: 'Numa oferta recebida podes pedir mais dinheiro, uma percentagem de futura venda, ou as duas. Num jovem com margem para crescer, a percentagem pode valer mais do que a venda.' },
        { t: 'A parte dos outros', d: 'Se outro clube tem direito a uma percentagem do jogador, a negociação mostra com quanto ficas. Numa venda às parcelas, ele recebe à medida que tu recebes.' },
        { t: 'Quem quer subir', d: 'Fora das cinco ligas principais, os teus melhores jogadores estão à vista dos clubes dessas ligas, e muitos querem ir. Prepara o substituto antes da venda. Aos rivais, ninguém vende uma figura.' },
        { t: 'Excedentes', d: 'Quem não joga desvaloriza e fica descontente. Põe-no à venda cedo ou oferece-o directamente aos clubes.' },
        { t: 'Empréstimos', d: `Define minutos, salário e opção ou obrigação de compra. Há limites da FIFA entre países: ${fifa.cedidos} cedidos, ${fifa.recebidos} recebidos e ${fifa.mesmo_par} entre os mesmos dois clubes.` },
        { t: 'Opção de compra', d: 'Num jogador que tens emprestado, decides tu quando a usar. Primeiro acertas o contrato com ele; só pagas se houver acordo.' },
      ] },
    { id: 'contratos', modulo: 'mercado', icone: 'contrato', titulo: 'Contratos e cláusulas', resumo: 'Renovar a tempo e proteger os melhores.', atalho: { ecra: 'plantel', nome: 'Plantel' },
      numeros: [{ v: '2 anos', t: 'do fim, já podes renovar' }, { v: `${CONTRATO.pre_contrato_meses} meses`, t: 'do fim, outro clube pode assinar com ele' }], pontos: [
        { t: 'Renovar a tempo', d: 'No último ano o jogador vale menos e pede mais.' },
        { t: 'Pré-contrato', d: 'Quem assina por outro clube sai de graça no fim do contrato, e já não há volta atrás. Aproveita os dos outros e protege os teus.' },
        { t: 'Cláusula de rescisão', d: 'Quem a paga não precisa da tua licença, mas o jogador pode recusar o clube. Em Espanha quase todos têm. Os melhores dos principais clubes não a têm.' },
        { t: 'Quando o jogador a pede', d: 'Uns deixam cair o pedido, outros aceitam um valor mais alto ou trocam-na por salário. Alguns não cedem.' },
        { t: 'Estrutura salarial', d: `Um salário acima de ${CONTRATO.estrutura_limite.toLocaleString('pt-PT')}× o mais alto do plantel incomoda os outros titulares.` },
      ] },
    // ---------------------------------------------------------------- equipa
    { id: 'equipa', modulo: 'equipa', icone: 'tactica', titulo: 'Treinador e onze', resumo: 'Quem escolhe, estilo e entrosamento.', atalho: { ecra: 'tactica', nome: 'Escalação' },
      numeros: [{ v: pct(ps.tactica), t: 'do entrosamento é táctica' }, { v: pct(ps.quimica), t: 'é química' }, { v: `${TREINO_POSICAO.semanas[0]}–${TREINO_POSICAO.semanas[1]} sem.`, t: 'para aprender uma posição' }], pontos: [
        { t: 'Quem escolhe é o treinador', d: 'Ele pesa nível, forma, moral, condição física e promessas. Roda mais na taça do que na liga.' },
        { t: 'Entrosamento', d: `Além da táctica e da química, contam a filosofia (${pct(ps.filosofia)}) e os resultados (${pct(ps.resultados)}). Muitas entradas de uma vez baixam-no.` },
        { t: 'Equipas muito jovens', d: `Com mais de ${JUVENTUDE_ONZE.desde} titulares até aos ${JUVENTUDE_ONZE.idade} anos a equipa tem mais altos e baixos. Líderes a partir dos ${JUVENTUDE_ONZE.experiente} anos amparam-na.` },
      ] },
    { id: 'ordens', modulo: 'equipa', icone: 'apito', titulo: 'Pedidos e ordens', resumo: 'Mandar no treinador tem um preço.', atalho: { ecra: 'tactica', nome: 'Escalação' },
      numeros: [{ v: `${rodar.grande} a ${rodar.normal}`, t: 'alterações numa rotação ordenada' }], pontos: [
        { t: 'Pedido', d: 'Usar mais um jogador, poupar, mudar de esquema. O treinador aceita, aceita em parte ou recusa.' },
        { t: 'Ordem', d: 'Equipa mais forte, rotação e jovens da academia cumprem-se sempre, só no próximo jogo ou até as retirares.' },
        { t: 'O preço', d: 'Cada ordem gasta autoridade e agrava o conflito. Se abusares, o treinador pode demitir-se.' },
        { t: 'Quando mandar', d: 'Uma final, um calendário carregado ou um jovem que precisa de minutos. No resto, deixa-o trabalhar.' },
      ] },
    { id: 'carga', modulo: 'equipa', icone: 'bateria', titulo: 'Cansaço e viagens', resumo: 'Um plantel curto paga-se na Primavera.', atalho: { ecra: 'carga', nome: 'Calendário e carga' },
      numeros: [{ v: `${VIAGENS.minimo_km.toLocaleString('pt-PT')} km`, t: 'a partir daqui a viagem pesa' }], pontos: [
        { t: 'Condição, fadiga e ritmo', d: 'A condição recupera em dias e a fadiga em semanas. O ritmo perde-se sem jogar: quem volta de lesão precisa de minutos.' },
        { t: 'Lesões', d: 'Jogar cansado baixa o rendimento e aumenta o risco muscular.' },
        { t: 'Viagens longas', d: `Um voo fretado custa mais do que o dobro, mas poupa ${pct(1 - NIVEIS_VIAGEM.fretado.penalizacao)} do cansaço da viagem.` },
        { t: 'Selecções', d: 'Os internacionais voltam mais cansados. Conta com isso no jogo a seguir a cada janela.' },
      ] },
    { id: 'balneario', modulo: 'equipa', icone: 'coracao', titulo: 'Moral e balneário', resumo: 'Porque um jogador pede para sair.', atalho: { ecra: 'plantel', nome: 'Plantel' }, pontos: [
      { t: 'Promessas de minutos', d: 'Cada estatuto promete tempo de jogo. Quem joga muito menos do que lhe foi prometido fica descontente; lesões e férias não contam.' },
      { t: 'O pedido tem um motivo', d: 'Minutos, salário, promessa falhada ou ambição. Resolve o motivo e o pedido desaparece.' },
      { t: 'Efeito em campo', d: 'Um jogador infeliz rende menos. Se for influente, arrasta os colegas; um suplente pouco influente não.' },
      { t: 'Capitão e números', d: 'O capitão ajuda o grupo. Tirar o número a alguém custa moral, e só se muda com a janela aberta.' },
    ] },
    // ---------------------------------------------------------------- academia e staff
    { id: 'academia', modulo: 'pessoas', icone: 'academia', titulo: 'Academia', resumo: 'Formar para jogar ou para vender.', atalho: { ecra: 'academia', nome: 'Academia' },
      numeros: [{ v: MES[INTAKE.mes], t: 'chega a nova geração' }, { v: `${MAXIMO_JUVENIL}`, t: 'jogadores, no máximo, em cada escalão' }, { v: `${LIMITES_JUVENIS.velhos_maximo}`, t: `no Sub-21 com ${LIMITES_JUVENIS.velhos_idade} anos ou mais` }], pontos: [
        { t: 'De que depende', d: 'A qualidade dos jovens vem do país, das instalações, da captação e da reputação do clube.' },
        { t: 'Minutos fazem jogadores', d: 'Um jovem parado não cresce. Se não joga contigo, empresta-o a um clube onde jogue.' },
        { t: 'O chefe juvenil', d: 'Promove do Sub-18 ao Sub-21 e renova com quem tem futuro. Podes desligar as duas coisas na Academia.' },
        { t: 'Abordagens', d: 'Quando outro clube quer levar um jovem teu, recebes um aviso: ofereces contrato profissional ou deixas sair com compensação.' },
        { t: 'Formados no clube', d: 'Contam para as inscrições e, quando se vendem, são quase só lucro.' },
      ] },
    { id: 'olheiros', modulo: 'pessoas', icone: 'lupa', titulo: 'Olheiros de jovens', resumo: 'Encontrar talento antes dos outros.', atalho: { ecra: 'scouting', nome: 'Scouting' },
      numeros: [{ v: MISSOES.duracoes_meses.join(', '), t: 'meses de missão à escolha' }, { v: '1 por mês', t: 'relatório com nomes novos' }], pontos: [
        { t: 'Escolhe o país', d: 'Cada país dá um tipo de jogador e uma quantidade de talento diferentes. Um olheiro que conhece o país vê melhor.' },
        { t: 'O potencial é uma estimativa', d: 'Antes de gastar muito num nome, manda observá-lo melhor: a margem de erro encolhe.' },
        { t: 'Não és o único', d: 'Os outros clubes também procuram todos os meses. Um bom nome que fica à espera pode desaparecer.' },
      ] },
    { id: 'staff', modulo: 'pessoas', icone: 'staff', titulo: 'Equipa técnica e direcção', resumo: 'Cada pessoa muda uma parte do jogo.', atalho: { ecra: 'staff', nome: 'Staff' },
      numeros: [{ v: mil(CLAUSULA_TREINADOR.tecto), t: 'tecto das cláusulas de treinadores' }, { v: `${ASSEDIO.utilizador.prazo_dias} dias`, t: 'para segurares o teu treinador' }], pontos: [
        { t: 'Impacto do staff', d: 'Treino, lesões, bolas paradas, guarda-redes, palestras e scouting dependem dos atributos de quem trabalha em cada área. Reforça a mais fraca.' },
        { t: 'Gente de confiança', d: `Um treinador novo recomenda nomes para o corpo técnico, e a lista vale ${EQUIPA_TECNICA.prazo} dias. Aceitar anima-o; recusar custa um pouco de moral.` },
        { t: 'Treinador cobiçado', d: 'Duas épocas acima do esperado atraem clubes maiores. Melhora o contrato a tempo, ou prepara o sucessor.' },
        { t: 'Director desportivo', d: `Trata de renovações e de jogadores a mais, se lhe deres autonomia, e manda um relatório no dia ${DIRECTOR.dia_relatorio} de cada mês.` },
      ] },
    // ---------------------------------------------------------------- clube
    { id: 'infra', modulo: 'clube', icone: 'estadio', titulo: 'Estádio e instalações', resumo: 'Obras que se pagam, ou que pesam décadas.', atalho: { ecra: 'infra', nome: 'Infraestrutura' },
      numeros: [{ v: `${OBRAS_ESTADIO.ampliacao.anos[0]}–${OBRAS_ESTADIO.ampliacao.anos[1]} anos`, t: 'para ampliar' }, { v: `${OBRAS_ESTADIO.obra_anos[0]}–${OBRAS_ESTADIO.obra_anos[1]} anos`, t: 'de obra num estádio novo' }, { v: pct(OBRAS_ESTADIO.risco.derrapagem_prob), t: 'das obras grandes derrapam' }], pontos: [
        { t: 'Ampliar só com procura', d: 'Estádio cheio e fila de espera justificam mais lugares. Lugares vazios também se pagam.' },
        { t: 'Durante a obra', d: 'A capacidade baixa e a receita também. Guarda folga: o custo e o prazo podem crescer.' },
        { t: 'Treino, academia e clínica', d: 'Custam menos do que um estádio e dão retorno todas as semanas. Podes ter várias obras ao mesmo tempo.' },
        { t: 'Receber uma final da UEFA', d: 'Com um estádio à altura podes candidatar-te. A final dá receita e prestígio.' },
      ] },
    { id: 'adeptos', modulo: 'clube', icone: 'camisola', titulo: 'Adeptos e camisolas', resumo: 'Uma base que leva anos a crescer.', atalho: { ecra: 'financas', nome: 'Finanças' },
      numeros: [{ v: '3 a 5 anos', t: 'para a base de adeptos mudar a sério' }], pontos: [
        { t: 'Crescer leva tempo', d: 'A base de adeptos segue a reputação do clube, sempre com atraso.' },
        { t: 'Satisfação', d: 'Resultados, preço dos bilhetes e saúde do clube. Muito baixa, dá protestos e boicotes.' },
        { t: 'Quando se vendem camisolas', d: `Os meses mais fortes são ${fortes}.` },
        { t: 'O que faz vender', d: 'Bons resultados, um reforço de nome, um jogador em grande forma e um número novo, sobretudo o 7, o 9 ou o 10.' },
      ] },
    { id: 'filosofia', modulo: 'clube', icone: 'bussola', titulo: 'Filosofia do clube', resumo: 'Uma ideia de jogo para todos os escalões.', atalho: { ecra: 'escritorio', nome: 'Escritório' }, pontos: [
      { t: 'Escolhe com o plantel à vista', d: 'O separador Filosofia, no Escritório, mostra o que os teus jogadores dão em cada estilo.' },
      { t: 'Contrata a condizer', d: 'Treinadores, adjuntos e jogadores que já pensam assim adaptam-se mais depressa.' },
      { t: 'Obrigar o staff', d: 'Podes ordenar que a sigam. Uns aceitam, outros só em parte, e quem recusa fica em conflito contigo.' },
      { t: 'Não mudes todos os anos', d: 'Cada mudança de estilo custa semanas de adaptação e entrosamento.' },
    ] },
    { id: 'reputacao', modulo: 'clube', icone: 'cont', titulo: 'Reputação', resumo: 'O que abre portas a jogadores e patrocínios.', atalho: { ecra: 'classificacao', nome: 'Competições' }, pontos: [
      { t: 'Como sobe', d: 'Classificação acima do esperado, títulos e boas campanhas europeias, época após época.' },
      { t: 'Como desce', d: 'Épocas seguidas abaixo do esperado e descidas. Um clube histórico aguenta mais tempo.' },
      { t: 'Para que serve', d: 'Atrai jogadores, treinadores e patrocinadores, e aumenta a base de adeptos.' },
    ] },
  ];
}
