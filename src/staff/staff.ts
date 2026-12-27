// Staff (cargos do utilizador): academia, recrutamento, equipa técnica, direcção financeira e comercial. Cada membro tem os
// atributos do seu cargo (1–20) e um "nivel" (a média) para salário e mercado. Gerado por clube; editável em staff.csv.
import { NOVOS_STAFF as NV } from '../config/staffOvr.ts';
import { Rng } from '../core/rng.ts';
import { RECUPERACAO_CLUBE as RC } from '../config/condicao.ts';
import { CARGOS, CARGOS_NOVOS, STAFF as S, EFEITOS_STAFF as EF, type Cargo } from '../config/staff.ts';
import { CARGO_POR_ID, AREAS_COACH, type AtributoStaff } from '../config/cargos.ts';
import { ESTILOS_IDS, ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { FILOSOFIA_JOGO as FJ, CARGOS_COM_ESTILO } from '../config/filosofiaJogo.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import { reformaSe } from '../pessoas/carreira.ts';
import { AREA_COACH, DERIVA_STAFF, EFEITOS_FM as FM, FOCO_TREINO, GRUPO_DO_CARGO, MERCADO_STAFF } from '../config/staffOvr.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { DIST_STAFF } from '../config/staffDistribuicao.ts';
import { INDICE_GRUPO, nivelDoOvr } from './fichas.ts';
import { atributoFM, ficharMembro, sincMembro } from './ligacao.ts';
import { EX_JOGADORES } from '../config/carreiraPessoas.ts';
import { EVOLUCAO_PESSOAS } from '../config/evolucaoPessoas.ts';
import type { World } from '../engine/world.ts';
import type { NegRenovStaff } from './renovacao.ts';
import type { Treinador } from '../coaches/store.ts';
import type { AtributoTreinador } from '../config/treinadores.ts';

export interface MembroStaff {
  id: string;
  nome: string;
  cargo: Cargo;
  nivel: number;
  /** Atributos do cargo (1–20), tirados da ficha (World.fichas); "estilo" fica em `estilo`. */
  atributos: Partial<Record<AtributoStaff, number>>;
  /** Treinadores (assistente, sub-21, sub-18) e chefe de desenvolvimento juvenil: estilo (filosofia) e esquema preferidos. */
  estilo?: { estilo: IdEstilo; esquema: string };
  /** Director Financeiro: tipo de credor onde tem contactos fortes. */
  contactosTipo?: 'banca' | 'estado' | 'laboral' | 'futebol';
  /** Coach: área de treino. */
  area?: (typeof AREAS_COACH)[number];
  salario: number;
  contratoFim: number;
  clube: number;
  idade: number;
  origem: 'gerado' | 'real' | 'manual';
  /** Nacionalidade (editor); sem ela, a do clube. */
  pais?: string;
  /** Campos com dados reais na importação (editor: os outros ficam "a confirmar"). */
  confirmados?: string[];
  /** Ex-jogador (id do jogador que se reformou e passou a staff: a mesma pessoa; DECISIONS 278). */
  exJogador?: string;
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const DIST_IDADE = (cargo: Cargo): [number, number] => { const g = GRUPO_DO_CARGO[cargo]; return g === 'gestao' ? [48, 8] : DIST_STAFF[g].idade; };
/** Cargos do início do jogo (os do Prompt 30 geram-se à parte). */
const CARGOS_BASE = CARGOS.filter((c) => !CARGOS_NOVOS.includes(c));
/** Atributo do treinador principal → atributo correspondente do assistente. */
const DO_ASSISTENTE: Record<AtributoTreinador, AtributoStaff> = { tactica: 'conhecimento_tactico', motivacao: 'motivacao', desenvolvimento: 'treino', disciplina: 'disciplina', adaptabilidade: 'flexibilidade', gestao: 'gestao_pessoas', jovens: 'trabalho_jovens' };
export const POS_AREA: Record<string, number[]> = { ataque: [6, 7, 8, 9, 10, 11], defesa: [0, 1, 2, 3, 4, 5], posse: [5, 6, 7, 8] };

export class StaffMundo {
  porClube: MembroStaff[][] = [];
  livres: MembroStaff[] = [];
  /** Renovações negociadas pelo utilizador (staff e treinador), por id da pessoa. */
  renovacoes = new Map<string, NegRenovStaff>();
  private seq = 0;

  constructor(public w: World) {}

  /** Salário anual pelo cargo, pelo OVR e pela receita do clube; com a pessoa, também pelo potencial, reputação e idade. */
  salario(c: number, cargo: Cargo, ovr: number, receita: number, p?: { pot: number; idade: number }): number {
    const M = MERCADO_STAFF.salario;
    const f = p ? (1 + M.por_pot * Math.max(0, p.pot - ovr)) * (1 + M.por_reputacao * (this.reputacao(ovr, c) - 50)) * (1 - M.desconto_ano * Math.max(0, p.idade - M.idade_desconto)) : 1;
    return Math.max(S.salario_minimo, Math.round((receita * S.peso_salario[cargo] * (0.5 + nivelDoOvr(ovr) / 20) * f) / 1000) * 1000);
  }
  /** Salário de mercado de uma pessoa neste clube. */
  salarioDe(c: number, m: MembroStaff, receita = this.w.economia?.clubes.receitaPrevista[c] ?? 0): number {
    return this.salario(c, m.cargo, this.w.fichas.ovrDe(m.id), receita, { pot: this.w.fichas.potDe(m.id), idade: m.idade });
  }
  /** Reputação de quem trabalha no staff (1–100): o OVR e o clube onde está (≠ OVR). */
  reputacao(ovr: number, c: number): number {
    const R = MERCADO_STAFF.reputacao;
    return clamp(Math.round(R.base + R.ovr * ovr + R.clube * (c >= 0 ? this.w.reputacao[c] : 35)), 1, 100);
  }

  /** Alguém novo para o cargo: contrato aqui, atributos, OVR e POT na ficha (distribuição real por função, clube e idade). */
  gerarMembro(cargo: Cargo, rep: number, pais: string, rng: Rng, dia: number, c: number, receita: number): MembroStaff {
    const id = `st${++this.seq}`, idade = Math.round(clamp(rng.normal(DIST_IDADE(cargo)[0], DIST_IDADE(cargo)[1]), 24, 66));
    const m: MembroStaff = { id, nome: nomePessoa(pais, rng), cargo, nivel: 10, atributos: {}, salario: 0, contratoFim: dia + rng.int(S.anos[0], S.anos[1]) * 365, clube: c, idade, origem: 'gerado' };
    ficharMembro(this.w, m, rep, c < 0 && this.w.fichas.hist.length <= 1 ? { livre: NV.livre.staff } : {});
    this.completarCargo(m);
    if (c >= 0) m.salario = this.salarioDe(c, m, receita);
    return m;
  }

  /** O que só existe no jogo para alguns cargos: filosofia, área do coach, contactos e prudência do director financeiro. */
  completarCargo(m: MembroStaff) {
    const w = this.w, rng = Rng.de(w.semente, 'staff-cargo', m.id, m.cargo), i = w.fichas.linha(m.id);
    if (m.cargo === 'diretor_financeiro') {
      for (const a of ['contactos', 'prudencia'] as const) m.atributos[a] ??= clamp(Math.round(rng.normal(m.nivel, 2.2)), 1, 20);
      m.contactosTipo ??= (['banca', 'estado', 'laboral', 'futebol'] as const)[rng.int(0, 3)];
    }
    if (m.cargo === 'chefe_juvenil') m.estilo ??= this.estiloChefeJuvenil(m.id, m.clube);
    else if (CARGO_POR_ID[m.cargo].atributos.includes('estilo') && !m.estilo) {
      let e = ESTILOS_IDS[rng.int(0, ESTILOS_IDS.length - 1)];
      const ex = rng.int(0, 2);
      // Filosofia de jogo (19/12/2026): quem o clube contrata para o staff técnico tem, na maioria, o estilo do clube.
      const doClube = m.clube >= 0 ? w.economia?.ia?.estilo?.[m.clube] as IdEstilo | undefined : undefined;
      if (doClube && ESTILO_POR_ID[doClube] && rng.chance(FJ.staff_mesmo_estilo)) e = doClube;
      m.estilo = { estilo: e, esquema: ESTILO_POR_ID[e].esquemas[ex] };
    }
    // A área do coach é aquela em que ele é melhor.
    if (m.cargo === 'coach' && i >= 0) m.area = [...AREAS_COACH].sort((a, b) => w.fichas.a(i, AREA_COACH[b]) - w.fichas.a(i, AREA_COACH[a]))[0];
  }

  /** Filosofia do chefe de desenvolvimento juvenil (25/12/2026): na maioria a do clube; gerador próprio, para não mudar a
   *  sequência do resto do mundo gerado. */
  estiloChefeJuvenil(id: string, c: number): { estilo: IdEstilo; esquema: string } {
    const rng = Rng.de(this.w.semente, 'estilo-chefe-juvenil', id);
    const doClube = c >= 0 ? this.w.economia?.ia?.estilo?.[c] as IdEstilo | undefined : undefined;
    const e = doClube && ESTILO_POR_ID[doClube] && rng.chance(FJ.staff_mesmo_estilo) ? doClube : ESTILOS_IDS[rng.int(0, ESTILOS_IDS.length - 1)];
    return { estilo: e, esquema: ESTILO_POR_ID[e].esquemas[rng.int(0, 2)] };
  }

  /** Gravações antigas: dá filosofia a quem tem um cargo com estilo e ainda não a tem (não mexe em quem já tem). */
  garantirEstilos() {
    for (const ms of [...this.porClube, this.livres]) for (const m of ms ?? []) if (!m.estilo && CARGOS_COM_ESTILO.includes(m.cargo)) m.estilo = this.estiloChefeJuvenil(m.id, m.clube);
  }

  /** Filosofia de jogo: bónus (em níveis) de um treinador do staff com o estilo do clube. */
  bonusEstilo(c: number, m: MembroStaff): number {
    return m.estilo && CARGOS_COM_ESTILO.includes(m.cargo) && m.estilo.estilo === this.w.economia?.ia?.estilo?.[c] ? FJ.staff_bonus_niveis : 0;
  }

  /** Peso do potencial na escolha de staff: clubes formadores e com pouco dinheiro olham mais para o que a pessoa pode vir a ser. */
  pesoPot(c: number): number {
    const P = MERCADO_STAFF.peso_pot, arq = this.w.economia?.ia?.arquetipo[c];
    return arq === 'formador' || arq === 'vendedor' ? P.formador : this.w.reputacao[c] < P.reputacao_pobre ? P.pobre : P.normal;
  }

  /** Quantos membros de um cargo: olheiros pelo nível do Recrutamento (1 por cada 2 níveis, máx. 5); olheiros de jovens pela reputação; o resto 1. */
  quantos(cargo: Cargo, rep: number, recrutamento: number): number {
    if (cargo === 'olheiro') return clamp(Math.ceil(recrutamento / S.olheiros_por_niveis), 1, S.olheiros_max);
    if (cargo === 'treinador_bolas_paradas') return rep >= S.bolas_paradas_reputacao ? 1 : 0;
    if (cargo === 'olheiro_jovens') return Math.min(S.olheiros_jovens_max, Math.floor(rep / S.olheiros_jovens_reputacao));
    return 1;
  }

  /** Staff de um clube. `recrutamento`: nível da infraestrutura de recrutamento (1–10). */
  gerarClube(c: number, dia: number, receita: number, recrutamento?: number) {
    const w = this.w;
    const rng = Rng.de(w.semente, 'staff', w.clubes[c].id);
    const rep = w.reputacao[c];
    const recr = recrutamento ?? clamp(Math.round(1 + rep / 12), 1, 10);
    const out: MembroStaff[] = [];
    for (const cargo of CARGOS) for (let k = 0; k < this.quantos(cargo, rep, recr); k++) out.push(this.gerarMembro(cargo, rep, w.clubes[c].pais, rng, dia, c, receita));
    this.porClube[c] = out;
  }

  /** Gravações antigas: os cargos do Prompt 30 que o clube ainda não tem (com gente do quadro alargado, se houver). */
  completarCargosNovos(c: number, dia: number) {
    const w = this.w, ms = this.porClube[c];
    if (!ms) return;
    const rng = Rng.de(w.semente, 'cargos-novos', w.clubes[c].id), F = w.fichas;
    for (const cargo of CARGOS_NOVOS) {
      if (!this.quantos(cargo, w.reputacao[c], 1) || ms.some((m) => m.cargo === cargo)) continue;
      const q = w.quadro.doClube(c).filter((i) => !w.quadro.sec[i] && F.grupo[F.linha(w.quadro.ids[i])] === INDICE_GRUPO[GRUPO_DO_CARGO[cargo]]).sort((a, b) => F.ovrDe(w.quadro.ids[b]) - F.ovrDe(w.quadro.ids[a]))[0];
      ms.push((q !== undefined ? w.quadro.tirar(w.quadro.ids[q], cargo, dia) : null) ?? this.gerarMembro(cargo, w.reputacao[c], w.clubes[c].pais, rng, dia, c, w.economia?.clubes.receitaPrevista[c] ?? 0));
    }
  }

  gerarLivres(dia: number, n = S.livres) {
    const w = this.w;
    const rng = Rng.de(w.semente, 'staff-livres', dia);
    this.livresDe(CARGOS_BASE, n, rng, dia);
    this.gerarLivresNovos(rng, Math.round((n * S.livres_novos) / S.livres), dia);
  }

  private livresDe(cs: readonly Cargo[], quantos: number, rng: Rng, dia: number) {
    const w = this.w;
    for (let k = 0; k < quantos; k++) {
      const modelo = rng.int(0, w.clubes.length - 1);
      this.livres.push(this.gerarMembro(cs[rng.int(0, cs.length - 1)], w.reputacao[modelo], w.clubes[modelo].pais, rng, dia, -1, 0));
    }
  }
  /** Livres dos cargos do Prompt 30 (também nas gravações antigas). */
  gerarLivresNovos(rng: Rng, n: number, dia: number) { this.livresDe(CARGOS_NOVOS, n, rng, dia); }

  custo(c: number): number {
    let s = 0;
    for (const m of this.porClube[c] ?? []) s += m.salario;
    return s;
  }

  membros(c: number, cargo: Cargo): MembroStaff[] {
    return (this.porClube[c] ?? []).filter((m) => m.cargo === cargo);
  }

  /** Nível do cargo no clube (o melhor; olheiros: a média). 6 se não houver ninguém. */
  nivel(c: number, cargo: Cargo): number {
    const ms = this.membros(c, cargo);
    if (!ms.length) return 6;
    return cargo === 'olheiro' || cargo === 'olheiro_jovens' ? ms.reduce((s, m) => s + m.nivel, 0) / ms.length : Math.max(...ms.map((m) => m.nivel));
  }

  /** Atributo de um cargo (o melhor membro); `def` se não houver ninguém. */
  atr(c: number, cargo: Cargo, a: AtributoStaff, def = 6): number {
    const ms = this.membros(c, cargo);
    return ms.length ? Math.max(...ms.map((m) => m.atributos[a] ?? m.nivel)) : def;
  }

  // ---------------------------------------------------------------- efeitos (limitados)

  /** Atributo do treinador com o assistente: as fraquezas abaixo do atributo correspondente do assistente sobem uma fracção. */
  atributoTreinador(c: number, t: Treinador, a: AtributoTreinador): number {
    const adj = this.atr(c, 'treinador_assistente', DO_ASSISTENTE[a]);
    const v = t.atributos[a];
    return v < adj ? v + EF.adjunto * (adj - v) : v;
  }

  /** Multiplicador da evolução de cada atributo dos jogadores pelo treino da equipa técnica (metade o treinador principal,
   *  metade o melhor de cada área). Sem staff: null. */
  focoTreino(c: number): Float64Array | null {
    const w = this.w, F = w.fichas, t = w.motor?.treinadores[c], ti = t ? F.linha(t.id) : -1;
    if (!this.porClube[c]?.length || ti < 0) return null;
    const v = FOCO_TREINO.map((f) => {
      const x = this.porClube[c].filter((m) => f.cargos.includes(m.cargo)).map((m) => F.a(F.linha(m.id), f.atr));
      const p = F.a(ti, f.atr);
      // Guarda-redes e preparação física: quem manda é o especialista.
      return !x.length ? p : f.cargos.includes('coach') ? (p + Math.max(...x)) / 2 : Math.max(...x);
    });
    const med = v.reduce((s, x) => s + x, 0) / v.length, out = new Float64Array(N_ATR).fill(1);
    FOCO_TREINO.forEach((f, k) => { const m = 1 + clamp(FM.foco_por_ponto * (v[k] - med), -FM.foco_limite, FM.foco_limite); for (const id of f.ids) out[IDX[id]] = m; });
    return out;
  }

  /** Bónus de desenvolvimento dos guarda-redes (treino de guarda-redes). */
  bonusGR(c: number): number {
    return EF.treinador_gr * (this.atr(c, 'treinador_gr', 'treino_gr') - 10);
  }

  /** Bónus do coach à evolução dos jogadores da sua área (pontos de desenvolvimento), pela posição natural. */
  bonusCoach(c: number, posNat: number): number {
    const m = this.membros(c, 'coach')[0];
    if (!m || !m.area || m.area === 'tactica' || !POS_AREA[m.area].includes(posNat)) return 0;
    return EF.coach_area_evolucao * ((m.atributos.treino_area ?? 10) - 10);
  }

  /** Factor da taxa de lesões: prevenção (o melhor entre o preparador físico e o fisioterapeuta). */
  factorTaxaLesao(c: number): number {
    const base = Math.max(this.atr(c, 'preparador_fisico', 'prevencao_lesoes'), this.atr(c, 'fisioterapeuta', 'prevencao_lesoes'));
    const p = base + FM.cientista * (this.atr(c, 'cientista', 'prevencao_lesoes', base) - base);
    return clamp(1 - EF.preparador_fisico * (p - 10), 1 - EF.limite, 1 + EF.limite);
  }

  /** Factor dos dias de lesão: fisioterapia e recuperação de lesões do fisioterapeuta. */
  factorDiasLesao(c: number): number {
    const fis = (this.atr(c, 'fisioterapeuta', 'fisioterapia') + this.atr(c, 'fisioterapeuta', 'recuperacao_lesoes')) / 2;
    // O médico pesa uma parte (Prompt 30).
    const med = this.membros(c, 'medico').length ? (this.atr(c, 'medico', 'fisioterapia') + this.atr(c, 'medico', 'recuperacao_lesoes')) / 2 : fis;
    const v = fis + FM.medico * (med - fis);
    return clamp(1 - EF.medico * (v - 10), 1 - EF.limite, 1 + EF.limite);
  }

  /** Recuperação da condição entre jogos (18/12/2026): fisioterapia do fisioterapeuta e condição física do preparador físico. */
  factorRecuperacao(c: number): number {
    const v = RC.fisioterapia * (this.atr(c, 'fisioterapeuta', 'fisioterapia') - 10) + RC.condicao_fisica * (this.atr(c, 'preparador_fisico', 'condicao_fisica') - 10);
    return clamp(1 + v, 1 - RC.limite, 1 + RC.limite);
  }

  /** Coach na área "Táctica" e análise de dados do analista (preparação do adversário): somam à parcela do treinador. */
  bonusAnalista(c: number): number {
    const m = this.membros(c, 'coach')[0];
    return (m?.area === 'tactica' ? EF.coach_tactica * ((m.atributos.treino_area ?? 10) - 10) : 0) + FM.analista * (this.atr(c, 'analista', 'analise_dados', 10) - 10);
  }

  /** Bolas paradas: o melhor entre o especialista, o coach e o treinador principal (fracção do rendimento, Prompt 30). */
  bonusBolasParadas(c: number): number {
    const t = this.w.motor?.treinadores[c];
    return FM.bolas_paradas * (Math.max(this.atr(c, 'treinador_bolas_paradas', 'bolas_paradas', 1), this.atr(c, 'coach', 'bolas_paradas', 1), t ? atributoFM(this.w, t.id, 'bolas_paradas') : 1) - 10);
  }

  /** Coordenação da academia: chefe de desenvolvimento juvenil (trabalho com jovens) e treinadores do sub-21 e sub-18 (treino). */
  coordenacaoAcademia(c: number): number {
    return 0.5 * this.atr(c, 'chefe_juvenil', 'trabalho_jovens', 10) + 0.25 * this.atr(c, 'treinador_sub21', 'treino', 10) + 0.25 * this.atr(c, 'treinador_sub18', 'treino', 10);
  }

  // ---------------------------------------------------------------- evolução (anual)

  /** Desempenho da época por área (−8 a +8): resultados do clube, evolução dos jovens, finanças e receita. */
  desempenhoArea(c: number, cargo: Cargo, s: number): number {
    const w = this.w, e = w.economia, P = EVOLUCAO_PESSOAS;
    switch (cargo) {
      case 'chefe_juvenil': case 'treinador_sub21': case 'treinador_sub18': case 'olheiro_jovens': return P.jovens_por_ponto * (w.academia?.evolucaoJovens(c) ?? 0);
      case 'chefe_recrutamento': case 'olheiro': return P.staff.recrutamento * s;
      case 'preparador_fisico': case 'fisioterapeuta': case 'medico': case 'cientista': return P.staff.medico * s;
      case 'diretor_financeiro': return e ? P.saude[e.clubes.saude[c]] ?? 0 : 0;
      case 'diretor_comercial': {
        const b = e?.clubes.balancos[c], a = b?.at(-1), o = b?.at(-2);
        return a && o && o.receita > 0 ? P.receita_por_1pc * 100 * (a.receita / o.receita - 1 - P.receita_normal) : 0;
      }
      default: return P.staff.tecnico * s;
    }
  }

  // ---------------------------------------------------------------- mercado (anual)

  /**
   * Fim de época do clube: contratos que acabam renovam (se o orçamento deixar) e a IA tenta melhorar um cargo,
   * com alguém livre ou de um clube mais pequeno (pagando a compensação ao clube de origem).
   */
  epoca(c: number, dia: number, receita: number, orcamento: number, rng: Rng, pagar: (clube: number, valor: number, origem?: number) => void): MembroStaff | null {
    const ms = this.porClube[c] ?? [];
    for (const m of ms) if (m.contratoFim <= dia) { m.contratoFim = dia + rng.int(S.anos[0], S.anos[1]) * 365; m.salario = this.salarioDe(c, m, receita); }
    for (const m of ms) m.idade++;
    const folga = orcamento - this.custo(c);
    if (folga <= 0 || !rng.chance(S.prob_melhoria)) return null;
    const F = this.w.fichas, nv = (m: MembroStaff) => nivelDoOvr(F.ovrDe(m.id)), pp = this.pesoPot(c);
    // O cargo mais fraco (excepto scouts).
    const fraco = ms.filter((m) => m.cargo !== 'olheiro' && m.cargo !== 'olheiro_jovens').sort((a, b) => F.ovrDe(a.id) - F.ovrDe(b.id))[0];
    if (!fraco) return null;
    const rep = this.w.reputacao[c];
    let melhor: { m: MembroStaff; origem: number } | null = null;
    const val = (m: MembroStaff) => nv(m) + this.bonusEstilo(c, m) + pp * nivelDoOvr(F.potDe(m.id)) - pp * nv(m);
    const minimo = nv(fraco) + S.melhoria_minima;
    for (const m of this.livres) if (m.cargo === fraco.cargo && nv(m) >= minimo && (!melhor || val(m) > val(melhor.m))) melhor = { m, origem: -1 };
    if (!melhor && rng.chance(0.3)) {
      // Staff de um clube mais pequeno (amostra).
      for (let k = 0; k < 40; k++) {
        const o = rng.int(0, this.porClube.length - 1);
        if (o === c || this.w.reputacao[o] > rep - 5) continue;
        const m = (this.porClube[o] ?? []).find((x) => x.cargo === fraco.cargo && nv(x) >= minimo);
        if (m && (!melhor || val(m) > val(melhor.m))) melhor = { m, origem: o };
      }
    }
    if (!melhor) return null;
    const sal = this.salarioDe(c, melhor.m, receita);
    const comp = melhor.origem >= 0 ? S.compensacao * melhor.m.salario : 0;
    if (sal - fraco.salario + comp > folga) return null;
    if (melhor.origem >= 0) {
      this.porClube[melhor.origem] = this.porClube[melhor.origem].filter((x) => x !== melhor!.m);
      pagar(c, comp, melhor.origem);
      // O clube de origem repõe o cargo com alguém livre (ou gerado).
      this.porClube[melhor.origem].push(this.gerarMembro(melhor.m.cargo, this.w.reputacao[melhor.origem] - 10, this.w.clubes[melhor.origem].pais, rng, dia, melhor.origem, receita * 0.3));
    } else this.livres = this.livres.filter((x) => x !== melhor!.m);
    // O substituído vai para os livres.
    this.porClube[c] = ms.filter((x) => x !== fraco);
    fraco.clube = -1; fraco.salario = 0;
    this.livres.push(fraco);
    const novo = { ...melhor.m, clube: c, salario: sal, contratoFim: dia + rng.int(S.anos[0], S.anos[1]) * 365 };
    this.porClube[c].push(novo);
    return novo;
  }

  /** Reformas do staff de um clube (70–75; casos especiais até 80). `repor`: o cargo é ocupado por um livre ou por alguém gerado. */
  reformar(c: number, dia: number, repor: boolean, rng: Rng): MembroStaff[] {
    const ms = this.porClube[c] ?? [];
    const sai = ms.filter((m) => reformaSe(this.w.semente, m.id, m.idade, rng));
    if (!sai.length) return sai;
    this.porClube[c] = ms.filter((m) => !sai.includes(m));
    for (const m of sai) {
      m.clube = -1; m.salario = 0;
      if (!repor) continue;
      const v = (x: MembroStaff) => nivelDoOvr(this.w.fichas.ovrDe(x.id)) + this.bonusEstilo(c, x);
      const i = this.livres.reduce((b, x, k) => (x.cargo === m.cargo && x.idade < 68 && (b < 0 || v(x) > v(this.livres[b])) ? k : b), -1);
      const receita = this.w.economia?.clubes.receitaPrevista[c] ?? 0;
      // O melhor livre só entra se valer pelo menos o mesmo que alguém novo da distribuição deste clube (senão os clubes
      // ficavam com os que ninguém quis e a média do mundo descia de geração em geração).
      const cara = this.gerarMembro(m.cargo, this.w.reputacao[c], this.w.clubes[c].pais, rng, dia, c, receita), F = this.w.fichas;
      const usa = i >= 0 && F.ovrDe(this.livres[i].id) >= F.ovrDe(cara.id);
      const novo = usa ? this.livres.splice(i, 1)[0] : cara;
      if (usa) F.apagar(cara.id);
      novo.clube = c; novo.salario = this.salarioDe(c, novo, receita); novo.contratoFim = dia + rng.int(S.anos[0], S.anos[1]) * 365;
      this.porClube[c].push(novo);
    }
    return sai;
  }

  /** Reforma do staff livre (70–75) e reposição da reserva. */
  repor(dia: number) {
    const rng = Rng.de(this.w.semente, 'staff-reforma', dia);
    this.livres = this.livres.filter((m) => !reformaSe(this.w.semente, m.id, m.idade, rng) && !this.w.fichas.desiste(m.id, dia));
    for (const m of this.livres) m.idade++;
    // Reserva acima do limite (ex-jogadores que entram todos os anos): os de menor nível deixam a profissão.
    const alvo = S.livres + S.livres_novos, max = Math.round(alvo * EX_JOGADORES.limite_livres);
    if (this.livres.length > max) {
      const fora = new Set([...this.livres].sort((a, b) => this.w.fichas.ovrDe(a.id) - this.w.fichas.ovrDe(b.id) || a.id.localeCompare(b.id)).slice(0, this.livres.length - max));
      this.livres = this.livres.filter((m) => !fora.has(m));
    }
    if (this.livres.length < alvo) this.gerarLivres(dia, Math.round(((alvo - this.livres.length) * S.livres) / alvo));
  }

  bytes(): number {
    return (this.porClube.reduce((s, x) => s + (x?.length ?? 0), 0) + this.livres.length) * 120;
  }
}

/** staff.csv: id, nome, funcao (cargo), clube, nivel, salario, origem e, opcionalmente, uma coluna por atributo do cargo. */
export function aplicarStaffCsv(sm: StaffMundo, w: World, linhas: Record<string, string>[], dia: number) {
  for (const l of linhas) {
    const c = w.clubes.findIndex((x) => x.id === l.clube);
    const cargo = l.funcao as Cargo;
    if (c < 0 || !CARGOS.includes(cargo)) continue;
    const ms = sm.porClube[c] ?? [];
    const i = ms.findIndex((m) => m.cargo === cargo && m.origem === 'gerado');
    const antigo = i >= 0 ? ms[i] : undefined;
    const fim = l.contrato_fim ? Math.floor(Date.parse(`${l.contrato_fim}T00:00:00Z`) / 864e5) : NaN;
    const m: MembroStaff = {
      id: l.id || `${l.clube}_${cargo}`, nome: l.nome || cargo, cargo, nivel: 10, atributos: {}, salario: Number(l.salario) || (antigo?.salario ?? 0),
      contratoFim: Number.isFinite(fim) && fim > dia ? fim : dia + 2 * 365, clube: c, idade: Number(l.idade) || 45, origem: l.origem === 'real' ? 'real' : 'manual',
    };
    // Com ficha no save (fm<uid>): os 22 atributos, o OVR e o POT vêm dela. Sem ela, do nível e dos atributos da linha.
    const jogo = Object.fromEntries(CARGO_POR_ID[cargo].atributos.filter((a) => Number(l[a]) > 0).map((a) => [a, clamp(Number(l[a]), 1, 20)]));
    ficharMembro(w, m, w.reputacao[c], { uid: Number(/^fm(\d+)$/.exec(m.id)?.[1]) || undefined, nivel: clamp(Number(l.nivel) || 10, 1, 20), jogo });
    if (antigo) { w.fichas.apagar(antigo.id); for (const a of ['contactos', 'prudencia'] as const) if (CARGO_POR_ID[cargo].atributos.includes(a)) m.atributos[a] = clamp(Number(l[a]) || antigo.atributos[a] || m.nivel, 1, 20); }
    const real = w.fichas.uid[w.fichas.linha(m.id)] > 0;
    m.confirmados = [...(l.nome ? ['nome'] : []), ...(l.idade ? ['nascimento'] : []), 'cargo', ...(Number(l.salario) ? ['salario'] : []), ...(Number.isFinite(fim) ? ['contratoFim'] : []),
      ...CARGO_POR_ID[cargo].atributos.filter((a) => Number(l[a]) > 0 || (real && DERIVA_STAFF[a])).map((a) => `atr:${a}`)];
    if (antigo?.estilo) m.estilo = antigo.estilo;
    if ((AREAS_COACH as readonly string[]).includes(l.area)) m.area = l.area as MembroStaff['area'];
    if (cargo === 'diretor_financeiro') m.contactosTipo = (['banca', 'estado', 'laboral', 'futebol'] as const).find((t) => t === l.contactos_tipo) ?? 'banca';
    const area = m.area; sm.completarCargo(m); if (area) m.area = area;
    if (i >= 0) ms[i] = m; else ms.push(m);
    sm.porClube[c] = ms;
  }
}
