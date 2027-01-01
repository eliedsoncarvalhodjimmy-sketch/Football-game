// Prompt 35, secção 6: vista dos jogadores do utilizador postos no mercado (condições, interessados, razão do director
// desportivo) e dos clubes a quem os oferecer. Leituras: nada aqui muda o estado do motor.
import { partilhaVenda, type PartilhaVista } from './partilhaVenda.ts';
import { LISTADOS as L } from '../config/listados.ts';
import { POSICOES } from '../config/papeis.ts';
import type { World } from '../engine/world.ts';
import { avaliar, modosDe, sugestoes, PAPEL_TXT, type Condicoes, type ModoLista } from '../mercado/listados.ts';
import { valorMercado } from '../mercado/valor.ts';

const dataPt = (dia: number) => new Date(dia * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC', day: 'numeric', month: 'short' });

export interface ClubeListado { id: string; nome: string; cores: [string, string]; liga: string; papel: string; modo: ModoLista; estado: 'à espera' | 'interessado' | 'proposta' | 'recusou' | 'desistiu'; texto: string }
export interface AnuncioVista {
  id: string; nome: string; pos: string; ovr: number; idade: number; salario: number; valor: number; dias: number; modos: ModoLista[]; cond: Condicoes; clubes: ClubeListado[]; razao: string | null; partilha: PartilhaVista | null;
}
export interface EmprestadoVista { id: string; nome: string; clube: string; chamar: string | null }

export function vistaAnuncios(w: World, dia: number): { anuncios: AnuncioVista[]; chamar: EmprestadoVista[] } {
  const m = w.mercado!, st = w.jogadores!, u = m.util;
  if (!u) return { anuncios: [], chamar: [] };
  const anuncios = [...m.anuncios].filter(([j]) => modosDe(m, j).length).map(([j, an]): AnuncioVista => ({
    id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], ovr: st.ovrNat(j), idade: Math.floor(st.idade(j, dia)), salario: st.salario[j], valor: valorMercado(w, j, dia, w.economia!.inflacao),
    dias: Math.max(0, dia - an.desde), modos: modosDe(m, j), cond: { ...an.cond }, razao: an.razao?.texto ?? null, partilha: partilhaVenda(w, j, u.clube),
    // Quem ainda não se manifestou não aparece (salvo os clubes contactados, à espera de resposta).
    clubes: an.lista.filter((x) => x.estado !== 'por_vir' || x.convite).map((x): ClubeListado => ({
      id: w.clubes[x.c].id, nome: w.clubes[x.c].nome, cores: w.clubes[x.c].cores, liga: w.liga[x.c] >= 0 ? w.ligas[w.liga[x.c]].regras.nome : '', papel: PAPEL_TXT[x.papel], modo: x.modo,
      estado: x.estado === 'por_vir' ? 'à espera' : x.estado,
      texto: x.estado === 'por_vir' ? `responde até ${dataPt(x.dia)}` : x.estado === 'interessado' ? (m.janelaAberta(u.clube, dia) ? `proposta por volta de ${dataPt(Math.max(dia + 1, x.prop))}` : 'proposta quando o mercado abrir') : x.estado === 'proposta' ? 'proposta feita' : x.motivo ?? '',
    })).reverse(),
  }));
  const chamar = [...m.contratos.emprestimo].filter(([, em]) => em.dono === u.clube && em.chamar).map(([j]) => ({ id: st.ids[j], nome: st.nomes[j], clube: w.clubes[st.clube[j]]?.nome ?? '', chamar: u.impedimentoChamar(j, dia) }));
  return { anuncios, chamar };
}

/** Clubes a quem oferecer um listado: os que melhor encaixam, com o papel que lhe dariam. */
export interface VistaOferecer { jogador: string; maximo: number; clubes: { id: string; nome: string; cores: [string, string]; liga: string; texto: string }[] }
export function vistaOferecer(w: World, j: number, dia: number): VistaOferecer {
  const m = w.mercado!, k = m.anuncios.get(j)?.cond ?? {}, modos = modosDe(m, j);
  return { jogador: w.jogadores!.ids[j], maximo: L.oferecer.maximo, clubes: sugestoes(m, j, dia, L.oferecer.mostrar).map((c) => {
    const a = modos.map((q) => avaliar(m, j, c, q, k, dia)).filter((x) => x.ok).sort((x, y) => y.pont - x.pont)[0];
    return { id: w.clubes[c].id, nome: w.clubes[c].nome, cores: w.clubes[c].cores, liga: w.ligas[w.liga[c]].regras.nome, texto: a ? PAPEL_TXT[a.papel] : '' };
  }) };
}
