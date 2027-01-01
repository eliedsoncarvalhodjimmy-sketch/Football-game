// npm run fm27:importar — lê data/fm27/ (CSV dos jogadores, mapa de clubes, clubes reais) e escreve packs-fm27/.
// Uso pessoal: nada disto entra no repositório (.gitignore: data/fm27/, packs-fm27/).
import { parseCsv } from '../data/csv.ts';
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { LocalFileSource } from '../data/LocalFileSource.ts';
import { carregarDados } from '../data/load.ts';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { MUNDO } from '../config/mundo.ts';
import { importarFm27 } from '../fm27/importador.ts';
import { RAIZ_REPO } from '../data/fonteNode.ts';
import { ligarStaffAoMapa } from '../fm27/staff.ts';
import { aplicarBilhetesReais } from '../fm27/bilhetes.ts';
import { clubesDaCamada, converterTitulos } from '../fm27/titulos.ts';
import type { FicheiroPalmares } from '../fm27/palmares.ts';
import { STAFF_SAVE } from '../dadosReais/importarZip.ts';

const pasta = join(RAIZ_REPO, F.pasta);
for (const f of [F.jogadores, F.mapa_clubes, F.clubes_reais]) if (!existsSync(join(pasta, f))) { console.error(`falta ${F.pasta}/${f}`); process.exit(1); }
// Sem o BOM: a assinatura tem de ser a mesma da importação no aparelho (src/dadosReais/importarZip.ts, DECISIONS 290).
const ler = (f: string) => readFileSync(join(pasta, f), 'utf8').replace(/^\uFEFF/, '');
const base = await carregarDados(new LocalFileSource(join(RAIZ_REPO, 'packs')));
const t0 = performance.now();
// Lista privada (data/fm27/, fora do repositório): os nomes dos clubes reais não ficam no código.
const porConfirmar = existsSync(join(pasta, F.por_confirmar)) ? parseCsv(ler(F.por_confirmar)).map((x) => [x.liga, x.nome_no_jogo] as [string, string]) : [];
// Staff: o ficheiro já ligado (futceo_staff_import.csv) ou, sem ele, o do save ligado pelo mapa de clubes (DECISIONS 290).
const txtStaff = existsSync(join(pasta, F.staff)) ? ler(F.staff) : existsSync(join(pasta, STAFF_SAVE)) ? ligarStaffAoMapa(ler(STAFF_SAVE), ler(F.mapa_clubes)).txt : '';
const txtLivres = existsSync(join(pasta, F.livres)) ? ler(F.livres) : '';
const { ficheiros, relatorio: r } = importarFm27(ler(F.jogadores), ler(F.mapa_clubes), ler(F.clubes_reais), base.pacotes, MUNDO.inicio, porConfirmar, txtStaff, txtLivres);
const saida = join(RAIZ_REPO, F.overlay);
rmSync(saida, { recursive: true, force: true });
for (const [cam, txt] of Object.entries(ficheiros)) { const p = join(saida, cam); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, txt); }
// Edições do Editor de base de dados (DECISIONS 273): voltam a entrar no pacote refeito.
// Caras fotográficas do pack FM27 (índice feito por scripts/rostos/pack-fm27-indice.ts).
if (existsSync(join(RAIZ_REPO, 'data/fm27/rostos-fm27/indice.json'))) writeFileSync(join(saida, '_fm27/rostos.json'), readFileSync(join(RAIZ_REPO, 'data/fm27/rostos-fm27/indice.json'), 'utf8'));
// Avatares próprios dos principais jogadores (feito por scripts/rostos/avatares-principais.py).
if (existsSync(join(pasta, 'avatares.json'))) writeFileSync(join(saida, '_fm27/avatares.json'), ler('avatares.json'));
// Rostos parecidos dos treinadores conhecidos sem foto (01/01/2027).
if (existsSync(join(pasta, 'rostos_treinadores.json'))) writeFileSync(join(saida, '_fm27/rostos_treinadores.json'), ler('rostos_treinadores.json'));
if (existsSync(join(RAIZ_REPO, 'data/fm27/edicoes/indice.json'))) writeFileSync(join(saida, '_fm27/edicoes.json'), JSON.stringify(JSON.parse(readFileSync(join(RAIZ_REPO, 'data/fm27/edicoes/indice.json'), 'utf8'))));
// Seleccionadores das selecções (DECISIONS 282; privado): entram no pacote refeito.
if (existsSync(join(pasta, F.selecoes))) writeFileSync(join(saida, '_fm27/selecoes.json'), JSON.stringify(JSON.parse(ler(F.selecoes))));
if (existsSync(join(pasta, F.arranque))) writeFileSync(join(saida, '_fm27/arranque.json'), JSON.stringify({ ...JSON.parse(ler(F.arranque)), ...(existsSync(join(pasta, F.carreiras)) ? { carreiras: JSON.parse(ler(F.carreiras)) } : {}) }));
// OVR e POT dos treinadores de topo (Prompt 30).
if (existsSync(join(pasta, F.staff_topo))) writeFileSync(join(saida, '_fm27', F.staff_topo), ler(F.staff_topo));
// Bilhetes de época reais (Prompt 35): colunas de financas.csv.
if (existsSync(join(pasta, F.bilhetes)) && existsSync(join(pasta, F.clubes_fm27))) for (const [cam, txt] of Object.entries(aplicarBilhetesReais(ficheiros, ler(F.bilhetes), ler(F.clubes_fm27)).mudados)) { ficheiros[cam] = txt; writeFileSync(join(saida, cam), txt); }
// Títulos reais dos clubes (Prompt 29).
if (existsSync(join(pasta, F.titulos)) && existsSync(join(pasta, F.clubes_fm27))) {
  const x = converterTitulos(ler(F.titulos), clubesDaCamada(ficheiros), ler(F.clubes_fm27), ler(F.clubes_reais), null, existsSync(join(pasta, F.palmares)) ? JSON.parse(ler(F.palmares)) as FicheiroPalmares : null);
  writeFileSync(join(saida, '_fm27/titulos.json'), JSON.stringify(x.indice));
  console.log(`  títulos: ${x.relatorio.lidas} linhas, ${x.relatorio.clubesComTitulos} clubes com palmarés`);
}
console.log(`Importação FM27 (${Math.round(performance.now() - t0)} ms) → ${F.overlay}/  assinatura ${r.assinatura}`);
console.log(`  leitura: ${Object.entries(r.leitura).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`  clubes reais ${r.clubes.reais}; gerados ${JSON.stringify(r.clubes.gerados)}; sem FM27 ${r.clubes.semFm.length}; FM27 ignorados ${r.clubes.ignoradosFm.length}`);
console.log(`  jogadores ${r.jogadores.importados} (principal ${r.jogadores.principal}, secundários ${r.jogadores.secundarios}); ignorados ${r.jogadores.ignorados}; nacionalidade por confirmar ${r.jogadores.porConfirmarNac}`);
console.log(`  estimados: salário ${r.jogadores.estimados.salario}, valor ${r.jogadores.estimados.valor}, contrato ${r.jogadores.estimados.contrato}`);
console.log(`  empréstimos ${r.emprestimos.total} (dono no jogo ${r.emprestimos.donoNoJogo}, externo ${r.emprestimos.donoExterno}; ${r.emprestimos.externosCriados} donos externos)`);
console.log(`  rivais ligados ${r.rivais.ligados}, sem clube no mundo ${r.rivais.semClube}, marcados fora do jogo (sem ligação) ${r.rivais.foraDoJogo}`);
if (r.staff) console.log(`  staff: ${r.staff.linhas} linhas, ${r.staff.clubes} clubes, ${r.staff.semClube} sem clube no jogo; treinadores principais ${r.staff.treinadores}; por cargo ${JSON.stringify(r.staff.porCargo)}`);
if (r.fichas) console.log(`  fichas do staff: ${r.fichas.total} pessoas (${r.fichas.deduzidas} com a função deduzida, ${r.fichas.semFuncao.length} sem função, ${r.fichas.semClubeNoJogo} sem clube no jogo; ${r.fichas.fora} donos e administração de fora) ${JSON.stringify(r.fichas.porGrupo)}`);
if (r.direccao) console.log(`  direcção: ${r.direccao.presidentes} presidentes, ${r.direccao.dds} directores desportivos (${r.direccao.ddTecnico} são directores técnicos)`);
console.log(`  livres retirados da camada de jogo: jogadores ${r.livres.retirados.jogadores}, treinadores ${r.livres.retirados.treinadores}, staff ${r.livres.retirados.staff}; lista própria (consulta e mercado): ${r.livres.lista.jogadores} jogadores, ${r.livres.lista.treinadores} treinadores, ${r.livres.lista.staff} staff`);
if (r.livres.foraNaExtracao) console.log(`  livres do save que já ficaram fora na extração: jogadores ${r.livres.foraNaExtracao.jogadores}, treinadores ${r.livres.foraNaExtracao.treinadores}, staff ${r.livres.foraNaExtracao.staff}`);
for (const a of r.avisos) console.log(`  AVISO ${a}`);
