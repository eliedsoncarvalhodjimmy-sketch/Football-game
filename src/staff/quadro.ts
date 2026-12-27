// Quadro alargado (Prompt 30): as pessoas do save sem um dos lugares do jogo (o 2.º adjunto, os outros treinadores,
// fisioterapeutas, analistas, equipas secundárias…). Só listas simples; a ficha está em World.fichas. Podem passar a titulares
// ou ser contratadas; o salário delas já está na rubrica «Outros salários».
import { Rng } from '../core/rng.ts';
import { STAFF as S, type Cargo } from '../config/staff.ts';
import { CARGOS_DO_GRUPO, FUNCAO_FM, FUNCOES_FM_LISTA, GRUPO_DO_CARGO, NOVOS_STAFF as NV, type GrupoStaff } from '../config/staffOvr.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import { reformaSe } from '../pessoas/carreira.ts';
import { fichasFm } from '../fm27/fichasStaff.ts';
import { fichar, ficharReal, sincMembro } from './ligacao.ts';
import type { MembroStaff } from './staff.ts';
import type { World } from '../engine/world.ts';

export interface PessoaQuadro { id: string; nome: string; pais: string; clube: number; funcao: number; sec: number; idade: number; salario: number; fim: number; real: boolean }
export const grupoDaFuncao = (f: number): GrupoStaff => FUNCAO_FM[FUNCOES_FM_LISTA[f]];
export const nomeFuncao = (f: number) => { const s = FUNCOES_FM_LISTA[f]; return s.charAt(0).toUpperCase() + s.slice(1); };
const funcaoDoCargo = (c: Cargo) => FUNCOES_FM_LISTA.findIndex((f) => FUNCAO_FM[f] === GRUPO_DO_CARGO[c]);
const LISTAS = ['ids', 'nomes', 'paises', 'clube', 'funcao', 'sec', 'idade', 'salario', 'fim'] as const;

export class QuadroStaff {
  ids: string[] = []; nomes: string[] = []; paises: string[] = [];
  /** Clube (−1: sem clube no jogo), função do FM, equipa secundária (1), idade, salário anual e fim do contrato. */
  clube: number[] = []; funcao: number[] = []; sec: number[] = []; idade: number[] = []; salario: number[] = []; fim: number[] = [];
  private seq = 0;
  /** Sobe quando alguém entra, sai ou muda (cache dos efeitos, src/staff/efeitos.ts). */
  versao = 0;

  constructor(public w: World) {}
  get n() { return this.ids.length; }

  pessoa(i: number): PessoaQuadro {
    return { id: this.ids[i], nome: this.nomes[i], pais: this.paises[i], clube: this.clube[i], funcao: this.funcao[i], sec: this.sec[i], idade: this.idade[i], salario: this.salario[i], fim: this.fim[i], real: this.ids[i].startsWith('fm') };
  }
  indice(id: string) { return this.ids.indexOf(id); }
  doClube(c: number): number[] { const r: number[] = []; for (let i = 0; i < this.clube.length; i++) if (this.clube[i] === c) r.push(i); return r; }
  /** Linhas por clube (uma passagem). */
  porClube(): Map<number, number[]> { const m = new Map<number, number[]>(); this.clube.forEach((c, i) => { (m.get(c) ?? m.set(c, []).get(c)!).push(i); }); return m; }

  private por(p: Omit<PessoaQuadro, 'real'>, i = this.ids.length) {
    this.versao++;
    this.ids[i] = p.id; this.nomes[i] = p.nome; this.paises[i] = p.pais; this.clube[i] = p.clube; this.funcao[i] = p.funcao; this.sec[i] = p.sec; this.idade[i] = p.idade; this.salario[i] = p.salario; this.fim[i] = p.fim;
  }
  private apagar(i: number) { this.versao++; const u = this.ids.length - 1; for (const k of LISTAS) { const l = this[k] as unknown[]; l[i] = l[u]; l.length = u; } }

  salarioDe(c: number, f: number, ovr: number): number {
    const cargo = CARGOS_DO_GRUPO[grupoDaFuncao(f)]?.[0] ?? 'coach';
    return c < 0 ? 0 : Math.max(S.salario_minimo, Math.round(0.5 * (this.w.economia?.staff.salario(c, cargo, ovr, this.w.economia.clubes.receitaPrevista[c] ?? 0) ?? 0) / 1000) * 1000);
  }

  /** Enche o quadro com toda a gente do save que ainda não está no mundo. */
  iniciar(dia: number, anos = 0) {
    const w = this.w, usados = new Set<number>();
    for (const [, i] of w.fichas.todas()) if (w.fichas.uid[i]) usados.add(w.fichas.uid[i]);
    const idx = new Map(w.clubes.map((c, i) => [c.id, i]));
    for (const f of fichasFm().values()) {
      if (usados.has(f.uid)) continue;
      const id = `fm${f.uid}`, c = f.clube ? idx.get(f.clube) ?? -1 : -1, i = ficharReal(w, id, f), rng = Rng.de(w.semente, 'quadro', id);
      let fim = f.fim; while (fim <= dia) fim = Math.max(fim, dia) + rng.int(1, 3) * 365;
      this.por({ id, nome: f.nome, pais: f.pais, clube: c, funcao: f.funcao, sec: f.sec ? 1 : 0, idade: f.idade + anos, salario: f.salario || this.salarioDe(c, f.funcao, w.fichas.ovr[i]), fim });
    }
  }

  /** Tira a pessoa do quadro para um lugar do jogo (o cargo tem de ser da função dela, salvo `cargo` à escolha). */
  tirar(id: string, cargo: Cargo | undefined, dia: number): MembroStaff | null {
    const i = this.indice(id);
    if (i < 0) return null;
    const p = this.pessoa(i), cg = cargo ?? CARGOS_DO_GRUPO[grupoDaFuncao(p.funcao)]?.[0];
    if (!cg) return null;
    this.apagar(i);
    const m: MembroStaff = { id: p.id, nome: p.nome, cargo: cg, nivel: 10, atributos: {}, salario: p.salario, contratoFim: Math.max(p.fim, dia + 1), clube: p.clube, idade: p.idade, origem: p.real ? 'real' : 'gerado', ...(p.pais ? { pais: p.pais } : {}) };
    sincMembro(this.w, m);
    this.w.economia?.staff.completarCargo(m);
    return m;
  }

  /** Um membro do staff passa para o quadro alargado do clube dele. */
  receber(m: MembroStaff) {
    this.por({ id: m.id, nome: m.nome, pais: m.pais ?? (m.clube >= 0 ? this.w.clubes[m.clube].pais : ''), clube: m.clube, funcao: funcaoDoCargo(m.cargo), sec: m.cargo === 'treinador_sub21' || m.cargo === 'treinador_sub18' ? 1 : 0, idade: m.idade, salario: m.salario, fim: m.contratoFim });
  }

  /** Uma vez por ano: idade, renovações, reformas e quem deixa a profissão; no lugar entra gente nova (o clube não fica sem ninguém). */
  anual(dia: number) {
    const w = this.w, F = w.fichas, rng = Rng.de(w.semente, 'quadro-ano', dia);
    for (let i = this.n - 1; i >= 0; i--) {
      this.idade[i]++;
      const l = F.linha(this.ids[i]), c = this.clube[i];
      if (this.fim[i] <= dia) { this.fim[i] = dia + rng.int(1, 3) * 365; if (c >= 0) this.salario[i] = Math.round((this.salario[i] + this.salarioDe(c, this.funcao[i], F.ovr[l])) / 2); }
      if (!reformaSe(w.semente, this.ids[i], this.idade[i], rng) && !F.deixa(l, this.idade[i], rng)) continue;
      F.apagar(this.ids[i]);
      if (c < 0) { this.apagar(i); continue; }
      const f = this.funcao[i], id = `qs${++this.seq}`, pais = w.clubes[c].pais, idade = rng.int(NV.idade[0], NV.idade[1]);
      const li = fichar(w, id, grupoDaFuncao(f), { rep: w.reputacao[c], idade, secundaria: !!this.sec[i] });
      this.por({ id, nome: nomePessoa(pais, rng), pais, clube: c, funcao: f, sec: this.sec[i], idade, salario: this.salarioDe(c, f, F.ovr[li]), fim: dia + rng.int(1, 3) * 365 }, i);
    }
  }
}
