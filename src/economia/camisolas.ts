// Vendas de camisolas do clube do utilizador (17/12/2026). Todas as segundas: unidades da semana = unidades/ano ÷ 52 ×
// sazonalidade do mês × forma da equipa × (1 + efeito das contratações estrela). Repartidas pelos jogadores pela
// popularidade (OVR, golos, assistências, idade, chegada recente, número novo, grande forma); uma parte vende-se sem nome. Determinístico (sem sorteio).
// Nos clubes com as finanças das folhas (origem 'real'), a receita comercial dos adeptos já inclui a média das camisolas:
// o motor troca essa média pela venda real da semana (a economia fica igual em média). Nos clubes gerados é só informação.
import { CAMISOLAS as K } from '../config/camisolas.ts';
import { F, N_F, precoRealCamisola, scoreEstrela } from './adeptos22.ts';
import { E22 } from '../config/economia22.ts';
import type { World } from '../engine/world.ts';

/** Peso de cada mês (média 1): a sazonalidade do Prompt 22 (lançamento em julho, pré-época e Natal ≈ 55%). */
const SAZ12 = (() => { const z = E22.camisolas.sazonalidade, t = z.reduce((a, b) => a + b, 0); return z.map((v) => (12 * v) / t); })();

export interface MesCamisolas { ano: number; mes: number; unidades: number; faturacao: number; receita: number; porJogador: Map<number, number> }

/** Unidades por ano de um clube (Prompt 22, Bloco 6: estados de adeptos, estrela, equipamento e forma). */
export function unidadesAno(w: World, c: number): number {
  return w.economia!.clubes.p22[c * N_F + F.CAM];
}

/** Preço de lista da camisola principal (€, com a inflação do país). */
export function precoCamisola(w: World, c: number): number {
  const x = w.economia!.clubes.p22, o = c * N_F;
  return Math.round(x[o + F.PRECO_CAM] * (x[o + F.INFL] || 1));
}

/** Receita do clube por camisola vendida (royalty sobre o retalho licenciado: camisolas = 35% do retalho). */
export function receitaPorUnidade(w: World, c: number): number {
  const x = w.economia!.clubes.p22, o = c * N_F;
  return (precoRealCamisola(x, o) * x[o + F.ROY]) / E22.camisolas.quota_retalho;
}

/** Receita média do clube por ano com as camisolas (os royalties, pagos por mês no comercial). */
export function receitaMediaAno(w: World, c: number): number {
  return unidadesAno(w, c) * receitaPorUnidade(w, c);
}

export class VendasCamisolas {
  /** Época corrente (ano de início): unidades por jogador, totais e meses. */
  epoca = -1;
  porJogador = new Map<number, number>();
  semNome = 0;
  unidades = 0;
  faturacao = 0;
  receita = 0;
  meses: MesCamisolas[] = [];
  /** Dia em que cada jogador mudou de número (25/12/2026). */
  numeroMudou = new Map<number, number>();
  /** Receita (€) das vendas a mais por números novos, jogadores em grande forma e reforços que não são estrela mundial, por
   *  pagar no fim do mês com os royalties (as estrelas já estão nas unidades por ano). */
  extraPorPagar = 0;

  /** Vendas da semana do clube c; devolve a receita do clube (€). */
  semana(w: World, c: number, segunda: number): number {
    const st = w.jogadores!, d = new Date(segunda * 864e5), mes = d.getUTCMonth(), ano = d.getUTCFullYear();
    const epoca = mes >= 6 ? ano : ano - 1;
    if (epoca !== this.epoca) { this.epoca = epoca; this.porJogador.clear(); this.semNome = this.unidades = this.faturacao = this.receita = 0; this.meses = this.meses.slice(-12); }
    const plantel = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
    if (!plantel.length) return 0;
    const chegada = w.mercado?.contratos.chegada;
    const semanasDesde = (j: number) => (segunda - (chegada?.[j] ?? -1e9)) / 7;
    const novo = (j: number) => Math.max(0, 1 - semanasDesde(j) / K.estrela.semanas_novo);
    // Onze (os 11 melhores) para a forma e a média.
    const ovr = (j: number) => st.ovrNat(j);
    const onze = [...plantel].sort((a, b) => ovr(b) - ovr(a) || a - b).slice(0, 11);
    const mediaOnze = onze.reduce((s, j) => s + ovr(j), 0) / onze.length;
    let fs = 0, nf = 0;
    for (const j of onze) for (let k = 0; k < 5; k++) { const n = st.forma[j * 5 + k]; if (n) { fs += n / 10; nf++; } }
    const forma = Math.min(K.forma.maximo, Math.max(K.forma.minimo, 1 + K.forma.por_ponto * ((nf ? fs / nf : K.forma.referencia) - K.forma.referencia)));
    // Contratações estrela: vendas a mais do clube, que vão para elas.
    const extra = new Map<number, number>();
    let boost = 0;
    for (const j of plantel) {
      const nv = novo(j);
      if (!nv) continue;
      const b = Math.min(K.estrela.maximo, K.estrela.impacto * Math.max(0, ovr(j) - mediaOnze) / 5) * nv;
      if (b > 0) { extra.set(j, b); boost += b; }
    }
    const base = (unidadesAno(w, c) / 52) * SAZ12[mes] * forma;
    // Popularidade.
    const P = K.popularidade, melhor = ovr(onze[0]);
    const pop = plantel.map((j) => {
      const idade = st.idade(j, segunda);
      const est = Math.min(P.max_estatisticas, 1 + st.eGolos[j] * P.por_golo + st.eAssist[j] * P.por_assist);
      const fi = idade < P.idade_jovem ? P.factor_jovem : idade > P.idade_veterano ? P.factor_veterano : 1;
      return Math.exp(P.por_ovr * (ovr(j) - melhor)) * est * fi * (1 + P.novo * novo(j));
    });
    const somaPop = pop.reduce((s, x) => s + x, 0);
    // Número novo e jogador em grande forma (25/12/2026): vendas a mais, na medida da parte que o jogador já vende.
    let aMais = 0;
    for (const j of plantel) { const b = extra.get(j) ?? 0; if (b && !scoreEstrela(ovr(j))) aMais += b; }
    plantel.forEach((j, i) => {
      const parte = ((1 - K.sem_nome) * pop[i]) / somaPop, dia = this.numeroMudou.get(j);
      let b = 0;
      if (dia !== undefined) {
        const f = 1 - (segunda - dia) / 7 / K.numero.semanas;
        if (f <= 0) this.numeroMudou.delete(j);
        else b += K.numero.impacto * Math.min(1, f) * (K.numero.iconicos.includes(st.numero[j]) ? K.numero.iconico : 1);
      }
      let sn = 0, nn = 0;
      for (let k = 0; k < 5; k++) { const n = st.forma[j * 5 + k]; if (n) { sn += n / 10; nn++; } }
      if (nn >= 3) b += Math.min(K.em_forma.maximo, K.em_forma.por_ponto * Math.max(0, sn / nn - K.em_forma.nota));
      if (b > 0) { extra.set(j, (extra.get(j) ?? 0) + b * parte); boost += b * parte; aMais += b * parte; }
    });
    const total = Math.round(base * (1 + boost));
    this.extraPorPagar += base * aMais * receitaPorUnidade(w, c);
    const baseNome = base * (1 - K.sem_nome);
    const us = plantel.map((j, i) => Math.round(baseNome * pop[i] / somaPop + base * (extra.get(j) ?? 0)));
    const vendidas = us.reduce((s, u) => s + u, 0);
    const semNome = Math.max(0, total - vendidas);
    const unidades = vendidas + semNome;
    const preco = precoCamisola(w, c), fat = unidades * preco, rec = unidades * receitaPorUnidade(w, c);
    this.semNome += semNome; this.unidades += unidades; this.faturacao += fat; this.receita += rec;
    let m = this.meses.at(-1);
    if (!m || m.mes !== mes || m.ano !== ano) { m = { ano, mes, unidades: 0, faturacao: 0, receita: 0, porJogador: new Map() }; this.meses.push(m); }
    m.unidades += unidades; m.faturacao += fat; m.receita += rec;
    plantel.forEach((j, i) => {
      if (us[i] <= 0) return;
      this.porJogador.set(j, (this.porJogador.get(j) ?? 0) + us[i]);
      m!.porJogador.set(j, (m!.porJogador.get(j) ?? 0) + us[i]);
    });
    return rec;
  }

  /** Top n da época (jogador, unidades). */
  top(n: number = K.top): [number, number][] {
    return [...this.porJogador].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n);
  }
}
