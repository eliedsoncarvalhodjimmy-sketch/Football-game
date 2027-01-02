// Sessão de jogo (corre no Web Worker): o mundo, o simulador e o clube do utilizador. A interface só lê vistas e envia
// comandos. A sessão guarda um registo (semente, clube, perfil, semanas avançadas e comandos) que chega para a reconstruir:
// o motor é determinístico, por isso carregar uma gravação = gerar o mesmo mundo e repetir as mesmas semanas.
import { vistaOferecer, type VistaOferecer } from './vistaListados.ts';
import type { Condicoes } from '../mercado/listados.ts';
import { cancelarObra, lancarObras, type ItemObra } from '../economia/obras35.ts';
import { publicoDoJogo } from '../economia/publicoJogo.ts';
import { publicoVista, type Pub, type PublicoVista } from './vistaPublico.ts';
import { fecharDecisao, migrar35 } from '../economia/bilhetes35Motor.ts';
import { migrar37 } from '../economia/custos37.ts';
import { semCaixa } from '../economia/calendario37.ts';
import { migrarPassagens } from '../players/passagens.ts';
import { ENTRADA } from '../config/entrada.ts';
import { siglaTv } from '../config/marcadores.ts';
import { previsaoRegresso, textoRegresso } from '../staff/efeitos.ts';
import { vistaImpacto, type VistaImpacto } from './vistaImpacto.ts';
import { vistaProcuraStaff, type FiltrosStaff, type VistaProcuraStaff } from './vistaFichaStaff.ts';
import { NOME_CARGO, type Cargo } from '../config/staff.ts';
import { garantirFichas } from '../staff/migracao.ts';
import { grupoDaFuncao } from '../staff/quadro.ts';
import { CARGOS_DO_GRUPO } from '../config/staffOvr.ts';
import { libertarStaffFm } from '../fm27/fichasStaff.ts';
import { iniciarCoesao } from '../equipa/entrosamento.ts';
import { garantirMarcas } from '../mercado/politicaClube.ts';
import { sedeDoJogo, escolherCandidatura, desistirSede } from '../competicoes/finaisUefa/motor.ts';
import { vistaCerimonia, type VistaCerimonia } from './vistaCerimonia.ts';
import { migrarPlaneamento, type EscolhaPlaneamento } from '../gabinete/planeamento.ts';
import { soCurtoPrazo } from '../gabinete/objectivosAreas.ts';
import { maxOlheiros, tectoOlheiro, G as G23, N23 } from '../economia/infra23.ts';
import { proximaObra, obraEmCurso, lancarObra, obraBloco, orcamentoBloco, orcamentoProjecto, iniciarProjecto, fecharSectores, reconciliar23 } from '../economia/infra23Motor.ts';
import { vistaSelecoes, type VistaSelecoes } from './vistasSelecoes.ts';
import { vistaFinais, type VistaFinais } from './vistaFinais.ts';
import { vistaCurso, type VistaCurso } from './vistaCurso.ts';
import { chamados } from '../match/criterio.ts';
import { MAXIMO_JUVENIL } from '../config/academia.ts';
import { imporFilosofia } from '../coaches/filosofia.ts';
import { decidirAbordagem } from '../academia/chefeJuvenil.ts';
import { comTecto, decidirTreinador, type DecisaoTreinador } from '../coaches/assedio.ts';
import { Juventude } from '../academia/juventude.ts';
import { iniciarNossaAcademia, migrarNossaAcademia } from '../academia/nossaAcademia.ts';
import { vistaEditorLista, vistaEditorJogador, type FiltrosEditor, type VistaEditorLista, type VistaEditorJogador } from '../editor/vistas.ts';
import { camadaVazia, camadaComEdicoes, fundirJogador, fundirPlano, type CamadaEdicoes, type EdicaoJogador } from '../editor/camada.ts';
import { entidadeGerada, existeEntidade, fichaEntidade, listaEntidades, type AlvoEntidade, type CamposPlanos, type FichaEntidade, type FiltrosEntidade } from '../editor/entidades.ts';
import { idReal } from '../players/fotosEditadas.ts';
import { MUNDO } from '../config/mundo.ts';
import { diaInicioMundo } from '../engine/world.ts';
import { limparRuntime } from '../editor/runtime.ts';
import { editarComHistorico, reporOriginais, retirarDaCamada, juntarRegisto, pesquisarRegisto, editadosDe, plano, nomeCampo, originais, aplicarCamadaComHistorico, camadaActual, type Alteracao, type AlvoEditor } from '../editor/historico.ts';
import { EDITOR } from '../config/editor.ts';
import { vistaImprensa, type VistaImprensa } from './vistaImprensa.ts';
import { vistaClube, vistaCalendario, type VistaClube, type VistaCalendario } from './vistasClube.ts';
import { DD_ACEITA } from '../config/direccao.ts';
import { configJogo2D, jogarCompleto, iniciarJogoCompleto, type Resumo2D, type CabecalhoFilme, type PedacoFilme, type PessoaFilme, type ConfigJogo2D } from '../match/jogo2d.ts';
import type { EscolhaOnze } from '../match/onze.ts';
import { JOGO_2D, SALTAR_2D } from '../config/match2d/fase6.ts';
import type { EscolhaObjectivos } from '../gabinete/objectivosCalc.ts';
import { MOTOR } from '../config/motor.ts';
import type { Config2D } from '../engine/match2d/Motor2D.ts';
import { carregarDados, type Dados } from '../data/load.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import type { DataSource } from '../data/DataSource.ts';
import { construirMundo, religarModulos, type World } from '../engine/world.ts';
import { Simulador } from '../engine/simulador.ts';
import { rotuloEpoca } from '../historico/historico.ts';
import { vistaPalmares, type VistaPalmares } from '../historico/palmares.ts';
import { cartoesClubes, type CartaoClube } from './escolhaClube.ts';
import { ControladorUtilizador } from '../club/controladorUtilizador.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { vistaRankings, type AmbitoRanking, type PeriodoRanking } from './vistaRankings.ts';
import { VERSAO_MOTOR } from '../config/interface.ts';
import { migrarRegistoTreinadores } from '../coaches/registo.ts';
import { prepararEstado, restaurarClasses, impressao, recolherModelos, completarObjecto, MODELO_RAIZ, type EstadoGravado, type MetaEstado, type Modelos } from './instantaneo.ts';
import { lerEstado, lerMetaEstado, chaveEstado } from '../storage/estadoGravado.ts';
import { fisicoEditado, fotosGaleria } from '../editor/runtime.ts';

declare const __FUTCEO_BUILD__: string;
/** Compilação (o estado gravado só serve na mesma). */
const BUILD = `${VERSAO_MOTOR}|${typeof __FUTCEO_BUILD__ === 'string' ? __FUTCEO_BUILD__ : ''}`;
/** Campos da sessão que não entram no estado gravado (dados estáticos, filme e quem o recebe, ganchos, registo). */
const FORA_DO_ESTADO = new Set(['dados', 'fonte', 'aoFilme', 'filme', 'pre2d', 'saltarJogo', 'registo', 'aoFimSemana', 'reconstruindoAte', 'comandosSaltados', 'semanasRestauradas', 'dadosLeves', 'estadoOutraCompilacao']);
export { avisoVersao } from './versao.ts';
import { PERFIS_DONO } from '../config/perfis.ts';
import { CARTEIRA } from '../config/dividas.ts';
import { fortuna } from '../donos/dono.ts';
import { abrirLivro } from '../club/store.ts';
import { abrirCarteira, ligarCarteira, emprestarAoClube, doarAoClube, definirSalario, mesesPorPrestacao, alterarPrazoPresidente } from '../economia/carteira.ts';
import { liquidar, type PedidoLiquidacao } from '../economia/liquidacao.ts';
import type { Proposta } from '../economia/renegociacao.ts';
import type { Mandato } from '../economia/director.ts';
import { pedirVerba } from '../economia/projeccao.ts';
import { POSICOES } from '../config/papeis.ts';
import { generatePlayerFace } from '../players/faceGenerator.ts';
import { marcarRostos2, nomesDosDonos, rostoDeJogador, type MarcaRostos2 } from './rostosPack.ts';
import { vistaMercado, vistaNegociacao, vistaScouting, vistaAcademia, type VistaMercado, type VistaNegociacao, type VistaScouting, type VistaAcademia } from './vistasA3.ts';
import { vistaMembroStaff, acharTreinador, type VistaMembroStaff, vistaStaff, vistaFinancas, vistaInfra, vistaCompeticoes, vistaEscritorio, type VistaStaff, type VistaFinancas, type VistaInfra, type VistaCompeticoes, type VistaEscritorio } from './vistasA4.ts';
import { MercadoUtilizador, type TipoNeg, type PropostaJogador, type RespostaOferta } from '../mercado/mercadoUtilizador.ts';
import { RECUSA, type PosicaoMissao } from '../scouting/missoesJovens.ts';
import { SCOUTS } from '../config/scouting.ts';
import { TIPOS_INFRA } from '../config/infraestruturas.ts';
import { N_INFRA } from '../club/store.ts';
import { custoObra } from '../club/controlador.ts';
import { indiceRiqueza, fimRenovacao } from '../economia/contratos.ts';
import { alvoRenovacao, impedimento, pedidoInicial, abrir as abrirRenovStaff, responder as responderRenovStaff } from '../staff/renovacao.ts';
import { RENOVACAO_STAFF, NOTIF_CONTRATO_DIAS, AVISO_JANELA_DIAS } from '../config/negociacaoUtilizador.ts';
import { Rng } from '../core/rng.ts';
import { STAFF_UTILIZADOR, BILHETE_UTILIZADOR, OBRAS_UTILIZADOR } from '../config/negociacaoUtilizador.ts';
import { FORMACAO_POR_ID, type Instrucoes } from '../config/tacticas.ts';
import { MARCADORES, type TipoMarcador } from '../config/accoes.ts';
import { vistaPlantel, vistaJogador, vistaTactica, zonasLiga, escalaoDe, type VistaPlantel, type VistaJogador, type VistaTactica } from './vistas.ts';
import { CUTSCENE } from '../config/cutscene.ts';
import { parseChave, idCutsceneDaCompeticao, faseContinental, primeiraDaFase } from '../cutscene/dados.ts';
import type { DadosCutscene, IdCompeticao } from '../cutscene/tipos.ts';
import { PreTemporada, type PedidoAmigavel } from '../gabinete/pretemporada.ts';
import { TreinoPosicao } from '../players/treinoPosicao.ts';
import { ESCOLHAS_TREINO, type EscolhaTreino } from '../config/condicao.ts';
import { NIVEIS_VIAGEM_IDS, type NivelViagem } from '../config/viagens.ts';
import { vistaCarga, type VistaCarga } from './vistaCarga.ts';
import { orientar, sugerirFoco, type TipoOrientacao } from '../balneario/orientacoes.ts';
import { promover as promoverStaff } from '../staff/promocao.ts';
import { contratarFora, despedirMembro, propostaStaff } from '../staff/contratar.ts';
import { decidirEquipa, impedimentoPedir, pedirEquipa } from '../staff/equipaTecnica.ts';
import { colocar as ddColocar, negociar as ddNegociar, renovar as ddRenovar, exigirDirector } from '../direccao/trabalho.ts';
import { Gabinete } from '../gabinete/gabinete.ts';
import { migrarCarga } from '../match/carga.ts';
import { Balneario, bracadeira } from '../balneario/balneario.ts';
import { vistaReunioes, type VistaReunioes } from './vistaGabinete.ts';

export type Etapa = 'dados' | 'mundo' | 'motor' | 'reconstrucao' | 'pronto';
export type Progresso = (etapa: Etapa, fraccao: number, texto: string) => void;

/** Comandos do utilizador (A2). Os jogadores vão pelo id (estável entre reconstruções). */
export type Comando =
  | { tipo: 'sugerir'; formacao?: string; instrucoes?: Partial<Instrucoes>; onze?: string[] }
  | { tipo: 'cancelarSugestao' }
  | { tipo: 'mensagens'; ids: number[]; accao: 'arquivar' | 'desarquivar' | 'eliminar' }
  | { tipo: 'marcador'; marcador: TipoMarcador; jogador: string | null }
  | { tipo: 'promover'; jogador: string }
  | { tipo: 'despromover'; jogador: string }
  // A3: mercado
  | { tipo: 'negociar'; jogador: string; negocio: TipoNeg }
  | { tipo: 'propostaClube'; id: number; valor: number; vendaFutura: number; parcelas: string; troca: string | null }
  | { tipo: 'propostaEmprestimo'; id: number; salario: number; opcao: number; obrigacao?: boolean; meses?: number }
  | { tipo: 'propostaJogador'; id: number; proposta: PropostaJogador }
  | { tipo: 'desistir'; id: number }
  | { tipo: 'responderOferta'; negocio: number; resposta: RespostaOferta }
  | { tipo: 'recompra'; negocio: number; exercer: boolean }
  | { tipo: 'listar'; jogador: string; listado: boolean }
  | { tipo: 'emprestar'; jogador: string; sim: boolean }
  /** Prompt 35: condições de um jogador listado, oferecê-lo a clubes (null = escolhe o director desportivo) e chamar um emprestado em Janeiro. */
  | { tipo: 'condicoesLista'; jogador: string; cond: Condicoes }
  | { tipo: 'oferecerClubes'; jogador: string; clubes: string[] | null }
  | { tipo: 'chamarEmprestado'; jogador: string }
  | { tipo: 'rescindir'; jogador: string }
  | { tipo: 'devolverEmprestado'; jogador: string }
  /** `janela` (25/12/2026): só com a janela aberta; as gravações anteriores repetem-se sem a regra. */
  | { tipo: 'mudarNumero'; jogador: string; numero: number; janela?: boolean }
  | { tipo: 'shortlist'; jogador: string; marcar: boolean }
  // A3: scouting e academia
  | { tipo: 'atribuirScouts'; ligas: string[] }
  | { tipo: 'missao'; pais: string; posicao: PosicaoMissao; semanas?: number; meses?: number; idadeMax?: number; perfil?: string; olheiro?: string }
  | { tipo: 'observarJovem'; jogador: string }
  | { tipo: 'contratarJovem'; jogador: string }
  | { tipo: 'eliminarMissao'; id: number }
  | { tipo: 'eliminarConselho'; id: number }
  | { tipo: 'excedente'; libertar: string[] }
  // 01/01/2027: abordagem de outro clube a um jovem (contrato profissional ou saída) e o que o chefe juvenil faz sozinho.
  | { tipo: 'jovemAbordagem'; id: number; decisao: 'contrato' | 'deixar' }
  | { tipo: 'chefeJuvenil'; promover: boolean; renovar: boolean }
  | { tipo: 'libertarJovem'; jogador: string }
  // A4: staff, treinador, finanças, infraestruturas
  | { tipo: 'contratarStaff'; membro: string }
  | { tipo: 'despedirStaff'; membro: string }
  // 21/12/2026: contratar staff de outro clube (paga a compensação ao clube de origem).
  | { tipo: 'contratarStaffFora'; membro: string }
  // 31/12/2026: a equipa técnica que o treinador pede (aceitar ou recusar nomes) e pedir-lhe uma lista.
  | { tipo: 'equipaTecnica'; membros: string[]; aceitar: boolean }
  | { tipo: 'pedirEquipaTecnica' }
  | { tipo: 'treinadorAbordagem'; id: number; decisao: DecisaoTreinador }
  // 31/12/2026: trabalho do director desportivo — negociar por mim (com tectos), renovar, colocar um jogador a mais e autonomia.
  | { tipo: 'ddNegociar'; id: number; preco: number; salario: number }
  | { tipo: 'ddRenovar'; jogador: string; salario: number }
  | { tipo: 'ddColocar'; jogador: string }
  | { tipo: 'ddAutonomia'; renovacoes: boolean; colocar: boolean }
  // 21/12/2026: escolher uma das propostas de patrocínio do director comercial.
  // Prompt 35: preços do bilhete de época e da quota de sócio para a próxima época.
  | { tipo: 'bilhetesEpoca'; ano: number; lugar: number; quota: number }
  | { tipo: 'patrocinio'; contrato: 'principal' | 'secundarios' | 'equipamento'; opcao: number }
  // Prompt 28: candidatura do estádio às finais UEFA e desistência de uma final já atribuída.
  | { tipo: 'candidaturaFinal'; concurso: number; escolha: 'esta' | 'qualquer' | 'nao' | 'adiar'; comp?: 'UCL' | 'UEL' | 'UECL' | 'UESC'; ano?: number }
  | { tipo: 'desistirFinal'; comp: 'UCL' | 'UEL' | 'UECL' | 'UESC'; ano: number }
  // 15/12: renovação negociada do staff e do treinador (`membro`: id do staff ou 'treinador'); salário anual em €.
  | { tipo: 'renovarStaff'; membro: string; salario: number; anos: number; premio?: number }
  | { tipo: 'desistirRenovacaoStaff'; membro: string }
  // 15/12: promover adjunto/Sub-21/Sub-18 a treinador principal, ou Sub-21/Sub-18 a adjunto (motivo: saída do principal).
  | { tipo: 'titularStaff'; membro: string; cargo?: Cargo }
  | { tipo: 'promoverStaff'; membro: string; para: 'principal' | 'assistente'; motivo?: 'mutuo_acordo' | 'resultados' }
  // 15/12: treino para mudar de posição (`posicao` null = cancelar).
  | { tipo: 'treinoPosicao'; jogador: string; posicao: string | null }
  // 18/12/2026: balneário — resposta a um pedido (bónus: x por titular, y por reserva) e capitão (null = o treinador escolhe).
  | { tipo: 'responderPedido'; pedido: number; accao: string; x?: number; y?: number }
  | { tipo: 'capitao'; jogador: string | null }
  // 19/12/2026: filosofia de jogo do clube do utilizador (um dos estilos).
  | { tipo: 'filosofiaJogo'; estilo: string }
  // 31/12/2026: obriga o staff a seguir a filosofia do clube.
  | { tipo: 'imporFilosofia' }
  // 18/12/2026: orientações ao treinador (activa false = retirar).
  | { tipo: 'focoTreino'; fase: string | null }
  | { tipo: 'orientar'; orientacao: TipoOrientacao; activa: boolean; jogador?: string; formacao?: string; /** Prompt 32: minutos (limitar), alvo (prioridade ou política de rotação). */ minutos?: number; alvo?: string;
    /** Ordem (01/01/2027): cumpre-se sempre; `umJogo` = só no próximo jogo. */ ordem?: boolean; umJogo?: boolean }
  // Prompt 32: como o clube viaja para países distantes ('auto' = o clube decide).
  | { tipo: 'nivelViagem'; nivel: NivelViagem | 'auto' }
  // 18/12/2026: intensidade do treino do clube ('auto' = o treinador decide).
  | { tipo: 'intensidadeTreino'; escolha: EscolhaTreino }
  | { tipo: 'despedirTreinador'; motivo: 'resultados' | 'mutuo_acordo'; novo: string | null }
  | { tipo: 'obra'; infra: (typeof TIPOS_INFRA)[number] }
  // Prompt 23: obras dos blocos (1 melhorar, 2 renovar), projectos do estádio (1 novo, 2 ampliação, 3 renovação) e fecho de sectores.
  | { tipo: 'obraBloco'; bloco: number; modo: 1 | 2 }
  /** Prompt 35: várias obras de uma vez e cancelar uma. */
  | { tipo: 'obras'; itens: ItemObra[] }
  | { tipo: 'cancelarObra'; alvo: 'bloco' | 'scouting' | 'estadio'; bloco: number }
  | { tipo: 'projectoEstadio'; projecto: 1 | 2 | 3; lugares: number }
  | { tipo: 'fecharSectores' }
  | { tipo: 'orcamentos'; transferencias: number }
  | { tipo: 'precoBilhete'; factor: number }
  | { tipo: 'liquidar'; pedido: PedidoLiquidacao }
  | { tipo: 'carteira'; accao: 'emprestar' | 'doar'; valor: number; juro?: number; meses?: number; prestacao?: number; orcamento?: boolean }
  | { tipo: 'prazoPresidente'; contrato: string; meses?: number; prestacao?: number }
  /** Reunião de objectivos (19/12/2026): o presidente fixa os objectivos da época. */
  | { tipo: 'objectivos'; escolha: EscolhaObjectivos }
  | { tipo: 'planeamento'; escolha: EscolhaPlaneamento }
  | { tipo: 'salarioPresidente'; anual: number }
  // Prompt 16 A: director desportivo do clube do utilizador
  | { tipo: 'contratarDD'; dd: string }
  | { tipo: 'despedirDD' }
  | { tipo: 'renegociar'; contrato: string; proposta: Proposta }
  | { tipo: 'contraproposta'; pedido: number; resposta: 'aceitar' | 'recusar' | Proposta }
  | { tipo: 'delegar'; modo: 'eu' | 'delegar'; mandato?: Mandato; contrato?: string }
  | { tipo: 'aprovar'; id: number; sim: boolean }
  | { tipo: 'pedirVerba'; valor: number; destino: 'transferencias' | 'salarios' | 'infra' }
  // Prompt 17: editor de base de dados. Antes da carreira vai para a camada de edições; em carreira fica no registo e marca o save como editado.
  | { tipo: 'editarJogador'; id: string; campos: EdicaoJogador; potencialLivre?: boolean }
  // Paragem 2: treinador, staff e clube (campos planos; `foto` é a foto da pessoa ou o escudo do clube).
  | { tipo: 'editarEntidade'; alvo: AlvoEntidade; id: string; campos: CamposPlanos; foto?: string }
  // Paragem 3: repor originais (campos de uma pessoa, a pessoa toda ou, sem id, todas as edições) e importar um ficheiro.
  | { tipo: 'reporEdicao'; alvo?: AlvoEditor; id?: string; campos?: string[] }
  | { tipo: 'importarEdicoes'; camada: CamadaEdicoes }
  // 14/12: pré-temporada (amigáveis aprovados na reunião com o treinador).
  | { tipo: 'planoPretemporada'; amigaveis: PedidoAmigavel[] };
const COMANDOS_EDITOR = new Set<Comando['tipo']>(['editarJogador', 'editarEntidade', 'reporEdicao', 'importarEdicoes']);
/** Conquistas e Hall da Fama só valem em saves sem edições (Prompt 17, secção 2b). */
export const conquistasPermitidas = (r: Pick<RegistoJogo, 'editado'> | null | undefined) => !r?.editado;
/** Relatório de uma importação de edições. */
export interface RelatorioImportacao { aplicadas: number; quarentena: string[]; erros: string[] }

/** Carreira do Presidente (acumulada nas semanas jogadas; reconstrói-se com a gravação). */
export interface Carreira {
  inicio: number; jogos: number; v: number; e: number; d: number; gm: number; gs: number;
  maiorVitoria: { texto: string; dif: number } | null;
  melhorMarcador: { nome: string; golos: number; jogos: number; epoca: string } | null;
}
/** Comando guardado no registo: aplica-se antes de simular a semana `semana` (0 = antes da primeira). */
/** `dia`: dias da semana já simulados quando o comando foi dado (simulação dia a dia); sem ele, 0 (antes da semana). */
export interface ComandoRegistado { semana: number; dia?: number; tipo: Comando['tipo']; dados: Comando }
export type PedidoVista = { ecra: 'plantel' } | { ecra: 'jogador'; jogador: string } | { ecra: 'tactica'; formacao?: string } | { ecra: 'mercado' } | { ecra: 'negociacao'; id: number } | { ecra: 'oferecer'; jogador: string } | { ecra: 'scouting' } | { ecra: 'academia' }
  | { ecra: 'staff'; pesquisa?: string } | { ecra: 'financas' } | { ecra: 'infra' } | { ecra: 'competicoes'; comp?: string; rank?: { ambito: AmbitoRanking; periodo: PeriodoRanking } } | { ecra: 'escritorio' } | { ecra: 'jogo' }
  | { ecra: 'clube'; clube: string } | { ecra: 'palmares'; clube: string } | { ecra: 'calendario' } | { ecra: 'carga' } | { ecra: 'membroStaff'; id: string } | { ecra: 'procuraStaff'; filtros?: FiltrosStaff } | { ecra: 'impactoStaff' } | { ecra: 'notificacoes'; ler?: string[] | 'todas' } | { ecra: 'imprensa'; comp?: string; ronda?: number; janela?: string } | { ecra: 'selecoes'; comp?: string } | { ecra: 'cerimonia'; ano: number } | { ecra: 'finais' } | { ecra: 'curso' }
  | { ecra: 'editorRostos' } | { ecra: 'editorLista'; filtros: FiltrosEditor } | { ecra: 'editorJogador'; id: string; previa?: EdicaoJogador }
  | { ecra: 'editorEntidades'; alvo: AlvoEntidade; filtros: FiltrosEntidade } | { ecra: 'editorEntidade'; alvo: AlvoEntidade; id: string }
  | { ecra: 'editorRegisto'; q?: string } | { ecra: 'editorOriginais'; alvo: AlvoEditor; id: string } | { ecra: 'editorExportar' } | { ecra: 'editorRelatorio' }
  | { ecra: 'reunioes' };
export type Vista = { ecra: 'plantel'; dados: VistaPlantel } | { ecra: 'jogador'; dados: VistaJogador } | { ecra: 'tactica'; dados: VistaTactica }
  | { ecra: 'mercado'; dados: VistaMercado } | { ecra: 'negociacao'; dados: VistaNegociacao } | { ecra: 'oferecer'; dados: VistaOferecer } | { ecra: 'scouting'; dados: VistaScouting } | { ecra: 'academia'; dados: VistaAcademia }
  | { ecra: 'staff'; dados: VistaStaff } | { ecra: 'financas'; dados: VistaFinancas } | { ecra: 'infra'; dados: VistaInfra } | { ecra: 'competicoes'; dados: VistaCompeticoes } | { ecra: 'escritorio'; dados: VistaEscritorio } | { ecra: 'jogo'; dados: VistaJogo2D | null }
  | { ecra: 'clube'; dados: VistaClube } | { ecra: 'palmares'; dados: { clube: string; nome: string; palmares: VistaPalmares } } | { ecra: 'calendario'; dados: VistaCalendario } | { ecra: 'carga'; dados: VistaCarga } | { ecra: 'membroStaff'; dados: VistaMembroStaff } | { ecra: 'procuraStaff'; dados: VistaProcuraStaff } | { ecra: 'impactoStaff'; dados: VistaImpacto } | { ecra: 'notificacoes'; dados: Notificacao[] } | { ecra: 'imprensa'; dados: VistaImprensa } | { ecra: 'selecoes'; dados: VistaSelecoes } | { ecra: 'cerimonia'; dados: VistaCerimonia | null } | { ecra: 'finais'; dados: VistaFinais } | { ecra: 'curso'; dados: VistaCurso }
  | { ecra: 'editorRostos'; dados: Record<string, string> } | { ecra: 'editorLista'; dados: VistaEditorLista } | { ecra: 'editorJogador'; dados: VistaEditorJogador }
  | { ecra: 'editorEntidades'; dados: ReturnType<typeof listaEntidades> } | { ecra: 'editorEntidade'; dados: FichaEntidade }
  | { ecra: 'editorRegisto'; dados: VistaEditorRegisto } | { ecra: 'editorOriginais'; dados: VistaEditorOriginais } | { ecra: 'editorExportar'; dados: CamadaEdicoes }
  | { ecra: 'editorRelatorio'; dados: RelatorioImportacao | null }
  | { ecra: 'reunioes'; dados: VistaReunioes };
export interface VistaEditorRegisto { total: number; linhas: Alteracao[]; quarentena: string[]; emCarreira: boolean; edicoes: number }
export interface VistaEditorOriginais { campos: { campo: string; nome: string; original: string | number; actual: string | number }[] }

/** Gravações (Prompt 13): a origem dos dados e a assinatura do FM27 têm de bater com as do jogo; senão recusa-se, com aviso. */
export function avisoOrigem(r: Pick<RegistoJogo, 'fonte' | 'assinaturaFm27'>, d: Dados): string | null {
  const fonte = r.fonte ?? 'gerado', ass = r.assinaturaFm27 ?? '';
  const agora = DATA_SOURCE, assAgora = d.fm27?.assinatura ?? '';
  // DECISIONS 290: no aparelho, a fonte muda com o botão "Importar dados reais" do ecrã inicial (ou "Apagar dados reais").
  if (fonte !== agora) return fonte === 'fm27'
    ? 'Esta gravação foi feita com os dados reais, que não estão neste aparelho. Importa o mesmo zip ("Importar dados reais", no ecrã inicial) para a carregar.'
    : 'Esta gravação foi feita com os dados gerados e este aparelho está a usar os dados reais. Apaga os dados reais (ecrã inicial) para a carregar.';
  if (ass !== assAgora) return assAgora ? `Esta gravação foi feita com outra versão dos ficheiros reais (assinatura ${ass || 'nenhuma'}; a deste aparelho é ${assAgora}). Importa o zip com que foi feita para a carregar.` : 'Esta gravação precisa dos dados reais, que não estão neste aparelho ("Importar dados reais", no ecrã inicial).';
  return null;
}

/** Tudo o que é preciso para reconstruir um jogo. */
export interface RegistoJogo {
  versaoMotor: string;
  /** Origem dos dados (Prompt 13) e assinatura dos ficheiros do FM27 ('' sem importação). Sem estes campos: 'gerado'. */
  fonte?: 'gerado' | 'fm27';
  assinaturaFm27?: string;
  semente: number;
  /** Sorteio próprio desta carreira (01/01/2027); ausente nas gravações anteriores. */
  sorteio?: number;
  clube: string; // id do clube (estável entre gerações do mesmo mundo)
  perfil: { nome: string; perfilDono: string };
  /** Primeiro dia da carreira (26/12/2026: 23 de Junho). Sem o campo (gravações antigas): segunda-feira da semana de 1 de Julho. */
  inicio?: string;
  semanas: number;
  /** Dias já simulados da semana seguinte às `semanas` completas (simulação dia a dia; 0 ou ausente = nenhum). */
  dias?: number;
  comandos: ComandoRegistado[];
  /** Jogos do utilizador jogados no motor 2D (Fase 6), pela chave do jogo: ao carregar não se voltam a simular. */
  jogos2d?: Record<string, Resumo2D>;
  /** Último item da Imprensa visto (Prompt 16, Bloco C): o contador de novos sobrevive à gravação. Não mexe na simulação. */
  imprensaLida?: number;
  /** Notificações lidas (chaves de `marcasAtencao`); só as que ainda existem. */
  notifLidas?: string[];
  /** Última mensagem do gabinete (treinador e recrutamento) vista. */
  gabineteLido?: number;
  /** Último item do jornalista de mercado já visto (Bloco D). */
  romanoLido?: number;
  /** Prompt 17: camada de edições com que a carreira começou (a gravação é auto-suficiente) e marca de save editado. */
  edicoes?: CamadaEdicoes;
  editado?: boolean;
  /** Prompt 34: marca do pacote 2 de rostos (posta uma vez; sem ela, a gravação é anterior). */
  rostos2?: MarcaRostos2;
  /** Paragem 3: registo das alterações feitas em carreira e edições importadas que ficaram em quarentena (não se perdem). */
  alteracoes?: Alteracao[];
  quarentenaEdicoes?: CamadaEdicoes;
}

/** Aviso que pára a simulação dia a dia (e o ecrã onde se trata). */
export interface AvisoDia { tipo: 'gabinete' | 'mercado' | 'negociacao' | 'pretemporada' | 'financas' | 'lesao' | 'contrato'; texto: string; ecra: string;
  /** Dia do acontecimento (para ordenar) e alvo no ecrã (id do jogador, do membro do staff ou da negociação). */
  dia?: number; alvo?: string }
/** Centro de notificações (16/12/2026): um aviso com a chave e se já foi lido. */
export interface Notificacao extends AvisoDia { chave: string; lida: boolean }

export interface ClubeEscolha extends CartaoClube { idx: number; id: string; nome: string; cidade: string; cores: [string, string]; reputacao: number; estadio: string; capacidade: number; caixa: number | null }
export interface LigaEscolha { id: string; nome: string; nivel: number; clubes: ClubeEscolha[] }
export interface PaisEscolha { id: string; nome: string; ligas: LigaEscolha[] }

export interface JogoResumo { dia: number; data: string; comp: string; casa: string; fora: string; emCasa: boolean; gc: number | null; gf: number | null; resultado: 'V' | 'E' | 'D' | null;
  coresCasa: [string, string]; coresFora: [string, string]; adversario: string; coresAdv: [string, string];
  /** Prompt 35: público (ou previsão, antes do jogo) e receita dos jogos em casa. */
  publico: PublicoVista | null }
export type Zona = ReturnType<typeof zonasLiga>[number];
export interface Destaque { jogador: string; nome: string; pos: string; v: number }
export interface Resumo {
  data: string;
  dia: number;
  epoca: string;
  clube: { id: string; nome: string; /** País do clube (encargos sociais). */ pais: string; cores: [string, string]; liga: string; ligaNome: string; caixa: number | null; reputacao: number };
  posicao: number | null;
  tabela: { pos: number; clube: string; cores: [string, string]; meu: boolean; j: number; v: number; e: number; d: number; dg: number; pts: number; zona: Zona }[];
  proximo: (JogoResumo & { dias: number; formaMeu: string[]; formaAdv: string[] }) | null;
  objectivo: string;
  financas: { estado: 'Saudável' | 'Apertada' | 'Crise'; caixa: number; transferencias: number; massa: number; orcSalarios: number; divida: number; receita: number; fairPlay: number | null } | null;
  destaques: { jogos: Destaque[]; golos: Destaque[]; assist: Destaque[] };
  /** Simulação dia a dia: dias já simulados desta semana e o jogo do utilizador marcado para hoje (pede autorização). */
  diaSemana: number;
  jogoHoje: (JogoResumo & { cena?: { chave: string; info: InfoJogo2D; cutscene: { idComp: IdCompeticao; primeiraFase: boolean } };
    /** Entrada em campo (28/12/2026): id da prova, fase ou jornada e estádio. */
    entrada: { comp: string; fase: string; local: string } }) | null;
  tarefas: { tipo: 'contrato' | 'lesao' | 'treinador' | 'sugestao' | 'pretemporada' | 'gabinete'; texto: string; detalhe: string; jogador?: string }[];
  ultimos: JogoResumo[];
  semanas: number;
  /** Último jogo do utilizador jogado no motor 2D (para abrir o ecrã do jogo). `cutscene` só existe nos jogos da
   *  Champions/Liga Europa (Prompt 11, Bloco 5): a interface decide se mostra, pela frequência escolhida nas
   *  Definições e por `primeiraFase` (mesma fase já vista = ida/volta da mesma eliminatória, ou jornada seguinte
   *  da fase de liga). */
  /** Itens novos na Imprensa (Prompt 16, Bloco C), desde a última vez que o ecrã foi aberto. */
  imprensaNovos: number;
  /** Notificações por ler (16/12/2026). */
  notificacoes: number;
  /** "Here we go!" novos (notificação). */
  hereWeGo: { n: number; texto: string };
  /** Cerimónia dos prémios hoje (Prompt 27): o ano, para a interface abrir a cutscene ao chegar ao dia; null nos outros dias. */
  cerimonia: number | null;
  jogo2d: { chave: string; texto: string; cutscene: { idComp: IdCompeticao; primeiraFase: boolean } | null } | null;
}

/** O jogo do utilizador para o ecrã do jogo (Fase 6): a configuração exacta do motor 2D (determinística) e o resultado.
 *  `dadosCutscene` (Prompt 11, Bloco 5) só existe nos jogos europeus; `escudoCasaId`/`escudoForaId` são os ids dos
 *  clubes, para a interface ir buscar o escudo real a `public/escudos/escudos.json` (se existir). `lotacao` (0–1) e
 *  `jogoImportante` (Prompt 10, Bloco 3) escolhem o ambiente do estádio (cheio/vazio, volume). */
/** O que o centro de jogo sabe antes do apito inicial (vai com o cabeçalho do filme). */
export interface InfoJogo2D {
  chave: string; nomes: [string, string]; siglas: [string, string]; cores: [[string, string], [string, string]]; data: string; competicao: string;
  dadosCutscene: DadosCutscene | null; escudoCasaId: string; escudoForaId: string;
  lotacao: number; jogoImportante: boolean;
  /** Prompt 35: estádio e público do jogo. */
  estadio: string; pub: Pub | null;
  /** Rostos (SVG) dos jogadores dos dois plantéis, por id do filme ("j123"), para o campo do centro de jogo (18/12/2026). */
  rostos?: Record<string, string>;
  /** 18/12/2026: ordem da braçadeira de cada equipa (ids `j<índice>`; o 1.º em campo é o capitão). */
  capitaes?: [string[], string[]];
  /** 28/12/2026: id da prova (desenho do marcador) e, na 2.ª mão, os golos da 1.ª vistos do lado de quem recebe hoje. */
  comp: string; primeiraMao?: [number, number];
}

/** Filme do jogo aos pedaços (centro de jogo, 17/12/2026): o worker manda-os enquanto o dia corre. */
export type ParteFilme = { k: 'cabecalho'; chave: string; cab: CabecalhoFilme; info: InfoJogo2D; cutscene: { idComp: IdCompeticao; primeiraFase: boolean } | null } | { k: 'pedaco'; chave: string; p: PedacoFilme };

/** Outro jogo da mesma competição no mesmo dia (os minutos dos golos são só para o ecrã). */
export interface OutroJogo2D { casa: string; fora: string; gc: number; gf: number; golos: [number, 0 | 1][] }

export interface VistaJogo2D extends InfoJogo2D {
  config: Config2D; resultado: [number, number]; resumo: Resumo2D;
  /** Quem jogou ou esteve no banco (id do motor → nome, número, posição). */
  pessoas: Record<string, PessoaFilme>;
  /** Resultado final com o prolongamento (golos do prolongamento sem autor no motor 2D) e os penáltis. */
  final: { golos: [number, number]; prol: boolean; pen?: [number, number];
    /** 22/12/2026: golos do prolongamento [lado, nome, minuto] e a série de penáltis [lado, nome, marcou]. */
    golosProl?: [0 | 1, string, number][]; serie?: [0 | 1, string, boolean][] };
  outros: OutroJogo2D[];
  /** Prompt 31: o que o staff fez neste jogo (até três frases, só quando contou). */
  staff: string[];
  /** 22/12/2026: resumo da jornada ou da eliminatória (todos os jogos da mesma ronda: jogados e por jogar). */
  ronda?: { titulo: string; jogos: { casa: string; fora: string; r: string | null; quando: string; nota: string; meu: boolean; pub: Pub | null }[] };
  /** O filme (só o último jogo jogado nesta sessão; uma gravação carregada não o tem). */
  filme: { cab: CabecalhoFilme; pedacos: PedacoFilme[] } | null;
}

const DIA_MS = 864e5;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataPt = (dia: number) => { const d = new Date(dia * DIA_MS); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export class Sessao {
  w: World | null = null;
  sim: Simulador | null = null;
  clube = -1;
  /** Último item da Imprensa visto (guardado no registo, fora dos comandos). */
  imprensaLida = 0;
  notifLidas = new Set<string>();
  gabineteLido = 0;
  romanoLido = 0;
  registo: RegistoJogo | null = null;
  private dados: Dados | null = null;
  /** Os pacotes em bruto já foram largados (19/12/2026: metade da memória do motor; voltam a ler-se se forem precisos). */
  private dadosLeves = false;
  /** Ids da camada de edições que já não existem no mundo (quarentena; ficam na camada, não se perdem). */
  foraDaCamada: string[] = [];

  constructor(private fonte: DataSource) {}

  /** Lê os pacotes de dados (no arranque, enquanto o ecrã de carregamento está aberto). */
  async preparar(prog: Progresso = () => {}) {
    prog('dados', 0.3, 'A ler os pacotes de dados');
    this.dados ??= await carregarDados(this.fonte);
    prog('pronto', 1, 'Pronto');
  }

  /** Gera o mundo de uma semente (sem clube escolhido ainda). */
  async novoMundo(semente: number, prog: Progresso = () => {}, edicoes?: CamadaEdicoes | null, sorteio?: number): Promise<PaisEscolha[]> {
    prog('dados', 0.05, 'A ler os pacotes de dados');
    if (!this.dados || this.dadosLeves) { this.dados = await carregarDados(this.fonte); this.dadosLeves = false; }
    prog('mundo', 0.25, 'A gerar o mundo, os plantéis e a economia');
    this.w = null; this.sim = null; // o mundo anterior sai da memória antes de se gerar o novo
    this.w = construirMundo(this.dados, { semente, modo: 'teste' });
    this.aliviarDados();
    // Editor (Prompt 17): a camada de edições aplica-se logo à hidratação do registo, antes de qualquer simulação.
    limparRuntime();
    const camada = camadaComEdicoes(edicoes) ? edicoes! : null;
    this.foraDaCamada = camada ? aplicarCamadaComHistorico(this.w, camada, diaInicioMundo()) : [];
    // 01/01/2027: cada carreira tem o seu sorteio; sem ele (gravações antigas, testes), os sorteios saem da semente do mundo.
    if (sorteio !== undefined) this.w.sortear(sorteio);
    prog('motor', 0.85, 'A preparar o calendário e o motor');
    this.sim = new Simulador(this.w);
    this.clube = -1;
    this.carreira = null;
    this.registo = { versaoMotor: VERSAO_MOTOR, fonte: this.w.fonte, assinaturaFm27: this.w.assinaturaFm27, semente, ...(sorteio !== undefined ? { sorteio } : {}), clube: '', perfil: { nome: '', perfilDono: '' }, semanas: 0, comandos: [], ...(camada ? { edicoes: camada, editado: true } : {}) };
    this.registo.rostos2 = this.w.rostos2 = marcarRostos2(this.w, diaInicioMundo(), this.w.fonte !== 'fm27');
    prog('pronto', 1, 'Mundo pronto');
    return this.paises();
  }

  /** Larga os pacotes em bruto depois de o mundo estar feito (o mundo guarda o que precisa deles). Fica a origem
   *  (fm27, histórico, competições continentais) para as verificações das gravações e para religar os módulos. */
  private aliviarDados() {
    if (!this.dados || this.dadosLeves) return;
    this.dados = { ...this.dados, pacotes: [] };
    this.dadosLeves = true;
  }

  /** Países, ligas e clubes para o ecrã de escolha do clube. */
  paises(): PaisEscolha[] {
    const w = this.w!;
    const caixa = (c: number) => (w.economia ? Math.round(w.economia.clubes.paraPagar(c)) : null), cartoes = cartoesClubes(w);
    return w.pacotes.map((p) => ({
      id: p.manifest.id, nome: p.manifest.nome,
      ligas: p.ligas.map((li) => {
        const l = w.ligas[li];
        return { id: l.regras.id, nome: l.regras.nome, nivel: l.regras.nivel,
          clubes: [...l.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a]).map((c) => {
            const k = w.clubes[c];
            return { idx: c, id: k.id, nome: k.nome, cidade: k.cidade, cores: k.cores, reputacao: Math.round(w.reputacao[c]), estadio: k.estadio, capacidade: k.capacidade, caixa: caixa(c), ...cartoes.get(c)! };
          }) };
      }),
    })).filter((p) => p.ligas.length);
  }

  /** Começa o jogo com o clube escolhido: o utilizador passa a controlar o clube (Presidente). `inicio`: o primeiro dia
   *  (null nas gravações antigas, que começaram na segunda-feira da semana de 1 de Julho). */
  comecar(clubeId: string, perfil: RegistoJogo['perfil'], inicio: string | null = MUNDO.inicio_carreira) {
    const w = this.w!;
    if (inicio) this.sim?.comecarEm(Math.round(Date.parse(`${inicio}T00:00:00Z`) / 864e5));
    const dia0 = this.sim ? this.hoje : 0;
    const c = w.idx(clubeId);
    this.clube = c;
    w.motor?.definirClubeUtilizador(c);
    iniciarNossaAcademia(w, c);
    // Principais clubes sem cláusula nos titulares e reservas imediatos (o plantel ainda mudou depois dos contratos iniciais).
    if (w.mercado) for (let k = 0; k < w.clubes.length; k++) if (w.liga[k] >= 0) w.mercado.retirarClausulasNucleo(k, false);
    if (w.economia) {
      w.economia.controladores[c] = new ControladorUtilizador();
      // Carteira pessoal do Presidente: a fortuna do perfil de partida ou, sem ela, a do dono do clube.
      const dono = w.economia.donos[c];
      const f = PERFIS_DONO.find((x) => x.id === perfil.perfilDono)?.fortuna ?? (dono ? fortuna(dono) : 0);
      abrirCarteira(w.economia, c, f, dia0);
      abrirLivro(w.economia.clubes, c);
      // Prompt 16 A: o presidente do clube passa a ser o utilizador; o DD actual mantém-se até o utilizador decidir.
      w.economia.direccao.garantirClube(c, dia0);
      w.economia.direccao.presidenteUtilizador(c, perfil.nome || 'Presidente', dia0);
    }
    if (w.mercado) w.mercado.util = new MercadoUtilizador(w, w.mercado, c);
    if (w.jogadores) w.treinoPosicao = new TreinoPosicao(w, c);
    if (w.motor && w.jogadores) { w.pretemporada = new PreTemporada(w, c); w.pretemporada.preparar(dia0, this.sim?.temporadas.get('ago_mai'));
      w.gabinete = new Gabinete(w, c); w.gabinete.inicio(dia0, this.sim?.temporadas.get('ago_mai'));
      w.balneario = new Balneario(w, c); }
    this.registo = { ...this.registo!, clube: clubeId, perfil, ...(inicio ? { inicio } : {}), dias: this.sim?.diaSemana ?? 0, jogos2d: {} };
    this.ligarJogo2d();
    // Simulação dia a dia: a semana arranca já (dias dos jogos decididos), antes de qualquer comando do utilizador.
    this.sim?.prepararSemana();
  }

  /** Fase 6 do motor 2D: os jogos do clube do utilizador jogam-se no modo detalhado. O resumo fica na gravação (carregar
   *  não volta a simular) e a configuração do último jogo fica para o ecrã do jogo o mostrar por lances. */
  private ligarJogo2d() {
    const w = this.w!;
    if (w.motor && JOGO_2D.activo) w.motor.jogo2d = (casa, fora, neutro, dia, chave) => {
      const guardados = (this.registo!.jogos2d ??= {});
      let resumo = guardados[chave];
      // Jogo já jogado por blocos antes do dia (prepararJogo2D): é esse, o que o utilizador viu, mesmo que o resto do dia tenha
      // mexido entretanto em algum pormenor (a condição de um suplente). Voltar a jogá-lo dava outro resultado e minutos à espera.
      const pre = this.pre2d?.chave === chave && !resumo ? this.pre2d : null;
      this.pre2d = null;
      if (pre) {
        resumo = pre.resumo;
        // Os onzes são os que jogaram (contam para minutos, golos e notas), se entretanto a escolha saísse outra.
        [casa, fora].forEach((l, k) => { const e = pre.escolhas[k]; if (JSON.stringify(e.onze) !== JSON.stringify(l.escolha.onze)) l.escolha = e; });
      }
      const config = pre?.config ?? configJogo2D(w, casa, fora, neutro, dia, `${w.semente}|${chave}`);
      if (!resumo) {
        // Centro de jogo: o filme vai saindo aos pedaços (o ecrã abre logo no cabeçalho, enquanto o dia corre).
        const f = { chave, cab: null as CabecalhoFilme | null, pedacos: [] as PedacoFilme[] };
        this.filme = f;
        const info = this.infoJogo2D(chave, casa.clube, fora.clube, dia);
        resumo = jogarCompleto(config, {
          cabecalho: (cab) => { f.cab = cab; this.aoFilme?.({ k: 'cabecalho', chave, cab, info, cutscene: this.infoCutscene(chave) }); },
          pedaco: (p) => { f.pedacos.push(p); this.aoFilme?.({ k: 'pedaco', chave, p }); },
        });
      }
      guardados[chave] = resumo;
      this.ultimoJogo2D = { chave, config, resumo, casa: casa.clube, fora: fora.clube, dia };
      return resumo;
    };
  }

  /** «Saltar para o fim» (19/12/2026). O jogo do utilizador de hoje joga-se ANTES do dia, por blocos, a ceder a vez ao
   *  worker entre blocos: assim ouve o «Saltar» e acaba o resto pelo modelo rápido (terminarRapido). O dia corre a seguir
   *  e o gancho do 2D usa sempre este resumo (é o jogo que o utilizador viu; fica na gravação). */
  async prepararJogo2D(ceder: () => Promise<void>): Promise<void> {
    this.pre2d = null;
    const w = this.w, sim = this.sim;
    if (!w?.motor?.jogo2d || !JOGO_2D.activo || !sim || this.clube < 0 || MOTOR.modo_forca !== 'onze' || !w.jogadores) return;
    const hoje = sim.jogoDeHoje(this.clube);
    if (!hoje) return;
    // A sugestão do onze só se gasta no próprio jogo: aqui usa-se uma cópia (30/12/2026: assim também se ouve o «Saltar»).
    const m = w.motor, { sugestao, relacao, ultimaDecisao } = m;
    if (sugestao) m.relacao = structuredClone(relacao);
    let lados: ReturnType<typeof hoje.t.ladosJogo>;
    try { lados = hoje.t.ladosJogo(hoje.j); } finally { if (sugestao) Object.assign(m, { sugestao, relacao, ultimaDecisao }); }
    const { casa, fora, dia, chave } = lados;
    if (this.registo!.jogos2d?.[chave]) return;
    const config = configJogo2D(w, casa, fora, !!hoje.j.neutro, dia, `${w.semente}|${chave}`);
    const f = { chave, cab: null as CabecalhoFilme | null, pedacos: [] as PedacoFilme[] };
    this.filme = f;
    const info = this.infoJogo2D(chave, casa.clube, fora.clube, dia);
    const jg = iniciarJogoCompleto(config, {
      cabecalho: (cab) => { f.cab = cab; this.aoFilme?.({ k: 'cabecalho', chave, cab, info, cutscene: this.infoCutscene(chave) }); },
      pedaco: (p) => { f.pedacos.push(p); this.aoFilme?.({ k: 'pedaco', chave, p }); },
    });
    this.saltarJogo = false;
    while (!jg.acabou) {
      if (this.saltarJogo) { jg.terminarRapido(); break; }
      jg.avancar(SALTAR_2D.bloco_ticks);
      if (!jg.acabou) await ceder();
    }
    this.saltarJogo = false;
    this.pre2d = { chave, config, resumo: jg.resumo(), escolhas: [casa.escolha, fora.escolha] };
  }
  /** O jogo de hoje já jogado (prepararJogo2D) e o pedido de saltar para o fim (o worker liga-o). */
  pre2d: { chave: string; config: ConfigJogo2D; resumo: Resumo2D; escolhas: [EscolhaOnze, EscolhaOnze] } | null = null;
  saltarJogo = false;

  /** O último jogo do utilizador jogado no motor 2D (para o ecrã do jogo). */
  ultimoJogo2D: { chave: string; config: ConfigJogo2D; resumo: Resumo2D; casa: number; fora: number; dia: number } | null = null;
  /** Filme do último jogo jogado nesta sessão e quem o recebe enquanto é jogado (o worker). */
  filme: { chave: string; cab: CabecalhoFilme | null; pedacos: PedacoFilme[] } | null = null;
  aoFilme: ((parte: ParteFilme) => void) | null = null;

  /** Aplica um comando do utilizador e guarda-o no registo. Lança erro se não for válido (nada muda). */
  comando(cmd: Comando) {
    this.ultimasAlteracoes = [];
    const antesNotif = this.w && this.clube >= 0 ? new Set(this.marcasAtencao().keys()) : null;
    this.aplicar(cmd);
    // O que nasce de uma acção do utilizador (resposta a uma proposta dele, renovação feita) não é notificação por ler.
    if (antesNotif) { for (const k of this.marcasAtencao().keys()) if (!antesNotif.has(k)) this.notifLidas.add(k); if (this.registo) this.registo.notifLidas = [...this.notifLidas]; }
    const editor = COMANDOS_EDITOR.has(cmd.tipo);
    // Registo de alterações (quem, o quê, antes, depois). As fotos aparecem como "foto nova"/"sem foto" (não o ficheiro).
    const quem: Alteracao['quem'] = cmd.tipo === 'reporEdicao' ? 'reposição' : cmd.tipo === 'importarEdicoes' ? 'importação' : 'editor';
    const onde: Alteracao['onde'] = this.clube < 0 ? 'base' : 'carreira', quando = new Date().toISOString();
    const curto = (campo: string, v: string | number) => (campo === 'foto' ? (v ? 'foto nova' : 'sem foto') : typeof v === 'string' && v.length > 120 ? `${v.slice(0, 117)}…` : v);
    const linhas: Alteracao[] = this.ultimasAlteracoes.map((a) => ({ quando, quem, onde, alvo: a.alvo, id: a.id, nome: a.nome, campo: a.campo, antes: curto(a.campo, a.antes), depois: curto(a.campo, a.depois) }));
    if (editor && this.clube < 0) {
      // Antes da carreira: a edição entra na camada que a carreira vai levar consigo. Uma pessoa gerada pelo motor leva a
      // semente: noutra semente o mesmo id é outra pessoa e a edição fica em quarentena (DECISIONS 277).
      const w = this.w!;
      let base = this.registo!.edicoes ?? camadaVazia();
      if (cmd.tipo === 'editarJogador') base = fundirJogador(base, cmd.id, { ...cmd.campos, ...(idReal(cmd.id) ? {} : { _semente: w.sementeDe() }) });
      else if (cmd.tipo === 'editarEntidade') base = fundirPlano(base, cmd.alvo, cmd.id, { campos: cmd.campos, ...(cmd.foto !== undefined ? { foto: cmd.foto } : {}), ...(entidadeGerada(w, cmd.alvo, cmd.id) ? { _semente: w.sementeDe() } : {}) });
      else if (cmd.tipo === 'reporEdicao') {
        if (!cmd.id || !cmd.alvo) { base = { ...camadaVazia(), registo: base.registo }; this.foraDaCamada = []; }
        else base = retirarDaCamada(base, cmd.alvo, cmd.id, cmd.campos);
      } else {
        // Importação: as entradas aceites e as que ficaram em quarentena entram na camada (as com erros não).
        for (const [id, e] of Object.entries(this.importadas.jogador)) base = fundirJogador(base, id, e);
        for (const alvo of ['treinador', 'staff', 'clube', 'pais'] as const) for (const [id, e] of Object.entries(this.importadas[alvo] ?? {})) base = fundirPlano(base, alvo, id, e);
        this.foraDaCamada = [...new Set([...this.foraDaCamada, ...this.relatorio!.quarentena])];
      }
      base = { ...base, registo: juntarRegisto(base.registo, linhas) };
      this.registo!.edicoes = base;
      this.registo!.editado = camadaComEdicoes(base) || !!this.registo!.comandos.some((c) => COMANDOS_EDITOR.has(c.tipo));
      return;
    }
    const dSem = this.sim?.diaSemana ?? 0;
    this.registo!.comandos.push({ semana: this.registo!.semanas, ...(dSem ? { dia: dSem } : {}), tipo: cmd.tipo, dados: cmd });
    if (editor) {
      this.registo!.editado = true;
      this.registo!.alteracoes = juntarRegisto(this.registo!.alteracoes, linhas);
      if (cmd.tipo === 'importarEdicoes' && this.relatorio?.quarentena.length) {
        // Em carreira, as entradas em quarentena guardam-se à parte (não se aplicam ao reconstruir, mas não se perdem).
        let q = this.registo!.quarentenaEdicoes ?? camadaVazia();
        for (const k of this.relatorio.quarentena) {
          const [alvo, id] = k.includes(':') ? [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)] : ['jogador', k];
          if (alvo === 'jogador') q = fundirJogador(q, id, cmd.camada.jogador[id]);
          else q = fundirPlano(q, alvo as AlvoEntidade, id, cmd.camada[alvo as AlvoEntidade]![id]);
        }
        this.registo!.quarentenaEdicoes = q;
      }
    }
  }

  /** Alterações do último comando do editor (para o registo). */
  private ultimasAlteracoes: { alvo: AlvoEditor; id: string; nome: string; campo: string; antes: string | number; depois: string | number }[] = [];
  /** Última importação: relatório e entradas aplicadas ou em quarentena (as com erros ficam de fora). */
  relatorio: RelatorioImportacao | null = null;
  private importadas: CamadaEdicoes = camadaVazia();

  private aplicar(cmd: Comando) {
    const w = this.w!, st = w.jogadores!, c = this.clube, m = w.motor!;
    // Prompt 35: as acções do mercado e as obras contam no dia de hoje (antes contavam na segunda-feira da semana: a 1 de Julho,
    // uma quarta-feira, a janela ainda parecia fechada até à segunda-feira seguinte).
    const dia = this.sim!.segunda, hoje = this.hoje;
    const idx = (id: string) => { const j = st.idx(id); if (j === undefined || st.clube[j] !== c) throw new Error('Jogador fora do clube.'); return j; };
    switch (cmd.tipo) {
      case 'editarJogador': {
        if (c >= 0 && EDITOR.potencialBloqueadoEmCarreira && cmd.campos.potencial !== undefined && !cmd.potencialLivre) throw new Error('O potencial está bloqueado em carreira: desbloqueia-o no editor para o alterar.');
        this.ultimasAlteracoes = editarComHistorico(w, 'jogador', cmd.id, cmd.campos, dia).map((a) => ({ ...a, alvo: 'jogador' as const, id: cmd.id }));
        break;
      }
      case 'editarEntidade': {
        this.ultimasAlteracoes = editarComHistorico(w, cmd.alvo, cmd.id, { campos: cmd.campos, ...(cmd.foto !== undefined ? { foto: cmd.foto } : {}) }, dia).map((a) => ({ ...a, alvo: cmd.alvo, id: cmd.id }));
        break;
      }
      case 'reporEdicao': {
        if ((cmd.alvo === undefined) !== (cmd.id === undefined)) throw new Error('Repor: indica o tipo e o id, ou nenhum (repor tudo).');
        this.ultimasAlteracoes = reporOriginais(w, dia, cmd.alvo, cmd.id, cmd.campos);
        break;
      }
      case 'importarEdicoes': {
        // Cada entrada: id que não existe (ou pessoa gerada noutra semente) → quarentena; inválida → erro; senão aplica-se.
        const rel: RelatorioImportacao = { aplicadas: 0, quarentena: [], erros: [] };
        const ok = camadaVazia();
        const alts: typeof this.ultimasAlteracoes = [];
        for (const [id, e] of Object.entries(cmd.camada.jogador ?? {})) {
          if (st.idx(id) === undefined || (e._semente !== undefined && e._semente !== w.sementeDe(st.idx(id)))) { rel.quarentena.push(id); ok.jogador[id] = e; continue; }
          if (c >= 0 && EDITOR.potencialBloqueadoEmCarreira && e.potencial !== undefined) { rel.erros.push(`jogador ${id}: o potencial está bloqueado em carreira (campo ignorado).`); }
          const { _semente: _s, ...sem } = e;
          if (c >= 0 && EDITOR.potencialBloqueadoEmCarreira) delete sem.potencial;
          try { alts.push(...editarComHistorico(w, 'jogador', id, sem, dia).map((a) => ({ ...a, alvo: 'jogador' as const, id }))); rel.aplicadas++; ok.jogador[id] = e; }
          catch (x) { rel.erros.push(`jogador ${id}: ${(x as Error).message}`); }
        }
        for (const alvo of ['clube', 'treinador', 'staff'] as const) for (const [id, e] of Object.entries(cmd.camada[alvo] ?? {})) {
          if (!existeEntidade(w, alvo, id, e)) { rel.quarentena.push(`${alvo}:${id}`); (ok[alvo] ??= {})[id] = e; continue; }
          try { alts.push(...editarComHistorico(w, alvo, id, { campos: e.campos, ...(e.foto !== undefined ? { foto: e.foto } : {}) }, dia).map((a) => ({ ...a, alvo, id }))); rel.aplicadas++; (ok[alvo] ??= {})[id] = e; }
          catch (x) { rel.erros.push(`${alvo} ${id}: ${(x as Error).message}`); }
        }
        this.relatorio = rel; this.importadas = ok; this.ultimasAlteracoes = alts;
        break;
      }
      case 'planoPretemporada': {
        const pt = w.pretemporada;
        if (!pt?.t) throw new Error('Pré-temporada indisponível.');
        pt.aprovar(pt.t, cmd.amigaveis, this.hoje);
        break;
      }
      case 'sugerir': {
        if (cmd.formacao && !FORMACAO_POR_ID[cmd.formacao]) throw new Error('Formação desconhecida.');
        const onze = cmd.onze?.map(idx);
        if (onze && (onze.length !== 11 || new Set(onze).size !== 11 || onze.some((j) => !w.plantel[c].includes(j) && !chamados(w, c, dia, w.plantel[c]).includes(j)))) throw new Error('O onze tem de ter 11 jogadores da equipa principal ou jovens chamados para o jogo.');
        m.sugestao = { ...(cmd.formacao ? { formacao: cmd.formacao } : {}), ...(cmd.instrucoes ? { instrucoes: cmd.instrucoes } : {}), ...(onze ? { onze } : {}) };
        break;
      }
      case 'cancelarSugestao': m.sugestao = null; break;
      case 'mensagens': w.gabinete?.arrumar(cmd.ids, cmd.accao, dia); break;
      case 'marcador': {
        // Marcadores de bolas paradas do clube do utilizador (null = volta a escolher o treinador).
        if (cmd.jogador === null) delete m.marcadores[cmd.marcador];
        else if (!(cmd.marcador in MARCADORES)) throw new Error('Tipo de marcador desconhecido.');
        else m.marcadores[cmd.marcador] = idx(cmd.jogador);
        break;
      }
      case 'negociar': {
        const j = st.idx(cmd.jogador);
        if (j === undefined) throw new Error('Jogador desconhecido.');
        this.util().abrir(j, cmd.negocio, hoje);
        break;
      }
      case 'propostaClube': {
        const t = cmd.troca ? idx(cmd.troca) : null;
        this.util().propostaClube(cmd.id, { valor: cmd.valor, vendaFutura: cmd.vendaFutura, parcelas: cmd.parcelas, troca: t }, hoje);
        break;
      }
      case 'propostaEmprestimo': this.util().propostaEmprestimo(cmd.id, { salario: cmd.salario, opcao: cmd.opcao, ...(cmd.meses ? { meses: cmd.meses, obrigacao: !!cmd.obrigacao } : {}) }, hoje); break;
      case 'propostaJogador': this.util().propostaJogador(cmd.id, cmd.proposta, hoje); break;
      case 'desistir': this.util().desistir(cmd.id, hoje); break;
      case 'responderOferta': this.util().responder(cmd.negocio, cmd.resposta); break;
      case 'recompra': this.util().decidirRecompra(cmd.negocio, cmd.exercer); break;
      case 'listar': this.util().listar(idx(cmd.jogador), cmd.listado, hoje); break;
      case 'emprestar': this.util().emprestar(idx(cmd.jogador), cmd.sim, hoje); break;
      case 'condicoesLista': this.util().condicoesLista(idx(cmd.jogador), cmd.cond, hoje); break;
      case 'oferecerClubes': this.util().oferecerClubes(idx(cmd.jogador), cmd.clubes?.map((id) => { const x = w.clubes.findIndex((q) => q.id === id); if (x < 0) throw new Error('Clube inexistente.'); return x; }) ?? null, hoje); break;
      case 'chamarEmprestado': { const j = st.idx(cmd.jogador); if (j === undefined) throw new Error('Jogador inexistente.'); this.util().chamar(j, hoje); break; }
      case 'rescindir': this.util().rescindir(idx(cmd.jogador), hoje); break;
      case 'devolverEmprestado': this.util().devolver(idx(cmd.jogador), hoje); break;
      case 'mudarNumero': this.util().mudarNumero(idx(cmd.jogador), Math.round(cmd.numero), hoje, !!cmd.janela); break;
      case 'shortlist': {
        const j = st.idx(cmd.jogador);
        if (j === undefined) throw new Error('Jogador desconhecido.');
        this.util().marcar(j, cmd.marcar);
        break;
      }
      case 'atribuirScouts': {
        const sc = w.mercado!.scouting;
        const max = (w.economia?.staff.porClube[c] ?? []).filter((x) => x.cargo === 'olheiro').length * SCOUTS.ligas_por_scout;
        const ligas = cmd.ligas.map((id) => w.ligas.findIndex((l) => l.regras.id === id));
        if (ligas.some((l) => l < 0)) throw new Error('Liga desconhecida.');
        if (ligas.length > max) throw new Error(`Os teus olheiros cobrem no máximo ${max} liga(s).`);
        sc.atribuicao[c] = ligas;
        sc.fixas.add(c);
        break;
      }
      case 'missao': {
        const r = w.academia!.missoes.enviar(c, { pais: cmd.pais, posicao: cmd.posicao, semanas: cmd.semanas, meses: cmd.meses, idadeMax: cmd.idadeMax, perfil: cmd.perfil, olheiro: cmd.olheiro }, dia);
        if (typeof r === 'string') throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'eliminarMissao': {
        const ms = w.academia!.missoes.missoes.find((x) => x.id === cmd.id && x.clube === c);
        if (!ms) throw new Error('Missão inexistente.');
        if (ms.estado !== 'concluida') throw new Error('Só se elimina o relatório de uma missão concluída.');
        ms.arquivada = true;
        break;
      }
      case 'eliminarConselho': w.mercado!.conselhos.eliminar(cmd.id); break;
      case 'contratarJovem': {
        const r = w.academia!.missoes.contratar(c, cmd.jogador, dia);
        // A recusa do jovem é um resultado (fica no relatório), não um erro do pedido.
        if (typeof r === 'string' && r !== RECUSA) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'observarJovem': {
        const r = w.academia!.missoes.observar(c, cmd.jogador, dia);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'jovemAbordagem': decidirAbordagem(w, c, cmd.id, cmd.decisao === 'contrato' ? 'contrato' : 'deixar', hoje); break;
      case 'treinadorAbordagem': decidirTreinador(w, cmd.id, cmd.decisao === 'contrato' || cmd.decisao === 'deixar' ? cmd.decisao : 'esperar', hoje); break;
      case 'chefeJuvenil': w.academia!.chefe = { promover: !!cmd.promover, renovar: !!cmd.renovar }; break;
      case 'excedente': {
        const ac = w.academia!;
        if (!ac.excedente.has(c)) throw new Error('Não há decisão de excedente pendente.');
        const lib = cmd.libertar.map(idx);
        if (ac.sub18[c].filter((x) => !lib.includes(x)).length > MAXIMO_JUVENIL) throw new Error(`O Sub-18 continua acima do máximo (${MAXIMO_JUVENIL}).`);
        ac.decidirExcedente(c, dia, lib);
        break;
      }
      case 'contratarStaff': {
        const e = w.economia!, sm = e.staff;
        const mb = sm.livres.find((x) => x.id === cmd.membro);
        if (!mb) throw new Error('Esse membro já não está livre.');
        const ocupados = (sm.porClube[c] ?? []).filter((x) => x.cargo === mb.cargo).length;
        // Prompt 23: olheiros — máximo e tecto de nível pelo Departamento de Scouting.
        const qd = e.nivel(c, 'recrutamento');
        const max = sm.vagas(c, mb.cargo);
        if (mb.cargo === 'olheiro' && mb.nivel > tectoOlheiro(qd, w.reputacao[c])) throw new Error(`O Departamento de Scouting (qualidade ${qd}) não atrai olheiros deste nível (máx. ${tectoOlheiro(qd, w.reputacao[c])}).`);
        if (ocupados >= max) throw new Error(`Já tens ${max} no cargo: despede primeiro.`);
        sm.livres = sm.livres.filter((x) => x !== mb);
        const sal = sm.salarioDe(c, mb);
        sm.porClube[c].push({ ...mb, clube: c, salario: sal, contratoFim: dia + 3 * 365, desde: dia });
        e.registar(dia, c, 'staff', `contrata ${mb.nome} (${mb.cargo}, OVR ${w.fichas.ovrDe(mb.id)})`, sal);
        break;
      }
      case 'contratarStaffFora': {
        const p = propostaStaff(w, c, cmd.membro);
        if (p.impedimento) throw new Error(p.impedimento);
        contratarFora(w, c, cmd.membro, p, dia);
        break;
      }
      case 'equipaTecnica': decidirEquipa(w, c, cmd.membros, cmd.aceitar, this.hoje); break;
      case 'pedirEquipaTecnica': {
        const imp = impedimentoPedir(w, c, this.hoje);
        if (imp) throw new Error(imp);
        pedirEquipa(w, c, this.hoje, false);
        break;
      }
      case 'bilhetesEpoca': {
        if (w.economia!.decisaoBilhetes?.ano !== cmd.ano) throw new Error('Essa decisão já passou.');
        fecharDecisao(w.economia!, this.clube, cmd.lugar, cmd.quota, this.hoje, this.sim?.temporadas.get('ago_mai'));
        break;
      }
      case 'patrocinio': {
        const p = w.economia!.patrocPropostas.find((x) => x.tipo === cmd.contrato);
        if (!p) throw new Error('Já não há propostas para esse contrato.');
        if (!(cmd.opcao >= 0 && cmd.opcao < p.opcoes.length)) throw new Error('Opção inválida.');
        p.escolha = cmd.opcao;
        break;
      }
      case 'candidaturaFinal': escolherCandidatura(w, cmd.concurso, cmd.escolha, cmd.comp, cmd.ano); break;
      case 'desistirFinal': desistirSede(w, cmd.comp, cmd.ano, dia); break;
      case 'despedirStaff': despedirMembro(w, c, cmd.membro, dia); break;
      case 'renovarStaff': {
        const dia = this.hoje; // o dia da proposta (simulação dia a dia), não a segunda-feira
        const sm = w.economia!.staff, a = alvoRenovacao(w, c, cmd.membro, dia);
        if (!a) throw new Error('Esse membro não é do teu staff.');
        let n = sm.renovacoes.get(a.id);
        const imp = impedimento(a, n, dia);
        if (imp) throw new Error(imp);
        const [amin, amax] = RENOVACAO_STAFF.anos;
        if (!Number.isInteger(cmd.anos) || cmd.anos < amin || cmd.anos > amax) throw new Error(`Os anos vão de ${amin} a ${amax}.`);
        if (!(cmd.salario > 0)) throw new Error('Indica o salário.');
        const fim = fimRenovacao(w, c, a.contratoFim, dia, cmd.anos, 120); // os anos somam-se ao contrato actual (27/12/2026)
        if (n?.estado !== 'aberta') { n = abrirRenovStaff(a.id, dia, pedidoInicial(w.semente, a.id, a.contratoFim, a.salario, a.mercado, a.idade)); sm.renovacoes.set(a.id, n); }
        const premio = Math.max(0, Math.round(cmd.premio ?? 0));
        if (responderRenovStaff(n, Math.round(cmd.salario), cmd.anos, premio, dia) === 'aceita') {
          a.aplicar(Math.round(cmd.salario), fim, Math.max(1, Math.round((fim - dia) / 365)));
          if (premio > 0) w.economia!.clubes.lancar(c, 'staff', premio);
          w.economia!.registar(dia, c, 'staff', `renova com ${a.nome} até ${new Date(fim * 864e5).getUTCFullYear()} (${Math.round(cmd.salario).toLocaleString('pt-PT')} €/ano${premio ? `, prémio de assinatura de ${premio.toLocaleString('pt-PT')} €` : ''})`, Math.round(cmd.salario));
        }
        break;
      }
      case 'titularStaff': {
        // Prompt 30: alguém do quadro alargado do clube passa a titular do cargo; o titular vai para o quadro.
        const sm = w.economia!.staff, q = w.quadro, i = q.indice(cmd.membro);
        if (i < 0 || q.clube[i] !== c) throw new Error('Essa pessoa não é do teu quadro técnico.');
        const cargos = CARGOS_DO_GRUPO[grupoDaFuncao(q.funcao[i])] ?? [], cargo = cmd.cargo ?? cargos[0];
        if (!cargo || !cargos.includes(cargo)) throw new Error('Essa função não tem lugar de titular.');
        const F = w.fichas, max = sm.vagas(c, cargo);
        const actuais = sm.porClube[c].filter((x) => x.cargo === cargo).sort((a, b) => F.ovrDe(a.id) - F.ovrDe(b.id));
        if (!max) throw new Error('O clube não tem lugar para esse cargo.');
        const nome = q.nomes[i], sai = actuais.length >= max ? actuais[0] : undefined;
        const m = q.tirar(cmd.membro, cargo, dia)!;
        if (sai) { sm.porClube[c] = sm.porClube[c].filter((x) => x !== sai); q.receber(sai); }
        sm.porClube[c].push({ ...m, clube: c });
        w.economia!.registar(dia, c, 'staff', `${nome} passa a titular do cargo (${NOME_CARGO[cargo]})${sai ? `, no lugar de ${sai.nome}` : ''}`);
        break;
      }
      case 'promoverStaff':
        promoverStaff(w, c, cmd.membro, cmd.para, cmd.motivo ?? 'mutuo_acordo', this.hoje);
        break;
      case 'responderPedido': {
        if (!w.balneario) throw new Error('Sem balneário.');
        w.balneario.responder(cmd.pedido, cmd.accao, dia, cmd.x, cmd.y);
        break;
      }
      case 'filosofiaJogo': {
        if (!w.economia?.ia) throw new Error('Sem economia.');
        if (!w.economia.ia.mudarEstilo(c, cmd.estilo, dia, 'decisão do presidente')) throw new Error('Estilo desconhecido ou já é a filosofia do clube.');
        break;
      }
      case 'imporFilosofia': imporFilosofia(w, c, dia); break;
      case 'capitao': {
        if (!w.balneario) throw new Error('Sem balneário.');
        w.balneario.mudarCapitao(cmd.jogador === null ? null : idx(cmd.jogador), dia);
        break;
      }
      case 'focoTreino': sugerirFoco(w, c, dia, cmd.fase); break;
      case 'orientar': orientar(w, c, dia, cmd.orientacao, cmd.activa, cmd.jogador ? idx(cmd.jogador) : undefined, cmd.formacao, { alvo: cmd.alvo, minutos: cmd.minutos, ordem: cmd.ordem, umJogo: cmd.umJogo }); break;
      case 'nivelViagem': {
        if (cmd.nivel !== 'auto' && !NIVEIS_VIAGEM_IDS.includes(cmd.nivel)) throw new Error('Nível de viagem desconhecido.');
        w.motor!.nivelViagem = cmd.nivel;
        break;
      }
      case 'intensidadeTreino': {
        const k = ESCOLHAS_TREINO.indexOf(cmd.escolha);
        if (k < 0) throw new Error('Intensidade de treino desconhecida.');
        w.economia!.clubes.treino[c] = k;
        w.economia!.actualizarCondicao(dia, c);
        break;
      }
      case 'treinoPosicao': {
        const tp = w.treinoPosicao!, j = idx(cmd.jogador);
        if (cmd.posicao === null) { tp.treinos.delete(j); break; }
        const p = POSICOES.indexOf(cmd.posicao as (typeof POSICOES)[number]);
        const imp = tp.impedimento(j, p);
        if (imp) throw new Error(imp);
        tp.iniciar(j, p, this.hoje);
        break;
      }
      case 'desistirRenovacaoStaff': {
        const dia = this.hoje;
        const sm = w.economia!.staff, a = alvoRenovacao(w, c, cmd.membro, dia), n = a && sm.renovacoes.get(a.id);
        if (n?.estado === 'aberta') sm.renovacoes.delete(n.id);
        break;
      }
      case 'contratarDD': {
        const dr = w.economia!.direccao, novo = dr.livres.find((x) => x.id === cmd.dd);
        if (!novo) throw new Error('Esse director desportivo já não está livre.');
        if (novo.reputacao > w.reputacao[c] + DD_ACEITA) throw new Error(`${novo.nome} não aceita vir para o clube.`);
        dr.contratarDD(c, cmd.dd, dia, 'escolha do presidente');
        break;
      }
      case 'despedirDD': {
        const dr = w.economia!.direccao;
        if (!dr.dd(c)) throw new Error('O clube não tem director desportivo.');
        dr.despedirDD(c, dia, 'decisão do presidente');
        break;
      }
      case 'ddNegociar': ddNegociar(w, c, cmd.id, { preco: cmd.preco, salario: cmd.salario }, hoje); break;
      case 'ddRenovar': ddRenovar(w, c, idx(cmd.jogador), cmd.salario, hoje); break;
      case 'ddColocar': ddColocar(w, c, idx(cmd.jogador), hoje); break;
      case 'ddAutonomia': exigirDirector(w, c); w.economia!.direccao.autonomia = { renovacoes: !!cmd.renovacoes, colocar: !!cmd.colocar }; break;
      case 'despedirTreinador': {
        const e = w.economia!, mt = e.mercadoT;
        // Livre ou seleccionador (15/12/2026: o clube pode tentar contratar um seleccionador, pagando a indemnização).
        const sel = cmd.novo ? [...(w.selecoes?.treinadores.values() ?? [])].find((t) => t.id === cmd.novo) : undefined;
        // 21/12/2026: também o treinador de outro clube, pagando a cláusula (o clube de origem procura outro).
        const a = cmd.novo && !sel ? acharTreinador(w, cmd.novo) : null;
        const deClube = a && a.clube >= 0 && a.clube !== c ? a : null;
        const novo = cmd.novo ? mt.livres.find((t) => t.id === cmd.novo) ?? sel ?? deClube?.t : undefined;
        if (cmd.novo && !novo) throw new Error('Esse treinador já não está disponível.');
        if (novo && mt.probAceitar(novo, c) < 0.5) throw new Error(`${novo.nome} não aceita vir para o clube.`);
        if (deClube) {
          const cl = Math.round(comTecto(deClube.t.clausula ?? 0));
          if (e.clubes.paraPagar(c) < cl) throw new Error(semCaixa(e, c, 'Não há caixa para pagar a cláusula.', this.hoje));
          e.clubes.lancar(c, 'indemnizacoes', cl); e.clubes.lancar(deClube.clube, 'outras', cl);
          mt.sair(deClube.clube, deClube.t, dia, 'saiu_para_outro', false);
          e.registar(dia, deClube.clube, 'treinador_sai', `${deClube.t.nome} sai para o ${w.clubes[c].nome} (cláusula de ${(cl / 1e6).toFixed(1)} M€)`, cl);
        }
        if (sel) e.clubes.lancar(c, 'staff', w.selecoes!.saiParaClube(sel, c, dia, false));
        mt.despedir(c, dia, cmd.motivo, Rng.de(w.semente, 'despedir-utilizador', dia, w.clubes[c].id), 'decisão do presidente', novo);
        // O clube de origem procura outro depois (para não escolher o treinador que acabou de sair do clube do utilizador... nem o novo).
        if (deClube) e.ia.vaga(deClube.clube, dia, Rng.de(w.semente, 'vaga', w.clubes[deClube.clube].id, dia));
        break;
      }
      case 'obra': {
        const e = w.economia!, s = e.clubes, k = TIPOS_INFRA.indexOf(cmd.infra);
        if (k < 0) throw new Error('Infraestrutura desconhecida.');
        if (obraEmCurso(e, c, cmd.infra, hoje)) throw new Error('Já há uma obra em curso nesta infraestrutura.');
        const p = proximaObra(e, c, cmd.infra);
        if (!p) throw new Error('Já está no nível máximo.');
        if (s.paraPagar(c) < OBRAS_UTILIZADOR.caixa_minima * p.custo) throw new Error(semCaixa(e, c, 'Não há caixa para arrancar esta obra.', this.hoje));
        lancarObra(e, c, cmd.infra, hoje, 1);
        break;
      }
      case 'obraBloco': {
        const e = w.economia!, s = e.clubes;
        if (!(cmd.bloco >= 0 && cmd.bloco < 6) || (cmd.modo !== 1 && cmd.modo !== 2)) throw new Error('Obra inválida.');
        const orc = orcamentoBloco(e, c, cmd.bloco, cmd.modo);
        if (s.paraPagar(c) < OBRAS_UTILIZADOR.caixa_minima * orc.custo) throw new Error(semCaixa(e, c, 'Não há caixa para arrancar esta obra.', this.hoje));
        if (!obraBloco(e, c, cmd.bloco, cmd.modo, hoje)) throw new Error(cmd.modo === 1 ? 'Já há obra nesta instalação ou a qualidade está no máximo.' : 'Já há obra nesta instalação.');
        break;
      }
      case 'obras': {
        if (!Array.isArray(cmd.itens) || !cmd.itens.length || cmd.itens.length > 12) throw new Error('Escolhe pelo menos uma obra.');
        const r = lancarObras(w.economia!, c, cmd.itens, hoje);
        if (!r.feitas.length) throw new Error(`Nenhuma obra começou: ${r.recusadas.map((x) => `${x.nome}, ${x.motivo.toLowerCase()}`).join('; ')}.`);
        break;
      }
      case 'cancelarObra': {
        const r = cancelarObra(w.economia!, c, cmd.alvo, cmd.bloco, hoje);
        if (r) throw new Error(r.endsWith('.') ? r : `${r}.`);
        break;
      }
      case 'projectoEstadio': {
        const e = w.economia!, s = e.clubes;
        if (s.p23[c * N23 + G23.PJ_TIPO]) throw new Error('Já há um projecto do estádio em curso.');
        if (![1, 2, 3].includes(cmd.projecto)) throw new Error('Projecto inválido.');
        const cap = s.capacidade[c];
        if (cmd.projecto !== 3 && !(cmd.lugares > cap && cmd.lugares <= 120000)) throw new Error('Capacidade inválida para o projecto.');
        const orc = orcamentoProjecto(e, c, cmd.projecto, cmd.projecto === 3 ? cap : Math.round(cmd.lugares));
        if (s.paraPagar(c) < OBRAS_UTILIZADOR.caixa_minima * orc.custo * 0.2) throw new Error('Não há caixa para arrancar este projecto (são precisos 20% do orçamento × a margem de segurança).');
        iniciarProjecto(e, c, cmd.projecto, cmd.projecto === 3 ? cap : Math.round(cmd.lugares), hoje, 1);
        break;
      }
      case 'fecharSectores': {
        const e = w.economia!;
        if (e.clubes.p23[c * N23 + G23.PJ_TIPO]) throw new Error('Há um projecto do estádio em curso.');
        fecharSectores(e, c, hoje);
        break;
      }
      case 'orcamentos': {
        const s = w.economia!.clubes;
        const total = s.orcSalarios[c] + s.orcTransferencias[c];
        // O ecrã soma valores já arredondados: até 1 € acima do total conta como o total.
        const pedido = Math.round(cmd.transferencias), t = Math.min(pedido, total);
        if (!(pedido >= 0 && pedido <= total + 1)) throw new Error('Valor fora do orçamento total.');
        s.orcTransferencias[c] = t;
        s.orcSalarios[c] = total - t;
        break;
      }
      case 'precoBilhete': {
        const B = BILHETE_UTILIZADOR;
        if (!(cmd.factor >= B.minimo - 1e-9 && cmd.factor <= B.maximo + 1e-9)) throw new Error('Preço fora dos limites.');
        w.economia!.precoBilhete.set(c, Math.round(cmd.factor * 100) / 100);
        break;
      }
      case 'liquidar': {
        const r = liquidar(w.economia!, c, cmd.pedido, dia);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'carteira': {
        const e = w.economia!;
        const juro = cmd.juro ?? 0;
        let meses = cmd.meses ?? CARTEIRA.meses_omissao;
        if (cmd.prestacao !== undefined) {
          const n = mesesPorPrestacao(cmd.valor, juro, cmd.prestacao);
          if (n === null) throw new Error('A prestação não chega para pagar o juro.');
          meses = n;
        }
        const r = cmd.accao === 'emprestar' ? emprestarAoClube(e, c, cmd.valor, juro, meses, dia, true, !!cmd.orcamento) : doarAoClube(e, c, cmd.valor, dia, true, !!cmd.orcamento);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'objectivos': {
        if (!w.gabinete) throw new Error('Sem gabinete.');
        w.gabinete.decidirObjectivos(cmd.escolha, dia, 'presidente');
        break;
      }
      case 'planeamento': {
        if (!w.gabinete) throw new Error('Sem gabinete.');
        w.gabinete.decidirPlaneamento(cmd.escolha, dia, 'presidente');
        break;
      }
      case 'prazoPresidente': {
        const e = w.economia!, k = e.dividas.de(c).find((x) => x.id === cmd.contrato);
        let meses = cmd.meses ?? 0;
        if (cmd.prestacao !== undefined) {
          const n = k ? mesesPorPrestacao(k.capital, k.juro, cmd.prestacao) : null;
          if (n === null) throw new Error('A prestação não chega para pagar o juro.');
          meses = n;
        }
        const r = alterarPrazoPresidente(e, c, cmd.contrato, meses);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'renegociar': {
        const r = w.economia!.gestaoDividas.propor(c, cmd.contrato, cmd.proposta, dia, 'utilizador');
        if (typeof r === 'string') throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'contraproposta': {
        const r = w.economia!.gestaoDividas.responderContraproposta(cmd.pedido, cmd.resposta, dia);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'delegar': {
        const g = w.economia!.gestaoDividas;
        if (cmd.modo === 'delegar' && !g.director(c)) throw new Error('Sem Director Financeiro não há delegação: contrata um no Staff.');
        g.definirModo(c, cmd.modo, cmd.mandato, cmd.contrato);
        break;
      }
      case 'aprovar': {
        const r = w.economia!.gestaoDividas.aprovar(cmd.id, cmd.sim, dia);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'pedirVerba': {
        const t = this.temporada();
        const r = pedirVerba(w.economia!, c, cmd.valor, cmd.destino, t?.ano ?? 0, dia);
        if (r.texto === 'valor inválido' || r.texto.startsWith('já pediste')) throw new Error(r.texto.charAt(0).toUpperCase() + r.texto.slice(1) + '.');
        break;
      }
      case 'salarioPresidente': {
        const r = definirSalario(w.economia!, c, cmd.anual);
        if (r) throw new Error(r.charAt(0).toUpperCase() + r.slice(1) + '.');
        break;
      }
      case 'libertarJovem': {
        const j = idx(cmd.jogador), ac = w.academia!;
        if (!ac.escalao[j]) throw new Error('Só se libertam jogadores do Sub-18 e do Sub-21 aqui.');
        ac.libertar(j, dia);
        break;
      }
      case 'promover': {
        const j = idx(cmd.jogador), ac = w.academia!, e = escalaoDe(w, j);
        if (e === 'sub21') ac.promover(j, dia, false, 'utilizador');
        else if (e === 'sub18') ac.subirAoSub21(j);
        else throw new Error('Já está na equipa principal.');
        break;
      }
      case 'despromover': {
        const j = idx(cmd.jogador);
        if (st.clube[j] !== c) throw new Error('O jogador não é do teu clube.');
        w.academia!.despromover(j, dia);
        break;
      }
    }
  }

  private util(): MercadoUtilizador {
    const u = this.w!.mercado?.util;
    if (!u) throw new Error('Mercado indisponível.');
    return u;
  }

  /** Vistas dos ecrãs (só leitura). */
  vista(p: PedidoVista): Vista {
    const w = this.w!, dia = this.hoje;
    if (p.ecra === 'plantel') return { ecra: 'plantel', dados: vistaPlantel(w, this.clube, dia) };
    if (p.ecra === 'staff') return { ecra: 'staff', dados: vistaStaff(w, this.clube, dia, p.pesquisa) };
    if (p.ecra === 'notificacoes') return { ecra: 'notificacoes', dados: this.notificacoes(p.ler) };
    if (p.ecra === 'membroStaff') return { ecra: 'membroStaff', dados: vistaMembroStaff(w, this.clube, p.id, dia, this.temporada()) };
    if (p.ecra === 'reunioes') {
      const dados = vistaReunioes(w, this.clube, dia, this.gabineteLido, this.sim?.temporadas.get('ago_mai'));
      this.gabineteLido = w.gabinete?.ultimoId() ?? 0;
      if (this.registo) this.registo.gabineteLido = this.gabineteLido;
      return { ecra: 'reunioes', dados };
    }
    if (p.ecra === 'financas') { const t = this.temporada(); return { ecra: 'financas', dados: vistaFinancas(w, this.clube, dia, t ? rotuloEpoca({ grupo: t.grupo, epoca: t.ano }) : '', t?.ano ?? 0, t ?? undefined) }; }
    if (p.ecra === 'infra') return { ecra: 'infra', dados: vistaInfra(w, this.clube, dia) };
    if (p.ecra === 'carga') return { ecra: 'carga', dados: vistaCarga(w, this.clube, dia, this.temporada()) };
    if (p.ecra === 'impactoStaff') return { ecra: 'impactoStaff', dados: vistaImpacto(w, this.clube, dia) };
    if (p.ecra === 'procuraStaff') return { ecra: 'procuraStaff', dados: vistaProcuraStaff(w, this.clube, dia, p.filtros) };
    if (p.ecra === 'curso') return { ecra: 'curso', dados: vistaCurso(w, this.clube, dia, this.temporada()) };
    if (p.ecra === 'finais') return { ecra: 'finais', dados: vistaFinais(w, this.clube, dia) };
    if (p.ecra === 'selecoes') return { ecra: 'selecoes', dados: vistaSelecoes(w, dia, this.clube, p.comp) };
    if (p.ecra === 'imprensa') {
      const dados = vistaImprensa(w, this.clube, [...this.sim!.temporadas.values()], this.imprensaLida, { comp: p.comp, ronda: p.ronda, janela: p.janela }, this.romanoLido, dia);
      this.imprensaLida = w.imprensa?.ultimoId() ?? 0;
      this.romanoLido = w.romano?.ultimoId() ?? 0;
      if (this.registo) { this.registo.imprensaLida = this.imprensaLida; this.registo.romanoLido = this.romanoLido; }
      return { ecra: 'imprensa', dados };
    }
    if (p.ecra === 'editorRegisto') {
      const reg = [...(this.registo?.edicoes?.registo ?? []), ...(this.registo?.alteracoes ?? [])];
      const q = Object.keys(this.registo?.quarentenaEdicoes?.jogador ?? {}).concat(...(['treinador', 'staff', 'clube', 'pais'] as const).map((a) => Object.keys(this.registo?.quarentenaEdicoes?.[a] ?? {}).map((id) => `${a}:${id}`)));
      return { ecra: 'editorRegisto', dados: { total: reg.length, linhas: pesquisarRegisto(reg, p.q ?? '', EDITOR.registoLinhas), quarentena: [...new Set([...this.foraDaCamada, ...q])], emCarreira: this.clube >= 0, edicoes: originais.size } };
    }
    if (p.ecra === 'editorOriginais') {
      const o = editadosDe(p.alvo, p.id), act = plano(w, p.alvo, p.id, dia);
      const curto = (k: string, v: string | number) => (k === 'foto' ? (v ? 'com foto' : 'sem foto') : v);
      return { ecra: 'editorOriginais', dados: { campos: Object.keys(o).sort().map((k) => ({ campo: k, nome: nomeCampo(k), original: curto(k, o[k]), actual: curto(k, act[k] ?? '') })) } };
    }
    if (p.ecra === 'editorExportar') return { ecra: 'editorExportar', dados: camadaActual(w, dia, this.registo) };
    if (p.ecra === 'editorRelatorio') return { ecra: 'editorRelatorio', dados: this.relatorio };
    if (p.ecra === 'editorRostos') return { ecra: 'editorRostos', dados: nomesDosDonos(w) };
    if (p.ecra === 'editorLista') return { ecra: 'editorLista', dados: vistaEditorLista(w, p.filtros, dia, this.registo?.edicoes ?? null) };
    if (p.ecra === 'editorEntidades') return { ecra: 'editorEntidades', dados: listaEntidades(w, p.alvo, p.filtros, this.registo?.edicoes?.[p.alvo]) };
    if (p.ecra === 'editorEntidade') return { ecra: 'editorEntidade', dados: fichaEntidade(w, p.alvo, p.id, dia, this.registo?.edicoes?.[p.alvo]?.[p.id]) };
    if (p.ecra === 'editorJogador') return { ecra: 'editorJogador', dados: vistaEditorJogador(w, p.id, dia, this.registo?.edicoes ?? null, p.previa ?? null, this.clube >= 0) };
    if (p.ecra === 'competicoes') {
      const d = vistaCompeticoes(w, this.clube, this.temporada(), this.sim!.historico, p.comp, dia);
      // Rankings da carreira (18/12/2026): só quando o separador está aberto (percorre os jogadores todos).
      if (p.rank) d.rankings = vistaRankings(w, this.clube, d.sel, p.rank.ambito, p.rank.periodo);
      return { ecra: 'competicoes', dados: d };
    }
    if (p.ecra === 'jogo') return { ecra: 'jogo', dados: this.vistaJogo2D() };
    if (p.ecra === 'escritorio') return { ecra: 'escritorio', dados: vistaEscritorio(w, this.clube, dia, this.registo?.perfil.nome ?? '', this.carreira, this.sim!.historico, this.temporada()) };
    if (p.ecra === 'mercado') return { ecra: 'mercado', dados: vistaMercado(w, this.clube, dia) };
    if (p.ecra === 'oferecer') return { ecra: 'oferecer', dados: vistaOferecer(w, w.jogadores!.ids.indexOf(p.jogador), dia) };
    if (p.ecra === 'negociacao') return { ecra: 'negociacao', dados: vistaNegociacao(w, this.clube, p.id, dia) };
    if (p.ecra === 'scouting') return { ecra: 'scouting', dados: vistaScouting(w, this.clube, dia) };
    if (p.ecra === 'academia') return { ecra: 'academia', dados: vistaAcademia(w, this.clube, dia) };
    if (p.ecra === 'tactica') return { ecra: 'tactica', dados: vistaTactica(w, this.clube, dia, p.formacao, this.temporada()) };
    if (p.ecra === 'clube') {
      const c = w.clubes.findIndex((k) => k.id === p.clube);
      if (c < 0) throw new Error('Clube desconhecido.');
      return { ecra: 'clube', dados: vistaClube(w, this.clube, c, dia, this.temporada(), this.sim!.historico) };
    }
    if (p.ecra === 'palmares') {
      const c = w.clubes.findIndex((k) => k.id === p.clube);
      if (c < 0) throw new Error('Clube desconhecido.');
      return { ecra: 'palmares', dados: { clube: p.clube, nome: w.clubes[c].nome, palmares: vistaPalmares(w, c, this.sim!.historico, this.sim!.temporadas.get('ago_mai')) } };
    }
    if (p.ecra === 'cerimonia') return { ecra: 'cerimonia', dados: vistaCerimonia(w, p.ano, this.clube) };
    if (p.ecra === 'calendario') return { ecra: 'calendario', dados: vistaCalendario(w, this.clube, dia, this.temporada()) };
    const j = w.jogadores!.idx(p.jogador);
    if (j === undefined) throw new Error('Jogador desconhecido.');
    return { ecra: 'jogador', dados: vistaJogador(w, j, dia, this.clube, this.temporada()) };
  }

  /** Avança uma semana. */
  carreira: Carreira | null = null;

  /** Dia de hoje: a segunda-feira da semana mais os dias já simulados dela. */
  get hoje(): number { return this.sim!.segunda + this.sim!.diaSemana; }

  private jogosDaSemana: JogoR[] = [];

  /** Avança até ao fim da semana (uma semana inteira, ou o resto da semana se a simulação dia a dia a deixou a meio). */
  avancar(): JogoR[] {
    const out: JogoR[] = [];
    do out.push(...this.avancarDia()); while (this.sim!.diaSemana !== 0);
    return out;
  }

  /** Avança um dia (simulação dia a dia). Devolve os jogos desse dia; no fim da semana conta-a no registo. */
  avancarDia(): JogoR[] {
    if (this.sim!.diaSemana === 0) {
      const t = this.temporada();
      // Melhor marcador da época (antes de o fecho da época zerar as estatísticas).
      this.notarMarcador(t ? rotuloEpoca({ grupo: t.grupo, epoca: t.ano }) : '');
      this.jogosDaSemana = [];
    }
    const jogos = this.sim!.simularDia();
    this.jogosDaSemana.push(...jogos);
    if (this.sim!.diaSemana !== 0) { this.registo!.dias = this.sim!.diaSemana; return jogos; }
    this.registo!.semanas++;
    this.registo!.dias = 0;
    const c = this.clube, w = this.w!;
    const k = (this.carreira ??= { inicio: this.sim!.segunda - 7, jogos: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, maiorVitoria: null, melhorMarcador: null });
    for (const j of this.jogosDaSemana) {
      if (!j.r || (j.casa !== c && j.fora !== c)) continue;
      const casa = j.casa === c, gm = casa ? j.r.gc : j.r.gf, gs = casa ? j.r.gf : j.r.gc;
      k.jogos++; k.gm += gm; k.gs += gs;
      if (gm > gs) k.v++; else if (gm < gs) k.d++; else k.e++;
      if (gm - gs > (k.maiorVitoria?.dif ?? 0)) k.maiorVitoria = { dif: gm - gs, texto: `${w.clubes[j.casa].nome} ${j.r.gc}–${j.r.gf} ${w.clubes[j.fora].nome}` };
    }
    this.jogosDaSemana = [];
    // Estado gravado: no fecho da semana, antes de a seguinte arrancar (a reconstruir, só no fim).
    if (this.aoFimSemana && (this.reconstruindoAte < 0 || this.registo!.semanas === this.reconstruindoAte)) this.aoFimSemana();
    this.sim!.prepararSemana();
    return jogos;
  }

  /** Chamado no fecho de cada semana, antes de a seguinte arrancar (o worker grava aí o estado). */
  aoFimSemana: (() => void) | null = null;
  private reconstruindoAte = -1;
  /** Semanas que a última reconstrução tirou do estado gravado (0 = refez tudo). */
  semanasRestauradas = 0;

  /** Estado para gravar (só no fecho da semana, dentro de `aoFimSemana`): `repor` volta a pôr as funções. */
  estadoGravado(): { estado: EstadoGravado; repor: () => void } | null {
    const sim = this.sim, r = this.registo;
    if (!this.w || !sim || !r || this.clube < 0 || sim.diaSemana !== 0 || sim.semanaPronta) return null;
    const raiz = this.raizEstado();
    raiz.__runtime = { fisico: [...fisicoEditado], fotos: [...fotosGaleria], originais: [...originais] };
    return prepararEstado({ build: BUILD, semente: r.semente, ...(r.sorteio !== undefined ? { sorteio: r.sorteio } : {}), clube: r.clube, fonte: r.fonte ?? 'gerado', assinaturaFm27: r.assinaturaFm27 ?? '',
      semanas: r.semanas, nComandos: r.comandos.length, impressao: impressao(JSON.stringify([r.edicoes ?? null, r.comandos])),
      registo: { ...r, edicoes: undefined, comandos: [...r.comandos] } }, raiz);
  }

  /** A meta do estado serve para reconstruir `r`? (mesma carreira, os mesmos comandos até lá). 'mesma' = mesma
   *  compilação; 'outra' = outra compilação do mesmo motor (19/12/2026: abre-se completando os campos novos). */
  private metaServe(m: MetaEstado | null | undefined, r: RegistoJogo): 'mesma' | 'outra' | null {
    if (!m || r.versaoMotor !== VERSAO_MOTOR || m.semente !== r.semente || m.sorteio !== r.sorteio || m.clube !== r.clube || m.fonte !== (r.fonte ?? 'gerado')
      || m.assinaturaFm27 !== (r.assinaturaFm27 ?? '') || m.semanas > r.semanas) return null;
    if (m.build !== BUILD && m.build.split('|')[0] !== VERSAO_MOTOR) return null;
    const antes = (r.comandos ?? []).filter((c) => c.semana < m.semanas);
    if (antes.length !== m.nComandos || impressao(JSON.stringify([r.edicoes ?? null, antes])) !== m.impressao) return null;
    return m.build === BUILD ? 'mesma' : 'outra';
  }

  /** A app fechou entre gravar o estado do fim da semana e gravar a carreira (o último dia da semana): o estado está um dia
   *  à frente do registo. Continua-se desse dia; refazer a carreira toda levaria minutos ao fim de algumas épocas. */
  private async registoAdiantado(r: RegistoJogo): Promise<RegistoJogo> {
    if (r.versaoMotor !== VERSAO_MOTOR || (r.dias ?? 0) !== 6) return r;
    const m = await lerMetaEstado(chaveEstado(r.semente, r.clube, r.sorteio)), g = m?.registo;
    if (!m || !g || m.semanas !== r.semanas + 1) return r;
    const cmds = r.comandos ?? [];
    if (JSON.stringify(g.comandos.slice(0, cmds.length)) !== JSON.stringify(cmds)) return r;
    const n: RegistoJogo = { ...g, edicoes: r.edicoes };
    if (!n.edicoes) delete n.edicoes;
    return this.metaServe(m, n) ? n : r;
  }

  /** Estado gravado que serve para reconstruir `r`; de outra compilação, com os modelos dos campos (de um mundo novo,
   *  criado e largado ANTES de abrir o estado, para não ter os dois na memória). */
  private async estadoPara(r: RegistoJogo, prog: Progresso): Promise<{ e: EstadoGravado; modelos: Modelos | null; rivais: Map<string, string[]> | null } | null> {
    const chave = chaveEstado(r.semente, r.clube, r.sorteio);
    let e: EstadoGravado | null = null;
    let meta = await lerMetaEstado(chave);
    if (!meta) { e = await lerEstado(chave); meta = e?.meta ?? null; }
    const serve = this.metaServe(meta, r);
    if (!serve) return null;
    let modelos: Modelos | null = null, rivais: Map<string, string[]> | null = null;
    if (serve === 'outra') {
      prog('reconstrucao', 0.1, 'Versão nova: a adaptar o estado gravado');
      await this.novoMundo(r.semente, (x, f, t) => prog(x, 0.1 * f, t), r.edicoes, r.sorteio);
      this.comecar(r.clube, r.perfil, r.inicio ?? null);
      modelos = recolherModelos(this.raizEstado());
      rivais = new Map(this.w!.clubes.map((c) => [c.id, [...c.rivais]]));
      this.w = null; this.sim = null;
    } else {
      // 30/12/2026: nem os pacotes em bruto nem a carreira que estava aberta ficam na memória enquanto se abre esta.
      this.aliviarDados();
      this.w = null; this.sim = null;
    }
    e ??= await lerEstado(chave);
    if (!e || this.metaServe(e.meta, r) !== serve) return null;
    return { e, modelos, rivais };
  }

  /** Campos da sessão que entram no estado gravado. */
  private raizEstado(): Record<string, unknown> {
    const raiz: Record<string, unknown> = {};
    for (const k of Object.keys(this)) if (!FORA_DO_ESTADO.has(k)) raiz[k] = (this as unknown as Record<string, unknown>)[k];
    return raiz;
  }

  /** O estado aberto é de outra compilação (se a simulação der erro, refaz-se a carreira com o motor actual). */
  estadoOutraCompilacao = false;

  /** Abre um estado gravado: classes, campos da sessão, estado dos módulos e as funções religadas. */
  private restaurar(e: EstadoGravado, r: RegistoJogo, modelos: Modelos | null = null, rivais: Map<string, string[]> | null = null) {
    restaurarClasses(e, modelos);
    const { __runtime: rt, dadosLeves: _l, estadoOutraCompilacao: _o, ...campos } = e.raiz as Record<string, unknown> & { __runtime: { fisico: [string, never][]; fotos: [string, string][]; originais: [string, Record<string, string | number>][] } };
    if (modelos) {
      // Campos novos da sessão: o valor de uma carreira acabada de começar (ou refaz-se, se não for um valor simples).
      const falta = completarObjecto(campos, modelos.get(MODELO_RAIZ), 'Sessao');
      if (falta) throw new Error(`campo novo sem valor por omissão: ${falta}`);
    }
    Object.assign(this, campos);
    limparRuntime();
    for (const [k, v] of rt.fisico) fisicoEditado.set(k, v);
    for (const [k, v] of rt.fotos) fotosGaleria.set(k, v);
    for (const [k, v] of rt.originais) originais.set(k, v);
    const w = this.w!;
    religarModulos(w, this.dados!);
    // Prompt 30: gravações anteriores ganham as fichas do staff (as edições à mão ficam).
    garantirFichas(w, this.hoje, new Set([...Object.keys(r.edicoes?.treinador ?? {}), ...Object.keys(r.edicoes?.staff ?? {}), ...(r.comandos ?? []).flatMap((x) => (x.dados.tipo === 'editarEntidade' && x.dados.alvo !== 'clube' ? [x.dados.id] : []))]));
    libertarStaffFm();
    w.jogadores?.separarRepetidos();
    // Prompt 32: gravações sem a carga física ganham o estado de partida.
    if (w.jogadores) { if (migrarCarga(w.jogadores, this.hoje)) w.economia?.actualizarCondicao(this.hoje); w.jogadores.clubeAmigaveis = this.clube; }
    // Prompt 23: gravações antigas (sem a ficha do estádio e os blocos) migram aqui.
    if (w.economia) { w.economia.clubes.migrarRubricas(); reconciliar23(w.economia); migrar35(w.economia, this.hoje); migrar37(w.economia, this.hoje); }
    // Prompt 24: gravações antigas não têm as classes juvenis; os jogadores existentes ficam com os defaults (formação =
    // nacionalidade, PA equivalente ao potencial) — nada se apaga.
    if (w.academia && !w.academia.juventude) w.academia.juventude = new Juventude(w, w.academia);
    w.academia?.juventude.garantir();
    // Prompt 36: gravações anteriores ganham, uma vez, os jovens por descobrir das três idades actuais (sem tirar ninguém a clubes).
    w.academia?.juventude.garantirLivres(this.hoje);
    // 26/12/2026: selo «Jovem da Academia» (gravações antigas: pelos registos da academia e do mercado).
    migrarNossaAcademia(w, this.clube);
    // 19/12/2026: filosofia de jogo dos clubes (gravações antigas: o estilo do treinador principal actual).
    w.economia?.ia?.garantirEstilos();
    // 25/12/2026: o chefe de desenvolvimento juvenil passa a ter filosofia de jogo.
    w.economia?.staff?.garantirEstilos();
    // 25/12/2026: entrosamento das equipas (gravações antigas: medido pelo tempo do treinador no clube).
    if (!w.coesao && w.jogadores) iniciarCoesao(w, this.hoje);
    // 25/12/2026: política do Athletic (gravações antigas: marca os jogadores bascos).
    garantirMarcas(w);
    // 01/01/2027: os rivais passam a ser os do mundo actual (gravações de outra versão tinham os que o gerador inventava).
    if (rivais) for (const c of w.clubes) { const r = rivais.get(c.id); if (r) c.rivais = r.filter((x) => w.idxOu(x) >= 0); }
    // 29/12/2026: estatísticas por clube e competição (gravações antigas com a época a meio).
    // 31/12/2026: jogos e títulos de cada treinador (gravações antigas: refeitos dos jogos guardados).
    if (this.sim) migrarRegistoTreinadores(w, this.sim.historico, this.sim.temporadas.values());
    { const t = this.sim?.temporada; if (t) migrarPassagens(w, t.jogos, (c) => t.catComp(c), t.base); }
    this.ligarJogo2d();
    if (w.economia?.carteira) ligarCarteira(w.economia);
    w.mercado?.religar();
    // 26/12/2026: gravações de versões anteriores — os titulares e reservas imediatos dos principais clubes ficam sem
    // cláusula. No clube do utilizador só saem as que vinham do início do jogo (as que ele negociou ficam).
    if (modelos && w.mercado) for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) w.mercado.retirarClausulasNucleo(c, false, c === this.clube ? diaInicioMundo() : Infinity);
    // Gravações da 1.3.12 (Prompt 25 revertido): o objecto dos valores guardados deixa de existir.
    if (w.mercado && 'valores' in w.mercado) delete (w.mercado as unknown as Record<string, unknown>).valores;
    // 26/12/2026: os seleccionadores reais com o nível antigo (inflacionado) passam à escala dos treinadores de clube.
    w.selecoes?.nivelSeleccionadoresReais();
    w.economia?.mercadoT?.nivelReais(w.mercado?.hoje ?? this.hoje);
    // 27/12/2026: os objectivos passam a ser só de curto prazo e o Planeamento de Mercado muda de formato.
    if (w.gabinete) {
      const g = w.gabinete;
      for (const o of g.objectivos.values()) if (o.areas) o.areas = soCurtoPrazo(o.areas);
      if (g.reuniaoObj?.areas) g.reuniaoObj.areas.lista = soCurtoPrazo(g.reuniaoObj.areas.lista);
      if (g.planeamento) g.planeamento = migrarPlaneamento(w, this.clube, g.planeamento, g.objectivos.get(g.planeamento.ano), this.hoje);
    }
    this.registo = { ...r, versaoMotor: VERSAO_MOTOR, semanas: e.meta.semanas, dias: 0, comandos: (r.comandos ?? []).slice(0, e.meta.nComandos), jogos2d: { ...(r.jogos2d ?? {}) } };
    this.sim!.prepararSemana();
  }

  /** O que pede a atenção do utilizador agora (simulação dia a dia: o que for novo depois de um dia pára a simulação).
   *  Chave estável → aviso; ofertas, recompras e avisos do mercado, respostas nas negociações, mensagens do treinador e
   *  do recrutamento, a reunião de pré-temporada, eventos do clube (director financeiro, dívidas, direcção) e
   *  aprovações pedidas pelo director. */
  marcasAtencao(): Map<string, AvisoDia> {
    const w = this.w!, c = this.clube, out = new Map<string, AvisoDia>();
    if (!w || c < 0) return out;
    for (const m of w.gabinete?.mensagens ?? []) out.set(`g${m.id}`, { tipo: 'gabinete', texto: `${m.autor === 'recrutamento' ? 'Chefe de recrutamento' : m.autor === 'treinador' ? 'Treinador' : m.autor === 'juvenil' ? 'Formação' : m.autor === 'financeiro' ? 'Director financeiro' : 'Reunião'}: ${m.titulo}`, ecra: 'reunioes', dia: m.dia });
    const u = w.mercado?.util;
    if (u) {
      for (const e of u.eventos(this.hoje, 400)) out.set(e.tipo === 'aviso' ? `a${e.dia}|${e.texto}` : `${e.tipo}${e.ref}`, { tipo: 'mercado', texto: e.texto, ecra: 'mercado', dia: e.dia });
      for (const n of u.negs) { const h = n.historico.at(-1); if (h) out.set(`n${n.id}|${n.historico.length}`, { tipo: 'negociacao', texto: `${w.jogadores!.nomes[n.jogador]}: ${h.texto}`, ecra: 'negociacao', alvo: String(n.id), dia: h.dia }); }
    }
    // Prompt 35: a simulação pára no dia em que a janela abre (o aviso fica uns dias nas notificações).
    { const m = w.mercado; for (let d = this.hoje; m && d > this.hoje - AVISO_JANELA_DIAS; d--) if (m.janelaAberta(c, d) && !m.janelaAberta(c, d - 1)) { out.set(`jan${d}`, { tipo: 'mercado', texto: `Mercado aberto: até ${new Date(m.fimJanela(c, d) * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' })} já podes comprar, vender e emprestar`, ecra: 'mercado', dia: d }); break; } }
    const pre = w.pretemporada?.t ? w.pretemporada.plano(w.pretemporada.t.ano) : undefined;
    if (pre?.estado === 'proposta') out.set(`p${w.pretemporada!.t!.ano}`, { tipo: 'pretemporada', texto: 'O treinador propõe os amigáveis da pré-temporada', ecra: 'reunioes' });
    // Lesões e contratos a acabar (16/12/2026): jogadores do plantel e staff.
    const st = w.jogadores;
    if (st) for (const j of w.plantel[c] ?? []) {
      if (st.clube[j] !== c) continue;
      if (st.indisponivelAte[j] > this.hoje && st.lesaoTipo[j] > 0) out.set(`l${j}|${st.indisponivelAte[j] - st.lesaoDias[j]}`, { tipo: 'lesao', texto: `${st.nomes[j]} lesionado: fora até ${new Date(st.indisponivelAte[j] * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}`, ecra: 'jogador', alvo: st.ids[j], dia: st.indisponivelAte[j] - st.lesaoDias[j] });
      const fim = st.fimContrato[j];
      if (fim > 0 && fim - this.hoje <= NOTIF_CONTRATO_DIAS && fim > this.hoje && !u?.activa(j)) out.set(`c${j}|${fim}`, { tipo: 'contrato', texto: `${st.nomes[j]}: o contrato acaba a ${new Date(fim * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })} — pede a renovação`, ecra: 'jogador', alvo: st.ids[j], dia: fim - NOTIF_CONTRATO_DIAS });
    }
    for (const m of w.economia?.staff.porClube[c] ?? []) if (m.contratoFim - this.hoje <= NOTIF_CONTRATO_DIAS && m.contratoFim > this.hoje && w.economia!.staff.renovacoes.get(m.id)?.estado !== 'aberta')
      out.set(`cs${m.id}|${m.contratoFim}`, { tipo: 'contrato', texto: `${m.nome} (staff): o contrato acaba a ${new Date(m.contratoFim * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })} — pede a renovação`, ecra: 'membroStaff', alvo: m.id, dia: m.contratoFim - NOTIF_CONTRATO_DIAS });
    const e = w.economia;
    if (e) {
      for (const ev of e.eventos) if (ev.clube === c) out.set(`e${ev.dia}|${ev.tipo}|${ev.texto}`, { tipo: 'financas', texto: ev.texto, ecra: /^Lista (da liga|europeia)/.test(ev.texto) ? 'plantel' : 'financas', dia: ev.dia });
      for (const a of e.gestaoDividas.aprovacoes) if (a.clube === c) out.set(`ap${a.id}`, { tipo: 'financas', texto: `Director financeiro pede aprovação: ${a.motivo}`, ecra: 'financas' });
    }
    return out;
  }

  /** Centro de notificações: tudo o que pede atenção, mais recente primeiro, com o estado de leitura. `ler`: chaves a
   *  marcar como lidas ('todas' = todas). As lidas que já não existem saem da gravação. */
  notificacoes(ler?: string[] | 'todas'): Notificacao[] {
    const m = this.marcasAtencao();
    if (ler === 'todas') for (const k of m.keys()) this.notifLidas.add(k);
    else for (const k of ler ?? []) this.notifLidas.add(k);
    for (const k of [...this.notifLidas]) if (!m.has(k)) this.notifLidas.delete(k);
    if (this.registo) this.registo.notifLidas = [...this.notifLidas];
    return [...m].map(([chave, a]) => ({ ...a, chave, lida: this.notifLidas.has(chave) })).sort((x, y) => (y.dia ?? this.hoje) - (x.dia ?? this.hoje));
  }

  /** Jogo do utilizador marcado para hoje e ainda por jogar (a simulação dia a dia pede autorização antes). */
  jogoHoje(): Resumo['jogoHoje'] {
    const t = this.temporada(), c = this.clube;
    if (!t || !this.sim) return null;
    this.sim.prepararSemana();
    const d = this.sim.diaSemana;
    for (const j of t.pendentes) if (!j.r && (j.casa === c || j.fora === c) && Math.min(6, Math.max(0, j.dia)) === d) {
      // Cutscene europeia (18/12/2026): os dados vão já no dia do jogo, para abrir ao chegar ao dia e não só ao jogar.
      const chave = `${t.ano}|${j.comp}|${j.ronda}|${j.casa}|${j.fora}|${j.ida ? 2 : 1}`, cutscene = this.infoCutscene(chave);
      const info = cutscene ? this.infoJogo2D(chave, j.casa, j.fora, this.hoje) : null;
      const p = parseChave(chave)!, w = this.w!, sede = sedeDoJogo(w, j.comp, t.ano, this.hoje), k = w.clubes[j.casa];
      const entrada = { comp: j.comp, fase: this.nomeDaFase(p), local: sede ? `${sede.nome} · ${sede.cidade}` : j.neutro ? '' : [k.estadio, k.cidade].filter(Boolean).join(' · ') };
      return { ...this.jogoResumo(t, j), entrada, ...(cutscene && info?.dadosCutscene ? { cena: { chave, info, cutscene } } : {}) };
    }
    return null;
  }

  /** Fase ou jornada de um jogo, para a entrada em campo ('' numa taça a um só jogo). */
  private nomeDaFase(p: NonNullable<ReturnType<typeof parseChave>>): string {
    if (ENTRADA.europeias.includes(p.comp.split('_')[0])) return p.comp === 'UESC' ? 'Final' : faseContinental(p.comp, p.ronda, p.segundaMao);
    return this.temporada()?.ligas.has(p.comp) ? `${p.ronda}.ª jornada` : p.segundaMao ? '2.ª mão' : '';
  }

  private notarMarcador(epoca: string) {
    if (!this.carreira || !this.w) return;
    const st = this.w.jogadores!, c = this.clube;
    for (const j of this.w.plantel[c] ?? []) {
      if (st.clube[j] !== c) continue;
      const m = this.carreira.melhorMarcador;
      if (st.eGolos[j] > (m?.golos ?? 0)) this.carreira.melhorMarcador = { nome: st.nomes[j], golos: st.eGolos[j], jogos: st.eJogos[j], epoca };
    }
  }

  /** Reconstrói um jogo gravado (mesmo mundo, mesmas semanas e comandos). */
  /** Comandos saltados na última reconstrução de uma gravação de outra versão do motor. */
  comandosSaltados = 0;

  /** `semEstado`: refaz a carreira desde o início (sem o estado gravado). */
  async carregar(r: RegistoJogo, prog: Progresso = () => {}, op: { semEstado?: boolean } = {}) {
    this.dados ??= await carregarDados(this.fonte);
    const aviso = avisoOrigem(r, this.dados);
    if (aviso) throw new Error(aviso);
    // Estado gravado (18/12/2026): abre-se o da última semana e só se refazem os dias seguintes.
    let k0 = 0, est: EstadoGravado | null = null;
    this.estadoOutraCompilacao = false;
    if (!op.semEstado) {
      try { r = await this.registoAdiantado(r); } catch { /* sem o estado: abre-se do registo */ }
      let x: Awaited<ReturnType<Sessao['estadoPara']>> = null;
      try { x = await this.estadoPara(r, prog); } catch { x = null; }
      if (x) {
        prog('reconstrucao', 0.2, 'A abrir o estado gravado');
        try { this.restaurar(x.e, r, x.modelos, x.rivais); est = x.e; k0 = est.meta.semanas; this.estadoOutraCompilacao = !!x.modelos; this.aliviarDados(); }
        catch (e) { console.warn('Estado gravado não abriu:', (e as Error).message); est = null; }
      }
    }
    if (!est) {
      await this.novoMundo(r.semente, (e, f, t) => prog(e, f * 0.3, t), r.edicoes, r.sorteio);
      this.comecar(r.clube, r.perfil, r.inicio ?? null);
      this.registo!.jogos2d = { ...(r.jogos2d ?? {}) };
    }
    this.semanasRestauradas = k0;
    const n = r.semanas;
    const cmds = r.comandos ?? [];
    // Outra versão do motor (avisoVersao): um comando que já não seja válido no mundo reconstruído é saltado e contado;
    // na mesma versão, um comando inválido é um erro (a reconstrução tem de ser exacta).
    const outraVersao = r.versaoMotor !== VERSAO_MOTOR;
    const validos: typeof cmds = this.registo!.comandos = est ? this.registo!.comandos : [];
    this.comandosSaltados = 0;
    let q = validos.length;
    const aplicarAte = (semana: number, dia: number) => {
      while (q < cmds.length && (cmds[q].semana < semana || (cmds[q].semana === semana && (cmds[q].dia ?? 0) <= dia))) {
        const c = cmds[q++];
        if (!outraVersao) { this.aplicar(c.dados); validos.push(c); continue; }
        try { this.aplicar(c.dados); validos.push(c); } catch { this.comandosSaltados++; }
      }
    };
    this.reconstruindoAte = n;
    try {
      for (let k = k0; k < n; k++) {
        // A 1.ª semana de uma carreira começada a meio da semana só tem os dias desde o início.
        for (let d = this.sim!.diaSemana; d < 7; d++) { aplicarAte(k, d); this.avancarDia(); }
        if (k % 4 === 0 || k === n - 1) prog('reconstrucao', 0.3 + (0.7 * (k + 1 - k0)) / Math.max(1, n - k0), `A reconstruir a carreira: semana ${k + 1} de ${n}`);
      }
    } finally { this.reconstruindoAte = -1; }
    // Semana a meio (simulação dia a dia).
    const nd = Math.max(0, Math.min(6, r.dias ?? 0));
    for (let d = this.sim!.diaSemana; d < nd; d++) { aplicarAte(n, d); this.avancarDia(); }
    aplicarAte(n, nd);
    this.registo = { ...r, versaoMotor: VERSAO_MOTOR, semanas: n, dias: nd, comandos: validos, jogos2d: this.registo!.jogos2d };
    // Prompt 34: gravações anteriores ao pacote 2 de rostos ficam marcadas agora (só quem entrar depois recebe rostos novos).
    this.registo.rostos2 = this.w!.rostos2 = r.rostos2 ?? marcarRostos2(this.w!, this.hoje, false);
    this.imprensaLida = r.imprensaLida ?? 0;
    this.notifLidas = new Set(r.notifLidas ?? []);
    this.gabineteLido = r.gabineteLido ?? 0;
    this.romanoLido = r.romanoLido ?? 0; // o que já tinha sido visto antes de gravar
    prog('pronto', 1, 'Pronto');
  }

  /** Temporada (calendário) do clube do utilizador. */
  private temporada(): Temporada | null {
    const w = this.w!, sim = this.sim!;
    const l = w.liga[this.clube];
    const grupo = l >= 0 ? w.ligas[l].regras.epoca.calendario : 'ago_mai';
    return sim.temporadas.get(grupo) ?? null;
  }

  private jogoResumo(t: Temporada, j: JogoR, c = this.clube): JogoResumo {
    const w = this.w!, emCasa = j.casa === c;
    const dia = j.diaAbs ?? t.base + j.semana * 7 + j.dia;
    const r = j.r;
    const gc = r ? (emCasa ? r.gc : r.gf) : null, gf = r ? (emCasa ? r.gf : r.gc) : null;
    const nomeComp = t.comps.find((x) => x.id === j.comp)?.nome ?? j.comp;
    const adv = emCasa ? j.fora : j.casa;
    return { dia, data: dataPt(dia), comp: nomeComp, casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, emCasa, gc, gf,
      coresCasa: w.clubes[j.casa].cores, coresFora: w.clubes[j.fora].cores, adversario: w.clubes[adv].nome, coresAdv: w.clubes[adv].cores, publico: publicoVista(w, t, j, this.clube),
      resultado: r ? (gc! > gf! ? 'V' : gc! < gf! ? 'D' : r.pen ? ((emCasa ? r.pen[0] > r.pen[1] : r.pen[1] > r.pen[0]) ? 'V' : 'D') : 'E') : null };
  }

  /** Resumo para a barra de topo e o ecrã de Início. */
  resumo(): Resumo {
    const w = this.w!, sim = this.sim!, c = this.clube;
    const t = this.temporada();
    const l = w.liga[c];
    const ligaId = l >= 0 ? w.ligas[l].regras.id : '';
    const comp = t?.ligas.get(ligaId);
    const tab = comp ? comp.classificacaoActual() : [];
    const pos = tab.findIndex((x) => x.clube === c);
    const meus: JogoR[] = [];
    let proximo: JogoR | null = null;
    if (t) {
      for (const j of t.jogos) if (j.casa === c || j.fora === c) meus.push(j);
      for (let s = t.semana; s < t.semana + 12 && !proximo; s++) {
        for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) if ((j.casa === c || j.fora === c) && !j.r && (!proximo || j.semana * 7 + j.dia < proximo.semana * 7 + proximo.dia)) proximo = j;
      }
    }
    const zonas = l >= 0 ? zonasLiga(w, l) : [];
    const forma = (k: number) => (t ? t.jogos.filter((j) => j.r && (j.casa === k || j.fora === k)).slice(-5).map((j) => this.jogoResumo(t, j, k).resultado ?? '') : []);
    const prox = t && proximo ? this.jogoResumo(t, proximo) : null;
    const st = w.jogadores!, dia = this.hoje;
    const plantel = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
    const pelo = (j: number) => w.passagens?.noClube(j, c);
    const top = (f: (j: number) => number) => [...plantel].sort((a, b) => f(b) - f(a) || st.ovrNat(b) - st.ovrNat(a)).slice(0, 5)
      .map((j) => ({ jogador: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], v: f(j) }));
    const e = w.economia, s = e?.clubes;
    const saude = e ? e.calcularSaude(c) : 0;
    const receita = e ? e.estimarReceita(c) : 0;
    const massa = e ? e.massaSalarialReal(c) : 0;
    const fimEpoca = t ? t.base + 52 * 7 : dia + 365;
    const tarefas: Resumo['tarefas'] = [];
    for (const j of plantel) {
      if (st.fimContrato[j] > 0 && st.fimContrato[j] <= fimEpoca) tarefas.push({ tipo: 'contrato', texto: `${st.nomes[j]}: contrato acaba no fim da época`, detalhe: 'Renovações chegam no Escritório (A4)', jogador: st.ids[j] });
    }
    for (const j of plantel) if (st.indisponivelAte[j] > dia) tarefas.push({ tipo: 'lesao', texto: `${st.nomes[j]} lesionado`, detalhe: textoRegresso(previsaoRegresso(w, j, dia)), jogador: st.ids[j] });
    const m = w.motor;
    const pre = w.pretemporada?.t ? w.pretemporada.plano(w.pretemporada.t.ano) : undefined;
    if (pre?.estado === 'proposta') tarefas.unshift({ tipo: 'pretemporada', texto: 'Reunião de pré-temporada com o treinador', detalhe: `${pre.amigaveis.length} amigáveis propostos` });
    else if (pre?.relatorio && dia - (pre.amigaveis.at(-1)?.dia ?? 0) < 14) tarefas.unshift({ tipo: 'pretemporada', texto: 'Balanço da pré-temporada', detalhe: 'avaliação do treinador' });
    const novas = (w.gabinete?.mensagens ?? []).filter((x) => x.id > this.gabineteLido);
    if (novas.length) tarefas.unshift({ tipo: 'gabinete', texto: novas.length === 1 ? novas[0].titulo : `${novas.length} mensagens do treinador e do recrutamento`, detalhe: 'Reuniões' });
    if (m?.sugestao) tarefas.unshift({ tipo: 'sugestao', texto: 'Sugestão enviada ao treinador', detalhe: 'decide no próximo jogo' });
    else if (m?.ultimaDecisao) tarefas.unshift({ tipo: 'treinador', texto: `O treinador ${({ aceita: 'aceitou', parcial: 'aceitou em parte', ignora: 'ignorou' } as const)[m.ultimaDecisao.decisao]} a tua última sugestão`, detalhe: `${m.ultimaDecisao.aplicadas} de ${m.ultimaDecisao.pedidas} alterações` });
    return {
      data: dataPt(dia), dia, epoca: t ? rotuloEpoca({ grupo: t.grupo, epoca: t.ano }) : '',
      clube: { id: w.clubes[c].id, nome: w.clubes[c].nome, pais: w.clubes[c].pais, cores: w.clubes[c].cores, liga: ligaId, ligaNome: l >= 0 ? w.ligas[l].regras.nome : '', caixa: w.economia ? Math.round(w.economia.clubes.caixaReal(c)) : null, reputacao: Math.round(w.reputacao[c]) },
      posicao: pos >= 0 ? pos + 1 : null,
      tabela: tab.map((x, i) => ({ pos: i + 1, clube: w.clubes[x.clube].nome, cores: w.clubes[x.clube].cores, meu: x.clube === c, j: x.pj, v: x.v, e: x.e, d: x.d, dg: x.gm - x.gs, pts: x.pts, zona: zonas[i] ?? '' })),
      proximo: prox && proximo ? { ...prox, dias: prox.dia - dia, formaMeu: forma(c), formaAdv: forma(proximo.casa === c ? proximo.fora : proximo.casa) } : null,
      objectivo: e?.objectivos[c] ?? '',
      financas: e && s ? { estado: saude === 2 ? 'Crise' : saude === 1 ? 'Apertada' : 'Saudável', caixa: Math.round(s.caixaReal(c)), transferencias: Math.round(s.orcTransferencias[c]), massa: Math.round(massa), orcSalarios: Math.round(s.orcSalarios[c]), divida: Math.round(s.divida(c)), receita: Math.round(receita), fairPlay: receita > 0 ? Math.round((massa / receita / e.limiteFairPlay(c)) * 100) : null } : null,
      destaques: { jogos: top((j) => pelo(j)?.jogos ?? 0), golos: top((j) => pelo(j)?.golos ?? 0), assist: top((j) => pelo(j)?.assist ?? 0) },
      tarefas,
      diaSemana: sim.diaSemana,
      jogoHoje: this.jogoHoje(),
      ultimos: t ? meus.filter((j) => j.r).slice(-5).reverse().map((j) => this.jogoResumo(t, j)) : [],
      semanas: this.registo?.semanas ?? 0,
      notificacoes: [...this.marcasAtencao().keys()].filter((k) => !this.notifLidas.has(k)).length,
      imprensaNovos: (w.imprensa?.itens ?? []).filter((x) => x.id > this.imprensaLida).length + (w.romano?.itens ?? []).filter((x) => x.id > this.romanoLido && (!x.errado || x.caiu)).length,
      cerimonia: w.historico?.premiosJogo.find((p) => p.dia === this.hoje)?.ano ?? null,
      hereWeGo: (() => { const h = (w.romano?.itens ?? []).filter((x) => x.id > this.romanoLido && x.fase === 'here_we_go'); return { n: h.length, texto: h.length ? h[h.length - 1].texto : '' }; })(),
      jogo2d: this.ultimoJogo2D ? { chave: this.ultimoJogo2D.chave, texto: `${w.clubes[this.ultimoJogo2D.casa].nome} ${this.ultimoJogo2D.resumo.golos[0]}–${this.ultimoJogo2D.resumo.golos[1]} ${w.clubes[this.ultimoJogo2D.fora].nome}`, cutscene: this.infoCutscene(this.ultimoJogo2D.chave) } : null,
    };
  }

  /** "champions"/"europa" + se é o primeiro jogo desta fase (Bloco 5: regra "só a primeira de cada fase"), a partir
   *  dos jogos 2D já guardados no registo — nenhum estado novo: `jogos2d` já tem todos os jogos do utilizador
   *  (qualquer competição), guardados pela ordem em que aconteceram. */
  private infoCutscene(chave: string): { idComp: IdCompeticao; primeiraFase: boolean } | null {
    const p = parseChave(chave);
    const idComp = p ? idCutsceneDaCompeticao(p.comp) : null;
    if (!idComp) return null;
    return { idComp, primeiraFase: primeiraDaFase(chave, Object.keys(this.registo?.jogos2d ?? {})) };
  }

  /** Rostos dos jogadores dos dois clubes (os mesmos das listas e da ficha: fotos editadas e pack FM27 incluídos). */
  private rostosJogo(casa: number, fora: number, dia: number): Record<string, string> {
    const w = this.w!, st = w.jogadores!, out: Record<string, string> = {};
    for (const c of [casa, fora]) {
      const cores = w.clubes[c].cores;
      for (const j of w.plantel[c] ?? []) {
        if (st.clube[j] !== c) continue;
        out[`j${j}`] = generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: st.paises[st.pais[j]] ?? '', idade: Math.floor(st.idade(j, dia)), posicao: POSICOES[st.posNat[j]], clubeId: w.clubes[c].id },
          { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, ...rostoDeJogador(w, j) });
      }
    }
    return out;
  }

  /** O que o centro de jogo mostra antes do apito inicial. */
  private infoJogo2D(chave: string, casa: number, fora: number, dia: number): InfoJogo2D {
    const w = this.w!;
    const cor = (c: number) => w.clubes[c].cores as [string, string];
    const p = parseChave(chave);
    const idComp = p ? idCutsceneDaCompeticao(p.comp) : null;
    const sede = p ? sedeDoJogo(w, p.comp, this.sim?.temporadas.get('ago_mai')?.ano ?? w.epoca, dia) : null;
    const dadosCutscene: DadosCutscene | null = idComp && p ? {
      competicao: idComp,
      fase: faseContinental(p.comp, p.ronda, p.segundaMao),
      // Prompt 28: na final UEFA, o estádio e a cidade da sede (campo neutro).
      estadio: sede?.nome ?? w.clubes[casa].estadio, cidade: sede?.cidade ?? w.clubes[casa].cidade,
      data: `${dataPt(dia)} · ${CUTSCENE.hora_fixa}`,
      casa: { nome: w.clubes[casa].nome, sigla: w.clubes[casa].nome_curto, cor: cor(casa)[0] },
      fora: { nome: w.clubes[fora].nome, sigla: w.clubes[fora].nome_curto, cor: cor(fora)[0] },
    } : null;
    const sigla = (c: number) => siglaTv(w.clubes[c].nome, w.clubes[c].nome_curto);
    let primeiraMao: [number, number] | undefined;
    if (p?.segundaMao) for (const t of this.sim?.temporadas.values() ?? []) {
      const ida = t.jogos.find((j) => j.comp === p.comp && j.ronda === p.ronda && !j.ida && j.casa === fora && j.fora === casa && j.r);
      if (ida?.r) primeiraMao = [ida.r.gf, ida.r.gc];
    }
    let pub: Pub | null = null, neutro = !!sede;
    if (p) for (const t of this.sim?.temporadas.values() ?? []) {
      const igual = (j: JogoR) => j.comp === p.comp && j.ronda === p.ronda && !!j.ida === p.segundaMao && j.casa === casa && j.fora === fora, j = t.jogos.find(igual) ?? t.pendentes.find(igual);
      if (!j) continue;
      const q = publicoDoJogo(w, t, j);
      if (q) { pub = [q.total, q.lotacao]; neutro = q.neutro; }
      break;
    }
    const lotacao = pub ? pub[0] / Math.max(1, pub[1]) : 1;
    let competicao = p?.comp ?? '';
    for (const t of this.sim?.temporadas.values() ?? []) { const c = t.comps.find((x) => x.id === p?.comp); if (c) { competicao = c.nome; break; } }
    return {
      chave, nomes: [w.clubes[casa].nome, w.clubes[fora].nome], siglas: [sigla(casa), sigla(fora)], cores: [cor(casa), cor(fora)], data: dataPt(dia), competicao,
      comp: p?.comp ?? '', ...(primeiraMao ? { primeiraMao } : {}),
      dadosCutscene, escudoCasaId: w.clubes[casa].id, escudoForaId: w.clubes[fora].id, rostos: this.rostosJogo(casa, fora, dia), capitaes: [bracadeira(w, casa, dia).slice(0, 8).map((j) => `j${j}`), bracadeira(w, fora, dia).slice(0, 8).map((j) => `j${j}`)],
      lotacao, jogoImportante: idComp !== null, estadio: sede?.nome ?? (neutro ? 'Campo neutro' : w.clubes[casa].estadio), pub,
    };
  }

  /** O último jogo do utilizador no motor 2D (ou null), com o resultado final e os outros jogos do dia. */
  vistaJogo2D(): VistaJogo2D | null {
    const u = this.ultimoJogo2D, w = this.w;
    if (!u || !w) return null;
    const p = parseChave(u.chave);
    const pessoas: Record<string, PessoaFilme> = {};
    for (const q of u.config.equipas) for (const x of q.jogadores) pessoas[x.id] = { id: x.id, nome: x.nome, numero: x.numero, pos: x.pos };
    for (const b of u.config.bancos ?? []) for (const x of b) pessoas[x.id] = { id: x.id, nome: x.nome, numero: x.numero, pos: x.pos };
    let final: VistaJogo2D['final'] = { golos: u.resumo.golos, prol: false };
    const outros: OutroJogo2D[] = [];
    for (const t of this.sim?.temporadas.values() ?? []) for (const j of t.jogos) {
      if (!p || j.comp !== p.comp || !j.r || (j.diaAbs ?? t.base + j.semana * 7 + j.dia) !== u.dia) continue;
      if (j.casa === u.casa && j.fora === u.fora) {
        const nome = (k: number) => (k >= 0 ? w.jogadores!.nomes[k] : 'Autogolo');
        final = { golos: [j.r.gc, j.r.gf], prol: !!j.r.prol, pen: j.r.pen,
          golosProl: j.r.extra?.g.map(([l, k, m]) => [l, nome(k), m] as [0 | 1, string, number]),
          serie: j.r.extra?.p.map(([l, k, ok]) => [l, nome(k), ok === 1] as [0 | 1, string, boolean]) };
        continue;
      }
      // Minutos dos golos só para o ecrã (sorteio próprio: não mexe em nada).
      const rng = Rng.de(w.semente, 'minutos', u.chave, j.casa, j.fora), golos: [number, 0 | 1][] = [];
      const dur = j.r.prol ? 120 : 90;
      for (let k = 0; k < j.r.gc; k++) golos.push([rng.int(1, dur), 0]);
      for (let k = 0; k < j.r.gf; k++) golos.push([rng.int(1, dur), 1]);
      outros.push({ casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, gc: j.r.gc, gf: j.r.gf, golos: golos.sort((a, b) => a[0] - b[0]) });
    }
    const f = this.filme && this.filme.chave === u.chave && this.filme.cab ? { cab: this.filme.cab, pedacos: this.filme.pedacos } : null;
    return { ...this.infoJogo2D(u.chave, u.casa, u.fora, u.dia), config: u.config, resultado: u.resumo.golos, resumo: u.resumo, pessoas, final, outros: outros.slice(0, 12), staff: w.motor?.staffUltimoJogo?.chave === u.chave ? w.motor.staffUltimoJogo.frases : [], ronda: p ? this.resumoRonda(p.comp, p.ronda, p.segundaMao, u.casa, u.fora) : undefined, filme: f };
  }

  /** Jogos da mesma ronda (jornada da liga ou eliminatória/mão) da competição: os jogados com o resultado (agregado e
   *  penáltis na 2.ª mão) e os por jogar com a data. */
  private resumoRonda(comp: string, ronda: number, segunda: boolean, casa: number, fora: number): VistaJogo2D['ronda'] {
    const w = this.w!;
    for (const t of this.sim?.temporadas.values() ?? []) {
      const meu = t.jogos.find((j) => j.comp === comp && j.ronda === ronda && j.casa === casa && j.fora === fora && !!j.ida === segunda);
      if (!meu) continue;
      const igual = (j: JogoR) => j.comp === comp && j.ronda === ronda && !!j.ida === segunda;
      const vistos = new Set<JogoR>();
      const lista: JogoR[] = [];
      for (const j of t.jogos) if (igual(j)) { vistos.add(j); lista.push(j); }
      for (const c of t.comps) for (const j of c.jogosPrevistos?.(meu.semana) ?? []) if (!j.r && igual(j) && !vistos.has(j)) { vistos.add(j); lista.push(j); }
      const dia = (j: JogoR) => j.diaAbs ?? t.base + j.semana * 7 + j.dia;
      lista.sort((a, b) => dia(a) - dia(b) || w.reputacao[b.casa] - w.reputacao[a.casa]);
      const liga = t.ligas.has(comp);
      const titulo = liga ? `${ronda}.ª jornada` : segunda ? 'Eliminatória · 2.ª mão' : meu.decisivo ? 'Eliminatória · jogo único' : comp.endsWith('_ko') || comp.endsWith('_pe') || !t.comps.some((c) => c.id === comp && c.tipo === 'continental') ? 'Eliminatória · 1.ª mão' : `${ronda}.ª jornada`;
      const jogos = lista.slice(0, 40).map((j) => {
        let nota = '';
        if (j.r && j.ida?.r) nota = `agr. ${j.r.gc + j.ida.r.gf}–${j.r.gf + j.ida.r.gc}`;
        if (j.r?.pen) nota += `${nota ? ', ' : ''}pen. ${j.r.pen[0]}–${j.r.pen[1]}`;
        else if (j.r?.prol) nota += `${nota ? ', ' : ''}a.p.`;
        return { casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, r: j.r ? `${j.r.gc} – ${j.r.gf}` : null, pub: j.pub ?? null, quando: dataPt(dia(j)), nota, meu: j === meu };
      });
      return { titulo, jogos };
    }
    return undefined;
  }
}
