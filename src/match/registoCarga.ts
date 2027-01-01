// Registo da carga física (Prompt 32, secções 4 e 6): último onze de cada clube e porque mudou, história diária do plantel do utilizador
// (6 semanas), jogos com as viagens distantes, avisos e resumo de cada época. Os ecrãs só o lêem; no clube do utilizador guarda tudo, nos
// outros só o último onze e a contagem de alterações nos jogos de campeonato.
import { EFEITO_CARGA as EF, LEITURA } from '../config/cargaFisica.ts';
import { REGISTO_CARGA as R, ROTACAO } from '../config/rotacao.ts';
import { POSICOES } from '../config/papeis.ts';
import { cargaEm, interpolar, limiteMinutos } from './carga.ts';
import { pesarCandidato } from './onze.ts';
import { sector } from './criterio.ts';
import type { PlayerStore } from '../players/store.ts';
import { pesoJuventude } from './juventude.ts';
import { JUVENTUDE_ONZE } from '../config/juventudeOnze.ts';
import type { Lado } from './rapido.ts';
import type { World } from '../engine/world.ts';

export interface MudancaOnze { entra: number; sai: number; motivo: string }
export interface JogoCarga {
  dia: number; comp: string; adv: number; casa: boolean; importancia: number; descanso: number; onze: number[]; condicao: number[]; mudancas: MudancaOnze[];
  viagem?: { para: string; km: number; fusos: number; nivel: string }; golos?: [number, number]; frases: string[];
}
export interface DiaCarga { d: number; c: number; f: number; r: number; min: number }
export interface ViagemJogador { dia: number; km: number; para: string; fusos: number }
export interface LinhaEpoca { j: number; nome: string; jogos: number; minutos: number; km: number; lesoes: number }
export interface ResumoCarga { epoca: number; liga: string; linhas: LinhaEpoca[]; clube: MediaCarga; media: MediaCarga }
/** Por clube: jogos e minutos dos 11 mais usados (média), quilómetros da época, lesões e alterações por jogo de campeonato. */
export interface MediaCarga { jogos: number; minutos: number; km: number; lesoes: number; alteracoes: number }

/** Minutos da época no clube e na selecção (os da selecção contam-se a 90 por jogo). */
export const minutosEpoca = (st: PlayerStore, j: number) => st.eMinutos[j] + 90 * st.eSelJogos[j];

export class RegistoCarga {
  /** Último onze oficial por clube; alterações somadas e jogos de campeonato na época. */
  ultimo = new Map<number, number[]>();
  liga = new Map<number, { onze: number[]; n: number; soma: number }>();
  hist = new Map<number, DiaCarga[]>();
  viagens = new Map<number, ViagemJogador[]>();
  jogos: JogoCarga[] = [];
  epocas: ResumoCarga[] = [];
  /** Avisos já dados (chave → dia), para não repetir. */
  avisos = new Map<string, number>();
  /** Última viagem distante para um amigável (pré-época). */
  amigavel?: { dia: number; para: string; fusos: number };
  private min = new Map<number, number>();
  private km = new Map<number, number>();
  private sel = new Map<number, number>();

  /** Fecho de um dia: estado de cada jogador do clube `c` (minutos e viagens pela diferença desde ontem). */
  dia(w: World, c: number, dia: number) {
    const st = w.jogadores!, pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c), vivos = new Set(pl);
    for (const j of pl) {
      const h = this.hist.get(j) ?? [], x = cargaEm(st, j, dia), m0 = this.min.get(j), k0 = this.km.get(j), s0 = this.sel.get(j);
      const min = (m0 !== undefined && st.eMinutos[j] >= m0 ? st.eMinutos[j] - m0 : 0) + (s0 !== undefined && st.eSelJogos[j] > s0 ? 90 : 0), km = k0 !== undefined && st.eKm[j] >= k0 ? st.eKm[j] - k0 : 0;
      h.push({ d: dia, c: Math.round(x.c), f: Math.round(x.f), r: Math.round(x.r), min });
      while (h.length && dia - h[0].d >= R.dias) h.shift();
      this.hist.set(j, h); this.min.set(j, st.eMinutos[j]); this.km.set(j, st.eKm[j]); this.sel.set(j, st.eSelJogos[j]);
      if (km > 0) {
        const g = this.jogos.at(-1), v = this.viagens.get(j) ?? [], am = this.amigavel, clube = g && dia - g.dia <= 1 && g.viagem ? g.viagem : am && dia - am.dia <= 1 ? am : null;
        v.push({ dia, km, para: clube?.para ?? 'SEL', fusos: clube?.fusos ?? 0 });
        this.viagens.set(j, v.slice(-R.viagens));
      }
    }
    for (const m of [this.hist, this.viagens, this.min, this.km, this.sel]) for (const j of [...m.keys()]) if (!vivos.has(j)) m.delete(j);
  }

  /** Antes do jogo (os castigos e as lesões ainda são os que decidiram o onze). Devolve as alterações face ao último onze. */
  antes(w: World, lado: Lado, dia: number, jogo: { comp: string; adv: number; casa: boolean; liga: boolean }, meu: boolean): number {
    const st = w.jogadores!, c = lado.clube, js = lado.escolha.onze.jogadores, ant = this.ultimo.get(c);
    const sairam = ant ? ant.filter((j) => !js.includes(j)) : [];
    if (jogo.liga) { const x = this.liga.get(c); if (x) { x.n++; x.soma += x.onze.filter((j) => !js.includes(j)).length; x.onze = [...js]; } else this.liga.set(c, { onze: [...js], n: 0, soma: 0 }); }
    if (meu) {
      const entraram = ant ? js.filter((j) => !ant.includes(j)) : [], mudancas: MudancaOnze[] = [];
      for (const sai of sairam) {
        const s = sector(POSICOES[st.posNat[sai]]), k = Math.max(0, entraram.findIndex((j) => st.posNat[j] === st.posNat[sai]) >= 0 ? entraram.findIndex((j) => st.posNat[j] === st.posNat[sai]) : entraram.findIndex((j) => sector(POSICOES[st.posNat[j]]) === s));
        const entra = entraram.splice(k, 1)[0] ?? -1;
        mudancas.push({ sai, entra, motivo: motivoSaida(w, lado, sai, entra, dia) });
      }
      const v = lado.viagem;
      this.jogos.push({ dia, comp: jogo.comp, adv: jogo.adv, casa: jogo.casa, importancia: Math.round(100 * (lado.importancia ?? 0.7)), descanso: this.jogos.length ? Math.min(99, dia - this.jogos[this.jogos.length - 1].dia) : 99,
        onze: [...js], condicao: js.map((j) => Math.round(cargaEm(st, j, dia, v?.ida).c)), mudancas, ...(v ? { viagem: { para: v.para, km: Math.round(v.km), fusos: v.fusos, nivel: v.nivel } } : {}), frases: [] });
      while (this.jogos.length > R.jogos) this.jogos.shift();
    }
    this.ultimo.set(c, [...js]);
    return sairam.length;
  }

  /** Depois do jogo do utilizador: resultado e até duas frases, só quando a carga ou a viagem contaram. */
  depois(golos: [number, number], frases: string[]) { const g = this.jogos.at(-1); if (g) { g.golos = golos; g.frases = frases; } }

  /** Fecho da época (antes de as estatísticas se zerarem): o plantel do utilizador e a média dos clubes da liga dele. */
  fecharEpoca(w: World, epoca: number, clubes: readonly number[], u: number, liga: string) {
    const st = w.jogadores!;
    if (clubes.includes(u)) {
      const de = (c: number): MediaCarga => {
        const pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c), top = [...pl].sort((a, b) => st.eMinutos[b] - st.eMinutos[a]).slice(0, 11), l = this.liga.get(c), s = (f: (j: number) => number, js = pl) => js.reduce((a, j) => a + f(j), 0);
        return { jogos: s((j) => st.eJogos[j], top) / Math.max(1, top.length), minutos: s((j) => st.eMinutos[j], top) / Math.max(1, top.length), km: s((j) => st.eKm[j]) / Math.max(1, pl.length), lesoes: s((j) => st.eLesoes[j]), alteracoes: l && l.n ? l.soma / l.n : 0 };
      };
      const todos = clubes.map(de), media = Object.fromEntries((['jogos', 'minutos', 'km', 'lesoes', 'alteracoes'] as const).map((k) => [k, Math.round(100 * todos.reduce((a, x) => a + x[k], 0) / todos.length) / 100])) as unknown as MediaCarga;
      const linhas = (w.plantel[u] ?? []).filter((j) => st.clube[j] === u && (st.eJogos[j] > 0 || st.eLesoes[j] > 0)).sort((a, b) => minutosEpoca(st, b) - minutosEpoca(st, a) || a - b)
        .map((j) => ({ j, nome: st.nomes[j], jogos: st.eJogos[j] + st.eSelJogos[j], minutos: minutosEpoca(st, j), km: st.eKm[j], lesoes: st.eLesoes[j] }));
      this.epocas.push({ epoca, liga, linhas, clube: de(u), media });
      while (this.epocas.length > R.epocas) this.epocas.shift();
    }
    for (const c of clubes) this.liga.delete(c);
  }
}

/** O registo do mundo (criado no primeiro uso; as gravações antigas não o têm). */
export const registoCarga = (w: World): RegistoCarga => (w.carga ??= new RegistoCarga());

/** Porque é que `sai` deixou o onze: indisponível, cansado, em risco, poupado para um jogo mais importante, ou opção. */
export function motivoSaida(w: World, lado: Lado, sai: number, entra: number, dia: number): string {
  const st = w.jogadores!;
  if (st.clube[sai] !== lado.clube) return 'saiu do clube';
  if (st.indisponivelAte[sai] > dia) return 'lesionado';
  if (st.suspensao[sai] > 0) return 'castigado';
  if (st.selecaoAte[sai] >= dia) return 'ainda com a selecção';
  if (st.feriasAte[sai] > dia) return 'de férias depois do torneio';
  if (!lado.convocaveis?.includes(sai)) return 'fora da lista de inscritos';
  if (lado.escolha.descansam?.includes(sai)) return 'descansou: rotação ordenada pelo presidente';
  if (lado.orient?.maisForte) return 'ordem do presidente: joga a equipa mais forte';
  const o = lado.orient ?? {}, p = pesarCandidato(st, sai, dia, o), x = cargaEm(st, sai, dia, lado.viagem?.ida), c = Math.round(x.c), f = Math.round(x.f), prox = o.proximos?.find((q) => q.imp >= (o.importancia ?? 0.7)) ?? o.proximos?.[0];
  if (st.chegada[sai] > 0 && dia >= st.chegada[sai] && dia - st.chegada[sai] < 2) return 'chegou há menos de 48 horas de uma viagem distante';
  if (limiteMinutos(st, sai) < 90) return 'minutos limitados no regresso de lesão';
  if (o.limite && o.limite(sai) < 90) return 'minutos limitados a pedido do presidente';
  if (p.vermelho) return c < ROTACAO.condicao_minima ? `condição demasiado baixa (${c})` : `risco alto de lesão (fadiga ${f})`;
  if (p.ef <= -R.motivo.cansaco && p.ef <= -p.custo) return c < LEITURA.verde ? `cansado (condição ${c})` : `fadiga acumulada (${f})`;
  if (p.custo >= R.motivo.custo && prox && (prox.imp > (o.importancia ?? 0.7) || prox.dia - dia <= R.motivo.dias)) return `poupado: há jogo ${prox.imp > (o.importancia ?? 0.7) ? 'mais importante ' : ''}daqui a ${prox.dia - dia} dia${prox.dia - dia === 1 ? '' : 's'}`;
  if (entra >= 0 && pesarCandidato(st, entra, dia, o).minutos >= R.motivo.minutos) return `minutos para ${st.nomes[entra]}`;
  return entra >= 0 && st.ovrNat(entra) > st.ovrNat(sai) ? 'opção do treinador: entra quem está melhor' : 'opção do treinador';
}

/** Até duas frases sobre cansaço ou viagem distante, só quando pesaram neste jogo. */
export function frasesCarga(w: World, meu: Lado, adv: Lado, dia: number, golos: [number, number]): string[] {
  const st = w.jogadores!, F = R.frases, out: string[] = [], pct = (v: number) => (100 * Math.abs(v)).toFixed(1).replace('.', ','), ef = meu.parcelas.carga ?? 0, v = meu.viagem;
  if (ef <= -F.minimo) {
    const xs = meu.escolha.onze.jogadores.map((j) => ({ j, x: { ...cargaEm(st, j, dia, v?.ida) } })), m = (f: (q: (typeof xs)[number]) => number) => xs.reduce((s, q) => s + f(q), 0) / xs.length, c = m((q) => q.x.c), ritmo = m((q) => interpolar(EF.ritmo, q.x.r)) <= Math.min(m((q) => interpolar(EF.condicao, q.x.c)), m((q) => interpolar(EF.fadiga, q.x.f))), pior = xs.reduce((a, b) => (b.x.c < a.x.c ? b : a));
    if (v) out.push(`A viagem de ${Math.round(v.km).toLocaleString('pt-PT')} km${v.fusos > 2 ? ` e ${v.fusos} fusos` : ''} pesou: começámos com ${pct(ef)}% a menos de rendimento.`);
    if (out.length < F.maximo && (c < LEITURA.verde || !v)) out.push(ritmo ? `Faltou ritmo de jogo a ${xs.filter((q) => q.x.r < EF.ritmo[EF.ritmo.length - 1][0]).length} titulares: −${pct(ef)}% de rendimento.` : c < LEITURA.verde ? `Entrámos cansados, com condição média de ${Math.round(c)}${v ? '' : ` (−${pct(ef)}% de rendimento)`}; ${st.nomes[pior.j]} foi quem mais sentiu (${Math.round(pior.x.c)}).`
      : `A equipa sente a carga das últimas semanas: −${pct(ef)}% de rendimento.`);
  }
  // Onze muito jovem sem líderes (01/01/2027): explica-se quando o dia correu mal.
  const jv = meu.parcelas.juventude ?? 0;
  if (out.length < F.maximo && -jv / JUVENTUDE_ONZE.rendimento >= JUVENTUDE_ONZE.avisa && golos[0] < golos[1] && (meu.parcelas.consistencia ?? 0) < 0) {
    const p = pesoJuventude(st, meu.escolha.onze.jogadores, dia);
    out.push(`A equipa foi irregular: ${p.jovens} titulares até aos ${JUVENTUDE_ONZE.idade} anos e ${p.lider >= 0 ? 'pouca liderança à volta deles' : 'ninguém experiente a guiá-los'}.`);
  }
  const ea = adv.parcelas.carga ?? 0;
  if (out.length < F.maximo && ea <= -F.minimo && ea <= ef - F.diferenca && golos[0] >= golos[1]) out.push(adv.viagem ? 'O adversário acusou a viagem distante.' : 'O adversário chegou mais cansado do que nós.');
  return out.slice(0, F.maximo);
}

/** Aviso novo? (cada chave no máximo uma vez por `intervalo` dias) */
export function avisar(r: RegistoCarga, chave: string, dia: number, intervalo: number): boolean {
  const u = r.avisos.get(chave);
  if (u !== undefined && dia - u < intervalo) return false;
  r.avisos.set(chave, dia);
  return true;
}
