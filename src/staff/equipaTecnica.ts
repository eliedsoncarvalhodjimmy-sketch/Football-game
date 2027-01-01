// Equipa técnica do treinador (31/12/2026, pedido do utilizador): quem chega ao clube do utilizador diz com quem quer trabalhar
// no corpo técnico principal; o presidente aceita ou recusa nome a nome. Escolhe entre os livres e a gente do último clube dele.
import { semCaixa } from '../economia/calendario37.ts';
import { hash32 } from '../core/rng.ts';
import { EQUIPA_TECNICA as ET } from '../config/equipaTecnica.ts';
import { CARGOS_DO_GRUPO } from '../config/staffOvr.ts';
import { NOME_CARGO, type Cargo } from '../config/staff.ts';
import { acharStaffFora, contratarFora, despedirMembro, propostaStaff, quemSai, type PropostaPessoa } from './contratar.ts';
import { grupoDaFuncao } from './quadro.ts';
import type { MembroStaff } from './staff.ts';
import type { Treinador } from '../coaches/store.ts';
import type { World } from '../engine/world.ts';

export interface PedidoStaff { cargo: Cargo; membro: string; nome: string; motivo: string; colega: boolean; estado: 'aberto' | 'aceite' | 'recusado' }
export interface EquipaPedida { treinador: string; nome: string; dia: number; itens: PedidoStaff[] }

const u01 = (...x: (string | number)[]) => hash32(...x) / 4294967296;

/** Último clube do treinador antes deste (−1: nenhum no jogo). */
function clubeAnterior(t: Treinador, c: number): number {
  for (let i = (t.carreira?.length ?? 0) - 1; i >= 0; i--) if (t.carreira![i].clube !== c) return t.carreira![i].clube;
  return -1;
}

/** Quem o treinador quer trazer, cargo a cargo (só leitura). Sem ninguém melhor do que quem lá está, não pede. */
export function equipaDoTreinador(w: World, c: number, t: Treinador): PedidoStaff[] {
  const sm = w.economia!.staff, F = w.fichas, out: PedidoStaff[] = [];
  const antes = t.clube >= 0 && t.clube !== c ? t.clube : clubeAnterior(t, c);
  const doAntes: MembroStaff[] = antes >= 0 ? [...(sm.porClube[antes] ?? []),
    ...w.quadro.doClube(antes).filter((i) => !w.quadro.sec[i] && CARGOS_DO_GRUPO[grupoDaFuncao(w.quadro.funcao[i])]).map((i) => acharStaffFora(w, w.quadro.ids[i]).mb)] : [];
  const gosto = (m: MembroStaff, colega: boolean) => F.ovrDe(m.id) + (colega ? ET.colega : 0) + (m.estilo?.estilo === t.perfil ? ET.mesmo_estilo : 0) + (m.pais && m.pais === t.pais ? ET.compatriota : 0);
  const conhece = (m: MembroStaff) => u01(w.semente, 'circulo', t.id, m.id) < (m.pais && m.pais === t.pais ? ET.circulo.compatriota : ET.circulo.outro);
  for (const cargo of ET.cargos) {
    if (!sm.vagas(c, cargo)) continue;
    const sai = quemSai(w, c, cargo), minimo = sai ? gosto(sai, false) + ET.margem : -Infinity;
    const cands = [...doAntes.filter((m) => m.cargo === cargo).map((m) => ({ m, colega: true })), ...sm.livres.filter((m) => m.cargo === cargo).map((m) => ({ m, colega: conhece(m) }))]
      .map((x) => ({ ...x, g: gosto(x.m, x.colega) })).filter((x) => x.g > minimo && x.m.id !== t.id).sort((a, b) => b.g - a.g || a.m.id.localeCompare(b.m.id));
    const x = cands.find((q) => !propostaStaff(w, c, q.m.id, true, q.colega ? ET.segue : 0).impedimento);
    if (!x) continue;
    const motivo = x.colega ? (doAntes.includes(x.m) ? `trabalharam juntos no ${w.clubes[antes].nome}` : 'pessoa de confiança') : x.m.estilo?.estilo === t.perfil ? 'mesma ideia de jogo' : x.m.pais && x.m.pais === t.pais ? 'do mesmo país' : sai ? 'melhor do que quem lá está' : 'o lugar está vago';
    out.push({ cargo, membro: x.m.id, nome: x.m.nome, motivo, colega: x.colega, estado: 'aberto' });
  }
  return out;
}

/** O treinador entrega a lista (à chegada, ou quando o presidente lha pede). */
export function pedirEquipa(w: World, c: number, dia: number, chegada: boolean) {
  const sm = w.economia!.staff, t = w.motor!.treinadores[c], itens = equipaDoTreinador(w, c, t);
  sm.equipaPedida = { treinador: t.id, nome: t.nome, dia, itens };
  if (!itens.length && chegada) return;
  w.gabinete?.publicar({ dia, autor: 'treinador', tipo: 'equipa', titulo: itens.length ? `${t.nome}: a equipa técnica que quero` : `${t.nome}: equipa técnica`, linhas: itens.length
    ? [`${chegada ? 'Chego para trabalhar com gente da minha confiança' : 'Pediste-me nomes'}. Gostava de ter comigo ${itens.length === 1 ? 'esta pessoa' : 'estas pessoas'}:`, ...itens.map((x) => `${NOME_CARGO[x.cargo]}: ${x.nome} (${x.motivo}).`), `A decisão é tua. Espero ${ET.prazo} dias por uma resposta.`]
    : ['Estou bem servido: não encontro ninguém ao nosso alcance melhor do que quem já cá está.'] });
}

/** A lista em cima da mesa, se ainda vale (o mesmo treinador, dentro do prazo). */
export function equipaEmAberto(w: World, c: number, dia: number): EquipaPedida | null {
  const p = w.economia?.staff.equipaPedida;
  return p && w.motor?.clubeUtilizador === c && w.motor.treinadores[c]?.id === p.treinador && dia - p.dia <= ET.prazo ? p : null;
}

/** Porque não se pode pedir agora uma lista ao treinador (null: pode). */
export function impedimentoPedir(w: World, c: number, dia: number): string | null {
  const p = w.economia!.staff.equipaPedida, t = w.motor!.treinadores[c];
  if (!p || p.treinador !== t.id) return null;
  if (equipaEmAberto(w, c, dia)?.itens.some((x) => x.estado === 'aberto')) return 'O treinador já te deu nomes: decide primeiro.';
  return dia - p.dia < ET.intervalo ? `O treinador já te respondeu há pouco tempo. Podes voltar a pedir daqui a ${ET.intervalo - (dia - p.dia)} dias.` : null;
}

export const propostaPedido = (w: World, c: number, x: PedidoStaff): PropostaPessoa | null => { try { return propostaStaff(w, c, x.membro, true, x.colega ? ET.segue : 0); } catch { return null; } };

/** Aceitar ou recusar nomes da lista. Quem ocupa o lugar sai com a indemnização. */
export function decidirEquipa(w: World, c: number, membros: string[], aceitar: boolean, dia: number) {
  const p = equipaEmAberto(w, c, dia), t = w.motor!.treinadores[c];
  if (!p) throw new Error('O treinador já não espera por esta resposta.');
  const itens = membros.map((id) => p.itens.find((x) => x.membro === id && x.estado === 'aberto'));
  if (!itens.length || itens.some((x) => !x)) throw new Error('Esse nome já não está em cima da mesa.');
  // Contam-se todos antes de mexer em qualquer um: ou entram todos, ou ninguém.
  if (aceitar) {
    let custo = 0;
    for (const x of itens) { const q = propostaPedido(w, c, x!); if (!q) throw new Error(`${x!.nome} já não está disponível.`); if (q.impedimento) throw new Error(`${x!.nome}: ${q.impedimento}`); custo += q.custo; }
    if (custo > w.economia!.clubes.paraPagar(c)) throw new Error(semCaixa(w.economia!, c, 'Não há caixa para as compensações todas.'));
  }
  for (const x of itens as PedidoStaff[]) {
    if (aceitar) {
      const q = propostaPedido(w, c, x)!, sai = quemSai(w, c, x.cargo);
      if (sai) despedirMembro(w, c, sai.id, dia);
      contratarFora(w, c, x.membro, q, dia);
    }
    x.estado = aceitar ? 'aceite' : 'recusado';
    t.moral = Math.max(0, Math.min(100, (t.moral ?? 70) + (aceitar ? ET.moral_aceite : ET.moral_recusa)));
  }
}
