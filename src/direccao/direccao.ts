// Direcção dos clubes (Prompt 16, Bloco A; DECISIONS 269): cada clube das ligas tem Presidente e Director Desportivo.
// Vêm do FM27 (direccao.csv do pacote) quando existem; os outros geram-se (determinístico: semente + clube) e ficam
// marcados "gerado". O presidente dá o tom (orçamento, dívida, paciência, ídolos, objectivo); o DD conduz o mercado da
// IA (ver mercado.ts e valor.ts). No clube do utilizador o presidente é o próprio utilizador (modo Dono) e o DD é
// contratado por ele. Mudanças no fim de época (despedimento, reforma, eleições) e quando o clube muda de dono.
import { Rng } from '../core/rng.ts';
import { DD_ACEITA,
  ARQUETIPOS_PRESIDENTE, ATRIBUTOS_DD, EFEITO_PRESIDENTE, GERACAO_DIRECCAO as G, MUDANCAS_DIRECCAO as MD, NOME_ARQ_PRESIDENTE,
  PESOS_ARQ_PRESIDENTE, type ArquetipoPresidente, type AtributoDD,
} from '../config/direccao.ts';
import { ficharDD } from '../staff/ligacao.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import type { World } from '../engine/world.ts';
import type { Economia } from '../economia/motorEconomico.ts';

export interface Presidente {
  id: string; nome: string; idade: number; pais: string;
  /** null: o utilizador (modo Dono), sem efeitos automáticos. */
  arquetipo: ArquetipoPresidente | null;
  reputacao: number; desde: number; origem: 'fm27' | 'gerado' | 'utilizador';
}

export interface DirectorDesportivo {
  id: string; nome: string; idade: number; pais: string;
  /** Atributos do cargo e nível (1–20), tirados da ficha (World.fichas). */
  atributos: Record<AtributoDD, number>;
  nivel?: number;
  reputacao: number; desde: number; origem: 'fm27' | 'gerado';
}

export interface RegistoDireccao { dia: number; texto: string }

const NEUTRO = { orcamento: 1, divida: 0, paciencia: 1, idolo: 1, objectivo: 0, pressao: 0 };

/** Nível do DD (1–20), do OVR. */
export const nivelDD = (d: DirectorDesportivo) => d.nivel ?? Math.round(ATRIBUTOS_DD.reduce((s, a) => s + d.atributos[a], 0) / ATRIBUTOS_DD.length);

export class Direccao {
  presidentes: (Presidente | undefined)[] = [];
  dds: (DirectorDesportivo | undefined)[] = [];
  /** DD sem clube (despedidos e gerados por época), que os clubes contratam. */
  livres: DirectorDesportivo[] = [];
  /** Histórico da direcção de cada clube (entradas, saídas, porquê). */
  historico = new Map<number, RegistoDireccao[]>();
  /** Clube do utilizador (31/12/2026): o que o director faz sem perguntar e o que já fez (src/direccao/trabalho.ts). */
  autonomia = { renovacoes: false, colocar: false };
  feito: { dia: number; texto: string }[] = [];
  private csv = new Map<string, Record<string, string>[]>();
  private seq = 0;

  constructor(public w: World, public e: Economia, linhas: Record<string, string>[] = []) {
    for (const l of linhas) (this.csv.get(l.clube) ?? this.csv.set(l.clube, []).get(l.clube)!).push(l);
  }

  /** Garante presidente e DD em todos os clubes das ligas (dia: data de entrada dos gerados). */
  garantir(dia: number) {
    const w = this.w;
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) this.garantirClube(c, dia);
    // DD livres desde o início (o utilizador pode contratar logo na primeira época).
    if (!this.livresIniciais) {
      this.livresIniciais = true;
      const rng = Rng.de(w.semente, 'dd-livres', 'inicio');
      for (let k = 0; k < MD.dd_livres; k++) this.livres.push(this.gerarDD(rng.int(15, 95), w.clubes[rng.int(0, w.clubes.length - 1)].pais, dia, rng));
    }
  }
  private livresIniciais = false;

  garantirClube(c: number, dia: number) {
    if (!this.presidentes[c]) this.presidentes[c] = this.presidenteInicial(c, dia);
    if (!this.dds[c] && this.w.motor?.clubeUtilizador !== c) this.dds[c] = this.ddInicial(c, dia);
  }

  presidente(c: number): Presidente | undefined { return this.presidentes[c]; }
  dd(c: number): DirectorDesportivo | undefined { return this.dds[c]; }

  /** Efeitos do arquétipo do presidente (neutros no clube do utilizador ou sem presidente). */
  efeito(c: number) {
    const a = this.presidentes[c]?.arquetipo;
    return a ? EFEITO_PRESIDENTE[a] : NEUTRO;
  }

  /** Atributo do DD centrado: (valor − 10) / 10, entre −0,9 e +1 (0 sem DD). */
  ddN(c: number, a: AtributoDD): number {
    const d = this.dds[c];
    return d ? (d.atributos[a] - 10) / 10 : 0;
  }

  registar(c: number, dia: number, texto: string) {
    const h = this.historico.get(c) ?? this.historico.set(c, []).get(c)!;
    h.push({ dia, texto });
    if (h.length > 30) h.splice(0, h.length - 30);
    this.e.registar(dia, c, 'direccao', texto);
  }

  // ---------------------------------------------------------------- geração e dados reais

  private linhaCsv(c: number, cargo: string) { return this.csv.get(this.w.clubes[c].id)?.find((l) => l.cargo === cargo); }

  private presidenteInicial(c: number, dia: number): Presidente {
    const k = this.w.clubes[c], l = this.linhaCsv(c, 'presidente');
    const rng = Rng.de(this.w.semente, 'presidente', k.id);
    if (l) {
      const arq = (ARQUETIPOS_PRESIDENTE as readonly string[]).includes(l.arquetipo) ? (l.arquetipo as ArquetipoPresidente) : this.sortearArquetipo(c, rng);
      return { id: `${k.id}_pres`, nome: l.nome, idade: Number(l.idade) || rng.int(G.idade_presidente[0], G.idade_presidente[1]), pais: l.pais || k.pais, arquetipo: arq, reputacao: Number(l.reputacao) || Math.round(this.w.reputacao[c]), desde: dia - rng.int(0, 8) * 365, origem: 'fm27' };
    }
    return this.gerarPresidente(c, dia - rng.int(0, 8) * 365, rng);
  }

  private ddInicial(c: number, dia: number): DirectorDesportivo {
    const k = this.w.clubes[c], l = this.linhaCsv(c, 'dd');
    const rng = Rng.de(this.w.semente, 'dd', k.id);
    if (l) {
      const d: DirectorDesportivo = { id: `${k.id}_dd`, nome: l.nome, idade: Number(l.idade) || rng.int(G.idade_dd[0], G.idade_dd[1]), pais: l.pais || k.pais, atributos: {} as DirectorDesportivo['atributos'], reputacao: Number(l.reputacao) || Math.round(this.w.reputacao[c]), desde: dia - rng.int(0, 5) * 365, origem: 'fm27' };
      ficharDD(this.w, d, this.w.reputacao[c], { uid: Number(l.fm_uid) || undefined });
      return d;
    }
    return this.gerarDD(this.w.reputacao[c], k.pais, dia - rng.int(0, 5) * 365, rng, `${k.id}_dd`);
  }

  sortearArquetipo(c: number, rng: Rng): ArquetipoPresidente {
    const tipo = this.e.donos[c]?.tipo ?? 'familia';
    const pesos = ARQUETIPOS_PRESIDENTE.map((a) => PESOS_ARQ_PRESIDENTE[tipo]?.[a] ?? 1);
    let r = rng.next() * pesos.reduce((s, x) => s + x, 0);
    for (let i = 0; i < pesos.length; i++) if ((r -= pesos[i]) < 0) return ARQUETIPOS_PRESIDENTE[i];
    return 'prudente';
  }

  gerarPresidente(c: number, desde: number, rng: Rng): Presidente {
    const k = this.w.clubes[c];
    return { id: `${k.id}_pres${++this.seq}`, nome: nomePessoa(k.pais, rng), idade: rng.int(G.idade_presidente[0], G.idade_presidente[1]), pais: k.pais, arquetipo: this.sortearArquetipo(c, rng), reputacao: Math.round(Math.max(1, Math.min(100, this.w.reputacao[c] + rng.normal(0, 8)))), desde, origem: 'gerado' };
  }

  gerarDD(rep: number, pais: string, desde: number, rng: Rng, id?: string): DirectorDesportivo {
    const d: DirectorDesportivo = { id: id ?? `dd${++this.seq}`, nome: nomePessoa(pais, rng), idade: rng.int(G.idade_dd[0], G.idade_dd[1]), pais, atributos: {} as DirectorDesportivo['atributos'], reputacao: 0, desde, origem: 'gerado' };
    ficharDD(this.w, d, rep);
    d.reputacao = Math.round(Math.max(1, Math.min(100, nivelDD(d) * 5 + rng.normal(0, 5))));
    return d;
  }

  // ---------------------------------------------------------------- utilizador

  /** Clube do utilizador: o presidente é ele (modo Dono). */
  presidenteUtilizador(c: number, nome: string, dia: number) {
    const antigo = this.presidentes[c];
    this.presidentes[c] = { id: 'utilizador', nome, idade: 0, pais: this.w.clubes[c].pais, arquetipo: null, reputacao: Math.round(this.w.reputacao[c]), desde: dia, origem: 'utilizador' };
    this.registar(c, dia, `${nome} assume a presidência${antigo && antigo.origem !== 'utilizador' ? ` (sucede a ${antigo.nome})` : ''}`);
  }

  /** O utilizador despede o DD (fica sem DD até contratar outro). */
  despedirDD(c: number, dia: number, motivo: string) {
    const d = this.dds[c];
    if (!d) return;
    this.dds[c] = undefined;
    this.livres.push(d);
    this.registar(c, dia, `${d.nome} deixa de ser director desportivo (${motivo})`);
  }

  /** Contrata um DD livre (ou substitui o actual, que vai para os livres). */
  contratarDD(c: number, id: string, dia: number, motivo: string): DirectorDesportivo | null {
    const i = this.livres.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const [d] = this.livres.splice(i, 1);
    const antigo = this.dds[c];
    if (antigo) { this.livres.push(antigo); this.registar(c, dia, `${antigo.nome} sai de director desportivo`); }
    d.desde = dia;
    this.dds[c] = d;
    this.registar(c, dia, `${d.nome} é o novo director desportivo (OVR ${this.w.fichas.ovrDe(d.id)}; ${motivo})`);
    return d;
  }

  // ---------------------------------------------------------------- mudanças

  /** O clube muda de dono: o novo dono escolhe o seu presidente. */
  donoNovo(c: number, dia: number, rng: Rng) {
    if (this.presidentes[c]?.origem === 'utilizador') return;
    const antigo = this.presidentes[c];
    const p = this.gerarPresidente(c, dia, rng);
    this.presidentes[c] = p;
    this.registar(c, dia, `o novo dono nomeia ${p.nome} presidente (${NOME_ARQ_PRESIDENTE[p.arquetipo!]})${antigo ? `; sai ${antigo.nome}` : ''}`);
  }

  /** Fim de época: idades, DD livres, despedimentos (objectivo falhado), reformas e eleições. */
  fecharEpoca(dia: number, ano: number, clubeUtil: number) {
    const w = this.w, s = this.e.clubes;
    this.garantir(dia);
    for (const d of this.livres) d.idade++;
    // DD livres desta época (gerados por reputação variada).
    const rngL = Rng.de(w.semente, 'dd-livres', ano);
    this.livres = this.livres.filter((d) => d.idade < MD.dd_reforma + 3).slice(-60);
    for (let k = 0; k < MD.dd_livres; k++) this.livres.push(this.gerarDD(rngL.int(15, 95), w.clubes[rngL.int(0, w.clubes.length - 1)].pais, dia, rngL));
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const rng = Rng.de(w.semente, 'direccao-ano', w.clubes[c].id, ano);
      const p = this.presidentes[c]!, d = this.dds[c];
      if (p.origem !== 'utilizador') {
        p.idade++;
        const eleicoes = this.e.donos[c]?.tipo === 'adeptos' && (ano - Math.floor(p.desde / 365.25 + 1970)) % MD.eleicoes_anos === 0;
        const reforma = p.idade >= MD.presidente_reforma && rng.chance(MD.presidente_reforma_prob);
        const perde = eleicoes && s.objectivoFalhado[c] > 0 && rng.chance(MD.eleicoes_perde);
        if (reforma || perde) {
          const novo = this.gerarPresidente(c, dia, rng);
          this.presidentes[c] = novo;
          this.registar(c, dia, `${p.nome} ${reforma ? 'deixa a presidência (reforma)' : 'perde as eleições'}; ${novo.nome} é o novo presidente (${NOME_ARQ_PRESIDENTE[novo.arquetipo!]})`);
        }
      }
      if (!d) { if (c !== clubeUtil) this.substituirDD(c, dia, rng, 'vaga'); continue; }
      d.idade++;
      if (c === clubeUtil) continue; // o utilizador decide o seu DD
      const anos = (dia - d.desde) / 365;
      const pac = this.efeito(c).paciencia;
      if (d.idade >= MD.dd_reforma && rng.chance(MD.dd_reforma_prob)) {
        this.dds[c] = undefined;
        this.registar(c, dia, `${d.nome} reforma-se aos ${d.idade} anos`);
        this.substituirDD(c, dia, rng, 'reforma do anterior');
      } else if (s.objectivoFalhado[c] > 0 && anos >= MD.dd_despede_anos && rng.chance(MD.dd_despede_prob * Math.max(0.2, 2 - pac))) {
        this.dds[c] = undefined;
        this.livres.push(d);
        this.registar(c, dia, `o presidente ${this.presidentes[c]!.nome} despede o director desportivo ${d.nome} (objectivo "${this.e.objectivos[c] ?? '—'}" falhado)`);
        this.substituirDD(c, dia, rng, 'o presidente quer outro rumo', d.id);
      }
    }
  }

  /** Contrata o melhor DD livre que aceita o clube (reputação do DD até ao clube + 15); sem nenhum, gera um. */
  private substituirDD(c: number, dia: number, rng: Rng, motivo: string, excluir?: string) {
    const rep = this.w.reputacao[c], F = this.w.fichas, pp = this.e.staff.pesoPot(c);
    const cands = this.livres.filter((x) => x.id !== excluir && x.reputacao <= rep + DD_ACEITA).sort((a, b) => F.ovrDe(b.id) + pp * F.potDe(b.id) - F.ovrDe(a.id) - pp * F.potDe(a.id) || a.id.localeCompare(b.id));
    const d = cands[0] ?? this.gerarDD(rep, this.w.clubes[c].pais, dia, rng);
    if (cands[0]) this.livres.splice(this.livres.indexOf(d), 1);
    d.desde = dia;
    this.dds[c] = d;
    this.registar(c, dia, `${d.nome} é o novo director desportivo (OVR ${this.w.fichas.ovrDe(d.id)}; ${motivo})`);
  }
}
