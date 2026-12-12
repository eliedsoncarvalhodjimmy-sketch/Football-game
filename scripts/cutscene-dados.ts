// Prompt 11B: dados reais para as capturas da Champions com vídeo. Joga uma sessão no modo gerado com um clube
// português que entra na Champions e avança até ao primeiro jogo dele na Champions; escreve a `DadosCutscene` desse
// jogo (a mesma que o ecrã do jogo usa) em JSON (argumento 1; por omissão no stdout). Só modo gerado.
import { writeFileSync } from 'node:fs';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import type { DadosCutscene } from '../src/cutscene/tipos.ts';

const a = new Sessao(fontePacotes());
const paises = await a.novoMundo(2026);
const lig = paises.find((p) => p.id === 'por')!.ligas[0].clubes;
let dados: DadosCutscene | null = null;
for (const clube of lig.slice(0, 4)) {
  a.comecar(clube.id, { nome: 'Capturas', perfilDono: 'dono-banca' });
  for (let s = 0; s < 40 && !dados; s++) {
    a.avancar();
    const j = a.resumo().jogo2d;
    if (j?.cutscene?.idComp === 'champions') {
      const v = a.vista({ ecra: 'jogo' }) as { dados: { dadosCutscene: DadosCutscene | null } | null };
      dados = v.dados?.dadosCutscene ?? null;
    }
  }
  if (dados) break;
  await a.novoMundo(2026);
}
if (!dados) throw new Error('Nenhum jogo da Champions encontrado.');
const out = JSON.stringify(dados, null, 1);
if (process.argv[2]) writeFileSync(process.argv[2], out); else console.log(out);
