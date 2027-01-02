// Mercado de treinadores (Prompt 3, Bloco C): contratos, reserva de livres, contratação, despedimentos, reforma.
import { estatutoClube } from '../club/estatuto.ts';
import { NOVOS_STAFF as NV } from '../config/staffOvr.ts';
import { pedirEquipa } from '../staff/equipaTecnica.ts';
import { aplicarEstiloReal, desdeReal, nivelReal } from '../engine/arranqueReal.ts';
import { reputacaoClubeReal } from './ovr.ts';
import { nivelFicha, sincTreinador } from '../staff/ligacao.ts';
import { ATRIBUTOS_FM, EVOLUCAO_STAFF, MERCADO_STAFF, type AtributoFM } from '../config/staffOvr.ts';
import { nivelDoOvr, ovrDoCa, potDoPa } from '../staff/fichas.ts';
import { anosDeContrato, clausulaTreinador, cobicavel, comTecto, destaque, reverClausula, type AbordagemTreinador } from './assedio.ts';
import { ASSEDIO } from '../config/assedio.ts';
import { Rng } from '../core/rng.ts';
import { MERCADO_TREINADORES as MT, DESPEDIMENTO as DP } from '../config/mercadoTreinadores.ts';
import { sincronizarCoesao } from '../equipa/entrosamento.ts';
import { gerarTreinador } from './gerador.ts';
import { reformaSe, idadeLimite } from '../pessoas/carreira.ts';
import { EX_JOGADORES } from '../config/carreiraPessoas.ts';
import { fimDeEpoca } from '../economia/contratos.ts';
import type { Treinador } from './store.ts';
import { treinadoresLivresEdicoes, type TreinadorLivreEdicao } from '../players/fotosEditadas.ts';
import { STAFF_FM } from '../config/fm27.ts';
import { PAIS_FM } from '../config/paisesFm.ts';
import { ATRIBUTOS_TREINADOR, NIVEL_REAL_TREINADOR as NR } from '../config/treinadores.ts';
import type { World } from '../engine/world.ts';
import type { Economia } from '../economia/motorEconomico.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const euros = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(2)} M€` : `${Math.round(x / 1e3)} mil €`);
const media = (t: Treinador) => (t.atributos.tactica + t.atributos.motivacao + t.atributos.desenvolvimento + t.atributos.gestao + t.atributos.disciplina) / 5;

export type MotivoSaida = 'resultados' | 'justa_causa' | 'mutuo_acordo' | 'saiu_para_outro' | 'demissao' | 'fim_contrato' | 'reforma';

/** Ficha de um treinador livre das edições: os atributos conhecidos (nomes do importador), OVR pelo CA e POT pelo PA. */
export function fichaEdicao(w: World, t: Treinador, x: TreinadorLivreEdicao) {
  const i = w.fichas.linha(t.id), ovr = ovrDoCa(x.ca ?? 100), atr: Partial<Record<AtributoFM, number>> = {};
  w.fichas.criar(t.id, { grupo: 'treinador', ovr, pot: potDoPa(ovr, x.pa ?? x.ca ?? 100, t.idade ?? 45) });
  for (const a of ATRIBUTOS_FM) { const v = Number(x.atributos[STAFF_FM.colunasSave[a.fm] ?? a.fm]); if (v > 0) atr[a.id] = v; }
  w.fichas.editar(i < 0 ? w.fichas.linha(t.id) : i, { atr, ovr });
  sincTreinador(w, t);
}

export class MercadoTreinadores {
  livres: Treinador[] = [];
  reformados = 0;
  /** Treinador do utilizador (01/01/2027): clubes que o querem ou pedido de saída, à espera de decisão, e o que ficou decidido. */
  abordagensT: AbordagemTreinador[] = [];
  resolvidasT: { id: number; texto: string }[] = [];
  seqAbordagemT = 0;
  ultimaAbordagemT = -1000;
  private seq = 0;

  constructor(public w: World, public e: Economia) {}

  /** Salário pedido por um treinador para treinar o clube c. */
  salario(t: Treinador, c: number): number {
    const receita = Math.max(1, this.e.clubes.receitaPrevista[c]);
    // Prompt 30: reputação e OVR, mais pelo potencial e menos perto da reforma.
    const F = this.w.fichas, ovr = F.ovrDe(t.id), S = MERCADO_STAFF, peso = S.salario_ovr_treinador;
    const f = (1 + S.salario.por_pot * Math.max(0, F.potDe(t.id) - ovr)) * (1 - S.salario.desconto_ano * Math.max(0, (t.idade ?? 50) - S.salario.idade_desconto));
    return Math.max(MT.salario_minimo, Math.round((MT.salario_fraccao_receita * receita * (0.6 + (0.8 * ((1 - peso) * (t.reputacao ?? 50) + peso * ovr)) / 100) * f) / 1000) * 1000);
  }

  /** Completa os treinadores do Prompt 2 (um por clube) com idade, reputação e contrato; gera a reserva de livres. */
  iniciar(dia: number) {
    const w = this.w;
    w.motor!.treinadores.forEach((t, c) => this.prepararEmpregado(t, c, dia, Rng.de(w.semente, 'contrato-treinador', w.clubes[c].id)));
    this.gerarLivres(dia, MT.livres);
  }

  /** Treinadores livres acrescentados nas edições (16/12/2026; uso pessoal, só no modo fm27). Atributos na escala do FM,
   *  convertidos como os do staff real (STAFF_FM.treinador); o perfil táctico é gerado (ou o da lista de estilos reais). Reputação pelo CA. */
  livresDasEdicoes(dia: number) {
    const w = this.w;
    if (w.fonte !== 'fm27') return;
    for (const [id, x] of treinadoresLivresEdicoes()) {
      if (this.livres.some((t) => t.id === id) || w.motor!.treinadores.some((t) => t.id === id)) continue;
      const rng = Rng.de(w.semente, 'treinador-edicao', id);
      const nasc = Math.floor(Date.parse(`${x.nascimento}T00:00:00Z`) / 864e5);
      const t = gerarTreinador(w, rng.int(0, w.clubes.length - 1), rng, id, Number.isFinite(nasc) ? Math.floor((dia - nasc) / 365.25) : undefined);
      t.nome = x.nome;
      t.pais = PAIS_FM[x.nacionalidade] ?? t.pais;
      fichaEdicao(w, t, x);
      t.clube = -1;
      t.estado = 'livre';
      t.origem = 'real';
      t.reputacao = clamp(Math.round((x.ca ?? 100) * MT.reputacao_por_ca), 1, 100);
      t.moral = 70;
      t.carreira = [];
      aplicarEstiloReal(t);
      t.confirmados = ['nome', 'pais', ...(Number.isFinite(nasc) ? ['nascimento'] : []), ...ATRIBUTOS_TREINADOR.filter((a) => Object.entries(STAFF_FM.treinador).some(([k, cols]) => k === a && cols.some((c) => x.atributos[c] > 0))).map((a) => `atr:${a}`)];
      this.livres.push(t);
    }
  }

  /** Treinador real de clube com CA conhecido (26/12/2026): reputação pelo valor dele e do clube (não só pelo clube) e, no
   *  topo, atributos à escala dos seleccionadores. `soSobe`: gravações antigas (a reputação ganha não se perde). */
  private aoNivelReal(t: Treinador, c: number, soSobe = false) {
    if (t.origem !== 'real' || t.id.startsWith('sel_') || t.nivelReal === NR.versao) return;
    const n = nivelReal(t.nome);
    if (!n) return;
    if (c >= 0) { const r = reputacaoClubeReal(n, this.w.reputacao[c]); t.reputacao = soSobe ? Math.max(t.reputacao ?? 0, r) : r; }
    t.nivelReal = NR.versao;
  }

  /** Gravações antigas: os treinadores reais de clube passam uma vez à calibração nova. */
  nivelReais(dia?: number) {
    if (dia !== undefined) for (const t of this.w.motor?.treinadores ?? []) if (t) reverClausula(t, dia);
    (this.w.motor?.treinadores ?? []).forEach((t, c) => { if (t) this.aoNivelReal(t, c, true); });
    for (const t of this.livres) this.aoNivelReal(t, -1);
  }

  prepararEmpregado(t: Treinador, c: number, dia: number, rng: Rng) {
    if (t.reputacao === undefined) t.reputacao = clamp(Math.round(MT.reputacao_clube * this.w.reputacao[c] + MT.reputacao_atributos * (media(t) - 10) + rng.normal(0, MT.reputacao_ruido)), 1, 100);
    this.aoNivelReal(t, c);
    if (t.idade === undefined) t.idade = rng.int(MT.idade[0], MT.idade[1]);
    t.estado = 'empregado';
    t.clube = c;
    t.moral = 70;
    t.carreira ??= [{ clube: c, desde: dia - rng.int(0, 3) * 365 }];
    // Treinador real no arranque: a data verdadeira de chegada ao clube, quando se conhece (25/12/2026).
    const real = t.origem === 'real' && t.carreira.length === 1 ? desdeReal(t.nome) : undefined;
    if (real !== undefined && real <= dia && t.carreira[0].clube === c && t.carreira[0].ate === undefined) t.carreira[0].desde = real;
    this.contrato(t, c, dia, rng);
    // Contrato real (FM27): o salário e o fim do save; a cláusula segue a regra do jogo sobre os anos que faltam.
    if (t.contratoReal) {
      if (t.contratoReal.salario) t.salario = t.contratoReal.salario;
      if (t.contratoReal.fim && t.contratoReal.fim > dia) t.contratoFim = t.contratoReal.fim;
      t.clausula = clausulaTreinador(t, t.salario ?? 0, anosDeContrato(t, dia));
    }
  }

  contrato(t: Treinador, c: number, dia: number, rng: Rng) {
    const anos = rng.int(MT.anos[0], MT.anos[1]);
    t.salario = this.salario(t, c);
    // Acaba no fim de uma época; contratado tarde (a menos de 4 meses do fim), cobre pelo menos a época seguinte.
    t.contratoFim = fimDeEpoca(this.w, c, dia + 120, anos);
    t.clausula = clausulaTreinador(t, t.salario, anos);
    // Pedidos: os treinadores com mais reputação pedem mais (orçamento, reforços, autonomia).
    const r = (t.reputacao ?? 50) / 100;
    t.pedidos = { orcamento: Math.round(100 * (0.05 + 0.15 * r)) / 100, reforcos: Math.round(1 + 4 * r), autonomia: Math.round(100 * clamp(0.3 + 0.5 * r + (t.atributos.gestao - 10) / 40, 0, 1)) / 100 };
  }

  gerarLivres(dia: number, n: number) {
    const w = this.w;
    const rng = Rng.de(w.semente, 'treinadores-livres', dia);
    for (let k = 0; k < n; k++) {
      const modelo = rng.int(0, w.clubes.length - 1);
      const t = gerarTreinador(w, modelo, rng, `tl${dia}_${++this.seq}`, rng.int(MT.idade_novos[0], w.fichas.hist.length > 1 ? MT.idade_novos[1] : MT.idade[1]), w.fichas.hist.length > 1 ? 0 : NV.livre.principal);
      t.clube = -1;
      t.estado = 'livre';
      t.reputacao = clamp(Math.round(MT.reputacao_clube * w.reputacao[modelo] * (0.6 + 0.5 * rng.next()) + MT.reputacao_atributos * (media(t) - 10) + rng.normal(0, MT.reputacao_ruido)), 1, 100);
      // Com dados reais, os inventados ficam abaixo dos grandes nomes (26/12/2026).
      if (w.fonte === 'fm27') t.reputacao = Math.min(t.reputacao, NR.inventados.reputacao_livre);
      t.moral = 70;
      t.carreira = [];
      this.livres.push(t);
    }
  }

  /** Probabilidade de um treinador aceitar o projecto do clube (os bons recusam projectos fracos). */
  probAceitar(t: Treinador, c: number): number {
    const imagem = this.e.ia.imagem[c] ?? DP.imagem_inicial;
    const x = (this.w.reputacao[c] + MT.aceita_folga - (t.reputacao ?? 50)) / MT.aceita_escala + (imagem - 50) / 25;
    return 1 / (1 + Math.exp(-x));
  }

  /** Pontuação de um candidato para o clube: compatibilidade com a filosofia, qualidade e reputação (face à do clube). */
  pontuar(t: Treinador, c: number): number {
    const compat = this.e.ia.compat(c, t.perfil);
    const rep = t.reputacao ?? 50;
    const d = this.e.donos[c];
    // Dono paciente valoriza formadores e gestores; impaciente valoriza reputação.
    const pesoRep = d ? 1 + (10 - d.atributos.paciencia) / 20 : 1;
    // Qualidade pelo OVR; os clubes formadores e os de pouco dinheiro contam mais com o potencial (Prompt 30).
    const F = this.w.fichas, pp = this.e.staff.pesoPot(c), q = (1 - pp) * nivelFicha(this.w, t.id) + pp * nivelDoOvr(F.potDe(t.id));
    return 1.5 * compat + 0.25 * (q - 10) + (pesoRep * Math.min(rep, this.w.reputacao[c] + 10)) / 15;
  }

  /** Procura e contrata um treinador para o clube (livre, ou empregado num clube mais pequeno pagando a cláusula). */
  procurar(c: number, dia: number, rng: Rng): Treinador {
    const w = this.w;
    const cand: { t: Treinador; v: number; origem: number }[] = [];
    const amostra = Math.min(this.livres.length, MT.candidatos);
    const passo = Math.max(1, Math.floor(this.livres.length / amostra));
    const inicio = rng.int(0, Math.max(0, passo - 1));
    // Quem saiu deste clube nos últimos 2 anos não volta já.
    const saiuHaPouco = (t: Treinador) => !!t.carreira?.some((x) => x.clube === c && x.ate !== undefined && dia - x.ate < 730);
    for (let k = inicio; k < this.livres.length; k += passo) if (!saiuHaPouco(this.livres[k])) cand.push({ t: this.livres[k], v: this.pontuar(this.livres[k], c), origem: -1 });
    const eu = w.motor!.clubeUtilizador;
    if (w.reputacao[c] >= MT.roubar_reputacao) {
      const ts = w.motor!.treinadores;
      for (let k = 0; k < 40; k++) {
        const o = rng.int(0, ts.length - 1);
        if (o === c || o === eu || w.liga[o] < 0 || estatutoClube(w, o) > estatutoClube(w, c) - MT.roubar_diferenca || !cobicavel(w, ts[o], c, dia)) continue;
        cand.push({ t: ts[o], v: this.pontuar(ts[o], c) - 0.3, origem: o });
      }
    }
    // Treinadores em destaque (01/01/2027): qualquer clube maior tenta o que se destaca num clube mais pequeno, no Verão mais
    // do que a meio da época. O do clube do utilizador só sai com aviso (src/coaches/assedio.ts).
    const V = ASSEDIO.vaga, mes = new Date(dia * 864e5).getUTCMonth(), fE = mes >= 4 && mes <= 6 ? 1 : V.epoca, jaCand = new Set(cand.map((x) => x.t));
    w.motor!.treinadores.forEach((t, o) => {
      if (!t || t.clube !== o || o === c || o === eu || w.liga[o] < 0 || jaCand.has(t)) return;
      const dr = estatutoClube(w, c) - estatutoClube(w, o), d = Math.max(destaque(t), t.querSair ? 0.5 : 0);
      if (!d || dr < V.diferenca || dr > V.maximo || (t.clausula ?? 0) > ASSEDIO.receita * this.e.clubes.receitaPrevista[c] || !cobicavel(w, t, c, dia) || !rng.chance(d * fE)) return;
      cand.push({ t, v: this.pontuar(t, c) - 0.3 + V.soma * d + (w.clubes[c].pais === w.clubes[o].pais || t.pais === w.clubes[c].pais ? ASSEDIO.mesmo_pais : 0), origem: o });
    });
    // Seleccionadores (15/12/2026): os clubes grandes também tentam contratar um seleccionador (a federação recebe a
    // indemnização e contrata outro).
    if (w.selecoes && w.reputacao[c] >= MT.roubar_reputacao && w.selecoes.podeSairParaIA(dia)) for (const t of w.selecoes.candidatosClube(w.reputacao[c]).slice(0, 6)) cand.push({ t, v: this.pontuar(t, c) - MT.penalidade_seleccionador, origem: -2 });
    // Quem já chegou à idade da reforma obrigatória não é contratado (no fecho da época, escapava à reforma ao mudar de clube).
    const activos = cand.filter((x) => (x.t.idade ?? 50) < idadeLimite(w.semente, x.t.id, x.t.reputacao)).sort((a, b) => b.v - a.v);
    for (const x of activos.slice(0, 12)) {
      if (!rng.chance(this.probAceitar(x.t, c))) continue;
      if (x.origem === -2) {
        this.e.clubes.lancar(c, 'staff', w.selecoes!.saiParaClube(x.t, c, dia)); // compensação à federação (não é indemnização de despedimento)
        this.contratar(c, x.t, dia, rng);
        return x.t;
      }
      if (x.origem >= 0) {
        // O clube paga a cláusula ao clube de origem, que tem de procurar outro treinador.
        const cl = comTecto(x.t.clausula ?? 0);
        this.e.clubes.lancar(c, 'indemnizacoes', cl);
        this.e.clubes.lancar(x.origem, 'outras', cl);
        this.sair(x.origem, x.t, dia, 'saiu_para_outro', false);
        this.contratar(c, x.t, dia, rng);
        this.e.registar(dia, x.origem, 'treinador_sai', `${x.t.nome} sai para o ${w.clubes[c].nome} (cláusula de ${(cl / 1e6).toFixed(1)} M€)`, cl);
        this.e.ia.vaga(x.origem, dia, Rng.de(w.semente, 'vaga', w.clubes[x.origem].id, dia));
        return x.t;
      }
      this.livres = this.livres.filter((t) => t !== x.t);
      this.contratar(c, x.t, dia, rng);
      return x.t;
    }
    // Ninguém aceitou: um treinador novo (gerado ao nível do clube).
    const t = gerarTreinador(w, c, rng, `tn${dia}_${++this.seq}`, rng.int(MT.idade_novos[0], MT.idade_novos[1]));
    t.reputacao = clamp(Math.round(0.55 * w.reputacao[c] + rng.normal(0, 4)), 1, 100);
    t.carreira = [];
    this.contratar(c, t, dia, rng);
    return t;
  }

  contratar(c: number, t: Treinador, dia: number, rng: Rng) {
    const w = this.w;
    const i = this.livres.indexOf(t);
    if (i >= 0) this.livres.splice(i, 1);
    t.clube = c;
    t.estado = 'empregado';
    t.moral = 70;
    t.conflito = false;
    delete t.querSair; delete t.provisorioAte;
    // A preferência do treinador: as suas formações e instruções (já no objecto); os papéis preferidos ficam os dele.
    this.contrato(t, c, dia, rng);
    (t.carreira ??= []).push({ clube: c, desde: dia });
    w.motor!.treinadores[c] = t;
    w.motor!.cache.limpar();
    // Ideias novas: aproveita-se parte do trabalho anterior, pela filosofia e flexibilidade dele (25/12/2026).
    if (w.jogadores && w.coesao) sincronizarCoesao(w, c, dia);
    this.e.ia.novoTreinador(c, dia);
    if (w.motor!.clubeUtilizador === c && w.motor!.relacao) w.motor!.definirClubeUtilizador(c);
    this.e.registar(dia, c, 'treinador_contratado', `contrata ${t.nome} (${t.perfil}, reputação ${t.reputacao}, ${((t.salario ?? 0) / 1e6).toFixed(2)} M€/ano até ${new Date((t.contratoFim ?? dia) * 864e5).getUTCFullYear()})`, t.salario);
    if (w.motor!.clubeUtilizador === c) pedirEquipa(w, c, Math.max(dia, w.mercado?.hoje ?? dia), true);
  }

  /** Tira o treinador do clube (vai para os livres ou reforma-se). */
  sair(c: number, t: Treinador, dia: number, motivo: MotivoSaida, paraLivres = true) {
    const ult = t.carreira?.at(-1);
    if (ult && ult.clube === c && ult.ate === undefined) { ult.ate = dia; ult.saida = motivo; }
    t.clube = -1;
    if (motivo === 'reforma' || (t.idade ?? 50) >= idadeLimite(this.w.semente, t.id, t.reputacao)) { t.estado = 'reformado'; this.reformados++; return; }
    t.estado = 'livre';
    t.salario = 0;
    t.moral = 60;
    if (motivo === 'resultados' || motivo === 'justa_causa') { t.reputacao = clamp((t.reputacao ?? 50) - 3, 1, 100); const i = this.w.fichas.linha(t.id), M = EVOLUCAO_STAFF.ma_fase; if (i >= 0) this.w.fichas.maFase[i] = Math.min(10 * M.maximo, this.w.fichas.maFase[i] + 10 * M.despedimento); }
    if (paraLivres) this.livres.push(t);
  }

  /** Despedimento: indemnização pelo motivo, imagem do clube junto dos treinadores, novo treinador. */
  despedir(c: number, dia: number, motivo: 'resultados' | 'justa_causa' | 'mutuo_acordo', rng: Rng, texto = '', novo?: Treinador) {
    const w = this.w, e = this.e;
    const t = w.motor!.treinadores[c];
    const restante = Math.max(0, ((t.contratoFim ?? dia) - dia) / 365) * (t.salario ?? 0);
    let custo = 0, nota = '';
    if (motivo === 'resultados') { custo = DP.resultados * restante; e.ia.imagem[c] += DP.imagem_por_despedimento; }
    else if (motivo === 'mutuo_acordo') { custo = (DP.mutuo[0] + rng.next() * (DP.mutuo[1] - DP.mutuo[0])) * restante; }
    else {
      const fraca = rng.chance(0.4);
      custo = DP.justa_causa * restante;
      if (fraca) {
        e.ia.imagem[c] += DP.imagem_justa_causa_fraca;
        if (rng.chance(DP.litigio_prob_fraca)) { custo = DP.litigio_custo * restante; nota = ' — justa causa fraca: o treinador ganha o litígio'; }
        else nota = ' — justa causa fraca: o clube ganha o litígio';
      }
    }
    e.ia.imagem[c] = clamp(e.ia.imagem[c], 0, 100);
    // Ninguém do staff custa mais do que o tecto; quem a direcção pôs depois de uma saída troca-se sem custos (01/01/2027).
    custo = (t.provisorioAte ?? -1) >= dia ? 0 : comTecto(custo);
    if (custo > 0) e.clubes.lancar(c, 'indemnizacoes', custo);
    const nomes = { resultados: 'despedido por resultados', justa_causa: 'despedido por justa causa', mutuo_acordo: 'sai por mútuo acordo' };
    e.registar(dia, c, 'treinador_despedido', `${t.nome} ${nomes[motivo]}${texto ? ` (${texto})` : ''}: indemnização de ${euros(custo)}${nota}`, custo);
    this.sair(c, t, dia, motivo);
    if (novo) this.contratar(c, novo, dia, rng); else this.procurar(c, dia, rng);
  }

  /** O treinador demite-se (sem indemnização). */
  demissao(c: number, dia: number, rng: Rng, texto: string) {
    const t = this.w.motor!.treinadores[c];
    this.e.registar(dia, c, 'treinador_demite', `${t.nome} demite-se (${texto})`);
    this.sair(c, t, dia, 'demissao');
    this.procurar(c, dia, rng);
  }

  /** Fim de época: idade, reforma dos livres e reposição da reserva. */
  anual(dia: number) {
    const rng = Rng.de(this.w.semente, 'treinadores-ano', dia);
    for (const t of this.livres) t.idade = (t.idade ?? 50) + 1;
    const antes = this.livres.length;
    this.livres = this.livres.filter((t) => {
      if (reformaSe(this.w.semente, t.id, t.idade ?? 50, rng, t.reputacao)) { t.estado = 'reformado'; return false; }
      if (this.w.fichas.desiste(t.id, dia)) { t.estado = 'reformado'; return false; }
      return true;
    });
    // Reserva acima do limite (ex-jogadores que entram todos os anos): os de menor reputação deixam a profissão.
    const max = Math.round(MT.livres * EX_JOGADORES.limite_livres);
    if (this.livres.length > max) {
      const fora = new Set([...this.livres].sort((a, b) => (a.reputacao ?? 50) - (b.reputacao ?? 50) || a.id.localeCompare(b.id)).slice(0, this.livres.length - max));
      for (const t of fora) t.estado = 'reformado';
      this.livres = this.livres.filter((t) => !fora.has(t));
    }
    this.reformados += antes - this.livres.length;
    // Os livres esquecidos perdem reputação devagar.
    for (const t of this.livres) t.reputacao = clamp((t.reputacao ?? 50) - 1, 1, 100);
    if (this.livres.length < MT.livres) this.gerarLivres(dia, MT.livres - this.livres.length);
  }
}
