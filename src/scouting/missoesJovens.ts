// Missões do olheiro de jovens (plano juvenil, bloco 3; Prompt 36): o clube escolhe país, posição, idade máxima, perfil e
// duração (1, 3, 6 ou 9 meses), paga por semana conforme a zona e recebe um relatório no fim de cada mês. Cada relatório
// sai da classe real do país (Juventude.livres): o olheiro observa 4 + 14 × F jovens e traz os melhores pelo potencial
// percebido — até 6 sem clube e até 2 das academias do jogo — acima da mediana dos nossos sub-18. Nunca cria jogadores: o
// jovem só entra no mundo quando assina.
import { marcarNossaAcademia } from '../academia/nossaAcademia.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import { elegivel, recusaPolitica, temPolitica } from '../mercado/politicaClube.ts';
import { Rng, hash32 } from '../core/rng.ts';
import { POSICOES } from '../config/papeis.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import { PAISES_SCOUT, MISSOES as M, CUSTO_SEMANA as CS } from '../config/scoutingJovem.ts';
import { COMPENSACAO as CO } from '../config/academia.ts';
import { qualidadesPerfil } from '../players/gerador.ts';
import { CFG36 as S, amostrar, escolher, erroPercebido, observados, probAceitar, subirFamiliaridade, organizacao, fraccaoLivre, type Olheiro36 } from '../academia/olheirosJovens.ts';
import { chaveJovem, refJovem, type RefJovem } from '../academia/juventude.ts';
import { factorRealizacao, mediaPa, desvioPa, tTruncada, universo, paParaPotencial } from '../academia/classeNacional.ts';
import { coberturaScouting } from '../economia/infra23Motor.ts';
import { corpoJogador, type Academia } from '../academia/academia.ts';
import { N_ATR, IDX } from '../config/atributos.ts';
import type { MembroStaff } from '../staff/staff.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export type PosicaoMissao = (typeof M.posicoes)[number];
const GRUPO_POS: Record<PosicaoMissao, string[] | null> = {
  Todas: null, 'Guarda-redes': ['GR'], Defesas: ['DC', 'DD', 'DE', 'ALD', 'ALE'], 'Médios': ['MDC', 'MC', 'MO'], 'Avançados': ['ED', 'EE', 'PL'],
};
export interface Missao {
  id: number;
  clube: number;
  olheiro: string;
  pais: string;
  posicao: PosicaoMissao;
  semanas: number;
  /** Duração em meses (missões desde 24/12/2026); sem ela, missão antiga com um só relatório no fim. */
  meses?: number;
  /** Dias dos relatórios mensais já entregues. */
  relatorios?: number[];
  inicio: number;
  fim: number;
  custo: number;
  estado: 'em curso' | 'concluida';
  /** Relatório eliminado pelo utilizador depois de o ler (18/12/2026): deixa de aparecer; os nomes continuam contratáveis. */
  arquivada?: boolean;
  /** Filtros do pedido (Prompt 36): idade máxima e qualidade do perfil. */
  idadeMax?: number;
  perfil?: string;
  /** Nomes do relatório e os intervalos vistos pelo olheiro. */
  nomes: NomeRelatorio[];
  /** Por relatório: jovens observados e, se veio curto, porquê. */
  resumos?: { n: number; motivo?: string }[];
}

export interface NomeRelatorio {
  /** Jogador da PlayerStore; −1 enquanto o jovem por descobrir não assinar por ninguém. */
  jogador: number;
  ovr: [number, number];
  pt: [number, number];
  rel?: number;
  /** Prompt 36 — jovem da classe do país («BRA:2027:12») e quem é (o jogo só o cria quando assina). */
  chave?: string;
  ficha?: { nome: string; pos: string; nasc: number; altura: number; peso: number; pais: string; destaque: string | null };
  /** PA percebido e o seu «±» (desenham o intervalo; o real só serve para medir o olheiro mais tarde). */
  vista?: number;
  erro?: number;
  /** PA real no dia do relatório (memória da avaliação: nunca se mostra). */
  real?: number;
  dia?: number;
  /** «Observar melhor»: dia em que chega a nova avaliação e quantas já houve. */
  seguirAte?: number;
  vezes?: number;
  /** Dia em que nos recusou / em que o contratámos. */
  recusou?: number;
  contratado?: number;
}

export interface LinhaMissao {
  jogador: number;
  nome: string;
  posicao: string;
  nascimento: number;
  idade: number;
  altura: number;
  peso: number;
  ovr: [number, number];
  pt: [number, number];
  clube: string;
  /** Qualidade típica do país em que se destaca (se seguir o perfil). */
  destaque: string | null;
  estado: 'disponivel' | 'contratado' | 'indisponivel' | 'recusou';
  /** Texto do estado («assinou pelo …»). */
  nota: string | null;
  livre: boolean;
}
export interface JovemPorDescobrir { chance: number; rivais: string[] }
export interface BalancoOlheiro { relatorios: number; nomes: number; contratados: number; principal: number; erro: number | null; razoes: string[] }

/** Resposta quando o jovem não aceita o convite. */
export const RECUSA = 'o jovem e a família preferiram não vir';
/** Cauda da distribuição do potencial (t truncada), ordenada: uma vez por sessão, sempre igual. */
let cauda: Float64Array | null = null;
function caudaT(): Float64Array {
  if (!cauda) { const r = Rng.de(0, 'cauda-t36'); cauda = Float64Array.from({ length: 40000 }, () => tTruncada(r)).sort(); }
  return cauda;
}

export class MissoesJovens {
  missoes: Missao[] = [];
  /** Jogadores gerados por missões (fora do mundo): clube local e dia limite para contratar. */
  externos = new Map<number, { clubeLocal: string; ate: number }>();
  private seq = 0;
  /** Familiaridade de cada olheiro com cada país («id|PAÍS» → 0–1). */
  familiaridade = new Map<string, number>();
  /** Jovens que os olheiros do clube já viram num país («clube|PAÍS» → chaves compactas): não se repetem. */
  vistos = new Map<string, number[]>();

  constructor(public w: World, public ac: Academia) {}

  olheiros(c: number): MembroStaff[] { return this.w.economia?.staff.membros(c, 'olheiro_jovens') ?? []; }
  activas(c: number): Missao[] { return this.missoes.filter((m) => m.clube === c && m.estado === 'em curso'); }
  /** Olheiros de jovens sem missão. */
  livres(c: number): MembroStaff[] { const ocup = new Set(this.activas(c).map((m) => m.olheiro)); return this.olheiros(c).filter((o) => !ocup.has(o.id)); }

  /** Custo por semana para o clube `c` (zona do país de destino; relativo ao continente do clube). */
  custoSemana(c: number, pais: string): number {
    const casa = this.w.clubes[c].pais;
    if (pais === casa) return CS.proprio_pais;
    const z = PAISES_SCOUT[pais]?.zona ?? 'europa';
    const europeu = CONFEDERACAO_PAIS[casa] === 'UEFA';
    if (europeu) return CS[z];
    const zonaCasa = PAISES_SCOUT[casa]?.zona;
    if (z === zonaCasa) return CS.proprio_continente;
    return z === 'europa' ? CS.america : CS[z];
  }

  custo(c: number, pais: string, semanas: number): number { return this.custoSemana(c, pais) * semanas; }

  /** Envia um olheiro de jovens. Devolve a missão ou o motivo da recusa. */
  enviar(c: number, o: { pais: string; posicao: PosicaoMissao; semanas?: number; meses?: number; idadeMax?: number; perfil?: string; olheiro?: string }, dia: number): Missao | string {
    if (!PAISES_SCOUT[o.pais]) return 'país sem rede de scouting';
    if (o.meses !== undefined) { if (!(M.duracoes_meses as readonly number[]).includes(o.meses)) return 'duração inválida'; }
    else if (!(M.duracoes as readonly number[]).includes(o.semanas ?? -1)) return 'duração inválida';
    const semanas = o.meses !== undefined ? Math.round((o.meses * M.dias_por_mes) / 7) : o.semanas!;
    const dias = o.meses !== undefined ? o.meses * M.dias_por_mes : semanas * 7;
    if (!M.posicoes.includes(o.posicao)) return 'posição inválida';
    const ls = this.livres(c), livre = (o.olheiro && ls.find((x) => x.id === o.olheiro)) || ls[0];
    if (!livre) return this.olheiros(c).length ? 'todos os olheiros de jovens estão em missão' : 'o clube não tem olheiros de jovens';
    const custo = this.custo(c, o.pais, semanas);
    const e = this.w.economia;
    if (e) e.clubes.lancar(c, 'staff', custo);
    const m: Missao = { id: ++this.seq, clube: c, olheiro: livre.id, pais: o.pais, posicao: o.posicao, semanas, inicio: dia, fim: dia + dias, custo, estado: 'em curso', nomes: [] };
    if (o.meses !== undefined) { m.meses = o.meses; m.relatorios = []; }
    if (o.idadeMax) m.idadeMax = o.idadeMax;
    if (o.perfil) m.perfil = o.perfil;
    this.missoes.push(m);
    return m;
  }

  /** Conclui as missões que acabam nesta semana. */
  semana(segunda: number) {
    for (const m of this.missoes) {
      if (m.estado !== 'em curso') continue;
      if (m.meses === undefined) { if (m.fim < segunda + 7) this.concluir(m, Math.max(m.fim, segunda)); continue; }
      // Relatório mensal: no fim de cada mês da missão, com nomes que o clube ainda não recebeu.
      const rel = (m.relatorios ??= []);
      while (rel.length < m.meses && m.inicio + (rel.length + 1) * M.dias_por_mes < segunda + 7) {
        const dia = Math.max(m.inicio + (rel.length + 1) * M.dias_por_mes, segunda);
        this.concluir(m, dia, rel.length);
        rel.push(dia);
      }
      if (rel.length >= m.meses) m.estado = 'concluida';
    }
    this.reavaliar(segunda);
    // Externos não contratados a tempo: o rasto perde-se (ficam fora do mundo).
    for (const [j, x] of this.externos) if (x.ate < segunda) this.externos.delete(j);
  }

  // ---------------------------------------------------------------- o olheiro no país

  /** Estrutura com que o olheiro trabalha num país: nível, familiaridade, departamento e cobertura. */
  estrutura(c: number, o: MembroStaff | undefined, pais: string): Olheiro36 {
    const e = this.w.economia, ok = !!e && c < e.clubes.n;
    return { nivel: o ? this.ac.juventude.nivelOlheiro(o) : 8, fam: o ? this.familiar(o, c, pais) : S.familiaridade.inicio, dep: ok ? e!.nivel(c, 'recrutamento') : 5, cob: ok ? coberturaScouting(e!, c) : 0.65 };
  }
  /** Familiaridade (0–1): 0,3 num país novo; mais alta se é o dele, se fala a língua ou se já lá trabalhou. */
  familiar(o: MembroStaff, c: number, pais: string): number {
    const f = this.familiaridade.get(`${o.id}|${pais}`);
    if (f !== undefined) return f;
    const K = S.familiaridade, dele = o.pais ?? this.w.clubes[c].pais;
    if (dele === pais || this.w.clubes[c].pais === pais) return K.mesmo_pais;
    const tab = this.ac.juventude.tabela(), a = tab.get(dele), b = tab.get(pais);
    return a && b && a.idiomas.some((l) => b.idiomas.includes(l)) ? K.mesma_lingua : K.inicio;
  }

  /** Relatório (o único das missões antigas, ou o mensal `k`): junta os nomes novos aos da missão. */
  private concluir(m: Missao, dia: number, k?: number) {
    const w = this.w, st = w.jogadores!, J = this.ac.juventude, R = S.relatorio, c = m.clube;
    const rng = k === undefined ? Rng.de(w.semente, 'missao36', c, m.id) : Rng.de(w.semente, 'missao36', c, m.id, k);
    const o = this.olheiros(c).find((x) => x.id === m.olheiro), est = this.estrutura(c, o, m.pais), erro = erroPercebido(est), sigma = erro * S.erro.sigma_por_ruido;
    const meses = k === undefined ? Math.max(1, (m.semanas * 7) / M.dias_por_mes) : 1, filtro = m.posicao !== 'Todas' || !!m.idadeMax || !!m.perfil;
    // 2.º e 3.º olheiro do clube no mesmo país: regiões diferentes, menos rendimento.
    const ordem = this.missoes.filter((x) => x.clube === c && x.pais === m.pais && x.id < m.id && x.inicio <= dia && x.fim >= dia).length;
    const torneio = new Date(dia * 864e5).getUTCMonth() === S.observados.torneio_mes && this.ac.ligas.ligas.some((l) => l.pais === m.pais);
    const n = Math.round(observados(est, { ordem, torneio, filtro }) * meses), grupo = GRUPO_POS[m.posicao], fasquia = J.fasquia(c);
    const serve = (pos: string, idade: number, id: string) => (!grupo || grupo.includes(pos)) && (!m.idadeMax || idade < m.idadeMax + 1) && (!m.perfil || qualidadesPerfil(id, m.pais).includes(m.perfil));
    // Jovens da classe do país que ainda ninguém descobriu e que os nossos olheiros ainda não viram.
    const chv = `${c}|${m.pais}`, vistos = new Set(this.vistos.get(chv) ?? []), L = J.listaLivres(m.pais, dia);
    let tam = 0;
    if (!temPolitica(w, c) || m.pais === w.clubes[c].pais) for (let q = 0; q < L.n; q++) {
      const i = L.ids[q];
      if (vistos.has(i)) continue;
      if (filtro) { const r = L.ref(i), x = J.identidade(r, L.pa(i), dia); if (!serve(x.pos, x.idade, x.id)) continue; }
      L.ids[tam++] = i;
    }
    const nObs = amostrar(L.ids, tam, n, rng), livres = escolher(L.ids, nObs, L.pa, sigma, fasquia, R.livres_max, rng);
    this.vistos.set(chv, [...vistos, ...Array.from(L.ids.subarray(0, nObs))]);
    // Dos que já têm clube (academias do jogo no país), os melhores para seguir.
    const antes = new Map<number, number>();
    for (const x of this.missoes) if (x.clube === c) for (const y of x.nomes) if (y.jogador >= 0) antes.set(y.jogador, Math.max(antes.get(y.jogador) ?? 0, y.real ?? 99));
    const cand: number[] = [];
    for (let d = 0; d < w.clubes.length; d++) {
      if (d === c || w.liga[d] < 0 || w.clubes[d].pais !== m.pais) continue;
      for (const j of this.ac.jovens(d)) {
        const a = st.idade(j, dia);
        if (a >= R.idade[0] && a < R.idade[1] && elegivel(w, c, j) && serve(POSICOES[st.posNat[j]], a, st.ids[j]) && !(J.paBase(j) < (antes.get(j) ?? -99) + R.evoluiu)) cand.push(j);
      }
    }
    const nc = amostrar(cand, cand.length, Math.round(n * S.observados.com_clube), rng), comClube = escolher(cand, nc, (j) => J.paBase(j), sigma, fasquia, R.com_clube_max, rng);
    const novos: NomeRelatorio[] = [];
    for (const x of livres) {
      const r = L.ref(x.i), pa = L.pa(x.i), y = J.identidade(r, pa, dia), corpo = J.corpoDe(r, pa, c, dia);
      novos.push({ jogador: -1, chave: chaveJovem(r), ficha: { nome: y.nome, pos: y.pos, nasc: y.nasc, altura: corpo.altura, peso: corpo.peso, pais: m.pais, destaque: qualidadesPerfil(y.id, m.pais)[0] ?? null },
        ovr: this.intervaloOvr(y.ovr, erro, rng), pt: this.intervaloPot(c, x.vista, erro), vista: x.vista, erro, real: pa, dia });
    }
    for (const x of comClube) novos.push({ jogador: x.i, ovr: this.intervaloOvr(st.ovrNat(x.i), erro, rng), pt: this.intervaloPot(c, x.vista, erro), vista: x.vista, erro, real: J.paBase(x.i), dia });
    if (k !== undefined) for (const x of novos) x.rel = k;
    const curto = livres.length + comClube.length < 3;
    (m.resumos ??= []).push({ n: nObs, ...(curto ? { motivo: tam === 0 ? 'Já vimos todos os jovens do país que cabem no pedido.' : tam <= n ? 'Quase não há jovens novos por ver neste país.' : novos.length ? 'Poucos ficam acima dos nossos sub-18.' : 'Ninguém do que vi é melhor do que os nossos sub-18.' } : {}) });
    m.nomes.push(...novos);
    if (k === undefined) m.estado = 'concluida';
    if (o) this.familiaridade.set(`${o.id}|${m.pais}`, subirFamiliaridade(est.fam, o.atributos.adaptabilidade ?? o.nivel, meses));
  }

  /** Intervalo do potencial, centrado no que o olheiro acha e na escala do jogo (com a formação do nosso clube). */
  private intervaloPot(c: number, vista: number, erro: number): [number, number] {
    const f = factorRealizacao(this.ac.juventude.qualidadeFormacao(c)), fm = !!this.w.fm27, h = Math.max(S.erro.minimo, erro * S.erro.intervalo_por_ruido);
    const p = (x: number) => clamp(Math.round(paParaPotencial(clamp(x, 30, 99) * f, fm)), 1, 99);
    return [p(vista - h), p(vista + h)];
  }
  private intervaloOvr(ovr: number, erro: number, rng: Rng): [number, number] {
    const h = Math.max(S.erro.minimo, Math.round(erro * S.erro.ovr_por_ruido)), d = Math.round(rng.normal(0, h * S.erro.sigma_por_ruido));
    return [clamp(ovr + d - h, 1, 99), clamp(ovr + d + h, 1, 99)];
  }

  // ---------------------------------------------------------------- observar melhor

  private nome(c: number, id: string): NomeRelatorio | undefined {
    const j = this.w.jogadores!.idx(id);
    for (let i = this.missoes.length - 1; i >= 0; i--) { const m = this.missoes[i]; if (m.clube === c) for (const x of m.nomes) if (x.chave === id || (j !== undefined && x.jogador === j)) return x; }
    return undefined;
  }
  /** Semanas de «Observar melhor»: 2 com um olheiro de topo, 4 com um fraco. */
  semanasObservar(c: number): number { const [a, b] = S.observar.semanas, n = Math.max(0, ...this.olheiros(c).map((o) => this.ac.juventude.nivelOlheiro(o))); return clamp(Math.round(b - ((b - a) * (n - 8)) / 8), a, b); }
  custoObservar(c: number, pais: string): number { return Math.round(this.semanasObservar(c) * this.custoSemana(c, pais) * S.observar.custo_por_semana); }
  observar(c: number, id: string, dia: number): string | null {
    const x = this.nome(c, id);
    if (!x || x.vista === undefined) return 'não está num relatório do clube';
    if (x.seguirAte !== undefined) return 'já o estamos a observar';
    if ((x.vezes ?? 0) >= S.observar.vezes) return 'já o observámos de perto: mais semanas não dizem mais nada';
    if (this.estadoDe(c, x, dia).estado === 'indisponivel') return 'já não está disponível';
    if (!this.olheiros(c).length) return 'o clube não tem olheiros de jovens';
    if (this.missoes.reduce((a, m) => a + (m.clube === c ? m.nomes.filter((y) => y.seguirAte !== undefined).length : 0), 0) >= S.observar.maximo) return `só se observam ${S.observar.maximo} jovens de cada vez`;
    this.w.economia?.clubes.lancar(c, 'staff', this.custoObservar(c, x.ficha?.pais ?? this.w.jogadores!.paises[this.w.jogadores!.pais[x.jogador]] ?? ''));
    x.seguirAte = dia + 7 * this.semanasObservar(c);
    return null;
  }
  private reavaliar(segunda: number) {
    for (const m of this.missoes) for (const x of m.nomes) if (x.seguirAte !== undefined && x.seguirAte < segunda + 7) {
      delete x.seguirAte;
      if (x.vista === undefined || this.estadoDe(m.clube, x, segunda).estado === 'indisponivel') continue;
      const real = x.real!, st = this.w.jogadores!, r = x.chave ? refJovem(x.chave) : null;
      x.vista = real + (x.vista - real) * S.observar.erro; x.erro = x.erro! * S.observar.erro; x.vezes = (x.vezes ?? 0) + 1;
      const ovr = x.jogador >= 0 ? st.ovrNat(x.jogador) : r ? this.ac.juventude.identidade(r, real, segunda).ovr : (x.ovr[0] + x.ovr[1]) / 2;
      x.ovr = this.intervaloOvr(Math.round(ovr), x.erro, Rng.de(this.w.semente, 'observar36', m.clube, x.chave ?? x.jogador, x.vezes));
      x.pt = this.intervaloPot(m.clube, x.vista, x.erro);
    }
  }

  /** Jovens por descobrir nos relatórios do utilizador (por país), para saber quem mais os viu e quem os leva. */
  seguidos(dia: number): Map<string, RefJovem[]> {
    const out = new Map<string, RefJovem[]>(), J = this.ac.juventude, ja = new Set<string>();
    for (const m of this.missoes) for (const x of m.nomes) if (x.chave && x.jogador < 0 && !ja.has(x.chave)) {
      ja.add(x.chave);
      const r = refJovem(x.chave)!;
      if (J.paLivre(r, dia)) (out.get(r.pais) ?? out.set(r.pais, []).get(r.pais)!).push(r);
    }
    return out;
  }

  // ---------------------------------------------------------------- leitura (não muda o estado)

  private estadoDe(c: number, x: NomeRelatorio, dia: number): { estado: LinhaMissao['estado']; nota: string | null; j: number } {
    const w = this.w, st = w.jogadores!, J = this.ac.juventude, j = x.jogador >= 0 ? x.jogador : x.chave ? J.destinos.get(x.chave) ?? -1 : -1;
    if (j >= 0 && st.clube[j] === c) return { estado: 'contratado', nota: null, j };
    if (x.recusou !== undefined && dia - x.recusou < S.aceitar.recusa_dias) return { estado: 'recusou', nota: 'Recusou o convite', j };
    if (x.chave && x.jogador < 0) {
      if (J.paLivre(refJovem(x.chave)!, dia)) return { estado: 'disponivel', nota: null, j };
      return { estado: 'indisponivel', nota: j >= 0 && st.clube[j] >= 0 ? `Assinou pelo ${w.clubes[st.clube[j]].nome}` : 'Já não está livre', j };
    }
    const livre = (st.clube[j] >= 0 && !!this.ac.escalao[j]) || this.externos.has(j);
    return { estado: livre ? 'disponivel' : 'indisponivel', nota: livre ? null : 'Já não está disponível', j };
  }

  /** Relatório de uma missão para a interface. */
  relatorio(m: Missao, dia: number): LinhaMissao[] {
    const w = this.w, st = w.jogadores!;
    return m.nomes.map((x) => {
      const e = this.estadoDe(m.clube, x, dia), base = { ovr: x.ovr, pt: x.pt, estado: e.estado, nota: e.nota, jogador: e.j };
      if (x.ficha && x.jogador < 0) { const f = x.ficha; return { ...base, nome: f.nome, posicao: f.pos, nascimento: f.nasc, idade: Math.floor((dia - f.nasc) / 365.25), altura: f.altura, peso: f.peso, clube: 'Sem clube', destaque: f.destaque, livre: true }; }
      const j = x.jogador, c = st.clube[j], pos = POSICOES[st.posNat[j]], idade = st.idade(j, dia), corpo = corpoJogador(st.ids[j], pos, idade, st.atr[j * N_ATR + IDX.imp]);
      const ext = this.externos.get(j), q = qualidadesPerfil(st.ids[j], st.paises[st.pais[j]] ?? '');
      return { ...base, jogador: j, nome: st.nomes[j], posicao: pos, nascimento: st.nasc[j], idade: Math.floor(idade), altura: corpo.altura, peso: corpo.peso, clube: x.chave ? 'Sem clube' : c >= 0 ? w.clubes[c].nome : ext?.clubeLocal ?? '—', destaque: q[0] ?? null, livre: !!x.chave };
    });
  }

  /** Hipótese de aceitar o nosso convite e os rivais que o nosso olheiro conhece. */
  convite(c: number, x: NomeRelatorio, dia: number): JovemPorDescobrir {
    const w = this.w, st = w.jogadores!, J = this.ac.juventude, pais = x.ficha?.pais ?? st.paises[st.pais[x.jogador]] ?? '';
    const o = Math.max(8, ...this.olheiros(c).map((y) => J.nivelOlheiro(y)));
    const rv = (x.chave ? J.rivais.get(x.chave) ?? [] : []).filter((r) => r !== c), conhece = rv.filter((r) => hash32(w.semente, 'rival36', c, r, x.chave ?? '') / 4294967296 < 0.3 + o / 25);
    let p = probAceitar(J.factoresAceitar(c, pais, dia), rv.length);
    // Já com clube: pesa a diferença entre os dois clubes.
    if (!x.chave && x.jogador >= 0 && st.clube[x.jogador] >= 0) p = clamp(p + (w.reputacao[c] - w.reputacao[st.clube[x.jogador]]) / 100, S.aceitar.min, S.aceitar.max);
    return { chance: p, rivais: conhece.map((r) => w.clubes[r].nome) };
  }

  /** Etiqueta curta do jovem: para a principal um dia, bom para os sub-18, ou aposta de risco. */
  etiqueta(x: NomeRelatorio, limiar: number, ovrSub18: number): string {
    const pt = (x.pt[0] + x.pt[1]) / 2, ovr = (x.ovr[0] + x.ovr[1]) / 2;
    return pt >= limiar + S.etiquetas.principal_margem ? 'Para a equipa principal um dia' : ovr >= ovrSub18 + S.etiquetas.sub18_ovr ? 'Bom para os sub-18' : 'Aposta de risco';
  }

  /** Compensação de formação para contratar um nome do relatório (sem clube: viagem, alojamento e família). */
  compensacao(c: number, j: number, dia: number): number {
    const st = this.w.jogadores!;
    if (j < 0) return this.ac.juventude.custoLivre(c);
    if (st.clube[j] >= 0) return this.ac.compensacao(j, c, dia);
    const anos = Math.max(1, Math.round(Math.min(CO.idade_fim, st.idade(j, dia)) - CO.idade_inicio));
    const cat = CO.categorias.find((k) => this.w.reputacao[c] >= k.reputacao) ?? CO.categorias[CO.categorias.length - 1];
    return anos * cat.por_ano;
  }

  /** Convida um nome do relatório para a academia do clube. Devolve o valor pago ou o motivo (o jovem pode recusar). */
  contratar(c: number, id: string | number, dia: number): number | string {
    const w = this.w, st = w.jogadores!, J = this.ac.juventude, x = this.nome(c, typeof id === 'number' ? st.ids[id] : id);
    if (!x) return 'não está num relatório do clube';
    const pb = proibicaoContratar(w.economia, c);
    if (pb) return `${pb.texto} Dura ${pb.ate}`;
    const e = this.estadoDe(c, x, dia);
    if (e.estado === 'recusou') return 'o jovem já recusou; volta a tentar daqui a umas semanas';
    if (e.estado === 'contratado') return 'já é nosso';
    if (e.estado === 'indisponivel') return x.chave ? 'já não está livre' : st.clube[x.jogador] >= 0 ? 'já não está num escalão de formação' : 'o rasto do jogador perdeu-se';
    let j = x.jogador;
    if (j >= 0) { const pol = recusaPolitica(w, c, j); if (pol) return pol; }
    // A resposta do jovem e da família (nomes de relatórios antigos, sem avaliação do olheiro, vêm como sempre).
    if (x.vista !== undefined && !Rng.de(w.semente, 'aceita36', c, x.chave ?? x.jogador, dia).chance(this.convite(c, x, dia).chance)) { x.recusou = dia; return RECUSA; }
    if (x.chave) {
      const valor = J.custoLivre(c);
      j = J.assinar(refJovem(x.chave)!, c, dia);
      if (j < 0) return 'já não está livre';
      w.economia?.clubes.lancar(c, 'aquisicoes', valor);
      J.destinos.set(x.chave, j); x.jogador = j; x.contratado = dia;
      return valor;
    }
    x.contratado = dia;
    if (st.clube[j] >= 0) {
      const pago = this.ac.transferirJovem(j, c, dia);
      marcarNossaAcademia(w, j, c);
      return pago;
    }
    const valor = this.compensacao(c, j, dia);
    w.economia?.clubes.lancar(c, 'aquisicoes', valor);
    this.externos.delete(j);
    this.ac.receberExterno(j, c, dia);
    return valor;
  }

  // ---------------------------------------------------------------- previsão e balanço

  /** Previsão honesta para um olheiro num país (10 relatórios), pela classe típica do país — não espreita quem lá está. */
  previsao(c: number, o: MembroStaff | undefined, pais: string): { texto: string; fam: number; observa: number; prob: Record<number, number> } {
    const w = this.w, J = this.ac.juventude, p = J.tabela().get(pais), est = this.estrutura(c, o, pais), P = S.previsao, ordem = this.missoes.filter((m) => m.clube === c && m.estado === 'em curso' && m.pais === pais).length, observa = observados(est, { ordem }), prob: Record<number, number> = {};
    if (!p) return { texto: 'Sem dados sobre os jovens deste país.', fam: est.fam, observa, prob };
    // Sem clubes do jogo no país, quase todos os que vão à captação de Junho também ficam por descobrir.
    const nc = w.clubes.filter((x, k) => x.pais === pais && w.liga[k] >= 0).length, org = organizacao(p, nc), livre = (b: number) => { const v = fraccaoLivre(b, org); return nc ? v : v + (1 - v) * P.sobra_sem_liga; };
    const porAno = universo(p, 1), t = caudaT(), f = (b: number) => { const x = (b - mediaPa(p.qualidade)) / desvioPa(p.qualidade); let a = 0, z = t.length; while (a < z) { const q = (a + z) >> 1; if (t[q] < x) a = q + 1; else z = q; } return 1 - a / t.length; };
    const lista = porAno * P.anos_classe * livre(55);
    // Total visto em 10 relatórios: a familiaridade sobe pelo caminho.
    let total = 0; for (let k = 0, fam = est.fam; k < P.relatorios; k++) { total += observados({ ...est, fam }, { ordem }); fam = subirFamiliaridade(fam, o?.atributos?.adaptabilidade ?? 10); }
    const cobre = Math.min(1, total / Math.max(1, lista));
    for (const b of [70, 75, 80, 85]) prob[b] = 1 - Math.exp(-porAno * P.anos_classe * f(b - 0.5) * livre(b + 1) * cobre * P.mostrados);
    const uteis = prob[70], prom = prob[75], topo = prob[80], g = (x: number) => (x >= P.boa ? 'boa hipótese' : x >= P.possivel ? 'alguma hipótese' : x >= P.rara ? 'pouca hipótese' : 'quase sem hipótese');
    const texto = uteis < P.possivel ? 'país fraco: poucos jovens acima dos nossos' : `${g(prom)} de promessas, ${topo >= P.possivel ? 'talento a sério possível' : topo >= P.rara ? 'talento de topo raro' : 'talento de topo muito raro'}`;
    return { texto, fam: est.fam, observa, prob };
  }

  /** Balanço de um olheiro: o que trouxe, quem ficou, quem chegou à equipa principal e quanto errou nas avaliações antigas. */
  balanco(c: number, id: string, dia: number): BalancoOlheiro {
    const st = this.w.jogadores!, ms = this.missoes.filter((m) => m.clube === c && m.olheiro === id);
    let relatorios = 0, nomes = 0, contratados = 0, principal = 0, s = 0, n = 0;
    for (const m of ms) {
      relatorios += m.relatorios?.length ?? (m.estado === 'concluida' ? 1 : 0); nomes += m.nomes.length;
      for (const x of m.nomes) {
        const nosso = x.contratado !== undefined || (x.jogador >= 0 && st.clube[x.jogador] === c);
        if (nosso) { contratados++; if (x.jogador >= 0 && !this.ac.escalao[x.jogador] && st.clube[x.jogador] >= 0) principal++; }
        if (x.vista !== undefined && x.dia !== undefined && dia - x.dia >= S.balanco.dias_para_avaliar) { s += Math.abs(x.vista - x.real!); n++; }
      }
    }
    return { relatorios, nomes, contratados, principal, erro: n ? s / n : null, razoes: relatorios >= S.balanco.relatorios_minimos ? this.razoes(c, id, ms, relatorios, nomes) : [] };
  }
  /** Porque rende pouco um olheiro e o que mudar (só quando traz menos de 3 nomes por relatório). */
  private razoes(c: number, id: string, ms: Missao[], relatorios: number, nomes: number): string[] {
    if (nomes / relatorios >= 3) return [];
    const u = ms.at(-1)!, o = this.olheiros(c).find((x) => x.id === id), est = this.estrutura(c, o, u.pais), J = this.ac.juventude, q = J.tabela().get(u.pais)?.qualidade ?? 0, out: string[] = [];
    if (q < 60) out.push('País fraco: há poucos jovens acima dos nossos sub-18. Manda-o para um país com mais talento.');
    if (u.posicao !== 'Todas' || u.idadeMax || u.perfil) out.push('Filtro apertado: alarga a posição, a idade ou o perfil.');
    if (est.fam < 0.6) out.push('Conhece pouco o país: rende mais ao fim de uns meses, ou num país cuja língua fala.');
    if (est.dep <= 5) out.push(`Departamento limitado (${Math.round(est.dep)}/10): melhorá-lo dá mais jovens vistos e menos erro.`);
    if (est.nivel < 11) out.push('O nível dele a avaliar é baixo: considera outro olheiro.');
    if (!out.length) out.push('Os nossos sub-18 já são fortes: poucos jovens livres lhes ganham.');
    return out.slice(0, 2);
  }

  bytes(): number { return this.missoes.reduce((a, m) => a + 80 + m.nomes.length * 24, 0) + this.externos.size * 40; }
}

/** Nome de um clube local (fora do jogo) para os jogadores gerados pelas missões. */
export function localClube(pais: string, j: number): string {
  const r = Rng.de(0, 'clube-local', pais, j);
  const a = ['Academia', 'Escola de Futebol', 'Clube Desportivo', 'Juventude', 'Estrela', 'União'];
  const b = ['Central', 'do Norte', 'do Sul', 'da Cidade', 'Nova Geração', 'Atlético'];
  return `${r.pick(a)} ${r.pick(b)} (${PAISES_SCOUT[pais]?.nome ?? pais})`;
}

