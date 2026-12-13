// Gravações entre aparelhos (DECISIONS 290, Fase 3): uma gravação exporta-se para um ficheiro (.json) e importa-se
// noutro aparelho. A gravação é pequena (semente, clube, perfil, comandos e edições): o mundo reconstrói-se a partir dos
// dados do aparelho, por isso só carrega onde estão os mesmos dados (gerados, ou os mesmos dados reais). Funções puras.
import type { Gravacao } from './saves.ts';
import type { PerfilJogo } from '../ui/contas.ts';

export const TIPO_FICHEIRO = 'futceo_gravacao';

export interface FicheiroGravacao {
  tipo: typeof TIPO_FICHEIRO;
  versao: 1;
  exportadoEm: string;
  /** A gravação sem a conta e a ranhura (no outro aparelho escolhe-se a conta e fica na primeira ranhura livre). */
  gravacao: Omit<Gravacao, 'conta' | 'ranhura'>;
  /** Perfil de jogo da conta (nome, foto…), para o aparelho que ainda não o tenha. */
  perfil: PerfilJogo | null;
}

export function criarFicheiroGravacao(g: Gravacao, perfil: PerfilJogo | null, agora = new Date()): string {
  const { conta: _c, ranhura: _r, ...gravacao } = g;
  const f: FicheiroGravacao = { tipo: TIPO_FICHEIRO, versao: 1, exportadoEm: agora.toISOString(), gravacao, perfil };
  return JSON.stringify(f);
}

/** Nome do ficheiro: futceo_<clube>_<época>_<data>.json, sem acentos nem espaços. */
export function nomeFicheiroGravacao(g: Pick<Gravacao, 'clube' | 'epoca' | 'data'>): string {
  const s = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  return `futceo_${s(g.clube)}_${s(g.epoca)}_${s(g.data)}.json`;
}

/** Lê e valida o ficheiro; erro em português se não for uma gravação do FutCEO. */
export function lerFicheiroGravacao(txt: string): FicheiroGravacao {
  let f: Partial<FicheiroGravacao>;
  try { f = JSON.parse(txt.replace(/^﻿/, '')); } catch { throw new Error('O ficheiro não é uma gravação do FutCEO (não é JSON).'); }
  if (f?.tipo !== TIPO_FICHEIRO || f.versao !== 1 || !f.gravacao) throw new Error('O ficheiro não é uma gravação do FutCEO.');
  const g = f.gravacao, r = g.registo;
  if (!r || typeof r.semente !== 'number' || !Array.isArray(r.comandos) || typeof r.versaoMotor !== 'string' || typeof g.clube !== 'string') {
    throw new Error('A gravação está incompleta ou estragada.');
  }
  return { tipo: TIPO_FICHEIRO, versao: 1, exportadoEm: String(f.exportadoEm ?? ''), gravacao: g, perfil: f.perfil ?? null };
}

/**
 * Avisos de uma gravação importada face a este aparelho: dados de outra origem ou de outros ficheiros reais (não carrega
 * até importar os mesmos dados) e outra versão do motor (a regra de versões de sempre). null = carrega como está.
 */
export function avisoGravacaoNoAparelho(r: Gravacao['registo'], fonteAqui: 'gerado' | 'fm27', assinaturaAqui: string, versaoAqui: string): string | null {
  const fonte = r.fonte ?? 'gerado';
  const av: string[] = [];
  if (fonte !== fonteAqui) av.push(fonte === 'fm27' ? 'foi feita com os dados reais, que não estão neste aparelho: importa o mesmo zip ("Importar dados reais", no ecrã inicial)' : 'foi feita com os dados gerados e este aparelho está com os dados reais: apaga os dados reais para a carregar');
  else if (fonte === 'fm27' && (r.assinaturaFm27 ?? '') !== assinaturaAqui) av.push('foi feita com outra versão dos ficheiros reais: importa neste aparelho o zip com que foi feita');
  if (r.versaoMotor !== versaoAqui) av.push(`foi gravada noutra versão do motor (${r.versaoMotor}; esta é ${versaoAqui})`);
  return av.length ? `Esta gravação ${av.join('; e ')}.` : null;
}
