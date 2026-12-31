// Vistas da Parte A2 (Início completo, Plantel, Jogador, Táctica): leituras do mundo para a interface.
// Nada aqui muda o estado do motor (o onze previsto usa uma semente própria e não toca na cache de ratings).
import { previsaoRegresso, textoRegresso } from '../staff/efeitos.ts';
import { basco, clubesComPolitica } from '../mercado/politicaClube.ts';
import { vistaEntrosamentoPlantel, type VistaEntrosamentoPlantel } from './vistaEntrosamento.ts';
import { PREMIOS_HISTORICO } from '../config/historico.ts';
import { emprestadosDe } from '../mercado/emprestados.ts';
import { numerosDoClube, numeroDe } from '../players/numeros.ts';
import { rostoDeJogador } from './rostosPack.ts';
import { previsaoTreino } from '../players/treinoPosicao.ts';
import { fisicoEdicoes } from '../players/fotosEditadas.ts';
import { fisicoEditado } from '../editor/runtime.ts';
import type { World } from '../engine/world.ts';
import { type PlayerStore } from '../players/store.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { ATRIBUTOS, N_ATR, IDX, OCULTOS, type GrupoAtributo, type IdAtributo } from '../config/atributos.ts';
import { MARCADORES, type IdAccao, type TipoMarcador } from '../config/accoes.ts';
import { valorAccao, escolherMarcador } from '../match/accoes.ts';
import { PAPEIS, POSICOES, PAPEIS_DA_POSICAO, NOME_POSICAO, N_POS, IDX_PAPEL, type Posicao } from '../config/papeis.ts';
import { ESTILOS, ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { FORMACAO_POR_ID, type Instrucoes } from '../config/tacticas.ts';
import { ESTADO } from '../config/estado.ts';
import { Rng } from '../core/rng.ts';
import { eArea } from '../staff/efeitos.ts';
import { escolherOnze, disponivel } from '../match/onze.ts';
import { cargaEm, condicaoActual, tendenciaCondicao } from '../match/carga.ts';
import { LEITURA } from '../config/cargaFisica.ts';
import { chamados } from '../match/criterio.ts';
import { TAB_FAM } from '../match/ratings.ts';
import { FAMILIARIDADE } from '../config/papeis.ts';
import { cargaJogador, listaOrientacoes, type CargaJogadorVista, type OrientacaoVista } from './vistaCarga.ts';
import { jogosMarcados } from '../match/previsao.ts';
import { ESCOLHAS_TREINO, INTENSIDADE_TREINO, type EscolhaTreino, type IntensidadeTreino } from '../config/condicao.ts';
import { adequacaoEstilo, estiloDe } from '../match/estilos.ts';
import { CHAMADA } from '../config/criterioTreinador.ts';
import { orientacaoCompleta, type Lado } from '../match/rapido.ts';
import { generatePlayerFace } from '../players/faceGenerator.ts';
import { valorMercado } from '../mercado/valor.ts';
import { selosJogador, type SelosJogador } from './vistasPremios.ts';
import { DISPOSICAO_CAMPO } from '../config/interface.ts';
import { corpoJogador, ESC } from '../academia/academia.ts';
import { ESCALOES, MAXIMO_JUVENIL } from '../config/academia.ts';
import { daNossaAcademia } from '../academia/nossaAcademia.ts';

const DIA_MS = 864e5;
const anoDe = (dia: number) => new Date(dia * DIA_MS).getUTCFullYear();
const r1 = (x: number) => Math.round(x * 10) / 10;

export type Escalao = 'principal' | 'sub21' | 'sub18';

/** Linha de um jogador nas listas do Plantel. */
export interface LinhaJogador {
  j: number; id: string; nome: string; pos: Posicao; idade: number; ovr: number; pais: string;
  jogos: number; titular: number; golos: number; assist: number; amarelos: number; vermelhos: number;
  papel: string; moral: number; forma: number[]; condicao: number;
  /** Fadiga acumulada e ritmo de jogo (0–100), e o que a condição muda até amanhã (seta de tendência; Prompt 32). */
  fadiga: number; ritmo: number; tendencia: number;
  fimContrato: number | null; salario: number; estado: 'apto' | 'lesionado' | 'suspenso'; estadoTexto: string;
  rosto: string; escalao: Escalao; valor?: number; numero?: number; potencial?: [number, number]; conselho?: string; evolucao?: number;
  /** Da academia do clube do utilizador (selo «Jovem da Academia»: `academia/nossaAcademia.ts`). */
  academia?: boolean;
  /** Cláusula de rescisão no contrato com o clube do utilizador, e o que vale face ao valor de mercado (31/12/2026). */
  clausula?: number;
  /** Basco ou formado no País Basco: o Athletic Club pode contratá-lo (25/12/2026; só com esse clube no mundo). */
  basco?: boolean;
}

/** Emprestado a outro clube (17/12/2026): o que fez desde que saiu (jogos, minutos, golos, assistências, lesões, OVR). */
export interface LinhaEmprestado { id: string; nome: string; pos: Posicao; idade: number; pais: string; rosto: string; clube: string; cores: [string, string]; ate: string;
  jogos: number; minutos: number; golos: number; assist: number; lesoes: number; lesaoDias: number; ovr: number; ovr0: number; salarioPago: number; clausula: string }
export interface VistaPlantel { clube: string; cores: [string, string]; principal: LinhaJogador[]; sub21: LinhaJogador[]; sub18: LinhaJogador[]; maxSub: number; emprestados: LinhaEmprestado[];
  /** 18/12/2026: capitão (id; escolhido pelo presidente ou pelo treinador) e satisfação dele com o presidente; pedidos por responder. */
  capitao: { id: string; nome: string; escolhido: boolean; satisfacao: number; pendentes: number } | null;
  /** 25/12/2026: separador Entrosamento. */
  entrosamento?: VistaEntrosamentoPlantel }

export interface VistaJogador {
  linha: LinhaJogador;
  /** Número da camisola (17/12/2026) e, no clube do utilizador, quem tem cada número e o número que pede. */
  numero: number;
  numeros?: { ocupados: { n: number; nome: string }[]; pedido: number | null; fechada?: string | null };
  /** Prompt 24: formação, elegibilidade (selecções), passaportes, quem o captou e as alternativas (se estivemos na corrida). */
  formacao24?: { formacao: string; elegibilidade: string | null; passaportes: string[]; captadoPor: string | null; alternativas: string[] } | null;
  clube: string; cores: [string, string]; pais: string; altura: number; peso: number; pe: string;
  /** Pés 1–20 (Prompt 13) e marca de que a altura é gerada (não vem dos dados). */
  peEsq: number; peDir: number; alturaGerada: boolean;
  posicoes: { pos: Posicao; nome: string; nivel: 'natural' | 'competente' | 'aprende' }[];
  grupos: { grupo: GrupoAtributo; nome: string; atributos: { id?: IdAtributo; nome: string; v: number; int?: [number, number] }[] }[];
  papeis: { id?: string; nome: string; v: number }[];
  /** Papel seleccionado ao abrir a ficha (o papel preferido do jogador); null = sem papel, sem destaque. */
  papel?: string | null;
  potencial: [number, number];
  /** Prompt 32: parte física (6 semanas, viagens distantes, regresso aos 95, risco); só no clube do utilizador. */
  carga: CargaJogadorVista | null;
  minutos: number; notaMedia: number | null; lesoesEpoca: number;
  /** Época por competição (24/12/2026) e o total (inclui a selecção). */
  porComp: { /** Clube por que os fez ('' = selecção ou outras). */ clube: string; comp: string; jogos: number; minutos: number; golos: number; assist: number | null; nota: number | null }[];
  valor: number | null;
  meu: boolean;
  /** Despromoção possível (só no clube do utilizador; 18/12/2026): escalão de destino. */
  despromover?: 'Sub-21' | 'Sub-18';
  /** Porque não se pode despromover agora (o botão aparece, desactivado, com o motivo). */
  despromoverMotivo?: string;
  /** Jogador de outro clube: o que o scouting sabe (conhecimento %, OVR em intervalo) e o que se pode fazer. */
  scouting: { conhecimento: number; ovr: [number, number]; scout: string | null; vies: string | null } | null;
  /** `renovar`: jogador do clube que pode renovar (null) ou porque não pode (texto); `undefined` noutros clubes. */
  /** Emprestado (19/12/2026): o clube dono, até quando e a cláusula de compra. */
  emprestimo?: { dono: string; coresDono: [string, string]; ate: string; clausula: string | null };
  mercado: { /** Motivo do descontentamento ou do pedido de saída. */ insatisfeito?: string; listado: boolean; shortlist: boolean; negociacao: number | null; clausula: number; livre: boolean; emprestavel: boolean; emprestado?: boolean; vendivelEm?: string; renovar?: string | null; paraEmprestar?: boolean; rescisao?: { custo: number; impedimento: string | null }; devolver?: boolean; opcaoCompra?: number; contratoAberto?: boolean; comprometido?: string; preContrato?: boolean } | null;
  /** Selos dos prémios e prestígio (Prompt 8); null sem prémios. */
  premios: SelosJogador | null;
  /** Prompt 27: nomeações aos prémios do jogo (posição final e ano), do mais recente para o mais antigo. */
  nomeacoes: { premio: string; nome: string; ano: number; lugar: number; de: number }[];
  /** Prompt 13: valor das acções (1–20) que os motores usam; null num jogador de outro clube (só há intervalos). */
  accoes: { nome: string; v: number }[] | null;
  /** Ocultos (personalidade): valor no próprio clube, intervalo do scouting nos outros; null = ainda por descobrir. */
  ocultos: { nome: string; v: number; int?: [number, number] }[] | null;
  /** Bolas paradas que o utilizador lhe entregou (penáltis, livres, cantos, lançamentos). */
  marcador: string[];
  /** Carreira (18/12/2026): épocas (a corrente primeiro), totais pelo clube e pela selecção A; «estimado» = o número
   *  inicial não vem dos dados. */
  carreira: { epocas: { epoca: string; clube: string; jogos: number; golos: number; assist: number; selJogos: number; selGolos: number; actual: boolean }[];
    total: { jogos: number; golos: number; assist: number; estimado: boolean }; selecao: { pais: string; jogos: number; golos: number; estimado: boolean } };
  /** Treino de mudança de posição (15/12/2026), só para os jogadores do utilizador. */
  treinoPos?: { emCurso: { para: string; nome: string; semanas: number; faltam: number; progresso: number } | null;
    opcoes: { pos: string; nome: string; semanas: number; ovrAntes: number; ovrAgora: number; ovrDepois: number; sobem: string[]; descem: string[] }[] } | null;
}

/** Acções mostradas na ficha (Prompt 13): rótulo, acção e lado. */
const ACCOES_FICHA: [string, IdAccao, 'at' | 'def'][] = [
  ['Passe curto', 'passe_curto', 'at'], ['Passe longo', 'passe_longo', 'at'], ['Recepção', 'recepcao', 'at'], ['Drible', 'drible', 'at'],
  ['Corrida em profundidade', 'corrida', 'at'], ['Cruzamento', 'cruzamento', 'at'], ['Jogo aéreo (ataque)', 'aereo', 'at'], ['Jogo aéreo (defesa)', 'aereo', 'def'],
  ['Proteger a bola', 'choque', 'at'], ['Finalização', 'finalizacao', 'at'], ['Remate de longe', 'remate_longe', 'at'], ['Pressão', 'pressao', 'at'],
  ['Travar o drible', 'drible', 'def'], ['Acompanhar corridas', 'corrida', 'def'], ['Penáltis', 'penalti', 'at'], ['Livres directos', 'livre', 'at'], ['Cantos', 'canto', 'at'],
];
const ACCOES_FICHA_GR: [string, IdAccao, 'at' | 'def'][] = [
  ['Defesa de remates', 'finalizacao', 'def'], ['Remates de longe', 'remate_longe', 'def'], ['Um-contra-um', 'isolado', 'def'], ['Penáltis (defender)', 'penalti', 'def'],
  ['Cruzamentos', 'cruzamento_gr', 'def'], ['Saídas', 'saida_gr', 'def'], ['Reposição longa', 'reposicao_longa', 'at'], ['Reposição curta', 'reposicao_curta', 'at'],
];
export const NOME_MARCADOR: Record<TipoMarcador, string> = { penaltis: 'Penáltis', livres: 'Livres directos', cantos: 'Cantos', lancamentos: 'Lançamentos longos' };

/** `ovr`: rendimento na posição da caixa (com a familiaridade); `ovrs`: o mesmo em cada posição (para arrastar). */
export interface CaixaTactica { pos: Posicao; x: number; y: number; jogadores: { j: number; id: string; nome: string; idade: number; ovr: number; ovrs: Partial<Record<Posicao, number>>; pos: Posicao; lesionado: boolean; /** Júnior chamado para o jogo (25/12/2026). */ jovem?: 'Sub-21' | 'Sub-18' }[] }
export interface VistaTactica {
  /** Jovens chamados por faltarem jogadores na equipa principal. */
  chamados: string[];
  treinador: { nome: string; idade: number | null; estilo: IdEstilo | null; estiloNome: string; formacoes: string[]; adaptabilidade: number; gestao: number };
  relacao: { capital: number; autoridade: number; conflito: number; nivel: string } | null;
  estilos: { id: IdEstilo; nome: string; ideia: string; esquemas: string[]; valoriza: string; risco: string; adequacao: number; instrucoes: Instrucoes }[];
  formacao: string; instrucoes: Instrucoes; caixas: CaixaTactica[]; fora: string[];
  notas: { plantel: number; onze: number; profundidade: number }; dinamica: 'Positiva' | 'Estável' | 'Negativa';
  sugestaoPendente: { formacao?: string; instrucoes?: Partial<Instrucoes>; onze?: number[] } | null;
  ultimaDecisao: { decisao: string; pedidas: number; aplicadas: number } | null;
  formacoes: string[];
  plantel: { j: number; id: string; nome: string; pos: Posicao; ovr: number; disponivel: boolean }[];
  /** Formação preferida do treinador (o que ele joga sem sugestões). */
  formacaoTreinador: string;
  instrucoesTreinador: Instrucoes;
  /** Prompt 13: marcadores de bolas paradas — o fixado pelo utilizador (ou null) e o que o treinador escolhe no onze previsto. */
  bolasParadas: { tipo: TipoMarcador; nome: string; fixo: string | null; treinador: string; opcoes: { id: string; nome: string; v: number }[] }[];
  /** 18/12/2026: orientações dadas ao treinador actual e a decisão dele (as recusadas também, para se ver). */
  orientacoes: OrientacaoVista[];
  /** Juniores que se podem pedir ao treinador (30/12/2026) e se ficaram pedidos feitos ao treinador anterior. */
  juniores: { id: string; nome: string; pos: string; ovr: number; escalao: 'Sub-21' | 'Sub-18' }[]; pedidosAntigos: boolean;
  /** 18/12/2026: intensidade do treino (escolha e a efectiva da semana), recuperação do clube e quem a decide. */
  treino: { escolha: EscolhaTreino; efectiva: string; opcoes: { id: EscolhaTreino; nome: string; texto: string }[]; recuperacao: number; desenvolvimento: number; lesoes: number;
    fisioterapeuta: { nome: string; fisioterapia: number } | null; preparador: { nome: string; condicao: number } | null; condicaoMedia: number; cansados: number };
}

const GRUPO_NOME: Record<GrupoAtributo, string> = { tecnico: 'Técnicos', bolas_paradas: 'Bolas paradas', mental: 'Mentais', fisico: 'Físicos', guarda_redes: 'Guarda-redes' };
const PE = ['Direito', 'Esquerdo', 'Ambos'];

export function linhaJogador(w: World, j: number, dia: number, escalao: Escalao = 'principal'): LinhaJogador {
  const st = w.jogadores!;
  const pos = POSICOES[st.posNat[j]];
  const papel = st.papelPref[j];
  const idade = Math.floor(st.idade(j, dia));
  const forma: number[] = [];
  for (let k = 0; k < 5; k++) { const v = st.forma[j * 5 + k]; if (v) forma.push(v / 10); }
  const les = st.indisponivelAte[j] > dia;
  const susp = st.suspensao[j] > 0;
  const c = st.clube[j];
  const cores = c >= 0 ? w.clubes[c].cores : ['#555', '#ddd'];
  const pais = st.paises[st.pais[j]] ?? '';
  const ac = w.academia, cg = cargaEm(st, j, dia);
  return {
    j, id: st.ids[j], nome: st.nomes[j], pos, idade, ovr: st.ovrNat(j), pais,
    jogos: st.eJogos[j], titular: st.eTitular[j], golos: st.eGolos[j], assist: st.eAssist[j], amarelos: st.eAmarelos[j], vermelhos: st.eVermelhos[j],
    papel: PAPEIS[papel]?.nome ?? '', moral: st.moral[j], forma, condicao: Math.round(cg.c), fadiga: Math.round(cg.f), ritmo: Math.round(cg.r), tendencia: tendenciaCondicao(st, j, dia),
    fimContrato: st.fimContrato[j] > 0 ? anoDe(st.fimContrato[j]) : null, salario: st.salario[j],
    estado: les ? 'lesionado' : susp ? 'suspenso' : 'apto',
    estadoTexto: les ? `Lesão ${ESTADO.gravidade[st.lesaoTipo[j] - 1]?.tipo ?? ''} · ${textoRegresso(previsaoRegresso(w, j, dia))}`.replace('  ', ' ') : susp ? `Suspenso (${st.suspensao[j]} jogo${st.suspensao[j] > 1 ? 's' : ''})` : 'Apto',
    rosto: generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: ac?.juventude.paisRosto(j) ?? pais, idade, posicao: pos, clubeId: c >= 0 ? w.clubes[c].id : '' },
      { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, ...rostoDeJogador(w, j) }),
    escalao,
    ...(daNossaAcademia(w, j) ? { academia: true } : {}),
    ...(clubesComPolitica(w).size && basco(w, j) ? { basco: true } : {}),
    ...(escalao !== 'principal' && ac ? { potencial: potencialEstimado(st, j), conselho: TEXTO_CONSELHO[ac.conselho(j, dia)] ?? '', evolucao: st.ovrNat(j) - (ac.ovrInicio[j] || st.ovrNat(j)) } : {}),
  };
}

const TEXTO_CONSELHO: Record<string, string> = {
  promover_sub21: 'Promover ao Sub-21', promover_principal: 'Promover à equipa principal', manter: 'Manter', emprestar: 'Emprestar', vender: 'Vender', libertar: 'Libertar',
};

/** Potencial visto pelo próprio clube (conhecimento total): intervalo estreito à volta do real, nunca abaixo do OVR. */
export function potencialEstimado(st: PlayerStore, j: number): [number, number] {
  const p = st.pot[j], o = st.ovrNat(j);
  return [Math.max(o, p - 3), Math.min(99, Math.max(o, p + 2))];
}

export function vistaPlantel(w: World, c: number, dia: number): VistaPlantel {
  const st = w.jogadores!;
  const ac = w.academia;
  const ordem = (a: LinhaJogador, b: LinhaJogador) => POSICOES.indexOf(a.pos) - POSICOES.indexOf(b.pos) || b.ovr - a.ovr;
  const nums = numerosDoClube(w, c);
  // Jogos, golos e assistências só por este clube (29/12/2026; os de antes estão na ficha).
  const pelo = (j: number) => { const x = w.passagens?.noClube(j, c); return { jogos: x?.jogos ?? 0, golos: x?.golos ?? 0, assist: x?.assist ?? 0 }; };
  // Cláusula de rescisão: só dos nossos (o contrato de um emprestado é do clube dono).
  const k = w.mercado?.contratos, clausula = (j: number) => (k && k.clausula[j] > 0 && !k.emprestimo.has(j) ? { clausula: Math.round(k.clausula[j]), valor: Math.round(valorMercado(w, j, dia)) } : {});
  const principal = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).map((j) => ({ ...linhaJogador(w, j, dia), ...pelo(j), valor: Math.round(valorMercado(w, j, dia)), numero: nums.get(j), ...clausula(j) })).sort(ordem);
  const jov = (lista: number[] | undefined, e: Escalao) => (lista ?? []).filter((j) => st.clube[j] === c).map((j) => ({ ...linhaJogador(w, j, dia, e), ...clausula(j) })).sort(ordem);
  const emprestados: LinhaEmprestado[] = emprestadosDe(w, c, dia).map((x) => {
    const l = linhaJogador(w, x.j, dia), cl = w.clubes[x.clube];
    return { id: l.id, nome: l.nome, pos: l.pos, idade: l.idade, pais: l.pais, rosto: l.rosto, clube: cl?.nome ?? '', cores: cl?.cores ?? ['#555', '#ddd'], ate: new Date(x.ate * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' }),
      jogos: x.jogos, minutos: x.minutos, golos: x.golos, assist: x.assist, lesoes: x.lesoes, lesaoDias: x.lesaoDias, ovr: x.ovr, ovr0: x.ovr0,
      salarioPago: Math.round(x.salarioReceptor * 100), clausula: x.opcao ? `${x.obrigacao ? 'obrigação' : 'opção'} ${Math.round(x.opcao / 1e5) / 10} M€` : '—' };
  });
  const b = w.balneario && w.balneario.c === c ? w.balneario : null, cap = b ? b.capitaoActual(dia) : -1;
  const capitao = b && cap >= 0 ? { id: st.ids[cap], nome: st.nomes[cap], escolhido: b.capitao >= 0 && st.clube[b.capitao] === c, satisfacao: Math.round(b.satisfacao), pendentes: b.pedidos.filter((p) => p.estado === 'aberto').length } : null;
  return { clube: w.clubes[c].nome, cores: w.clubes[c].cores, principal, sub21: jov(ac?.sub21[c], 'sub21'), sub18: jov(ac?.sub18[c], 'sub18'), maxSub: MAXIMO_JUVENIL, emprestados, capitao, entrosamento: vistaEntrosamentoPlantel(w, c, dia, principal) };
}

export function escalaoDe(w: World, j: number): Escalao {
  const e = w.academia?.escalao[j] ?? ESC.nenhum;
  return e === ESC.sub21 ? 'sub21' : e === ESC.sub18 ? 'sub18' : 'principal';
}

/** Despromoção na ficha: o destino (pela idade e escalão) e, se não for possível agora, o motivo (18/12/2026). */
function despromoverVista(w: World, j: number, dia: number, meu: boolean): { despromover?: 'Sub-21' | 'Sub-18'; despromoverMotivo?: string } {
  const a = w.academia, st = w.jogadores!;
  if (!meu || !a) return {};
  const d = a.despromocao(j, dia);
  if ('para' in d) return { despromover: d.para === ESC.sub21 ? 'Sub-21' : 'Sub-18' };
  const esc = a.escalao[j], idade = st.idade(j, dia);
  const alvo = esc === ESC.sub21 ? (idade < ESCALOES.sub18.idade[1] + 1 ? 'Sub-18' : null) : esc === ESC.nenhum && idade < ESCALOES.sub21.idade[1] + 1 ? 'Sub-21' : null;
  return alvo ? { despromover: alvo, despromoverMotivo: d.motivo } : {};
}

export function vistaJogador(w: World, j: number, dia: number, clubeUtilizador: number, t?: Temporada | null): VistaJogador {
  const st = w.jogadores!;
  const linha = linhaJogador(w, j, dia, escalaoDe(w, j));
  const c = st.clube[j];
  const corpo = corpoJogador(st.ids[j], linha.pos, linha.idade, st.atr[j * N_ATR + IDX.imp]);
  const gr = linha.pos === 'GR';
  const grupos = (['tecnico', 'bolas_paradas', 'mental', 'fisico', 'guarda_redes'] as GrupoAtributo[])
    .filter((g) => (gr ? g !== 'tecnico' : g !== 'guarda_redes') || (gr && g === 'tecnico'))
    .map((g) => ({ grupo: g, nome: GRUPO_NOME[g], atributos: ATRIBUTOS.map((a, k) => ({ a, k })).filter((x) => x.a.grupo === g).map((x) => ({ id: x.a.id as IdAtributo, nome: x.a.nome as string, v: st.atr[j * N_ATR + x.k], int: undefined as [number, number] | undefined })) }));
  const posicoes: VistaJogador['posicoes'] = [];
  for (let p = 0; p < N_POS; p++) {
    const f = st.fam[j * N_POS + p];
    if (p === st.posNat[j]) posicoes.unshift({ pos: POSICOES[p], nome: NOME_POSICAO[POSICOES[p]], nivel: 'natural' });
    else if (f >= 14) posicoes.push({ pos: POSICOES[p], nome: NOME_POSICAO[POSICOES[p]], nivel: 'competente' });
    else if (f >= 10) posicoes.push({ pos: POSICOES[p], nome: NOME_POSICAO[POSICOES[p]], nivel: 'aprende' });
  }
  const papeis = PAPEIS_DA_POSICAO[linha.pos].map((r) => ({ id: PAPEIS[r].id, nome: PAPEIS[r].nome, v: Math.round(st.adequacao(j, r)) })).sort((a, b) => b.v - a.v);
  const papel = PAPEIS[st.papelPref[j]]?.id ?? null;
  const valor = Math.round(valorMercado(w, j, dia));
  const meu = c === clubeUtilizador;
  const m = w.mercado;
  let scouting: VistaJogador['scouting'] = null;
  let ocultos: VistaJogador['ocultos'] = OCULTOS.map((o) => ({ nome: o.nome as string, v: st.oculto(j, o.id) }));
  if (!meu && m) {
    // Outro clube: atributos em intervalo, OVR e potencial estimados pelo que os olheiros viram.
    const rel = m.scouting.relatorio(clubeUtilizador, j, dia);
    for (const g of grupos) for (const a of g.atributos) { const id = ATRIBUTOS.find((x) => x.nome === a.nome)!.id; const iv = rel.atributos[id]; a.int = iv; a.v = Math.round((iv[0] + iv[1]) / 2); }
    scouting = { conhecimento: rel.conhecimento, ovr: [rel.ovr.min, rel.ovr.max], scout: rel.scout, vies: rel.vies };
    linha.ovr = rel.ovr.estimado;
    for (const r of papeis) r.v = 0;
    ocultos = rel.ocultos ? OCULTOS.map((o) => { const iv = rel.ocultos![o.id]; return { nome: o.nome as string, v: Math.round((iv[0] + iv[1]) / 2), int: iv }; }) : null;
  }
  const accoes = scouting ? null : (gr ? ACCOES_FICHA_GR : ACCOES_FICHA).map(([nome, a, lado]) => ({ nome, v: Math.round(valorAccao(st, j, a, lado) * 10) / 10 }));
  const fixos = meu ? w.motor!.marcadores : {};
  const marcador = (Object.keys(MARCADORES) as TipoMarcador[]).filter((t) => fixos[t] === j).map((t) => NOME_MARCADOR[t]);
  const pot: [number, number] = scouting && m ? (() => { const p = m.scouting.estimarPotencial(clubeUtilizador, j, dia); return [p.min, p.max] as [number, number]; })() : potencialEstimado(st, j);
  const mercado: VistaJogador['mercado'] = m ? { ...(m.motivoInsatisfacao(j, dia) ? { insatisfeito: m.motivoInsatisfacao(j, dia)! } : {}), listado: m.contratos.listado[j] > 0, shortlist: !!m.util?.shortlist.includes(j), negociacao: m.util?.activa(j)?.id ?? null, clausula: m.contratos.clausula[j] || 0, livre: c === -3,
    emprestavel: c >= 0 && !meu && !m.contratos.emprestimo.has(j),
    ...(m.contratos.emprestimo.has(j) ? { emprestado: true } : {}),
    ...(m.vendivelEm(j) > dia ? { vendivelEm: new Date(m.vendivelEm(j) * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' }) } : {}),
    ...(meu && !m.contratos.emprestimo.has(j) ? { paraEmprestar: !!m.util?.paraEmprestar.includes(j) } : {}),
    ...(meu && m.util ? { rescisao: { custo: m.util.custoRescisao(j, dia), impedimento: m.util.impedimentoRescisao(j) } } : {}),
    ...(meu && m.util && m.contratos.emprestimo.has(j) ? { devolver: m.util.impedimentoDevolver(j, dia) === null } : {}),
    // Renovação: com mais de 2 anos de contrato o pedido chega ao agente, que responde que ainda é cedo (21/12/2026).
    ...(meu ? { renovar: m.contratos.emprestimo.has(j) ? 'Está emprestado ao teu clube.' : null } : {}),
    // Opção de compra do emprestado e contrato em aberto depois de uma obrigação (31/12/2026).
    ...(meu && m.util && !m.util.impedimentoOpcao(j) ? { opcaoCompra: m.contratos.emprestimo.get(j)!.opcao } : {}),
    ...(meu && m.util?.negs.some((n) => n.jogador === j && n.tipo === 'novo_contrato' && (n.fase === 'desistiu' || n.fase === 'rompeu_jogador')) && !m.util.negs.some((n) => n.jogador === j && n.tipo === 'novo_contrato' && n.fase === 'concluida') ? { contratoAberto: true } : {}),
    ...(m.contratos.preContrato[j] >= 0 && m.contratos.preContrato[j] !== c ? { comprometido: w.clubes[m.contratos.preContrato[j]].nome } : {}),
    // Pré-contrato (21/12/2026): jogador de outro clube nos últimos 6 meses de contrato, sem pré-contrato assinado.
    ...(!meu && c >= 0 && m.util?.pertoDoFim(j, dia) && !m.contratos.emprestimo.has(j) && m.contratos.preContrato[j] < 0 ? { preContrato: true } : {}) } : null;
  return {
    linha, clube: c >= 0 ? w.clubes[c].nome : 'Sem clube', cores: c >= 0 ? w.clubes[c].cores : ['#555', '#ddd'], pais: linha.pais,
    altura: corpo.altura, peso: corpo.peso, pe: PE[st.pe[j]] ?? 'Direito', peEsq: st.peEsq[j], peDir: st.peDir[j], alturaGerada: !fisicoEdicoes(st.ids[j])?.altura && !fisicoEditado.get(st.ids[j])?.altura, posicoes, grupos, papeis, papel, potencial: pot,
    numero: numeroDe(w, j),
    formacao24: w.academia?.juventude.ficha(j, dia) ?? null,
    ...(() => {
      const em = m?.contratos.emprestimo.get(j), d = em ? w.clubes[em.dono] : undefined;
      return em && d ? { emprestimo: { dono: d.nome, coresDono: d.cores, ate: new Date(em.ate * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' }), clausula: em.opcao > 0 ? `${em.obrigacao ? 'obrigação' : 'opção'} de compra por ${Math.round(em.opcao / 1e5) / 10} M€` : null } } : {};
    })(),
    ...(meu ? { numeros: { ocupados: [...numerosDoClube(w, c)].filter(([x]) => x !== j).map(([x, n]) => ({ n, nome: st.nomes[x] })).sort((a, b) => a.n - b.n), pedido: m?.util?.pedidosNumero.get(j) ?? null, fechada: m?.util?.impedimentoNumero(dia) ?? null } } : {}),
    carga: meu ? cargaJogador(w, j, dia, t?.base) : null,
    minutos: st.eMinutos[j], notaMedia: st.eJogos[j] ? r1(st.eNotas[j] / st.eJogos[j] / 10) : null, lesoesEpoca: st.eLesoes[j], porComp: estatPorComp(w, j, t ?? null), valor, meu, scouting, mercado, ...despromoverVista(w, j, dia, meu),
    premios: w.prestigio?.selos.has(j) ? selosJogador(w, j, dia) : null,
    nomeacoes: nomeacoesJogador(w, j),
    accoes, ocultos, marcador,
    carreira: carreiraJogador(w, j),
    treinoPos: meu && w.treinoPosicao ? (() => {
      const tp = w.treinoPosicao!, t = tp.treinos.get(j);
      return {
        emCurso: t ? { para: POSICOES[t.para], nome: NOME_POSICAO[POSICOES[t.para]], semanas: Math.round((t.fim - t.inicio) / 7), faltam: Math.max(0, Math.ceil((t.fim - dia) / 7)), progresso: Math.round(100 * Math.min(1, Math.max(0, (dia - t.inicio) / (t.fim - t.inicio)))) } : null,
        opcoes: t ? [] : POSICOES.map((_p, k) => k).filter((k) => tp.impedimento(j, k) === null).map((k) => ({ pos: POSICOES[k], nome: NOME_POSICAO[POSICOES[k]], ...previsaoTreino(tp, j, k, dia) })),
      };
    })() : null,
  };
}

/** Estatísticas da época por clube e por competição (29/12/2026: antes por tipo de prova e sempre no clube actual), «Outras»
 *  para o que não cabe nelas e a selecção. */
function estatPorComp(w: World, j: number, t: Temporada | null): VistaJogador['porComp'] {
  const st = w.jogadores!, out: VistaJogador['porComp'] = [];
  const nomeProva = (id: string) => t?.comps.find((x) => x.id === id)?.nome ?? t?.continentais.get(id)?.nome ?? id;
  const l = w.passagens?.de(j) ?? [], ordem = [...new Set(l.map((x) => x.clube))];
  // O clube actual primeiro; dentro de cada clube, a ordem em que entrou em cada prova, com a liga à frente.
  ordem.sort((a, b) => Number(b === st.clube[j]) - Number(a === st.clube[j]));
  let sj = 0, sm = 0, sg = 0, sa = 0, sn = 0;
  for (const c of ordem) for (const x of l.filter((y) => y.clube === c).sort((a, b) => Number(t?.ligas.has(b.comp) ?? false) - Number(t?.ligas.has(a.comp) ?? false))) {
    sj += x.jogos; sm += x.minutos; sg += x.golos; sa += x.assist; sn += x.notas;
    out.push({ clube: w.clubes[c]?.nome ?? '—', comp: nomeProva(x.comp), jogos: x.jogos, minutos: x.minutos, golos: x.golos, assist: x.assist, nota: x.jogos ? r1(x.notas / x.jogos / 10) : null });
  }
  const oj = st.eJogos[j] - sj;
  if (oj > 0) out.push({ clube: '', comp: 'Outras', jogos: oj, minutos: Math.max(0, st.eMinutos[j] - sm), golos: Math.max(0, st.eGolos[j] - sg), assist: Math.max(0, st.eAssist[j] - sa), nota: r1((st.eNotas[j] - sn) / oj / 10) });
  if (st.eSelJogos[j]) out.push({ clube: '', comp: `Selecção (${st.paises[st.pais[j]] ?? ''})`, jogos: st.eSelJogos[j], minutos: 0, golos: st.eSelGolos[j], assist: null, nota: null });
  return out;
}

const epocaTxt = (a: number) => `${a}/${String((a + 1) % 100).padStart(2, '0')}`;
/** Carreira na ficha: a época corrente (contadores da época) e as fechadas (registo por época). */
function carreiraJogador(w: World, j: number): VistaJogador['carreira'] {
  const st = w.jogadores!, nomeC = (c: number) => (c >= 0 ? w.clubes[c]?.nome ?? '—' : '—');
  const epocas: VistaJogador['carreira']['epocas'] = [];
  // Época em curso: uma linha por clube (29/12/2026); a do clube actual leva a selecção.
  const antes = { jogos: 0, golos: 0, assist: 0 }, saidas: VistaJogador['carreira']['epocas'] = [];
  for (const c of new Set((w.passagens?.de(j) ?? []).map((x) => x.clube))) {
    if (c === st.clube[j]) continue;
    const x = w.passagens!.noClube(j, c);
    antes.jogos += x.jogos; antes.golos += x.golos; antes.assist += x.assist;
    saidas.unshift({ epoca: epocaTxt(w.epoca), clube: nomeC(c), ...x, selJogos: 0, selGolos: 0, actual: true });
  }
  if (st.eJogos[j] || st.eSelJogos[j]) epocas.push({ epoca: epocaTxt(w.epoca), clube: nomeC(st.clube[j]), jogos: st.eJogos[j] - antes.jogos, golos: st.eGolos[j] - antes.golos, assist: st.eAssist[j] - antes.assist, selJogos: st.eSelJogos[j], selGolos: st.eSelGolos[j], actual: true });
  epocas.push(...saidas);
  for (const e of w.carreiras?.epocas(j) ?? []) epocas.push({ epoca: epocaTxt(e.epoca), clube: nomeC(e.clube), jogos: e.jogos, golos: e.golos, assist: e.assist, selJogos: e.selJogos, selGolos: e.selGolos, actual: false });
  return {
    epocas,
    total: { jogos: st.cJogos[j], golos: st.cGolos[j], assist: st.cAssist[j], estimado: false },
    selecao: { pais: st.paises[st.pais[j]], jogos: st.internacionalizacoes[j], golos: st.selGolos[j], estimado: st.internacionalizacoes[j] > 0 && st.intEstimada[j] === 1 },
  };
}

/** Nível da relação (texto) a partir do conflito. */
const nivelRelacao = (conflito: number) => (conflito >= 60 ? 'Crise' : conflito >= 30 ? 'Tensa' : 'Boa');

function vistaTreino(w: World, c: number, dia: number, plantel: number[]): VistaTactica['treino'] {
  const st = w.jogadores!, e = w.economia, sm = e?.staff;
  const k = e && c < e.clubes.n ? e.clubes.treino[c] : 0, ke = e && c < e.clubes.n ? e.clubes.treinoEfectivo[c] : 0;
  const ef = e ? e.intensidade(c) : INTENSIDADE_TREINO.normal;
  const fis = sm?.membros(c, 'fisioterapeuta')[0], pre = sm?.membros(c, 'preparador_fisico')[0];
  const conds = plantel.filter((j) => disponivel(st, j, dia)).map((j) => condicaoActual(st, j, dia));
  return {
    escolha: ESCOLHAS_TREINO[k], efectiva: INTENSIDADE_TREINO[(ke ? ESCOLHAS_TREINO[ke] : 'normal') as IntensidadeTreino].nome,
    opcoes: ESCOLHAS_TREINO.map((id) => (id === 'auto' ? { id, nome: 'Treinador decide', texto: 'leve com o plantel cansado, intensa na pré-temporada ou com o plantel fresco' } : { id, nome: INTENSIDADE_TREINO[id].nome, texto: INTENSIDADE_TREINO[id].texto })),
    recuperacao: e ? e.factorRecuperacao(c) : 1, desenvolvimento: ef.desenvolvimento, lesoes: e ? e.factorTaxaLesao(c) : 1,
    fisioterapeuta: fis ? { nome: fis.nome, fisioterapia: fis.atributos.fisioterapia ?? fis.nivel } : null,
    preparador: pre ? { nome: pre.nome, condicao: pre.atributos.condicao_fisica ?? pre.nivel } : null,
    condicaoMedia: conds.length ? Math.round(conds.reduce((a, b) => a + b, 0) / conds.length) : 100,
    cansados: conds.filter((x) => x < LEITURA.amarelo).length,
  };
}

export function vistaTactica(w: World, c: number, dia: number, formacaoVer?: string, epoca?: Temporada | null): VistaTactica {
  const st = w.jogadores!;
  const m = w.motor!;
  const t = m.treinadores[c];
  const plantel = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
  const sug = m.sugestao;
  // Onze previsto: o do treinador (semente própria: não mexe no estado do mundo).
  const fv = formacaoVer ?? sug?.formacao;
  const forcar = fv && FORMACAO_POR_ID[fv] ? { formacao: FORMACAO_POR_ID[fv], papeis: FORMACAO_POR_ID[fv].lugares.map((l) => IDX_PAPEL[l.papel]) } : undefined;
  // Faltam jogadores: os jovens chamados entram nas escolhas, como no dia do jogo.
  const ch = c === m.clubeUtilizador ? chamados(w, c, dia, plantel) : [], comJovens = [...plantel, ...ch];
  const escalao = (j: number) => (w.academia!.sub21[c].includes(j) ? 'Sub-21' as const : 'Sub-18' as const);
  // Prompt 32: com o contexto do próximo jogo (importância, jogos que se seguem, viagem) e o estado previsto para esse dia.
  const prox = epoca ? jogosMarcados(epoca, c, dia, 14)[0] : undefined, dJogo = prox?.dia ?? dia;
  const esc = escolherOnze(st, comJovens, t, dJogo, Rng.de(w.semente, 'previsao', dia), forcar, undefined, orientacaoCompleta(w, c, dJogo, prox ? epoca!.contexto(prox.j, c, prox.dia) : {}));
  const o = esc.onze;
  const lado = { escolha: esc } as unknown as Lado;
  // Caixas por lugar: titular + até 2 alternativas da mesma posição (os do banco primeiro, depois o resto).
  const usados = new Set(o.jogadores);
  const restantes = comJovens.filter((j) => !usados.has(j)).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
  // Rendimento na posição (19/12/2026): o OVR da posição com a penalização da familiaridade (o MO a DD já não mostra 71).
  const ovrEf = (j: number, p: Posicao) => { const k = POSICOES.indexOf(p); return Math.round(st.ovrPos(j, k) * (st.posNat[j] === k ? 1 : TAB_FAM[st.fam[j * N_POS + k]])); };
  const posFormacao = [...new Set(o.formacao.lugares.map((l) => l.pos))];
  const item = (j: number, p: Posicao) => ({ j, id: st.ids[j], nome: st.nomes[j], idade: Math.floor(st.idade(j, dia)), ovr: ovrEf(j, p), ovrs: Object.fromEntries(posFormacao.map((q) => [q, ovrEf(j, q)])) as Partial<Record<Posicao, number>>, pos: POSICOES[st.posNat[j]], lesionado: !disponivel(st, j, dia), ...(ch.includes(j) ? { jovem: escalao(j) } : {}) });
  const caixas: CaixaTactica[] = o.formacao.lugares.map((l, k) => {
    const tit = o.jogadores[k];
    // Campo vertical (baliza própria em baixo); a largura é afastada do centro para as caixas não se sobreporem.
    return { pos: l.pos, x: Math.round(Math.max(12, Math.min(88, 50 + (l.y - 50) * 1.4))), y: Math.round(92 - ((l.x - 4) / 80) * 82), jogadores: tit === undefined ? [] : [item(tit, l.pos)] };
  });
  // Posições no campo: as do protótipo (afinadas à mão) quando a formação as tem; a cada lugar a mais próxima da mesma posição.
  const disp = DISPOSICAO_CAMPO[o.formacao.id === '4-3-3F9' ? '4-3-3' : o.formacao.id];
  if (disp) {
    const livres = disp.map((d) => ({ pos: d[0], x: d[1], y: d[2] }));
    caixas.forEach((cx) => {
      let melhor = -1, dist = Infinity;
      livres.forEach((d, i) => { const dd = (d.x - cx.x) ** 2 + (d.y - cx.y) ** 2 + (d.pos === cx.pos ? 0 : 1e6); if (dd < dist) { dist = dd; melhor = i; } });
      if (melhor >= 0) { cx.x = livres[melhor].x; cx.y = livres[melhor].y; livres.splice(melhor, 1); }
    });
  }
  for (let volta = 0; volta < 2; volta++) {
    caixas.forEach((cx) => {
      const k = restantes.findIndex((j) => POSICOES[st.posNat[j]] === cx.pos);
      if (k < 0) return;
      const j = restantes.splice(k, 1)[0];
      cx.jogadores.push(item(j, cx.pos));
    });
  }
  // Todos nas escolhas (18/12/2026; 19/12/2026: sem pôr um médio a defesa-direito): quem sobra vai para a caixa da posição
  // natural; se o esquema não a tem, para onde é competente e rende mais; só sem nenhuma, para onde rende mais (GR só na baliza).
  for (const j of restantes.splice(0)) {
    const gr = POSICOES[st.posNat[j]] === 'GR';
    const nat = caixas.filter((cx) => POSICOES.indexOf(cx.pos) === st.posNat[j]).sort((a, b) => a.jogadores.length - b.jogadores.length)[0];
    let melhor: CaixaTactica | null = nat ?? null, val = -Infinity;
    if (!melhor) for (const comp of [true, false]) {
      for (const cx of caixas) {
        if ((cx.pos === 'GR') !== gr) continue;
        if (comp && st.fam[j * N_POS + POSICOES.indexOf(cx.pos)] < FAMILIARIDADE.competente) continue;
        const v = ovrEf(j, cx.pos) - cx.jogadores.length * 0.5;
        if (v > val) { val = v; melhor = cx; }
      }
      if (melhor) break;
    }
    melhor?.jogadores.push(item(j, melhor.pos));
  }
  const media = (js: number[]) => Math.round(js.reduce((s, j) => s + st.ovrNat(j), 0) / Math.max(1, js.length));
  const segundos = caixas.map((cx) => cx.jogadores[1]?.j).filter((j): j is number => j !== undefined);
  const moral = plantel.reduce((s, j) => s + st.moral[j], 0) / Math.max(1, plantel.length);
  const estilo = estiloDe(t.perfil);
  const r = m.clubeUtilizador === c ? m.relacao : null;
  return {
    treinador: { nome: t.nome, idade: t.idade ?? null, estilo, estiloNome: estilo ? ESTILO_POR_ID[estilo].nome : 'Sem estilo definido', formacoes: t.formacoes, adaptabilidade: t.atributos.adaptabilidade, gestao: t.atributos.gestao },
    relacao: r ? { capital: Math.round(r.capital), autoridade: Math.round(r.autoridade), conflito: Math.round(r.conflito), nivel: nivelRelacao(r.conflito) } : null,
    estilos: ESTILOS.map((e) => ({ id: e.id, nome: e.nome, ideia: e.ideia, esquemas: [...e.esquemas], valoriza: e.valorizados.map((v) => v.nome).join(', '), risco: e.risco, adequacao: r1(adequacaoEstilo(st, lado, e.id) * 100), instrucoes: e.instrucoes })),
    formacao: o.formacao.id, instrucoes: { ...o.instrucoes, passe: o.instrucoes.passe ?? 0 }, caixas,
    fora: restantes.map((j) => `${st.nomes[j]} (${POSICOES[st.posNat[j]]}${!disponivel(st, j, dia) ? ', indisponível' : ''})`),
    notas: { plantel: media(plantel), onze: media(o.jogadores), profundidade: media(segundos) },
    dinamica: moral >= 14 ? 'Positiva' : moral >= 11 ? 'Estável' : 'Negativa',
    sugestaoPendente: sug ? { ...sug } : null,
    ultimaDecisao: m.ultimaDecisao ? { decisao: m.ultimaDecisao.decisao, pedidas: m.ultimaDecisao.pedidas, aplicadas: m.ultimaDecisao.aplicadas } : null,
    treino: vistaTreino(w, c, dia, plantel),
    orientacoes: listaOrientacoes(w, c, dia),
    chamados: ch.map((j) => `${st.nomes[j]} (${POSICOES[st.posNat[j]]}, ${escalao(j)})`),
    formacaoTreinador: t.formacoes[0], instrucoesTreinador: { ...t.instrucoes, passe: t.instrucoes.passe ?? 0 },
    formacoes: Object.keys(FORMACAO_POR_ID).filter((f) => f !== '4-3-3F9'),
    juniores: c !== m.clubeUtilizador ? [] : (w.academia?.jovens(c) ?? []).filter((j) => st.clube[j] === c && st.idade(j, dia) >= CHAMADA.idade_min).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).map((j) => ({ id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], ovr: st.ovrNat(j), escalao: escalao(j) })),
    pedidosAntigos: c === m.clubeUtilizador && m.orientacoes.some((x) => x.treinador !== t.id),
    plantel: plantel.map((j) => ({ j, id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], ovr: st.ovrNat(j), disponivel: disponivel(st, j, dia) })).sort((a, b) => POSICOES.indexOf(a.pos) - POSICOES.indexOf(b.pos) || b.ovr - a.ovr),
    bolasParadas: (Object.keys(MARCADORES) as TipoMarcador[]).map((tipo) => {
      const a = MARCADORES[tipo], fx = m.clubeUtilizador === c ? m.marcadores[tipo] : undefined;
      const opcoes = plantel.filter((j) => st.posNat[j] !== 0).map((j) => ({ id: st.ids[j], nome: st.nomes[j], v: Math.round(valorAccao(st, j, a) * 10) / 10 })).sort((x, y) => y.v - x.v);
      const top = opcoes.slice(0, 8);
      if (fx !== undefined && !top.some((x) => x.id === st.ids[fx])) { const e = opcoes.find((x) => x.id === st.ids[fx]); if (e) top.push(e); }
      const tr = escolherMarcador(st, o.jogadores, tipo);
      return { tipo, nome: NOME_MARCADOR[tipo], fixo: fx !== undefined && st.clube[fx] === c ? st.ids[fx] : null, treinador: st.nomes[tr], opcoes: top };
    }),
  };
}

/** Zonas da classificação de uma liga: vagas continentais (pela ordem das competições), barragem e descida, subida. */
export function zonasLiga(w: World, ligaIdx: number): ('ucl' | 'uel' | 'uecl' | 'cont' | 'sobe' | 'po_sobe' | 'po_desce' | 'desce' | '')[] {
  const L = w.ligas[ligaIdx], n = L.clubes.length;
  const z: ReturnType<typeof zonasLiga> = Array(n).fill('');
  const vagas = w.continental?.vagas.vagas[L.regras.id];
  if (vagas) {
    const ordem = Object.values(w.continental!.vagas.ordem_competicoes).find((cs) => cs.some((x) => x in vagas)) ?? [];
    let i = 0;
    for (const comp of ordem) {
      const k = vagas[comp]?.liga ?? 0;
      const tipo = comp.startsWith('UCL') ? 'ucl' : comp.startsWith('UEL') ? 'uel' : comp.startsWith('UECL') ? 'uecl' : 'cont';
      for (let q = 0; q < k && i < n; q++) z[i++] = tipo;
    }
  }
  if (L.regras.nivel > 1) {
    for (let i = 0; i < L.regras.subidas.directas && i < n; i++) z[i] = 'sobe';
    const po = L.regras.subidas.playoff as { equipas?: number } | null | undefined;
    for (let i = L.regras.subidas.directas; i < L.regras.subidas.directas + (po?.equipas ?? 0) && i < n; i++) z[i] = 'po_sobe';
  }
  const d = L.regras.descidas.directas;
  for (let i = n - d; i < n; i++) if (i >= 0) z[i] = 'desce';
  if (L.regras.descidas.barragem && n - d - 1 >= 0) z[n - d - 1] = 'po_desce';
  return z;
}

/** Prompt 27: todas as nomeações de um jogador aos prémios do jogo (Bola de Ouro, Golden Boy, Lev Yashin), com a posição
 *  final e o ano. Lê a classificação gravada no histórico (o índice do jogador na votação). */
export function nomeacoesJogador(w: World, j: number): { premio: string; nome: string; ano: number; lugar: number; de: number }[] {
  const out: { premio: string; nome: string; ano: number; lugar: number; de: number }[] = [];
  for (const p of w.historico?.premiosJogo ?? []) {
    const k = p.finalistas?.findIndex((f: { idx: number }) => f.idx === j) ?? -1;
    if (k >= 0) out.push({ premio: p.premio, nome: PREMIOS_HISTORICO[p.premio].nome, ano: p.ano, lugar: k + 1, de: p.finalistas!.length });
  }
  return out.sort((a, b) => b.ano - a.ano || a.lugar - b.lugar);
}
