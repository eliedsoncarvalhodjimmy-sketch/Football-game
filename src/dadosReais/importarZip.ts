// Importação dos dados reais a partir de um zip escolhido no aparelho (DECISIONS 290). Funções puras: correm no worker de
// importação (src/worker/importar.worker.ts) e nos testes. O zip pode trazer os ficheiros em qualquer pasta (data/fm27/ ou
// na raiz); contam os nomes. Nada disto vai para o repositório nem para o site: o resultado fica só no IndexedDB do aparelho.
import { unzipSync, strFromU8 } from 'fflate';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { importarFm27, type RelatorioImportacao } from '../fm27/importador.ts';
import { ligarStaffAoMapa } from '../fm27/staff.ts';
import { parseCsv } from '../data/csv.ts';
import type { Pacote } from '../data/types.ts';

/** Staff tal como sai do fmsave (sem id_clube): é ligado aos clubes pelo mapa (ligarStaffAoMapa). */
export const STAFF_SAVE = 'futceo_staff_fm27.csv';
/** Ficheiros do zip lidos nesta fase (os outros — fotos, logos, faces — são das fases seguintes e ficam de fora). */
export const ACEITES_CSV = [F.jogadores, F.mapa_clubes, F.clubes_reais, F.staff, STAFF_SAVE, F.por_confirmar, F.livres, F.selecoes];
export const OBRIGATORIOS = [F.jogadores, F.mapa_clubes, F.clubes_reais];

const nomeBase = (caminho: string) => caminho.split('/').pop() ?? caminho;

/** Lê do zip só os ficheiros aceites (pelo nome, em qualquer pasta; ignora __MACOSX e ficheiros ocultos). */
export function lerZipDadosReais(zip: Uint8Array): Record<string, string> {
  const aceites = new Set(ACEITES_CSV);
  const crus = unzipSync(zip, {
    filter: (f) => !f.name.includes('__MACOSX/') && !nomeBase(f.name).startsWith('.') && aceites.has(nomeBase(f.name)),
  });
  const textos: Record<string, string> = {};
  for (const [caminho, bytes] of Object.entries(crus)) {
    const n = nomeBase(caminho);
    if (!(n in textos)) textos[n] = strFromU8(bytes).replace(/^﻿/, '');
  }
  return textos;
}

export interface ResultadoDadosReais {
  /** Camada com os caminhos `/packs-fm27/<pacote>/<ficheiro>` (a mesma da importação em Node). */
  ficheiros: Record<string, string>;
  relatorio: RelatorioImportacao;
  /** Resumo para o ecrã inicial. */
  resumo: { assinatura: string; jogadores: number; clubes: number; staff: number; bytes: number; lidos: string[]; avisos: string[] };
}

/** Converte os textos do zip na camada do FM27 (o mesmo importador de `npm run fm27:importar`). */
export function importarDadosReais(textos: Record<string, string>, pacotesBase: Pacote[], dataInicio: string): ResultadoDadosReais {
  const faltam = OBRIGATORIOS.filter((f) => !textos[f]);
  if (faltam.length) throw new Error(`O zip não traz ${faltam.join(', ')} (são obrigatórios).`);
  const avisos: string[] = [];
  let txtStaff = textos[F.staff] ?? '';
  if (!txtStaff && textos[STAFF_SAVE]) {
    const l = ligarStaffAoMapa(textos[STAFF_SAVE], textos[F.mapa_clubes]);
    txtStaff = l.txt;
    if (l.semClube) avisos.push(`staff: ${l.semClube} pessoas sem clube no mapa (ficam de fora)`);
  }
  const porConfirmar = textos[F.por_confirmar] ? parseCsv(textos[F.por_confirmar]).map((x) => [x.liga, x.nome_no_jogo] as [string, string]) : [];
  const { ficheiros, relatorio } = importarFm27(textos[F.jogadores], textos[F.mapa_clubes], textos[F.clubes_reais], pacotesBase, dataInicio, porConfirmar, txtStaff, textos[F.livres] ?? '');
  if (textos[F.selecoes]) ficheiros[`${F.meta}/selecoes.json`] = JSON.stringify(JSON.parse(textos[F.selecoes]));
  const camada: Record<string, string> = {};
  let bytes = 0;
  for (const [cam, txt] of Object.entries(ficheiros)) { camada[`/${F.overlay}/${cam}`] = txt; bytes += txt.length; }
  return {
    ficheiros: camada,
    relatorio,
    resumo: {
      assinatura: relatorio.assinatura,
      jogadores: relatorio.jogadores.importados,
      clubes: relatorio.clubes.reais,
      staff: relatorio.staff?.linhas ?? 0,
      bytes,
      lidos: Object.keys(textos).sort(),
      avisos: [...avisos, ...relatorio.avisos],
    },
  };
}
