// Contratos completos (Prompt 4, Bloco A). O salário e o fim continuam em PlayerStore (salario, fimContrato);
// aqui ficam o resto do contrato, num array por jogador, e as cláusulas raras em tabelas à parte.
import type { Estatuto } from '../config/contratosJogador.ts';
import { ESTATUTOS } from '../config/contratosJogador.ts';

export interface Emprestimo {
  dono: number; ate: number; salarioReceptor: number; opcao: number; obrigacao: boolean; minutos: number;
  /** 17/12/2026, relatório do adjunto: estatísticas da época no início do empréstimo (jogos, minutos, golos, assistências,
   *  lesões; zeram na passagem de época) e OVR à chegada. */
  base?: number[]; ovr0?: number;
  /** Lesão grave já avaliada para devolução (o dia em que volta a estar disponível). */
  lesaoVista?: number;
  /** 19/12/2026: o empréstimo acabou e a obrigação de compra espera pela abertura da janela seguinte. */
  aguardaObrigacao?: boolean;
  /** 31/12/2026: o utilizador já foi avisado de que a opção de compra está a acabar. */
  avisoOpcao?: boolean;
  /** Prompt 35: o dono pode chamá-lo de volta em Janeiro. */
  chamar?: boolean;
  /** 01/01/2027: % de futura venda que o dono fica a ter se a compra se fizer (pontos). */
  vendaFutura?: number;
}

export class Contratos {
  cap = 0;
  estatuto = new Uint8Array(0);
  /** Bónus por jogo, golo, assistência e título (€). */
  bonusJogo = new Int32Array(0);
  bonusGolo = new Int32Array(0);
  bonusAssist = new Int32Array(0);
  bonusTitulo = new Int32Array(0);
  /** Cláusula de rescisão (€; 0 = sem) e dia em que foi acordada. */
  clausula = new Float64Array(0);
  clausulaDesde = new Int32Array(0);
  /** Dia em que chegou ao clube actual; clube onde se formou (−1 = desconhecido). */
  chegada = new Int32Array(0);
  /** Dia em que assinou o contrato actual por transferência, cláusula ou livre (0 = desconhecido; não conta o regresso de
   *  um empréstimo nem as renovações). Só se vende depois de CONTRATO.venda_minima_dias. */
  assinou = new Int32Array(0);
  formadoClube = new Int32Array(0);
  /** Jogadores da academia do clube do utilizador (selo «Jovem da Academia»: `academia/nossaAcademia.ts`). */
  nossaAcademia = new Set<number>();
  /** Primeiro contrato de jovem: aumento após N jogos na equipa principal (0 = sem cláusula). */
  aumentoJogos = new Uint16Array(0);
  /** Descontentamento (0–100) e livre desde (dia; 0 = não está livre). */
  descontentamento = new Uint8Array(0);
  livreDesde = new Int32Array(0);
  /** Pré-contrato: clube com quem acordou para a época seguinte (−1 = nenhum). */
  preContrato = new Int32Array(0);
  /** Listado para venda pelo clube (1) ou pediu para sair (2); venda forçada (3). */
  listado = new Uint8Array(0);
  /** Amortização (Prompt 6, fecho): preço da transferência ÷ anos do contrato, por ano, até ao fim do contrato. */
  amortAnual = new Float64Array(0);
  amortAte = new Int32Array(0);
  emprestimo = new Map<number, Emprestimo>();
  /** Salário acordado num pré-contrato (o que o jogador recebe quando chega). Os direitos futuros (venda futura,
   *  recompra) estão em Mercado.direitos. */
  salarioPreContrato = new Map<number, number>();
  /** Último salário de quem está livre (referência do que aceita; desce com os meses sem clube). */
  salarioAnterior = new Map<number, number>();

  garantir(n: number) {
    if (n <= this.cap) return;
    const novo = Math.max(n, Math.ceil(this.cap * 1.5) || 1024);
    for (const [k, v] of Object.entries(this)) {
      if (!ArrayBuffer.isView(v)) continue;
      const a = v as Int32Array;
      const C = a.constructor as new (n: number) => Int32Array;
      const b = new C(novo);
      b.set(a);
      if (k === 'formadoClube' || k === 'preContrato') b.fill(-1, this.cap);
      (this as unknown as Record<string, unknown>)[k] = b;
    }
    this.cap = novo;
  }

  nomeEstatuto(j: number): Estatuto {
    return ESTATUTOS[this.estatuto[j]];
  }

  bytes(): number {
    let s = 0;
    for (const v of Object.values(this)) if (ArrayBuffer.isView(v)) s += (v as Uint8Array).byteLength;
    return s + (this.emprestimo.size + this.salarioPreContrato.size + this.salarioAnterior.size) * 48;
  }
}
