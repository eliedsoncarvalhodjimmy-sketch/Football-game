// Prompt 35: vendas de bilhetes de época e quotas (funções puras sobre o bloco p22 de um clube). As mesmas contas servem o
// clube do utilizador e os da IA. A receita de um jogo e o público do jogo estão em publicoJogo.ts; as datas em bilhetes35Motor.ts.
import { BILHETES as B } from '../config/bilhetesEpoca.ts';
import { E22 } from '../config/economia22.ts';
import { F, EV } from './adeptos22.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Vendas face ao preço de referência: exp(−e·((p/ref)² − 1)/2). */
export function efeitoPreco(razao: number, e: number): number { return Math.exp((-e * (razao * razao - 1)) / 2); }

/** Público médio que quer ir ao estádio (sem o limite da lotação), ao preço de referência. */
export function procuraMedia(x: Float64Array, o: number): number {
  const novo = 1 + (E22.ocupacao.novo_estadio * x[o + F.NOVO_EST]) / E22.ocupacao.novo_estadio_anos;
  return x[o + F.DEM0] * (x[o + F.C] / Math.max(1e-6, x[o + F.C_REF])) * x[o + F.FDIV] * novo;
}

export interface TermoClube { id: 'ocupacao' | 'satisfacao' | 'classificacao' | 'divisao' | 'europa' | 'contratacoes' | 'fila'; v: number }
/** Factor do clube na procura (0,7 a 1,3), termo a termo: são estes os motivos que a mensagem de Julho pode citar. */
export function termosClube(x: Float64Array, o: number, cap: number, estrela: number): TermoClube[] {
  const K = B.factor;
  return [
    { id: 'ocupacao', v: x[o + F.OCUP0] > 0 && x[o + F.OCUP_ANT] > 0 ? K.ocupacao * (x[o + F.OCUP_ANT] / x[o + F.OCUP0] - 1) : 0 },
    { id: 'satisfacao', v: K.satisfacao * (x[o + F.SAT_ANT] - E22.satisfacao.inicial) },
    { id: 'classificacao', v: clamp(K.classificacao * x[o + F.CLASS], -K.classificacao_max, K.classificacao_max) },
    { id: 'divisao', v: x[o + F.MUDOU] > 0 ? K.subida : x[o + F.MUDOU] < 0 ? K.descida : 0 },
    { id: 'europa', v: K.europa * (x[o + F.EUROPA] - x[o + F.EUR_REF]) },
    { id: 'contratacoes', v: clamp(K.contratacoes * (estrela - x[o + F.EST]), 0, K.contratacoes_max) },
    { id: 'fila', v: K.fila * Math.min(1, x[o + F.FILA] / Math.max(1, 0.1 * cap)) },
  ];
}
export const factorClube = (t: TermoClube[]) => clamp(1 + t.reduce((a, q) => a + q.v, 0), B.factor.min, B.factor.max);

export function tectoLugares(x: Float64Array, o: number, cap: number): number {
  return x[o + F.TECTO] > 0 ? Math.min(cap, x[o + F.TECTO]) : B.tecto * cap;
}

export interface EntradaVenda {
  /** Lotação do estádio na época e a disponível no dia da venda (obras). */
  cap: number;
  preco: number; ref: number; elasticidade: number;
  quota: number; refQuota: number;
  estrela: number; crise: boolean; inflacao: number;
  /** Prestígio de saída da época: forma acima (>0) ou abaixo do esperado, para atenuar ou agravar a reacção ao preço. */
  boa?: number;
}
export interface Venda {
  vendas: number; renovacoes: number; novos: number; fila: number; procura: number; tecto: number; efeito: number; factor: number; termos: TermoClube[];
  receita: number; socios: number; receitaQuotas: number; perdidos: number; satisfacao: number; risco: 0 | 1 | 2; subida: number;
}

/** Reacção à subida de preço (pontos de satisfação) e risco mostrado antes de decidir. */
export function reaccao(subidaLugar: number, subidaQuota: number, boa: number): { sat: number; risco: 0 | 1 | 2; subida: number } {
  const K = B.satisfacao, um = (s: number) => {
    if (s > K.folga) return -Math.min(K.max, (K.min + (K.max - K.min) * Math.min(1, (s - K.folga) / K.escala)) * (boa > 0.05 ? K.boa_epoca : boa < -0.05 ? K.ma_epoca : 1));
    if (s < -0.02) return Math.min(K.descida_max, K.descida_min + (K.descida_max - K.descida_min) * Math.min(1, -s / K.descida_escala));
    return 0;
  };
  const a = um(subidaLugar), b = um(subidaQuota) * K.peso_quota;
  const sat = clamp(a + b, -K.max, K.descida_max);
  return { sat, risco: sat <= -K.protesto ? 2 : sat < 0 ? 1 : 0, subida: Math.max(subidaLugar, subidaQuota) };
}

/** Quanto se vende a um preço (sem mexer no estado). */
export function preverVenda(x: Float64Array, o: number, v: EntradaVenda): Venda {
  const R = B.renovacao, L = E22.limites, Sc = E22.socios, cap = Math.max(1, v.cap);
  const termos = termosClube(x, o, cap, v.estrela), factor = factorClube(termos);
  const M = Math.min(cap, procuraMedia(x, o)), procura = M * x[o + F.LAFRAC] * factor, tecto = tectoLugares(x, o, cap);
  const efeito = efeitoPreco(v.preco / Math.max(1e-6, v.ref), v.elasticidade);
  // Renovações (Prompt 22): a satisfação da época que acabou; nunca abaixo do que a procura e o preço deixam.
  const taxa = clamp(R.base + (R.satisfacao * (x[o + F.SAT_ANT] - 50)) / 50 + R.classificacao * Math.sign(x[o + F.CLASS]) * Math.min(1, Math.abs(x[o + F.CLASS]) * 4) - (x[o + F.MUDOU] < 0 ? R.descida : 0), R.min, R.max);
  const renova = Math.min(M, x[o + F.LA]) * taxa * Math.min(1, efeito);
  const vendas = Math.round(Math.min(tecto, Math.max(procura * efeito, renova)));
  const renovacoes = Math.min(vendas, Math.round(renova));
  const fila = Math.max(0, Math.round(procura * efeito - tecto));
  const naRef = Math.min(tecto, Math.max(procura, Math.min(M, x[o + F.LA]) * taxa));
  // Sócios (Prompt 22: renovação com atraso e limites anuais), com a quota a mexer no alvo e em quem renova.
  const local = x[o + F.N] + 0.3 * x[o + F.C], efQ = efeitoPreco(v.quota / Math.max(1e-6, v.refQuota), Sc.elasticidade_quota);
  const alvo = x[o + F.SOC_K] * local * efQ, soc0 = x[o + F.SOC];
  const rs = clamp(Sc.renovacao + (Sc.renovacao_satisf * (x[o + F.SAT_ANT] - 50)) / 50 - (v.crise ? Sc.crise : 0), 0.75, 0.99) * Math.min(1, Math.sqrt(efQ));
  let soc = soc0 * rs + (1 - Sc.renovacao) * alvo + Sc.adesao * Math.max(0, alvo - soc0 * rs - (1 - Sc.renovacao) * alvo);
  if (x[o + F.MUDOU] < 0) soc *= 1 - (Sc.choque_descida[0] + Sc.choque_descida[1]) / 2;
  // Quota abusiva: além do limite anual, sai de sócio a mesma parte que se afasta do estádio.
  const saem = Math.min(B.abuso.maximo, B.abuso.afastam * Math.max(0, v.quota / Math.max(1e-6, v.refQuota) - B.abuso.limite));
  soc = Math.round(clamp(soc, soc0 * (1 + (v.crise ? L.socios_crise : L.socios[0])), soc0 * (1 + L.socios[1])) * (1 - saem));
  const sub = (p: number, ant: number) => (ant > 0 ? p / (ant * (1 + v.inflacao)) - 1 : 0);
  const r = reaccao(sub(v.preco, x[o + F.P_LA]), sub(v.quota, x[o + F.QUOTA]), v.boa ?? x[o + F.CLASS]);
  return { vendas, renovacoes, novos: vendas - renovacoes, fila, procura, tecto, efeito, factor, termos, receita: vendas * v.preco, socios: soc, receitaQuotas: soc * v.quota, perdidos: Math.max(0, naRef - vendas), satisfacao: r.sat, risco: r.risco, subida: r.subida };
}

/** Fecha a venda da época `ano`: titulares, fila, sócios, preços em vigor, procura avulsa que fica e satisfação. Devolve os eventos. */
export function fecharVenda(x: Float64Array, o: number, v: EntradaVenda, ano: number): Venda & { eventos: number } {
  const r = preverVenda(x, o, v), D = B.desistentes, M = procuraMedia(x, o);
  x[o + F.LA_ANT] = x[o + F.LA]; x[o + F.P_LA_ANT] = x[o + F.P_LA]; x[o + F.SOC_ANT] = x[o + F.SOC]; x[o + F.QUOTA_ANT] = x[o + F.QUOTA];
  x[o + F.LA] = r.vendas; x[o + F.RENOV] = r.renovacoes; x[o + F.FILA] = r.fila;
  x[o + F.P_LA] = v.preco; x[o + F.QUOTA] = v.quota; x[o + F.REF_LA] = v.ref; x[o + F.VENDA_ANO] = ano; x[o + F.MENSAL] = 0;
  // Avulsos: o que sobra da procura média, mais parte de quem desistiu por causa do preço (vai a alguns jogos).
  const A = B.abuso, fora = Math.min(A.maximo, A.afastam * (Math.max(0, v.preco / Math.max(1e-6, v.ref) - A.limite) + Math.max(0, v.quota / Math.max(1e-6, v.refQuota) - A.limite)));
  // A procura a mais do que a lotação é a primeira a desaparecer.
  const cheio = fora > 0 ? Math.min(1, v.cap / Math.max(1, M)) : 1;
  const avulsa = (Math.max(0, M * cheio - r.vendas - r.perdidos) + D.avulsos * D.jogos * r.perdidos) * (1 - fora);
  const k = (x[o + F.C] / Math.max(1e-6, x[o + F.C_REF])) * x[o + F.FDIV] * (1 + (E22.ocupacao.novo_estadio * x[o + F.NOVO_EST]) / E22.ocupacao.novo_estadio_anos);
  x[o + F.AVULSA0] = avulsa / Math.max(1e-6, k);
  // Os outros deixam de ir: a procura encolhe e só volta devagar, com o preço de novo aceitável.
  if (r.perdidos > 0) x[o + F.DEM0] *= 1 - (D.perdidos * r.perdidos) / Math.max(1, M);
  else if (!fora) x[o + F.DEM0] += (x[o + F.DEMB] - x[o + F.DEM0]) * D.recupera;
  x[o + F.DEM0] *= cheio * (1 - fora);
  const s0 = x[o + F.SOC]; x[o + F.SOC] = r.socios; x[o + F.SOC_INI] = r.socios; x[o + F.SOC_EPOCA] = r.socios;
  let eventos = 0;
  if (r.socios > x[o + F.SOC_MAX] + E22.socios.recorde_minimo) { if (x[o + F.SOC_MAX] > 0 && r.socios > s0) eventos |= EV.RECORDE_SOCIOS; x[o + F.SOC_MAX] = r.socios; }
  const sat0 = x[o + F.SAT];
  x[o + F.SAT] = clamp(sat0 + r.satisfacao, 0, 100);
  if (r.risco === 2 || (sat0 >= E22.satisfacao.protesto && x[o + F.SAT] < E22.satisfacao.protesto)) eventos |= EV.PROTESTO;
  return { ...r, eventos };
}

/** Nível de preços sentido pelos adeptos ao longo da época (o bilhete de época pesa parte do avulso). */
export function precoSentido(x: Float64Array, o: number, avulso: number): number {
  const r = x[o + F.REF_LA] > 0 ? x[o + F.P_LA] / x[o + F.REF_LA] : 1;
  return Math.max(avulso, 1 + B.satisfacao.peso_mensal * (r - 1));
}

/**
 * Calibração do `k_matchday`: ao preço de referência, a receita anual de um clube fica igual à de antes. `p` = bilhete médio
 * de um jogo da liga (o do Prompt 22), `m` = público médio, `J` = jogos em casa, `dq` = quotas novas menos as antigas.
 * Sem preço conhecido, a hospitalidade fica como estava e o bilhete avulso acerta o total; com preço conhecido, o bilhete
 * avulso é o que esse preço implica e o resto do dia de jogo é hospitalidade (camarotes, lugares premium).
 */
export function calibrarDiaDeJogo(x: Float64Array, o: number, c: { p: number; m: number; J: number; dq: number; refReal?: number }) {
  const H = x[o + F.HOSP], la = Math.min(x[o + F.LA], c.m), liq = Math.max(1, c.m - (1 - B.desconto) * la), extra = c.dq / Math.max(1, c.J * c.p);
  if (c.refReal) {
    x[o + F.KA] = c.refReal / Math.max(1e-6, c.J * c.p * B.desconto);
    x[o + F.KH] = (c.m * (1 + H) - extra - x[o + F.KA] * liq) / Math.max(1, c.m);
    if (x[o + F.KH] >= B.hosp_min * x[o + F.KA]) return;
    // Preço real alto para a receita conhecida: mantém-se o preço e a hospitalidade fica no mínimo.
    x[o + F.KH] = B.hosp_min * x[o + F.KA];
    return;
  }
  x[o + F.KH] = H;
  x[o + F.KA] = Math.max(0.1, (c.m - extra) / liq);
}
