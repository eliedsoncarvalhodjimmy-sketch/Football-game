// Atractividade de um clube para o jogador (Prompt 18, Bloco 3; DECISIONS 285). Sem regras por país: o peso continental
// (competição apurada ou provável), a região (Europa ou fora, regresso a casa, MLS para veteranos) e a montra da liga
// para os jovens de potencial. Tudo calculado uma vez por mês e guardado (a decisão do jogador só lê).
import { ATRACTIVIDADE as A } from '../config/atractividade.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import type { World } from '../engine/world.ts';

export const REGIOES = ['topo5', 'trampolim', 'europa', 'sul_america', 'america_norte', 'golfo', 'asia_leste', 'africa', 'outra'] as const;
export type Regiao = (typeof REGIOES)[number];

/** Região de cada pacote; os restantes seguem a confederação. */
const POR_PACOTE: Record<string, Regiao> = {
  eng: 'topo5', esp: 'topo5', ger: 'topo5', ita: 'topo5', fra: 'topo5',
  por: 'trampolim', ned: 'trampolim', bel: 'trampolim', sco: 'trampolim',
  arg: 'sul_america', bra: 'sul_america', col: 'sul_america', ecu: 'sul_america', uru: 'sul_america',
  usa: 'america_norte', mex: 'america_norte',
  ksa: 'golfo', uae: 'golfo',
  jpn: 'asia_leste', kor: 'asia_leste',
  africa_unificada: 'africa',
};
const POR_CONF: Record<string, Regiao> = { UEFA: 'europa', CONMEBOL: 'sul_america', CONCACAF: 'america_norte', AFC: 'asia_leste', CAF: 'africa' };
/** Confederação de cada região (para o regresso a casa). */
const CONF_REGIAO: Partial<Record<Regiao, string>> = { sul_america: 'CONMEBOL', america_norte: 'CONCACAF', golfo: 'AFC', asia_leste: 'AFC', africa: 'CAF' };

export const europeia = (r: Regiao) => r === 'topo5' || r === 'trampolim' || r === 'europa';

export function regiaoClube(w: World, c: number): Regiao {
  const l = c >= 0 ? w.liga[c] : -1;
  if (l < 0) return 'outra';
  const pac = w.ligas[l].pacote;
  if (POR_PACOTE[pac]) return POR_PACOTE[pac];
  const conf = w.pacotes.find((p) => p.manifest.id === pac)?.manifest.confederacao;
  return (conf && POR_CONF[conf]) || 'outra';
}

/** Tabela por idade (até à idade x, valor y). */
const escala = (t: [number, number][], idade: number) => {
  for (const [a, v] of t) if (idade <= a) return v;
  return t[t.length - 1][1];
};

type Registo = { dia: number; fee: number; de: number; para: number }[];

export class Atractividade {
  /** Peso continental de cada clube (0–1), este mês. */
  europa = new Float32Array(0);
  /** O peso de Abril (fim da época), para comparar com a época seguinte (perder ou ganhar a Europa). */
  abril = new Float32Array(0);
  regiao: Regiao[] = [];
  /** Montra de cada liga (0–1): vendas por clube a ligas mais fortes nos últimos dias. */
  montra = new Float32Array(0);
  private mesCalculado = -1;

  constructor(public w: World, private registo: () => Registo) {}
  /** Volta a ligar o registo do mercado (estado gravado, 18/12/2026). */
  ligar(registo: () => Registo) { this.registo = registo; }

  /** Uma vez por mês (cache pelo mês). */
  actualizar(dia: number) {
    const d = new Date(dia * 864e5), k = d.getUTCFullYear() * 12 + d.getUTCMonth();
    if (k === this.mesCalculado) return;
    this.mesCalculado = k;
    const w = this.w, n = w.clubes.length;
    if (this.europa.length !== n) {
      const ab = new Float32Array(n);
      ab.set(this.abril.subarray(0, Math.min(n, this.abril.length))); // a realocação não apaga Abril
      this.abril = ab;
      this.europa = new Float32Array(n);
    }
    this.regiao = Array.from({ length: n }, (_, c) => regiaoClube(w, c));
    const eu = this.europa;
    eu.fill(0);
    // Apurados (competição actual ou da próxima época).
    for (const [comp, qs] of w.qualificados) {
      const v = A.competicao[comp] ?? 0;
      for (const q of qs) if (q.clube >= 0 && q.clube < n) eu[q.clube] = Math.max(eu[q.clube], v);
    }
    // Prováveis: a vaga pela posição de reputação na liga.
    const vagas = w.continental?.vagas;
    if (vagas) {
      for (const [ligaId, porComp] of Object.entries(vagas.vagas)) {
        const liga = w.ligas.find((x) => x.regras.id === ligaId);
        if (!liga) continue;
        const ordem = [...liga.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b);
        const conf = Object.values(vagas.ordem_competicoes).find((cs) => cs.some((x) => x in porComp)) ?? [];
        let i = 0;
        for (const comp of conf) {
          const v = porComp[comp];
          if (!v) continue;
          const peso = (A.competicao[comp] ?? 0) * A.provavel;
          for (let s = 0; s < (v.liga ?? 0) + (v.taca ?? 0) && i < ordem.length; s++, i++) eu[ordem[i]] = Math.max(eu[ordem[i]], peso);
        }
      }
    }
    if (d.getUTCMonth() === 3) this.abril.set(eu);
    // Montra de cada liga: vendas (com verba) a ligas claramente mais fortes, por clube, nos últimos dias.
    const L = w.ligas.length;
    if (this.montra.length !== L) this.montra = new Float32Array(L);
    const vendas = new Float32Array(L), reg = this.registo();
    const fd = (l: number) => w.ligas[l].regras.forca_desportiva ?? 0;
    for (let x = reg.length - 1; x >= 0 && reg[x].dia >= dia - A.montra_dias; x--) {
      const r = reg[x];
      if (r.fee <= 0 || r.de < 0 || r.para < 0) continue;
      const ld = w.liga[r.de], lp = w.liga[r.para];
      if (ld < 0 || lp < 0 || fd(lp) < fd(ld) + A.montra_forca_dif) continue;
      vendas[ld]++;
    }
    // Quem já joga numa liga do topo (a menos de montra_forca_dif da mais forte) já está na montra máxima: sem isto,
    // a parcela empurrava jovens de potencial das ligas de topo para segundas divisões que vendem para cima.
    let fmax = -Infinity; for (let l = 0; l < L; l++) fmax = Math.max(fmax, fd(l));
    for (let l = 0; l < L; l++) this.montra[l] = fd(l) >= fmax - A.montra_forca_dif ? 1 : Math.min(1, vendas[l] / Math.max(1, w.ligas[l].clubes.length) / A.montra_ref);
  }

  /** Quanto a idade e a ambição pesam a Europa. */
  factorEuropa(idade: number, amb: number): number {
    return escala(A.europa_idade, idade) * (1 + A.europa_ambicao * (amb - 10));
  }

  /** Parcela de região da mudança de `de` para `para` (ver config). */
  regiaoParcela(j: number, de: number, para: number, idade: number, ovr: number): number {
    const st = this.w.jogadores!;
    if (de < 0) return 0; // livre: sem região de partida
    const rd = this.regiao[de] ?? 'outra', rp = this.regiao[para] ?? 'outra';
    let v = 0;
    if (rd !== rp) {
      if (!europeia(rd) && europeia(rp)) v += escala(A.ir_europa, idade);
      if (europeia(rd) && !europeia(rp)) v += escala(A.sair_europa, idade) + (ovr >= A.estrela_ovr && idade <= 31 ? A.estrela_extra : 0);
      if (!europeia(rd) && !europeia(rp) && idade <= A.entre_fora_idade) v += A.entre_fora;
      if (rp === 'america_norte' && idade >= A.mls_veterano_idade) v += A.mls_veterano;
      if (idade >= A.regresso_idade && !europeia(rp)) {
        const conf = CONFEDERACAO_PAIS[st.paises[st.pais[j]]];
        if (conf && conf === CONF_REGIAO[rp]) v += A.regresso;
      }
    }
    // Jovens de potencial: a montra (caminho para o topo) do destino face à de agora.
    if (idade <= A.montra_idade && st.pot[j] >= ovr + A.montra_margem) {
      const l = (c: number) => this.w.liga[c];
      v += A.montra_peso * ((l(para) >= 0 ? this.montra[l(para)] : 0) - (l(de) >= 0 ? this.montra[l(de)] : 0));
    }
    return v;
  }
}
