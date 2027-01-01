// Mensagens entre a interface e o Web Worker (Prompt 5, Bloco A). A interface só lê vistas e envia comandos.
import type { CamadaEdicoes } from '../editor/camada.ts';
import type { Etapa, PaisEscolha, RegistoJogo, Resumo, Comando, PedidoVista, Vista, AvisoDia, ParteFilme } from '../jogo/sessao.ts';

export type Pedido =
  | { id: number; tipo: 'preparar' }
  | { id: number; tipo: 'novoMundo'; semente: number; /** Sorteio da carreira (sem ele: o editor). */ sorteio?: number; edicoes?: CamadaEdicoes | null }
  | { id: number; tipo: 'comecar'; clube: string; perfil: RegistoJogo['perfil'] }
  | { id: number; tipo: 'carregar'; registo: RegistoJogo }
  | { id: number; tipo: 'avancar'; semanas: number }
  | { id: number; tipo: 'avancarDia' }
  | { id: number; tipo: 'saltarJogo' }
  | { id: number; tipo: 'resumo' }
  | { id: number; tipo: 'comando'; comando: Comando }
  | { id: number; tipo: 'vista'; pedido: PedidoVista };

export type Resposta =
  | { id: number; tipo: 'progresso'; etapa: Etapa; fraccao: number; texto: string }
  | { id: number; tipo: 'filme'; parte: ParteFilme }
  | { id: number; tipo: 'paises'; paises: PaisEscolha[] }
  | { id: number; tipo: 'estado'; resumo: Resumo; registo: RegistoJogo }
  /** Simulação dia a dia: o estado depois de um dia e o que apareceu de novo (pára a simulação). */
  | { id: number; tipo: 'dia'; resumo: Resumo; registo: RegistoJogo; avisos: AvisoDia[]; /** Semanas seguidas em que o estado não se conseguiu gravar. */ semEstado: number }
  | { id: number; tipo: 'vista'; vista: Vista }
  | { id: number; tipo: 'ok' }
  | { id: number; tipo: 'edicoes'; edicoes: CamadaEdicoes | null }
  | { id: number; tipo: 'erro'; msg: string }
  /** 19/12/2026: o motor não consegue continuar (o worker é recriado do lado da interface). */
  | { id: number; tipo: 'fatal'; msg: string };
