// Prompt 28: o dia das finais UEFA — ciclo de candidaturas, decisões, retiradas, inspecção, semana da final, "Caminho
// para ___", realização e balanço; candidatura do utilizador e imersão (notícias e mensagens sem repetição, com a
// importância para o filtro de frequência das Definições). Chamado pelo simulador no fim de cada dia.
import type { World } from '../../engine/world.ts';
import type { Temporada } from '../../engine/season/temporada.ts';
import type { MataMata } from '../../engine/competitions/matamata.ts';
import type { JogoR } from '../../engine/competitions/base.ts';
import { Rng } from '../../core/rng.ts';
import { FINAIS_UEFA as F, NOME_COMP_FINAL, PERFIS, type CompFinal } from '../../config/finais_uefa.ts';
import { ESTADIO } from '../../config/infraestruturas/estadio.ts';
import { anoFinal, chaveEstadioClube, chaveFinal, cumprePerfil, diaFinal, infoEstadio, sedeDe, type CaminhoFinal, type Concurso, type EstadoFinais, type Sede } from './estado.ts';
import { abrirConcurso, datasCiclo, declararInteresse, decidirConcurso, falhaGarantias, inspeccionar, preencher, retirarSede, semSedeNoHorizonte, verificarGarantias, novoEstadoFinais, repFed } from './sedes.ts';
import { construirCaminho, finaisEntre } from './caminho.ts';

const M = (v: number) => `${(v / 1e6).toFixed(1).replace('.', ',')} M€`;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const data = (d: number) => { const x = new Date(d * 864e5); return `${x.getUTCDate()} de ${MESES[x.getUTCMonth()]} de ${x.getUTCFullYear()}`; };
const nomeFinal = (comp: CompFinal, ano: number) => comp === 'UESC' ? `UEFA Super Cup ${ano}` : `final da ${NOME_COMP_FINAL[comp]} ${ano}`;

/** Clube do utilizador (−1 sem clube). */
const util = (w: World) => w.gabinete?.c ?? w.motor?.clubeUtilizador ?? -1;

/** Notícia (imprensa) e mensagem (gabinete do utilizador), cada uma uma só vez (chave). `fin`: 2 essencial mínima,
 *  1 essencial, 0 pormenor. */
function noticia(w: World, st: EstadoFinais, chave: string, dia: number, titulo: string, texto: string, fin: number, nac = false) {
  if (st.feitas.includes(`n:${chave}`)) return;
  st.feitas.push(`n:${chave}`);
  w.imprensa?.noticiaExterna(dia, 'finais', titulo, texto, null, { ambito: nac ? 'nac' : 'int', fin });
}
function mensagem(w: World, st: EstadoFinais, chave: string, dia: number, titulo: string, linhas: string[], fin: number, cand?: number) {
  if (!w.gabinete || st.feitas.includes(`m:${chave}`)) return;
  st.feitas.push(`m:${chave}`);
  w.gabinete.publicar({ dia, autor: 'comercial', tipo: 'finais', titulo, linhas, fin, ...(cand !== undefined ? { cand } : {}) });
}

/** Opções de candidatura do utilizador num concurso: finais que o estádio cumpre (ou cumpriria com obras) e o que falta. */
export function opcoesCandidatura(w: World, st: EstadoFinais, c: Concurso): { comp: CompFinal; ano: number; elegivel: boolean; falta: string | null }[] {
  const u = util(w);
  if (u < 0) return [];
  const i = infoEstadio(w, chaveEstadioClube(w, u));
  if (!i) return [];
  return c.finais.map((f) => { const falta = falhaGarantias(w, i, f.comp, diaFinal(f.comp, f.ano)); return { comp: f.comp, ano: f.ano, elegivel: !falta, falta }; });
}

/** Clube do utilizador num país UEFA com estádio de dimensão para alguma final? */
function utilPodeCandidatar(w: World): boolean {
  const u = util(w);
  if (u < 0) return false;
  const l = w.liga[u], pk = l >= 0 ? w.pacotes.find((p) => p.manifest.id === w.ligas[l].pacote) : null;
  return pk?.manifest.confederacao === 'UEFA';
}

/** Finais a que o utilizador se candidata (pela escolha). */
function finaisDoUtil(w: World, st: EstadoFinais, c: Concurso): { comp: CompFinal; ano: number }[] {
  const x = st.util;
  if (!x || x.concurso !== c.id) return [];
  const op = opcoesCandidatura(w, st, c);
  if (x.escolha === 'esta' && x.comp && x.ano) return op.filter((o) => o.comp === x.comp && o.ano === x.ano).map(({ comp, ano }) => ({ comp, ano }));
  if (x.escolha === 'qualquer') return op.filter((o) => o.elegivel || (infoEstadio(w, chaveEstadioClube(w, util(w)))?.capacidade ?? 0) >= 0.8 * PERFIS[o.comp].min).map(({ comp, ano }) => ({ comp, ano }));
  return [];
}

/** Cartão do conselheiro na abertura do ciclo (perfil, lacunas, obras e custo do dossier, prazo, risco, ganhos). */
function cartaoCandidatura(w: World, st: EstadoFinais, c: Concurso, dia: number) {
  const u = util(w), i = infoEstadio(w, chaveEstadioClube(w, u));
  if (!i) return;
  const op = opcoesCandidatura(w, st, c);
  const custoLugar = ESTADIO.custo_por_lugar;
  const linhas = [`Presidente, a UEFA abriu o concurso para as sedes das finais (${c.finais.map((f) => nomeFinal(f.comp, f.ano)).join(', ')}). A decisão do Comité Executivo é a ${data(c.decisao)}; os dossiers fecham a ${data(c.dossiers)}.`,
    `O nosso estádio: ${i.nome}, ${i.capacidade.toLocaleString('pt-PT')} lugares, categoria UEFA ${i.categoria}, estado ${Math.round(i.estado)}/100.`];
  for (const o of op) {
    const P = PERFIS[o.comp];
    if (o.elegivel) linhas.push(`✓ ${nomeFinal(o.comp, o.ano)}: cumprimos o perfil (${P.min.toLocaleString('pt-PT')}+ lugares).`);
    else {
      const gap = Math.max(0, P.min - i.capacidade);
      linhas.push(`✗ ${nomeFinal(o.comp, o.ano)}: ${o.falta}${gap > 0 && gap <= 0.25 * P.min ? ` — viável com uma ampliação de ~${gap.toLocaleString('pt-PT')} lugares (~${M(gap * custoLugar)}) antes da final` : ''}.`);
    }
  }
  const melhor = op.find((o) => o.elegivel)?.comp ?? 'UECL', A = F.anfitriao[melhor];
  linhas.push(`Custo do dossier: ${M(F.candidatura.dossier)} (pago no fim dos dossiers). Ganhos esperados como anfitrião: taxa de utilização ${M(A.taxa)} + receitas indirectas ~${M(A.indirecta)}, e reputação para o clube e a federação.`);
  linhas.push(`Risco: a federação só apresenta o melhor candidato nacional; se ganharmos, desistir mais tarde custa ${M(F.candidatura.multa_retirada)} de multa e reputação. Obras temporárias (~${Math.round(F.candidatura.obras_temporarias * 100)}% da taxa) nas semanas antes da final.`);
  linhas.push('Escolha abaixo: candidatar a uma final, a qualquer final do período, não candidatar ou adiar (decido até ao fim dos dossiers; sem decisão, não avançamos).');
  st.util = { concurso: c.id, escolha: null };
  mensagem(w, st, `cand:${c.id}`, dia, 'Finais UEFA: abrir candidatura do nosso estádio?', linhas, 2, c.id);
}

/** Finalistas de uma competição na época (quando conhecidos) e a fase em curso. */
function finalistas(t: Temporada, comp: CompFinal): { clubes: number[]; ronda: number; nRondas: number; mm: MataMata | null; jogoFinal: JogoR | null } | null {
  if (comp === 'UESC') {
    const s = t.supertacas.get('UESC');
    if (!s) return null;
    return { clubes: s.participantes.slice(0, 2), ronda: s.vencedorFinal !== null ? 1 : 0, nRondas: 1, mm: null, jogoFinal: s.jogoFinal };
  }
  const c = t.continentais.get(comp) as { final?: MataMata; ko?: MataMata } | undefined;
  const mm = c?.final ?? c?.ko;
  if (!mm) return null;
  const e = mm.estadoRondas();
  return { clubes: e.emProva, ronda: e.ronda, nRondas: e.nRondas, mm, jogoFinal: mm.jogoFinal };
}

/** Prompt 28 §8: guarda e anuncia o "Caminho para ___" dos finalistas. */
function caminhos(w: World, st: EstadoFinais, t: Temporada, comp: CompFinal, ano: number, dia: number, s: Sede, clubes: number[]) {
  const reg = (w.historico?.competicao(comp, []) ?? []).map((l) => ({ campeao: l.campeao, vice: l.vice, epoca: l.epoca }));
  const fase = `cam:${comp}:${ano}:${clubes.length}`;
  if (st.feitas.includes(fase)) return;
  st.feitas.push(fase);
  const novos: CaminhoFinal[] = [];
  for (const c of clubes) {
    const cam = construirCaminho(w, t.jogos, comp, ano, c, reg);
    st.caminhos = st.caminhos.filter((x) => !(x.comp === comp && x.ano === ano && x.clube === cam.clube));
    st.caminhos.push(cam);
    novos.push(cam);
  }
  if (clubes.length !== 2 || !novos.length) return;
  // Na final ficam só os dois finalistas (os eliminados nas meias saem).
  const ids = new Set(clubes.map((c) => w.clubes[c].id));
  st.caminhos = st.caminhos.filter((x) => !(x.comp === comp && x.ano === ano) || ids.has(x.clube));
  const [a, b] = clubes.map((c) => w.clubes[c]);
  const entre = finaisEntre(reg, a.nome, b.nome);
  const u = util(w), dentro = clubes.includes(u);
  const titulo = `Caminho para ${s.cidade}: ${a.nome} × ${b.nome}`;
  const ca = st.caminhos.find((x) => x.comp === comp && x.ano === ano && x.clube === a.id)!, cb = st.caminhos.find((x) => x.comp === comp && x.ano === ano && x.clube === b.id)!;
  const txt = `${nomeFinal(comp, ano)} no ${s.nome}. ${a.nome}: ${ca.stats.v}V ${ca.stats.e}E ${ca.stats.d}D, ${ca.stats.gm}–${ca.stats.gs}. ${b.nome}: ${cb.stats.v}V ${cb.stats.e}E ${cb.stats.d}D, ${cb.stats.gm}–${cb.stats.gs}. ${entre.length ? `Já se defrontaram em ${entre.length} final(is): ${entre.map((x) => `${x.epoca} (${x.campeao})`).join(', ')}.` : 'Primeiro encontro numa final desta prova.'}`;
  noticia(w, st, `cam:${comp}:${ano}`, dia, titulo, txt, 1, dentro);
  if (dentro) {
    const eu = u === clubes[0] ? ca : cb, eles = u === clubes[0] ? cb : ca;
    mensagem(w, st, `cam:${comp}:${ano}`, dia, titulo, [txt, `O adversário: ${eles.momento} ${eles.destaque ? `Atenção a ${eles.destaque.nome} (${eles.destaque.golos} golos na prova).` : ''}`,
      `Conselho: ${eles.stats.gs / Math.max(1, eles.stats.j) > 1.2 ? 'sofrem muito — vale a pena pressionar alto desde o início' : 'defendem bem — paciência e bolas paradas'}; ${eu.destaque ? `o nosso trunfo é ${eu.destaque.nome}.` : 'a força é o colectivo.'}`, 'O ecrã "Caminho para a final" (Competições › Sedes das finais) tem os dois percursos lado a lado.'], 2);
  }
}

/** O dia das finais UEFA (fim do dia `dia`). */
export function diaFinais(w: World, dia: number, t: Temporada | undefined) {
  const st = (w.finais ??= novoEstadoFinais(w, dia));
  const x = new Date(dia * 864e5), ano = x.getUTCFullYear();
  // 1) Abertura do ciclo (Setembro do ano anterior à decisão).
  for (const d of [ano, ano + 1]) if (d % F.ciclo.de_anos === F.ciclo.paridade && dia === datasCiclo(d).abertura) {
    const c = abrirConcurso(w, st, d, dia);
    if (c) {
      noticia(w, st, `abre:${c.id}`, dia, 'UEFA abre o concurso para as sedes das finais', `Estão em jogo: ${c.finais.map((f) => nomeFinal(f.comp, f.ano)).join(', ')}. Decisão a ${data(c.decisao)}.`, 1);
      if (utilPodeCandidatar(w)) cartaoCandidatura(w, st, c, dia);
    }
  }
  // 2) Fases dos concursos em curso.
  for (const c of st.concursos) {
    if (c.fase === 'decidido') continue;
    // Carreira começada (ou clube mudado) com o concurso já aberto: o cartão chega no primeiro dia.
    if (c.fase === 'aberto' && !c.reaberto && w.gabinete && !st.feitas.includes(`m:cand:${c.id}`) && utilPodeCandidatar(w)) cartaoCandidatura(w, st, c, dia);
    if (c.fase === 'aberto' && dia >= c.interesse) {
      const fu = finaisDoUtil(w, st, c);
      declararInteresse(w, st, c, fu.length ? { chave: chaveEstadioClube(w, util(w)), finais: fu } : null);
      c.fase = 'interesse';
      const n = new Set(Object.values(c.candidatos).flat().map((y) => y.pais)).size;
      noticia(w, st, `int:${c.id}`, dia, 'Sedes das finais: declarações de interesse', `${n} federações declararam interesse em receber as finais.`, 0);
      if (st.util?.concurso === c.id && (st.util.escolha === null || st.util.escolha === 'adiar')) mensagem(w, st, `lembra:${c.id}`, dia, 'Candidatura às finais: ainda a tempo', [`As declarações de interesse fecharam, mas podemos entrar até aos dossiers (${data(c.dossiers)}). Sem decisão até lá, não avançamos.`], 1, c.id);
    }
    if (c.fase === 'interesse' && dia >= c.dossiers) {
      const x = st.util;
      if (x && x.concurso === c.id) {
        if (x.escolha === 'esta' || x.escolha === 'qualquer') {
          const ch = chaveEstadioClube(w, util(w)), i = infoEstadio(w, ch);
          for (const f of finaisDoUtil(w, st, c)) { const k = chaveFinal(f.comp, f.ano); if (i && !c.candidatos[k]?.some((y) => y.util)) (c.candidatos[k] ??= []).push({ estadio: ch, nome: i.nome, cidade: i.cidade, pais: i.pais, capacidade: i.capacidade, pontuacao: 0, util: true }); }
          if (!x.pago && w.economia) { w.economia.clubes.lancar(util(w), 'operacionais', F.candidatura.dossier, 'Dossier de candidatura às finais UEFA'); x.pago = true; }
        } else x.escolha = 'nao';
      }
      c.fase = 'dossiers';
      noticia(w, st, `dos:${c.id}`, dia, 'Sedes das finais: dossiers entregues', 'A UEFA recebeu os dossiers técnicos das candidaturas; a decisão é do Comité Executivo.', 0);
    }
    if (c.fase === 'dossiers' && dia >= c.decisao) {
      const r = decidirConcurso(w, st, c, dia);
      const nomeadas = r.filter((y) => y.sede).map((y) => `${nomeFinal(y.comp, y.ano)}: ${y.sede!.nome} (${y.sede!.cidade})`);
      if (nomeadas.length) noticia(w, st, `dec:${c.id}`, dia, 'Sedes nomeadas', nomeadas.join(' · '), 2);
      for (const y of r.filter((z) => z.reaberto)) noticia(w, st, `reab:${c.id}:${y.comp}:${y.ano}`, dia, `UEFA reabre o concurso da ${nomeFinal(y.comp, y.ano)}`, `Só ${y.candidatos.length} candidatura(s) válida(s); a UEFA aceita agora cidades de reserva.`, 1);
      const x = st.util;
      if (x && x.concurso === c.id && (x.escolha === 'esta' || x.escolha === 'qualquer')) {
        const ch = chaveEstadioClube(w, util(w));
        const ganhas = r.filter((y) => y.sede?.estadio === ch), perdeu = r.some((y) => y.utilPerdeuPrioridade);
        x.resultado = ganhas.length ? 'ganhou' : perdeu ? 'prioridade' : 'perdeu';
        mensagem(w, st, `res:${c.id}`, dia, ganhas.length ? `Vamos receber a ${nomeFinal(ganhas[0].comp, ganhas[0].ano)}!` : 'Candidatura às finais: não fomos escolhidos', ganhas.length
          ? [`O Comité Executivo escolheu o nosso estádio (pontuação ${ganhas[0].sede!.pontuacao}). Os adeptos estão em festa e o dono felicita a direcção.`, 'Vou enviar relatórios de preparação; a UEFA inspecciona ~3 meses antes da final.']
          : [perdeu ? 'A federação apresentou outro estádio nacional, com melhor pontuação — perdemos a prioridade.' : 'Outra candidatura teve melhor pontuação.', 'Podemos tentar no próximo ciclo; melhorar a capacidade e o estado do estádio pesa muito.'], 2);
        if (ganhas.length) noticia(w, st, `reac:${c.id}`, dia, `${w.clubes[util(w)].nome} vai receber uma final europeia`, 'Imprensa, adeptos e dono reagem com entusiasmo à escolha da UEFA.', 1, true);
      }
    }
  }
  // 3) Mensal: garantias das sedes nomeadas (retirada e reabertura) e horizonte sempre preenchido.
  if (x.getUTCDate() === 1) {
    for (const { s, motivo } of verificarGarantias(w, st, dia)) {
      const { nova } = retirarSede(w, st, s, motivo, dia);
      noticia(w, st, `ret:${s.comp}:${s.ano}:${s.estadio}`, dia, `${nomeFinal(s.comp, s.ano)} retirada a ${s.cidade}`, `Falha de garantias: ${motivo}. ${nova ? `Passa para ${nova.nome} (${nova.cidade}).` : 'A UEFA reabre o concurso.'}`, 2);
      const u = util(w);
      if (u >= 0 && s.estadio === chaveEstadioClube(w, u)) mensagem(w, st, `ret:${s.comp}:${s.ano}`, dia, 'Perdemos a final que íamos receber', [`A UEFA retirou-nos a ${nomeFinal(s.comp, s.ano)}: ${motivo}.`, 'A reputação do clube junto da UEFA sai afectada.'], 2);
    }
    if (semSedeNoHorizonte(st, dia).length) preencher(w, st, (t?.ano ?? ano) + F.horizonte_epocas, dia, 'reserva');
  }
  // 4) Sedes nomeadas: relatórios do utilizador, inspecção, semana da final, Caminho e realização.
  const u = util(w), meu = u >= 0 ? chaveEstadioClube(w, u) : '';
  for (const s of st.sedes) {
    if (s.estado !== 'nomeada') continue;
    const df = diaFinal(s.comp, s.ano), falta = df - dia;
    if (s.estadio === meu && s.decidida !== null && falta > F.inspeccao.dias_antes && (dia - s.decidida) > 0 && (dia - s.decidida) % F.relatorio_preparacao_dias === 0)
      mensagem(w, st, `prep:${s.comp}:${s.ano}:${dia}`, dia, `Preparação da ${nomeFinal(s.comp, s.ano)}`, [`Faltam ${Math.round(falta / 30)} meses. Estado do estádio ${Math.round(infoEstadio(w, s.estadio)?.estado ?? 0)}/100 (a UEFA quer ${F.inspeccao.estado_ok}+). Segurança, transportes e hotelaria a decorrer com a cidade.`], 1);
    if (!s.inspeccao && falta <= F.inspeccao.dias_antes && falta > 7) {
      s.inspeccao = inspeccionar(w, s);
      const nome = nomeFinal(s.comp, s.ano);
      if (s.inspeccao === 'reprovada') {
        const { nova } = retirarSede(w, st, s, 'inspecção da UEFA reprovada', dia);
        noticia(w, st, `insp:${s.comp}:${s.ano}`, dia, `Inspecção reprovada: ${nome} sai de ${s.cidade}`, nova ? `A final muda para ${nova.nome} (${nova.cidade}).` : 'A UEFA procura nova sede.', 2);
        if (s.estadio === meu) { w.reputacao[u] = Math.max(1, w.reputacao[u] + F.candidatura.reputacao_ma); mensagem(w, st, `insp:${s.comp}:${s.ano}`, dia, 'Inspecção da UEFA reprovada', [`Perdemos a ${nome}: o estádio não passou a inspecção.`], 2); }
        continue;
      }
      noticia(w, st, `insp:${s.comp}:${s.ano}`, dia, `Inspecção da UEFA a ${s.nome}`, s.inspeccao === 'aprovada' ? 'Tudo aprovado.' : 'Aprovado com reservas: a UEFA pede melhorias até à final.', 0);
      if (s.estadio === meu && w.economia) {
        const custo = F.candidatura.obras_temporarias * F.anfitriao[s.comp].taxa;
        w.economia.clubes.lancar(u, 'obras', custo, `Obras temporárias para a ${nome}`);
        mensagem(w, st, `insp:${s.comp}:${s.ano}`, dia, `Inspecção da UEFA: ${s.inspeccao === 'aprovada' ? 'aprovada' : 'aprovada com reservas'}`, [`Obras temporárias (zonas de imprensa, hospitalidade, segurança): ${M(custo)}.`, 'O calendário do clube não tem o conceito de relvado indisponível: as obras não mexem nos nossos jogos.'], 1);
      }
    }
    if (!t) continue;
    const epT = s.comp === 'UESC' ? t.ano : t.ano + 1;
    if (epT !== s.ano) continue;
    const fz = finalistas(t, s.comp);
    if (!fz) continue;
    // Caminho: desde o fim das meias (ou dos quartos).
    const desde = F.caminhoFinal.inicio === 'quartos' ? 2 : 1;
    if (s.comp !== 'UESC' && fz.nRondas > 0 && fz.ronda >= fz.nRondas - desde && fz.ronda < fz.nRondas && fz.clubes.length >= 2 && fz.clubes.length <= 4) caminhos(w, st, t, s.comp, s.ano, dia, s, fz.clubes);
    // Semana da final: bilhetes.
    if (!s.bilhetes && fz.clubes.length === 2 && falta <= 7 && falta >= 0 && fz.ronda === fz.nRondas - 1) {
      const r = Rng.de(w.semente, 'finais-bilhetes', s.comp, s.ano), [a, b] = F.bilhetes_finalista;
      s.bilhetes = [a + Math.round(r.next() * (b - a) / 500) * 500, a + Math.round(r.next() * (b - a) / 500) * 500];
      s.finalistas = [w.clubes[fz.clubes[0]].id, w.clubes[fz.clubes[1]].id];
      noticia(w, st, `bil:${s.comp}:${s.ano}`, dia, `Semana da ${nomeFinal(s.comp, s.ano)}`, `${s.nome} (${s.capacidade.toLocaleString('pt-PT')} lugares): ${s.bilhetes[0].toLocaleString('pt-PT')} bilhetes para os adeptos do ${w.clubes[fz.clubes[0]].nome} e ${s.bilhetes[1].toLocaleString('pt-PT')} para os do ${w.clubes[fz.clubes[1]].nome}; a receita de bilheteira é da UEFA.`, 1);
      const k = fz.clubes.indexOf(u);
      if (k >= 0) mensagem(w, st, `bil:${s.comp}:${s.ano}`, dia, `Final em ${s.cidade}: ${s.bilhetes[k].toLocaleString('pt-PT')} bilhetes para os nossos adeptos`, [`A UEFA atribuiu-nos ${s.bilhetes[k].toLocaleString('pt-PT')} bilhetes para o ${s.nome}. A procura é muito maior; a receita fica com a UEFA (os prémios da prova são a nossa receita).`,
        ...(s.estadio === meu ? ['Jogamos a final no nosso estádio, mas em campo neutro: sem vantagem de casa (nota: o jogo não tem um parâmetro de ambiente para isto).'] : [])], 2);
    }
    // Final jogada: realização, receitas do anfitrião e balanço.
    const j = fz.jogoFinal;
    if (j && j.r && (j.diaAbs ?? dia) <= dia && s.estado === 'nomeada') realizar(w, st, s, j, dia, u, meu);
  }
}

/** A final foi jogada: organização, receitas do anfitrião, reputação e balanço. */
function realizar(w: World, st: EstadoFinais, s: Sede, j: JogoR, dia: number, u: number, meu: string) {
  s.estado = 'realizada';
  const venc = j.r!.gc > j.r!.gf ? j.casa : j.r!.gc < j.r!.gf ? j.fora : j.r!.pen ? (j.r!.pen[0] > j.r!.pen[1] ? j.casa : j.fora) : j.casa;
  s.vencedor = w.clubes[venc].id;
  s.finalistas ??= [w.clubes[j.casa].id, w.clubes[j.fora].id];
  const i = infoEstadio(w, s.estadio), r = Rng.de(w.semente, 'finais-org', s.comp, s.ano);
  const base = (i?.estado ?? 80) * 0.5 + repFed(st, s.pais) * 0.4 + (s.inspeccao === 'aprovada' ? 10 : s.inspeccao === 'reservas' ? 0 : 5);
  s.organizacao = Math.max(0, Math.min(100, Math.round(base + r.next() * 10 - 5)));
  st.repFed[s.pais] = (st.repFed[s.pais] ?? 0) + (s.organizacao >= 75 ? 1 : s.organizacao < 55 ? -2 : 0);
  const A = F.anfitriao[s.comp], h = i?.clube ?? -1;
  if (h >= 0 && w.economia) { w.economia.receber(h, 'outras', A.taxa, `Taxa de utilização: ${nomeFinal(s.comp, s.ano)}`); w.economia.receber(h, 'outras', A.indirecta, 'Receitas indirectas da final (hospitalidade, restauração)'); }
  const res = `${w.clubes[j.casa].nome} ${j.r!.gc}–${j.r!.gf} ${w.clubes[j.fora].nome}${j.r!.pen ? ` (${j.r!.pen[0]}–${j.r!.pen[1]} g.p.)` : ''}`;
  noticia(w, st, `fim:${s.comp}:${s.ano}`, dia, `${w.clubes[venc].nome} vence a ${nomeFinal(s.comp, s.ano)} em ${s.cidade}`, `${res}, no ${s.nome}. Organização: ${s.organizacao >= 75 ? 'elogiada' : s.organizacao >= 55 ? 'correcta' : 'criticada'}.`, 1, venc === u);
  if (s.estadio === meu && u >= 0) {
    w.reputacao[u] = Math.max(1, w.reputacao[u] + (s.organizacao >= 75 ? F.candidatura.reputacao_boa : s.organizacao < 55 ? F.candidatura.reputacao_ma : 0));
    mensagem(w, st, `bal:${s.comp}:${s.ano}`, dia, `Balanço da ${nomeFinal(s.comp, s.ano)} no nosso estádio`, [`Organização ${s.organizacao}/100 (${s.organizacao >= 75 ? 'muito elogiada pela UEFA' : s.organizacao >= 55 ? 'sem problemas' : 'com críticas da UEFA'}).`,
      `Receitas: taxa ${M(A.taxa)} + indirectas ${M(A.indirecta)}. Fica registada em "Finais recebidas" e conta nas próximas candidaturas.`], 2);
  }
}

/** Comando do utilizador: escolha na candidatura (esta final / qualquer final / não candidatar / adiar). */
export function escolherCandidatura(w: World, concurso: number, escolha: 'esta' | 'qualquer' | 'nao' | 'adiar', comp?: CompFinal, ano?: number) {
  const st = w.finais;
  const c = st?.concursos.find((x) => x.id === concurso);
  if (!st || !c) throw new Error('Esse concurso não existe.');
  if (c.fase === 'dossiers' || c.fase === 'decidido') throw new Error('Os dossiers já fecharam.');
  if (st.util?.concurso !== c.id) st.util = { concurso: c.id, escolha: null };
  if (escolha === 'esta') {
    const o = opcoesCandidatura(w, st, c).find((x) => x.comp === comp && x.ano === ano);
    if (!o) throw new Error('Essa final não está neste concurso.');
    if (!o.elegivel) throw new Error(`O estádio não é elegível: ${o.falta}.`);
    st.util.comp = comp; st.util.ano = ano;
  }
  if (escolha === 'qualquer' && !opcoesCandidatura(w, st, c).some((o) => o.elegivel)) throw new Error('O estádio não é elegível para nenhuma das finais.');
  st.util.escolha = escolha;
}

/** Comando do utilizador: desistir de uma final que o seu estádio ia receber (multa e reputação). */
export function desistirSede(w: World, comp: CompFinal, ano: number, dia: number) {
  const st = w.finais, u = util(w);
  const s = st?.sedes.find((x) => x.comp === comp && x.ano === ano && x.estado === 'nomeada');
  if (!st || !s || u < 0 || s.estadio !== chaveEstadioClube(w, u)) throw new Error('O teu estádio não é a sede dessa final.');
  if (diaFinal(comp, ano) - dia < 7) throw new Error('Já não é possível desistir.');
  retirarSede(w, st, s, 'desistência do clube anfitrião', dia);
  w.economia?.clubes.lancar(u, 'multas', F.candidatura.multa_retirada, `Multa da UEFA: desistência da ${nomeFinal(comp, ano)}`);
  w.reputacao[u] = Math.max(1, w.reputacao[u] + F.candidatura.reputacao_retirada);
  noticia(w, st, `des:${comp}:${ano}`, dia, `${w.clubes[u].nome} desiste da ${nomeFinal(comp, ano)}`, 'A UEFA aplica uma multa e procura nova sede.', 2, true);
}

/** Sede de um jogo (ecrã de jogo e cutscene): a final UEFA (comp `X_ko` na semana da final, ou a UEFA Super Cup) com
 *  sede nomeada; null nos outros jogos. */
export function sedeDoJogo(w: World, comp: string, epoca: number, dia: number): Sede | null {
  const base = comp === 'UESC' ? 'UESC' : comp.endsWith('_ko') ? comp.slice(0, -3) : null;
  if (base !== 'UESC' && base !== 'UCL' && base !== 'UEL' && base !== 'UECL') return null;
  const ano = anoFinal(base, epoca);
  if (base !== 'UESC' && Math.abs(diaFinal(base, ano) - dia) > 10) return null;
  return sedeDe(w.finais, base, ano);
}

export { cumprePerfil };
