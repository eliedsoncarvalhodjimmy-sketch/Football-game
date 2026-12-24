// Reunião de objectivos (19/12/2026): contas puras, partilhadas pelo motor e pelo ecrã (o presidente mexe num objectivo
// desportivo e vê logo o que muda nas recomendações do financeiro, do comercial e do chefe de recrutamento).
import { OBJECTIVOS_EPOCA as K } from '../config/objectivos.ts';

export type ObjLiga = 'titulo' | 'top3' | 'cont1' | 'cont2' | 'cont3' | 'meio' | 'manutencao' | 'subida';
export type ObjTaca = 'titulo' | 'final' | 'meia' | 'quartos' | 'nada';
export type ObjCont = 'titulo' | 'final' | 'meia' | 'quartos' | 'oitavos' | 'eliminatorias' | 'fase_liga' | 'nada';
export type Realismo = 'conservador' | 'realista' | 'ambicioso' | 'irrealista';

/** Fases por nível (o índice é o nível: mais alto, mais longe). */
export const FASES_TACA: ObjTaca[] = ['nada', 'quartos', 'meia', 'final', 'titulo'];
export const FASES_CONT: ObjCont[] = ['nada', 'fase_liga', 'eliminatorias', 'oitavos', 'quartos', 'meia', 'final', 'titulo'];
export const NOME_TACA: Record<ObjTaca, string> = { titulo: 'Ganhar a taça', final: 'Chegar à final', meia: 'Chegar às meias-finais', quartos: 'Chegar aos quartos-de-final', nada: 'Sem objectivo' };
export const NOME_CONT: Record<ObjCont, string> = { titulo: 'Ganhar a prova', final: 'Chegar à final', meia: 'Chegar às meias-finais', quartos: 'Chegar aos quartos-de-final', oitavos: 'Chegar aos oitavos-de-final', eliminatorias: 'Passar às eliminatórias', fase_liga: 'Chegar à fase de liga', nada: 'Sem objectivo' };

export interface EscolhaObjectivos {
  liga: ObjLiga; taca: ObjTaca | null; continental: ObjCont | null;
  faturacao: number; salarios: number; transferencias: number; camisolas: number;
  /** Crescimento dos sócios/adeptos pagantes (%). */
  socios: number;
  infra: string;
  /** Objectivos por áreas (24/12/2026): prioridade de cada área (1–5, pela ordem de AREAS) e a opção escolhida de cada
   *  objectivo de área (índice, por id). Sem elas (gravações antigas), ficam as recomendações. */
  prioridades?: number[];
  extras?: Record<string, number>;
}

/** Números de partida da reunião (do clube, no dia). */
export interface BaseObjectivos {
  receita: number; orcSalarios: number; orcTransferencias: number; limiteSalarios: number;
  caixa: number; camisolas: number; adeptos: number;
  /** Necessidades do plantel e valor de mercado típico de um reforço para o onze. */
  necessidades: number; valorReforco: number;
  /** Lugar esperado na liga; alvo (lugar) de cada opção da liga. */
  esperada: number; alvos: Partial<Record<ObjLiga, number>>;
}

export interface Recomendacoes { faturacao: number; salarios: number; salariosMax: number; transferencias: number; transferenciasChefe: number; transferenciasMax: number; camisolas: number; socios: number; reserva: number }

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const r1k = (x: number) => Math.round(x / 1000) * 1000;

/** Lugares de ambição: quanto o alvo da liga está acima do lugar esperado (negativo: abaixo). */
export function lugaresAmbicao(b: BaseObjectivos, liga: ObjLiga): number {
  const alvo = b.alvos[liga] ?? b.esperada;
  return b.esperada - alvo;
}

export function realismo(delta: number): Realismo {
  return delta >= K.liga.irrealista ? 'irrealista' : delta >= K.liga.ambicioso ? 'ambicioso' : delta <= -K.liga.conservador ? 'conservador' : 'realista';
}

/** Realismo de uma fase (taça ou continental) face à esperada. */
export function realismoFase(nivel: number, esperado: number): Realismo {
  const d = nivel - esperado;
  return d >= 2 ? 'irrealista' : d === 1 ? 'ambicioso' : d <= -2 && nivel === 0 ? 'conservador' : 'realista';
}

/** As recomendações do financeiro, do comercial e do chefe de recrutamento para uma escolha desportiva. */
export function recomendar(b: BaseObjectivos, liga: ObjLiga, taca: ObjTaca | null, cont: ObjCont | null): Recomendacoes {
  // Abaixo do esperado, as contas fazem-se pelo lugar esperado (o resultado provável); acima, pelo alvo.
  const d = Math.max(0, lugaresAmbicao(b, liga)), dl = clamp(d, 0, 5), dp = clamp(d, 0, 5);
  const nc = cont ? FASES_CONT.indexOf(cont) : 0, nt = taca ? FASES_TACA.indexOf(taca) : 0;
  const faturacao = b.receita * (1 + K.receita.por_lugar * dl + (K.receita.cont[nc] ?? 0) + (K.receita.taca[nt] ?? 0));
  const salariosMax = Math.max(b.orcSalarios, b.limiteSalarios * faturacao / Math.max(1, b.receita));
  const salarios = Math.min(salariosMax, b.orcSalarios * (1 + K.salarios_por_lugar * dp));
  const reserva = (K.reserva_meses * b.receita) / 12;
  const transferenciasMax = Math.max(b.orcTransferencias, b.caixa - reserva);
  const transferenciasChefe = Math.max(b.orcTransferencias, b.necessidades * b.valorReforco * K.reforco_fraccao_valor * (1 + K.transf_por_lugar * dp));
  const camisolas = b.camisolas * (1 + K.camisolas.por_lugar * dp + K.camisolas.cont * nc);
  const socios = clamp(K.socios.base + K.socios.por_lugar * dp + K.socios.cont * nc, 0, K.socios.maximo);
  return { faturacao: r1k(faturacao), salarios: r1k(salarios), salariosMax: r1k(salariosMax), transferencias: r1k(Math.min(transferenciasChefe, transferenciasMax)), transferenciasChefe: r1k(transferenciasChefe), transferenciasMax: r1k(transferenciasMax), camisolas: Math.round(camisolas), socios: Math.round(socios * 10) / 10, reserva: r1k(reserva) };
}

export interface Parecer { quem: 'treinador' | 'recrutamento' | 'financeiro' | 'comercial'; aprova: boolean; texto: string }

const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;

/** O que cada um diz da proposta do presidente. `realLiga`/`realTaca`/`realCont`: realismo das escolhas desportivas. */
export function pareceres(b: BaseObjectivos, e: EscolhaObjectivos, real: { liga: Realismo; taca: Realismo | null; cont: Realismo | null }): Parecer[] {
  const r = recomendar(b, e.liga, e.taca, e.continental), T = K.tolerancia;
  const out: Parecer[] = [];
  const pior = [real.liga, real.taca, real.cont].includes('irrealista') ? 'irrealista' : [real.liga, real.taca, real.cont].includes('ambicioso') ? 'ambicioso' : real.liga === 'conservador' ? 'conservador' : 'realista';
  const curto = e.transferencias < T.transf_minimo * r.transferenciasChefe && lugaresAmbicao(b, e.liga) > 0;
  out.push({ quem: 'treinador', aprova: pior !== 'irrealista' && !curto,
    texto: pior === 'irrealista' ? 'Não concordo: com este plantel, estes objectivos não são realistas. Vou dar tudo, mas aviso já.'
      : curto ? 'Os objectivos são exigentes e o orçamento de transferências não chega para os reforços de que preciso.'
      : pior === 'ambicioso' ? 'São objectivos exigentes, mas aceito o desafio.'
      : pior === 'conservador' ? 'Concordo, mas este plantel pode dar mais do que isto.' : 'Concordo: são objectivos à medida do plantel.' });
  out.push({ quem: 'recrutamento', aprova: e.transferencias >= T.transf_minimo * r.transferenciasChefe,
    texto: e.transferencias >= r.transferenciasChefe ? `Com ${M(e.transferencias)} consigo os reforços de que o objectivo precisa.`
      : e.transferencias >= T.transf_minimo * r.transferenciasChefe ? `Com ${M(e.transferencias)} dá, mas à justa: vamos procurar oportunidades.`
      : `Para estes objectivos pedia ${M(r.transferenciasChefe)}; com ${M(e.transferencias)} temos de baixar o nível dos alvos.` });
  const finOk = e.salarios <= r.salarios * (1 + T.salarios) && e.transferencias <= r.transferenciasMax && e.faturacao <= r.faturacao * (1 + T.faturacao);
  out.push({ quem: 'financeiro', aprova: finOk,
    texto: e.salarios > r.salariosMax ? `O orçamento salarial passa o limite do fair play (${M(r.salariosMax)}).`
      : e.transferencias > r.transferenciasMax ? `Não temos caixa para ${M(e.transferencias)} em transferências: o máximo seguro é ${M(r.transferenciasMax)} (fica uma reserva de ${M(r.reserva)}).`
      : e.faturacao > r.faturacao * (1 + T.faturacao) ? `Facturar ${M(e.faturacao)} é optimista: com estes objectivos conto com ${M(r.faturacao)}.`
      : e.salarios > r.salarios * (1 + T.salarios) ? `A massa salarial fica acima do que recomendo (${M(r.salarios)}); aguenta-se, mas aperta a caixa.`
      : `Aprovo: facturação prevista ${M(r.faturacao)}, os orçamentos cabem na caixa.` });
  const comOk = e.camisolas <= r.camisolas * (1 + T.camisolas) && e.socios <= r.socios + T.socios;
  out.push({ quem: 'comercial', aprova: comOk,
    texto: comOk ? `Aprovo: conto vender ${r.camisolas.toLocaleString('pt-PT')} camisolas e crescer ${String(r.socios).replace('.', ',')}% nos sócios.`
      : `Os números comerciais estão acima do que os objectivos desportivos sustentam (recomendo ${r.camisolas.toLocaleString('pt-PT')} camisolas e +${String(r.socios).replace('.', ',')}% de sócios).` });
  return out;
}
