// Destaque dos atributos do papel na ficha do jogador (como no FM): verde para os atributos chave, azul para os
// importantes, os restantes normais. Um papel sem lista aqui não destaca nada. Os papéis são os do motor táctico
// (src/config/papeis.ts). As listas seguem os pesos do papel: 5 e 4 → chave, 3 → importante, com acertos onde o
// papel no FM pede outro atributo (ex.: a técnica no finalizador).
import type { IdAtributo } from './atributos.ts';

export type NivelDestaque = 'chave' | 'importante';
export interface DestaquePapel { chave: IdAtributo[]; importantes: IdAtributo[] }

export const DESTAQUE_PAPEL: Record<string, DestaquePapel> = {
  gr_cla: { chave: ['ref', 'uco', 'peg', 'jae', 'cma', 'pos'], importantes: ['com', 'con', 'cmp', 'agi'] },
  gr_lib: { chave: ['uco', 'ref', 'jpe', 'cma', 'ant'], importantes: ['pon', 'dec', 'cmp', 'ace', 'peg', 'jae'] },
  dc_def: { chave: ['mar', 'des', 'pos', 'cab', 'for', 'con'], importantes: ['imp', 'ant', 'cor'] },
  dc_con: { chave: ['des', 'mar', 'pos', 'pas', 'cmp'], importantes: ['plo', 'ptq', 'ant', 'dec', 'con', 'cab'] },
  lat_def: { chave: ['des', 'mar', 'pos'], importantes: ['ant', 'con', 'vel', 'ace', 'res'] },
  lat_ofe: { chave: ['cru', 'res', 'vel'], importantes: ['ace', 'dri', 'pas', 'ctr', 'des'] },
  ala: { chave: ['res', 'cru', 'ctr', 'vel'], importantes: ['ace', 'dri', 'pas', 'msb', 'teq'] },
  mdc_tri: { chave: ['des', 'pos', 'mar', 'ant'], importantes: ['con', 'ctr', 'agr', 'for', 'dec', 'teq', 'res'] },
  mdc_con: { chave: ['pas', 'plo', 'vis', 'dec', 'cmp'], importantes: ['ptq', 'tec', 'pos', 'ant'] },
  mc_b2b: { chave: ['res', 'ctr'], importantes: ['pas', 'des', 'msb', 'ant', 'dec', 'teq', 'det'] },
  mc_cri: { chave: ['pas', 'vis', 'tec', 'ptq', 'dec'], importantes: ['cmp', 'dri', 'msb', 'plo'] },
  mc_cob: { chave: ['pos', 'des', 'teq', 'ctr'], importantes: ['dec', 'pas', 'ant', 'con', 'res', 'mar'] },
  mo_10: { chave: ['vis', 'pas', 'tec', 'ptq', 'dec', 'cmp'], importantes: ['dri', 'msb', 'agi', 'rld'] },
  mo_che: { chave: ['msb', 'fin', 'ant'], importantes: ['cmp', 'ptq', 'rld', 'dri', 'ace', 'pas', 'ctr', 'dec'] },
  ext_cla: { chave: ['cru', 'vel', 'ace', 'dri'], importantes: ['tec', 'ptq', 'agi', 'msb'] },
  ext_inv: { chave: ['dri', 'fin', 'rld', 'ace', 'vel', 'tec', 'agi'], importantes: ['ptq', 'msb', 'cmp'] },
  // Avançado de área: finalização e técnica destacadas (técnica como importante).
  pl_fin: { chave: ['fin', 'msb', 'cmp', 'ant'], importantes: ['ptq', 'tec', 'cab', 'ace', 'vel'] },
  pl_f9: { chave: ['ptq', 'pas', 'vis', 'tec', 'dec', 'msb', 'cmp'], importantes: ['dri', 'fin', 'agi', 'ant', 'teq'] },
  pl_piv: { chave: ['for', 'cab', 'imp', 'equ'], importantes: ['ptq', 'fin', 'teq'] },
  pl_pre: { chave: ['ctr', 'res', 'agr', 'ace', 'teq'], importantes: ['ant', 'vel', 'fin', 'msb', 'det'] },
};

/** Nível de destaque de cada atributo para o papel; papel sem lista (ou nenhum) → mapa vazio, sem destaque. */
export function destaqueDoPapel(papel: string | null | undefined): Partial<Record<IdAtributo, NivelDestaque>> {
  const d = papel ? DESTAQUE_PAPEL[papel] : undefined;
  if (!d) return {};
  const out: Partial<Record<IdAtributo, NivelDestaque>> = {};
  for (const a of d.importantes) out[a] = 'importante';
  for (const a of d.chave) out[a] = 'chave';
  return out;
}
