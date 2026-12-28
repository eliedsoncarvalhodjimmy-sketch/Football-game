// npm run fm27:titulos — só os títulos reais dos clubes (Prompts 29 e 33): lê data/fm27/titulos_clubes.csv, a lista de clubes
// do save e o palmarés de 2026/27, e escreve packs-fm27/_fm27/titulos.json, sem refazer a importação dos jogadores. O texto
// palmares_2026_27.md passa primeiro a palmares_2026_27.json, já ligado ao fm_uid. Uso pessoal: fora do repositório.
// Com --relatorio escreve também docs/relatorios/privado/palmares_2026_27.md (nomes: fica fora do repositório).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { PAISES_PALMARES } from '../config/titulos.ts';
import { parseCsv } from '../data/csv.ts';
import { RAIZ_REPO } from '../data/fonteNode.ts';
import { lerPalmares, ligarPalmares, type FicheiroPalmares } from '../fm27/palmares.ts';
import { clubesDaCamada, converterTitulos } from '../fm27/titulos.ts';

const pasta = join(RAIZ_REPO, F.pasta), saida = join(RAIZ_REPO, F.overlay);
const ler = (f: string) => readFileSync(join(pasta, f), 'utf8').replace(/^\uFEFF/, '');
for (const f of [F.titulos, F.clubes_fm27, F.clubes_reais]) if (!existsSync(join(pasta, f))) { console.error(`falta ${F.pasta}/${f}`); process.exit(1); }
if (!existsSync(join(saida, F.meta, 'assinatura.json'))) { console.error('falta a importação dos dados (npm run fm27:importar)'); process.exit(1); }
const camada: Record<string, string> = {};
for (const p of readdirSync(saida)) { const f = join(saida, p, 'clubes.csv'); if (!p.startsWith('_') && existsSync(f)) camada[`${p}/clubes.csv`] = readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); }
const t0 = performance.now();
if (existsSync(join(pasta, F.palmares_fonte))) {
  const f = ligarPalmares(lerPalmares(ler(F.palmares_fonte)), ler(F.titulos), ler(F.clubes_fm27));
  // Um registo por linha: lê-se e corrige-se à mão, se for preciso.
  writeFileSync(join(pasta, F.palmares), `{"versao":1,"clubes":[\n${f.clubes.map((x) => JSON.stringify(x)).join(',\n')}\n],"titulos":[\n${f.titulos.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`);
}
const palmares = existsSync(join(pasta, F.palmares)) ? JSON.parse(ler(F.palmares)) as FicheiroPalmares : null;
const { indice, relatorio: r } = converterTitulos(ler(F.titulos), clubesDaCamada(camada), ler(F.clubes_fm27), ler(F.clubes_reais), null, palmares);
const txt = JSON.stringify(indice);
writeFileSync(join(saida, F.meta, 'titulos.json'), txt);
console.log(`Títulos (${Math.round(performance.now() - t0)} ms, ${Math.round(Buffer.byteLength(txt) / 1024)} KB): ${r.lidas} linhas, ${r.repetidas} repetidas, ${r.comUid} com fm_uid, ${r.semUid} sem fm_uid`);
console.log(`  clubes do jogo com títulos ${indice.clubes.length} de ${r.clubes}; linhas com fm_uid de clubes fora do jogo ${r.foraDoJogo}; fm_uid desconhecidos ${r.uidsDesconhecidos.length}; clubes sem ligação ${indice.semLigacao.length}; com ano de fundação ${Object.keys(indice.fundacao).length}`);
const p = r.palmares;
if (p && palmares) {
  console.log(`  palmarés 2026/27: ${p.titulos} títulos (+${p.antecessores} de antecessores), ${p.repetidos} repetidos, ${p.novos} novos, ${p.conflitos.length} conflitos; ${p.ligados} de ${p.clubes} clubes com fm_uid, ${p.porConfirmar.length} por confirmar`);
  // Divisão no jogo diferente da do documento (só se assinala).
  const noJogo = new Map<string, string>();
  for (const t of Object.values(camada)) for (const c of parseCsv(t)) noJogo.set(c.id, c.liga);
  const outra = palmares.clubes.filter((c) => { const l = noJogo.get(indice.uids[c.fm_uid]); return l && l !== `${PAISES_PALMARES[c.pais].liga}${c.divisao}`; });
  const fora = palmares.clubes.filter((c) => c.fm_uid && !indice.uids[c.fm_uid]);
  console.log(`  divisão diferente no jogo ${outra.length}; ligados, mas fora do jogo ${fora.length}`);
  if (process.argv.includes('--relatorio')) {
    const d = join(RAIZ_REPO, 'docs/relatorios/privado'); mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'palmares_2026_27.md'), [
      '# Palmarés 2026/27 (privado)', '',
      `- Títulos importados: ${p.titulos} (mais ${p.antecessores} de antecessores, fora dos totais). Repetidos: ${p.repetidos}. Novos: ${p.novos}.`,
      `- Clubes: ${p.clubes}, com fm_uid ${p.ligados}.`, '',
      `## Conflitos (${p.conflitos.length}; fica o do titulos_clubes.csv)`, ...p.conflitos.map((c) => `- ${c.competicao} ${c.ano}: aqui ${c.clube}${c.antecessor ? ' (antecessor)' : ''}; mantido ${c.mantido}`), '',
      `## Por confirmar (${p.porConfirmar.length})`, ...p.porConfirmar.map((c) => `- ${c}`), '',
      `## Divisão diferente no jogo (${outra.length})`, ...outra.map((c) => `- ${c.clube}: aqui ${c.divisao}.ª, no jogo ${noJogo.get(indice.uids[c.fm_uid])}`), '',
      `## Com fm_uid, mas fora do jogo (${fora.length})`, ...fora.map((c) => `- ${c.clube}${c.equipa_b ? ' (equipa B)' : ''}`), '',
    ].join('\n'));
  }
}
