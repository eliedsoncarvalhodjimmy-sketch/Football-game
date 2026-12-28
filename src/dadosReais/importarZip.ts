// Importação dos dados reais a partir de um zip escolhido no aparelho (DECISIONS 290). Funções puras: correm no worker de
// importação (src/worker/importar.worker.ts) e nos testes. O zip pode trazer os ficheiros em qualquer pasta (data/fm27/ ou
// na raiz); contam os nomes. Nada disto vai para o repositório nem para o site: o resultado fica só no IndexedDB do aparelho.
import { unzipSync, strFromU8 } from 'fflate';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { importarFm27, type RelatorioImportacao } from '../fm27/importador.ts';
import { ligarStaffAoMapa } from '../fm27/staff.ts';
import { clubesDaCamada, converterTitulos, type IndiceTitulos } from '../fm27/titulos.ts';
import { juntarPalmares, type FicheiroPalmares } from '../fm27/palmares.ts';
import { parseCsv } from '../data/csv.ts';
import type { Pacote } from '../data/types.ts';
import { converterEdicoes, type ContextoEdicoes } from '../fm27/edicoes.ts';
import type { IndiceEdicoes } from '../players/fotosEditadas.ts';

/** Staff tal como sai do fmsave (sem id_clube): é ligado aos clubes pelo mapa (ligarStaffAoMapa). */
export const STAFF_SAVE = 'futceo_staff_fm27.csv';
/** Ficheiros de dados do zip, pelo nome. Além destes: `edicoes.json` e a pasta `logos/` (Fase 2); as faces ficam de fora. */
export const ACEITES_CSV = [F.jogadores, F.mapa_clubes, F.clubes_reais, F.staff, STAFF_SAVE, F.por_confirmar, F.livres, F.selecoes, F.titulos, F.palmares, F.clubes_fm27, F.staff_topo];
export const OBRIGATORIOS = [F.jogadores, F.mapa_clubes, F.clubes_reais];

export const EDICOES = 'edicoes.json';
/** Mapa dos logos (config/logos.ts: LOGOS.mapa), dentro da pasta logos/. */
export const MAPA_LOGOS = 'logos_mapa.csv';
const LOGO_EXT = /\.(webp|png|svg|jpg|jpeg)$/i;

const nomeBase = (caminho: string) => caminho.split('/').pop() ?? caminho;
/**
 * Raiz dos logos no zip: a pasta onde está o logos_mapa.csv (na raiz do zip, em logos/ ou mais abaixo).
 * Sem o mapa, uma pasta chamada logos/ (os logos ficam de fora com aviso).
 */
function raizLogos(nomes: string[]): string | null {
  const mapa = nomes.filter((n) => nomeBase(n) === MAPA_LOGOS && !n.includes('__MACOSX/')).sort((a, b) => a.length - b.length)[0];
  if (mapa !== undefined) return mapa.slice(0, mapa.length - MAPA_LOGOS.length);
  const ps = nomes.map((n) => n.split('/')).find((p) => p.includes('logos'));
  return ps ? `${ps.slice(0, ps.indexOf('logos') + 1).join('/')}/` : null;
}

export interface ConteudoZip {
  /** Ficheiros de dados (nome → texto). */
  textos: Record<string, string>;
  /** edicoes.json do Editor de base de dados (texto), ou null. */
  edicoes: string | null;
  /** Pasta logos/: caminho dentro dela → bytes (imagens e logos_mapa.csv). */
  logos: Map<string, Uint8Array>;
}

const semBom = (b: Uint8Array) => strFromU8(b).replace(/^\uFEFF/, '');

/** Lê do zip só o que conta (pelo nome, em qualquer pasta; ignora __MACOSX e ficheiros ocultos). */
export function lerZipDadosReais(zip: Uint8Array): ConteudoZip {
  const aceites = new Set(ACEITES_CSV);
  // 1.ª passagem só pelos nomes (nada é descomprimido), para saber onde está a pasta dos logos.
  const nomes: string[] = [];
  unzipSync(zip, { filter: (f) => { nomes.push(f.name); return false; } });
  const raiz = raizLogos(nomes);
  const dentroDeLogos = (nome: string): string | null => (raiz !== null && nome.startsWith(raiz) && nome.length > raiz.length ? nome.slice(raiz.length) : null);
  const serve = (nome: string) => {
    if (nome.includes('__MACOSX/') || nomeBase(nome).startsWith('.') || nome.endsWith('/')) return false;
    if (aceites.has(nomeBase(nome)) || nomeBase(nome) === EDICOES) return true;
    const l = dentroDeLogos(nome);
    return l !== null && (l === MAPA_LOGOS || LOGO_EXT.test(l));
  };
  const crus = unzipSync(zip, { filter: (f) => serve(f.name) });
  const c: ConteudoZip = { textos: {}, edicoes: null, logos: new Map() };
  for (const [caminho, bytes] of Object.entries(crus)) {
    const n = nomeBase(caminho);
    if (aceites.has(n)) { if (!(n in c.textos)) c.textos[n] = semBom(bytes); }
    else if (n === EDICOES) c.edicoes ??= semBom(bytes);
    else { const l = dentroDeLogos(caminho); if (l !== null) c.logos.set(l, bytes); }
  }
  return c;
}

/** Imagens guardadas no aparelho: caminho servido (`logos/...`, `edicoes/...`) → bytes. */
export type Imagens = Record<string, Uint8Array>;

export interface ResultadoDadosReais {
  /** Camada com os caminhos `/packs-fm27/<pacote>/<ficheiro>` (a mesma da importação em Node). */
  ficheiros: Record<string, string>;
  imagens: Imagens;
  relatorio: RelatorioImportacao | null;
  /** Resumo para o ecrã inicial. */
  resumo: {
    assinatura: string; jogadores: number; clubes: number; staff: number; bytes: number; lidos: string[]; avisos: string[];
    /** Totais guardados das edições (fotos escolhidas à mão, nomes) e das imagens. */
    edicoes: { jogadores: number; staff: number; clubes: number; staffPorNome: number; novos: number; fotos: number } | null;
    logos: number; imagensBytes: number;
  };
}

const EDICOES_CAMADA = `/${F.overlay}/${F.meta}/edicoes.json`;
const TITULOS_CAMADA = `/${F.overlay}/${F.meta}/titulos.json`;
const ASSINATURA_CAMADA = `/${F.overlay}/${F.meta}/assinatura.json`;

/** Contexto das edições a partir da camada (jogadores e clubes do FM27) e do staff do zip (nomes originais). */
function contextoEdicoes(camada: Record<string, string>, txtStaff: string): ContextoEdicoes {
  const idsJog = new Set<string>(), clubes: ContextoEdicoes['clubes'] = [], nomeStaff = new Map<string, string>();
  for (const [k, v] of Object.entries(camada)) {
    const m = /^\/[^/]+\/([^/]+)\/(players|clubes)\.csv$/.exec(k);
    if (!m) continue;
    if (m[2] === 'players') for (const r of parseCsv(v)) idsJog.add(r.fm_uid);
    else for (const r of parseCsv(v)) clubes.push({ pacote: m[1], id: r.id, liga: r.liga, pais: r.pais, nomes: [r.fm27, r.nome, r.nome_curto].filter(Boolean) });
  }
  if (txtStaff) for (const r of parseCsv(txtStaff)) if (r.fm_uid) nomeStaff.set(r.fm_uid, r.nome);
  return { idsJog, clubes, nomeStaff };
}

/**
 * Converte o zip na camada do FM27 (o mesmo importador de `npm run fm27:importar`), nas edições e nas imagens.
 * `anterior`: o que já está no aparelho. Um zip só com edicoes.json e/ou logos/ actualiza essa parte sobre os dados já
 * importados; um zip com os CSVs refaz a camada e mantém as edições e os logos anteriores que o zip não traga.
 */
export function importarDadosReais(c: ConteudoZip, pacotesBase: Pacote[], dataInicio: string, anterior: { camada: Record<string, string> | null; imagens: Imagens | null } = { camada: null, imagens: null }): ResultadoDadosReais {
  const { textos } = c;
  const temCsv = OBRIGATORIOS.some((f) => textos[f]);
  const faltam = OBRIGATORIOS.filter((f) => !textos[f]);
  const extras = !!(c.edicoes || c.logos.size || textos[F.titulos] || textos[F.palmares] || textos[F.staff_topo]);
  const soExtras = !temCsv && extras && anterior.camada;
  if (faltam.length && !soExtras) {
    throw new Error(!temCsv && extras
      ? 'Para importar só as edições, os logos ou os títulos, importa primeiro os dados (CSV) neste aparelho.'
      : `O zip não traz ${faltam.join(', ')} (são obrigatórios).`);
  }
  const avisos: string[] = [];
  let camada: Record<string, string>, relatorio: RelatorioImportacao | null = null;
  let txtStaff = textos[F.staff] ?? '';
  if (!txtStaff && textos[STAFF_SAVE]) {
    const l = ligarStaffAoMapa(textos[STAFF_SAVE], textos[F.mapa_clubes] ?? '');
    txtStaff = l.txt;
    if (l.semClube) avisos.push(`staff: ${l.semClube} pessoas sem clube no mapa (ficam de fora)`);
  }
  if (soExtras) camada = { ...anterior.camada! };
  else {
    const porConfirmar = textos[F.por_confirmar] ? parseCsv(textos[F.por_confirmar]).map((x) => [x.liga, x.nome_no_jogo] as [string, string]) : [];
    const r = importarFm27(textos[F.jogadores], textos[F.mapa_clubes], textos[F.clubes_reais], pacotesBase, dataInicio, porConfirmar, txtStaff, textos[F.livres] ?? '');
    relatorio = r.relatorio;
    if (textos[F.selecoes]) r.ficheiros[`${F.meta}/selecoes.json`] = JSON.stringify(JSON.parse(textos[F.selecoes]));
    camada = {};
    for (const [cam, txt] of Object.entries(r.ficheiros)) camada[`/${F.overlay}/${cam}`] = txt;
    avisos.push(...relatorio.avisos);
  }
  // Títulos reais dos clubes (Prompt 29): com a lista de clubes do save, ou com a ligação da importação anterior; sem
  // titulos_clubes.csv no zip ficam os que havia (se os clubes forem os mesmos).
  const titAnt = anterior.camada?.[TITULOS_CAMADA] ? JSON.parse(anterior.camada[TITULOS_CAMADA]) as IndiceTitulos : null;
  const palmares = textos[F.palmares] ? JSON.parse(textos[F.palmares]) as FicheiroPalmares : null;
  if (textos[F.titulos]) {
    if (!textos[F.clubes_fm27] && !titAnt) avisos.push(`títulos: falta ${F.clubes_fm27} (liga o fm_uid ao clube); os títulos ficam de fora`);
    else {
      const x = converterTitulos(textos[F.titulos], clubesDaCamada(camada), textos[F.clubes_fm27] ?? null, textos[F.clubes_reais] ?? null, titAnt, palmares);
      camada[TITULOS_CAMADA] = JSON.stringify(x.indice);
      if (!palmares && titAnt?.cobertos) avisos.push(`títulos: o zip traz ${F.titulos} sem ${F.palmares}; o palmarés de 2026/27 que cá estava saiu`);
      if (x.relatorio.uidsDesconhecidos.length) avisos.push(`títulos: ${x.relatorio.uidsDesconhecidos.length} fm_uid fora da lista de clubes`);
    }
  } else {
    if (titAnt && !camada[TITULOS_CAMADA]) camada[TITULOS_CAMADA] = anterior.camada![TITULOS_CAMADA];
    // Só o palmarés de 2026/27 (Prompt 33): junta-se aos títulos que já cá estão.
    if (palmares && camada[TITULOS_CAMADA]) { const ind = JSON.parse(camada[TITULOS_CAMADA]) as IndiceTitulos; juntarPalmares(ind, palmares); camada[TITULOS_CAMADA] = JSON.stringify(ind); }
    else if (palmares) avisos.push(`títulos: ${F.palmares} precisa de ${F.titulos}; fica de fora`);
  }
  // OVR e POT dos treinadores de topo (Prompt 30): o do zip ganha; sem ele fica o anterior.
  const topo = `/${F.overlay}/${F.meta}/${F.staff_topo}`;
  if (textos[F.staff_topo]) camada[topo] = textos[F.staff_topo];
  else if (anterior.camada?.[topo] && !camada[topo]) camada[topo] = anterior.camada[topo];
  // Imagens: as anteriores ficam; logos/ do zip substitui a pasta toda; as fotos das edições juntam-se (o zip ganha).
  const imagens: Imagens = { ...(anterior.imagens ?? {}) };
  if (c.logos.size) {
    if (!c.logos.has(MAPA_LOGOS)) avisos.push(`logos: a pasta não traz ${MAPA_LOGOS}; os logos ficam de fora`);
    else {
      for (const k of Object.keys(imagens)) if (k.startsWith('logos/')) delete imagens[k];
      for (const [k, v] of c.logos) imagens[`logos/${k}`] = v;
    }
  }
  // Edições: juntam-se às anteriores (o ficheiro novo ganha, campo a campo); sem edicoes.json no zip ficam as que havia.
  const indAnterior = anterior.camada?.[EDICOES_CAMADA] ? JSON.parse(anterior.camada[EDICOES_CAMADA]) as IndiceEdicoes : null;
  if (c.edicoes) {
    let d: Record<string, unknown>;
    try { d = JSON.parse(c.edicoes); } catch { throw new Error('O edicoes.json não é um JSON válido.'); }
    const e = converterEdicoes(d, indAnterior, contextoEdicoes(camada, txtStaff));
    camada[EDICOES_CAMADA] = JSON.stringify(e.ind);
    for (const [rel, bytes] of e.fotos) imagens[`edicoes/${rel}`] = bytes;
    if (e.naoEncontrados.length) avisos.push(`edições sem dono nos dados: ${e.naoEncontrados.slice(0, 20).join(', ')}${e.naoEncontrados.length > 20 ? ` (+${e.naoEncontrados.length - 20})` : ''}`);
  } else if (indAnterior && !camada[EDICOES_CAMADA]) camada[EDICOES_CAMADA] = anterior.camada![EDICOES_CAMADA];
  const ind = camada[EDICOES_CAMADA] ? JSON.parse(camada[EDICOES_CAMADA]) as IndiceEdicoes : null;
  const ass = JSON.parse(camada[ASSINATURA_CAMADA] ?? '{}') as { assinatura?: string };
  const contaLinhas = (re: RegExp) => Object.entries(camada).filter(([k]) => re.test(k)).reduce((t, [, v]) => t + Math.max(0, v.split('\n').filter((l) => l.trim()).length - 1), 0);
  const bytes = Object.values(camada).reduce((t, v) => t + v.length, 0);
  const imagensBytes = Object.values(imagens).reduce((t, v) => t + v.byteLength, 0);
  const lidos = [...Object.keys(textos), ...(c.edicoes ? [EDICOES] : []), ...(c.logos.size ? [`logos/ (${c.logos.size} ficheiros)`] : [])].sort();
  return {
    ficheiros: camada,
    imagens,
    relatorio,
    resumo: {
      assinatura: relatorio?.assinatura ?? ass.assinatura ?? '',
      jogadores: relatorio?.jogadores.importados ?? contaLinhas(/\/players\.csv$/),
      clubes: relatorio?.clubes.reais ?? contaLinhas(/\/clubes\.csv$/),
      staff: relatorio ? relatorio.staff?.linhas ?? 0 : contaLinhas(/\/staff\.csv$/),
      bytes,
      lidos,
      avisos,
      edicoes: ind ? {
        jogadores: Object.keys(ind.jogador).length, staff: Object.keys(ind.staff).length, clubes: Object.keys(ind.clube).length,
        staffPorNome: Object.keys(ind.staffPorNome).length, novos: Object.keys(ind.novos ?? {}).length,
        fotos: Object.keys(imagens).filter((k) => k.startsWith('edicoes/')).length,
      } : null,
      logos: Object.keys(imagens).filter((k) => k.startsWith('logos/') && LOGO_EXT.test(k)).length,
      imagensBytes,
    },
  };
}
