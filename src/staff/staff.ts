// Staff (cargos do utilizador): academia, recrutamento, equipa técnica, direcção financeira e comercial. Cada membro tem os
// atributos do seu cargo (1–20) e um "nivel" (a média) para salário e mercado. Gerado por clube; editável em staff.csv.
import { Rng } from '../core/rng.ts';
import { RECUPERACAO_CLUBE as RC } from '../config/condicao.ts';
import { CARGOS, STAFF as S, EFEITOS_STAFF as EF, type Cargo } from '../config/staff.ts';
import { CARGO_POR_ID, AREAS_COACH, type AtributoStaff } from '../config/cargos.ts';
import { ESTILOS_IDS, ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { FILOSOFIA_JOGO as FJ, CARGOS_COM_ESTILO } from '../config/filosofiaJogo.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import { reformaSe } from '../pessoas/carreira.ts';
import { EX_JOGADORES } from '../config/carreiraPessoas.ts';
import { EVOLUCAO_PESSOAS } from '../config/evolucaoPessoas.ts';
import { evoluirAtributos } from '../pessoas/evolucaoPessoas.ts';
import type { World } from '../engine/world.ts';
import type { NegRenovStaff } from './renovacao.ts';
import type { Treinador } from '../coaches/store.ts';
import type { AtributoTreinador } from '../config/treinadores.ts';

export interface MembroStaff {
  id: string;
  nome: string;
  cargo: Cargo;
  nivel: number;
  /** Atributos do cargo (1–20); "estilo" fica em `estilo`. */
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

  salario(c: number, cargo: Cargo, nivel: number, receita: number): number {
    return Math.max(S.salario_minimo, Math.round((receita * S.peso_salario[cargo] * (0.5 + nivel / 20)) / 1000) * 1000);
  }

  gerarMembro(cargo: Cargo, rep: number, pais: string, rng: Rng, dia: number, c: number, receita: number): MembroStaff {
    const base = clamp(S.nivel_base + (S.nivel_por_reputacao * rep) / 100 + rng.normal(0, S.desvio), 1, 20);
    const atributos: Partial<Record<AtributoStaff, number>> = {};
    // O Director Financeiro tem 4 atributos (Prompt 12); o 4.º e o tipo de contactos saem de um gerador à parte, para não
    // mudar a sequência do resto do mundo gerado.
    const extra = Rng.de(Math.round(base * 1000), 'staff-df', this.seq + 1, pais);
    for (const a of CARGO_POR_ID[cargo].atributos) if (a !== 'estilo') atributos[a] = clamp(Math.round((a === 'prudencia' ? extra : rng).normal(base, S.desvio_atributo)), 1, 20);
    const vals = Object.values(atributos) as number[];
    const nivel = clamp(Math.round(vals.reduce((t, x) => t + x, 0) / vals.length), 1, 20);
    const m: MembroStaff = { id: `st${++this.seq}`, nome: nomePessoa(pais, rng), cargo, nivel, atributos, salario: c >= 0 ? this.salario(c, cargo, nivel, receita) : 0,
      contratoFim: dia + rng.int(S.anos[0], S.anos[1]) * 365, clube: c, idade: rng.int(28, 64), origem: 'gerado' };
    if (cargo === 'diretor_financeiro') m.contactosTipo = (['banca', 'estado', 'laboral', 'futebol'] as const)[extra.int(0, 3)];
    if (cargo === 'chefe_juvenil') m.estilo = this.estiloChefeJuvenil(m.id, c);
    else if (CARGO_POR_ID[cargo].atributos.includes('estilo')) {
      let e = ESTILOS_IDS[rng.int(0, ESTILOS_IDS.length - 1)];
      const ex = rng.int(0, 2);
      // Filosofia de jogo (19/12/2026): quem o clube contrata para o staff técnico tem, na maioria, o estilo do clube.
      const doClube = c >= 0 ? this.w.economia?.ia?.estilo?.[c] as IdEstilo | undefined : undefined;
      if (doClube && ESTILO_POR_ID[doClube] && Rng.de(this.seq, 'estilo-clube', c).chance(FJ.staff_mesmo_estilo)) e = doClube;
      m.estilo = { estilo: e, esquema: ESTILO_POR_ID[e].esquemas[ex] };
    }
    if (cargo === 'coach') m.area = AREAS_COACH[rng.int(0, AREAS_COACH.length - 1)];
    return m;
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

  /** Quantos membros de um cargo: olheiros pelo nível do Recrutamento (1 por cada 2 níveis, máx. 5); olheiros de jovens pela reputação; o resto 1. */
  quantos(cargo: Cargo, rep: number, recrutamento: number): number {
    if (cargo === 'olheiro') return clamp(Math.ceil(recrutamento / S.olheiros_por_niveis), 1, S.olheiros_max);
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

  gerarLivres(dia: number, n = S.livres) {
    const w = this.w;
    const rng = Rng.de(w.semente, 'staff-livres', dia);
    for (let k = 0; k < n; k++) {
      const modelo = rng.int(0, w.clubes.length - 1);
      this.livres.push(this.gerarMembro(CARGOS[rng.int(0, CARGOS.length - 1)], w.reputacao[modelo], w.clubes[modelo].pais, rng, dia, -1, 0));
    }
  }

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
    const p = Math.max(this.atr(c, 'preparador_fisico', 'prevencao_lesoes'), this.atr(c, 'fisioterapeuta', 'prevencao_lesoes'));
    return clamp(1 - EF.preparador_fisico * (p - 10), 1 - EF.limite, 1 + EF.limite);
  }

  /** Factor dos dias de lesão: fisioterapia e recuperação de lesões do fisioterapeuta. */
  factorDiasLesao(c: number): number {
    const v = (this.atr(c, 'fisioterapeuta', 'fisioterapia') + this.atr(c, 'fisioterapeuta', 'recuperacao_lesoes')) / 2;
    return clamp(1 - EF.medico * (v - 10), 1 - EF.limite, 1 + EF.limite);
  }

  /** Recuperação da condição entre jogos (18/12/2026): fisioterapia do fisioterapeuta e condição física do preparador físico. */
  factorRecuperacao(c: number): number {
    const v = RC.fisioterapia * (this.atr(c, 'fisioterapeuta', 'fisioterapia') - 10) + RC.condicao_fisica * (this.atr(c, 'preparador_fisico', 'condicao_fisica') - 10);
    return clamp(1 + v, 1 - RC.limite, 1 + RC.limite);
  }

  /** Coach na área "Táctica": soma à parcela do treinador (substitui o antigo analista). */
  bonusAnalista(c: number): number {
    const m = this.membros(c, 'coach')[0];
    return m?.area === 'tactica' ? EF.coach_tactica * ((m.atributos.treino_area ?? 10) - 10) : 0;
  }

  /** Coordenação da academia: chefe de desenvolvimento juvenil (trabalho com jovens) e treinadores do sub-21 e sub-18 (treino). */
  coordenacaoAcademia(c: number): number {
    return 0.5 * this.atr(c, 'chefe_juvenil', 'trabalho_jovens', 10) + 0.25 * this.atr(c, 'treinador_sub21', 'treino', 10) + 0.25 * this.atr(c, 'treinador_sub18', 'treino', 10);
  }

  // ---------------------------------------------------------------- evolução (anual)

  /** Desempenho da época por área (−8 a +8): resultados do clube, evolução dos jovens, finanças e receita. */
  private desempenhoArea(c: number, cargo: Cargo, s: number): number {
    const w = this.w, e = w.economia, P = EVOLUCAO_PESSOAS;
    switch (cargo) {
      case 'chefe_juvenil': case 'treinador_sub21': case 'treinador_sub18': case 'olheiro_jovens': return P.jovens_por_ponto * (w.academia?.evolucaoJovens(c) ?? 0);
      case 'chefe_recrutamento': case 'olheiro': return P.staff.recrutamento * s;
      case 'preparador_fisico': case 'fisioterapeuta': return P.staff.medico * s;
      case 'diretor_financeiro': return e ? P.saude[e.clubes.saude[c]] ?? 0 : 0;
      case 'diretor_comercial': {
        const b = e?.clubes.balancos[c], a = b?.at(-1), o = b?.at(-2);
        return a && o && o.receita > 0 ? P.receita_por_1pc * 100 * (a.receita / o.receita - 1 - P.receita_normal) : 0;
      }
      default: return P.staff.tecnico * s;
    }
  }

  /** Fecho da época: cada membro pode (raramente) subir ou descer de atributos; o nível é a média. */
  evoluir(c: number, s: number, ano: number): [MembroStaff, [string, number][]][] {
    const out: [MembroStaff, [string, number][]][] = [];
    for (const m of this.porClube[c] ?? []) {
      const ev = evoluirAtributos(m.atributos, this.desempenhoArea(c, m.cargo, s), m.idade, Rng.de(this.w.semente, 'evolucao-staff', m.id, ano));
      if (!ev.length) continue;
      // O nível acompanha a média (parte do nível actual: nos reais pode não ser a média exacta).
      const n = Object.keys(m.atributos).length, d = ev.reduce((t, x) => t + x[1], 0) / n;
      if (Math.abs(d) >= 0.4) m.nivel = clamp(m.nivel + Math.sign(d), 1, 20);
      out.push([m, ev]);
    }
    return out;
  }

  // ---------------------------------------------------------------- mercado (anual)

  /**
   * Fim de época do clube: contratos que acabam renovam (se o orçamento deixar) e a IA tenta melhorar um cargo,
   * com alguém livre ou de um clube mais pequeno (pagando a compensação ao clube de origem).
   */
  epoca(c: number, dia: number, receita: number, orcamento: number, rng: Rng, pagar: (clube: number, valor: number, origem?: number) => void): MembroStaff | null {
    const ms = this.porClube[c] ?? [];
    for (const m of ms) if (m.contratoFim <= dia) { m.contratoFim = dia + rng.int(S.anos[0], S.anos[1]) * 365; m.salario = this.salario(c, m.cargo, m.nivel, receita); }
    for (const m of ms) m.idade++;
    const folga = orcamento - this.custo(c);
    if (folga <= 0 || !rng.chance(S.prob_melhoria)) return null;
    // O cargo mais fraco (excepto scouts).
    const fraco = ms.filter((m) => m.cargo !== 'olheiro' && m.cargo !== 'olheiro_jovens').sort((a, b) => a.nivel - b.nivel)[0];
    if (!fraco) return null;
    const rep = this.w.reputacao[c];
    let melhor: { m: MembroStaff; origem: number } | null = null;
    const val = (m: MembroStaff) => m.nivel + this.bonusEstilo(c, m);
    for (const m of this.livres) if (m.cargo === fraco.cargo && m.nivel >= fraco.nivel + S.melhoria_minima && (!melhor || val(m) > val(melhor.m))) melhor = { m, origem: -1 };
    if (!melhor && rng.chance(0.3)) {
      // Staff de um clube mais pequeno (amostra).
      for (let k = 0; k < 40; k++) {
        const o = rng.int(0, this.porClube.length - 1);
        if (o === c || this.w.reputacao[o] > rep - 5) continue;
        const m = (this.porClube[o] ?? []).find((x) => x.cargo === fraco.cargo && x.nivel >= fraco.nivel + S.melhoria_minima);
        if (m && (!melhor || val(m) > val(melhor.m))) melhor = { m, origem: o };
      }
    }
    if (!melhor) return null;
    const sal = this.salario(c, melhor.m.cargo, melhor.m.nivel, receita);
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
      const v = (x: MembroStaff) => x.nivel + this.bonusEstilo(c, x);
      const i = this.livres.reduce((b, x, k) => (x.cargo === m.cargo && x.idade < 68 && (b < 0 || v(x) > v(this.livres[b])) ? k : b), -1);
      const receita = this.w.economia?.clubes.receitaPrevista[c] ?? 0;
      const novo = i >= 0 ? this.livres.splice(i, 1)[0] : this.gerarMembro(m.cargo, this.w.reputacao[c] - 5, this.w.clubes[c].pais, rng, dia, c, receita);
      novo.clube = c; novo.salario = this.salario(c, novo.cargo, novo.nivel, receita); novo.contratoFim = dia + rng.int(S.anos[0], S.anos[1]) * 365;
      this.porClube[c].push(novo);
    }
    return sai;
  }

  /** Reforma do staff livre (70–75) e reposição da reserva. */
  repor(dia: number) {
    const rng = Rng.de(this.w.semente, 'staff-reforma', dia);
    this.livres = this.livres.filter((m) => !reformaSe(this.w.semente, m.id, m.idade, rng));
    for (const m of this.livres) m.idade++;
    // Reserva acima do limite (ex-jogadores que entram todos os anos): os de menor nível deixam a profissão.
    const max = Math.round(S.livres * EX_JOGADORES.limite_livres);
    if (this.livres.length > max) {
      const fora = new Set([...this.livres].sort((a, b) => a.nivel - b.nivel || a.id.localeCompare(b.id)).slice(0, this.livres.length - max));
      this.livres = this.livres.filter((m) => !fora.has(m));
    }
    if (this.livres.length < S.livres) this.gerarLivres(dia, S.livres - this.livres.length);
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
    // Atributo em falta: o do membro gerado que substitui (ex.: quantidade do scout, que o FM não tem), senão o nível.
    const fim = l.contrato_fim ? Math.floor(Date.parse(`${l.contrato_fim}T00:00:00Z`) / 864e5) : NaN;
    const m: MembroStaff = {
      id: l.id || `${l.clube}_${cargo}`, nome: l.nome || cargo, cargo, nivel: clamp(Number(l.nivel) || 10, 1, 20),
      atributos: Object.fromEntries(CARGO_POR_ID[cargo].atributos.filter((a) => a !== 'estilo').map((a) => [a, clamp(Number(l[a]) || antigo?.atributos[a] || Number(l.nivel) || 10, 1, 20)])), salario: Number(l.salario) || (antigo?.salario ?? 0),
      contratoFim: Number.isFinite(fim) && fim > dia ? fim : dia + 2 * 365, clube: c, idade: Number(l.idade) || 45, origem: l.origem === 'real' ? 'real' : 'manual',
    };
    m.confirmados = [...(l.nome ? ['nome'] : []), ...(l.idade ? ['nascimento'] : []), 'cargo', ...(Number(l.salario) ? ['salario'] : []), ...(Number.isFinite(fim) ? ['contratoFim'] : []),
      ...CARGO_POR_ID[cargo].atributos.filter((a) => Number(l[a]) > 0).map((a) => `atr:${a}`)];
    if (antigo?.estilo) m.estilo = antigo.estilo;
    else if (cargo === 'chefe_juvenil') m.estilo = sm.estiloChefeJuvenil(m.id, c);
    if (cargo === 'coach') m.area = (AREAS_COACH as readonly string[]).includes(l.area) ? (l.area as MembroStaff['area']) : antigo?.area;
    if (cargo === 'diretor_financeiro') m.contactosTipo = (['banca', 'estado', 'laboral', 'futebol'] as const).find((t) => t === l.contactos_tipo) ?? 'banca';
    if (i >= 0) ms[i] = m; else ms.push(m);
    sm.porClube[c] = ms;
  }
}
