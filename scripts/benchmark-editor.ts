// Prompt 17, Paragem 3: benchmark da camada de edições. Compara a hidratação (montar o mundo) e a semana mundial sem edições
// e com 1000 jogadores + 100 treinadores/staff/clubes editados. Uso: FUTCEO_FONTE=gerado|fm27 npx tsx scripts/benchmark-editor.ts
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { camadaVazia, fundirJogador, fundirPlano, type CamadaEdicoes } from '../src/editor/camada.ts';
import { idReal } from '../src/players/fotosEditadas.ts';

const SEMANAS = 8;
async function medir(camada: CamadaEdicoes | null) {
  const s = new Sessao(fontePacotes());
  const t0 = performance.now();
  const paises = await s.novoMundo(2026, undefined, camada);
  const hidr = performance.now() - t0;
  s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'B', perfilDono: 'dono-banca' });
  const ts: number[] = [];
  for (let k = 0; k < SEMANAS; k++) { const t = performance.now(); s.avancar(); ts.push(performance.now() - t); }
  ts.sort((a, b) => a - b);
  return { hidr, mediana: ts[Math.floor(ts.length / 2)], max: ts.at(-1)!, resumo: JSON.stringify(s.resumo()).length, fora: s.foraDaCamada.length };
}

const base = new Sessao(fontePacotes());
await base.novoMundo(2026);
const w = base.w!, st = w.jogadores!;
let c = camadaVazia();
for (let k = 0; k < 1000; k++) {
  const j = Math.floor((k * st.n) / 1000), id = st.ids[j];
  c = fundirJogador(c, id, { atr: { fin: 1 + (k % 20), pas: 1 + ((k * 7) % 20) }, nome: `Editado ${k}`, ...(idReal(id) ? {} : { _semente: w.semente }) });
}
const ts = w.motor!.treinadores;
for (let k = 0; k < 40; k++) { const t = ts[k * 3]; c = fundirPlano(c, 'treinador', t.id, { campos: { nome: `Treinador ${k}` }, ...(t.origem === 'gerado' ? { _semente: w.semente } : {}) }); }
const sm = w.economia!.staff.porClube.flat().filter(Boolean);
for (let k = 0; k < 40; k++) { const m = sm[k * 7]; c = fundirPlano(c, 'staff', m.id, { campos: { nome: `Staff ${k}` }, ...(m.origem === 'gerado' ? { _semente: w.semente } : {}) }); }
for (let k = 0; k < 20; k++) c = fundirPlano(c, 'clube', w.clubes[k * 5].id, { campos: { nome: `Clube ${k}` } });

await medir(null); // aquecimento (JIT)
const sem = await medir(null), com = await medir(c);
// Custo só de aplicar a camada (na hidratação), medido à parte.
const { aplicarCamadaComHistorico } = await import('../src/editor/historico.ts');
const { limparRuntime } = await import('../src/editor/runtime.ts');
const { diaInicioMundo } = await import('../src/engine/world.ts');
const s2 = new Sessao(fontePacotes()); await s2.novoMundo(2026); limparRuntime();
const ta = performance.now(); aplicarCamadaComHistorico(s2.w!, c, diaInicioMundo()); const aplicar = performance.now() - ta;
const ms = (x: number) => `${Math.round(x)} ms`;
console.log(`Fonte: ${w.fonte}; ${SEMANAS} semanas; 1000 jogadores + 100 treinadores/staff/clubes editados.`);
console.log(`Hidratação (montar o mundo): sem ${ms(sem.hidr)} · com ${ms(com.hidr)} (+${ms(com.hidr - sem.hidr)})`);
console.log(`Semana mundial (mediana): sem ${ms(sem.mediana)} · com ${ms(com.mediana)} (${(((com.mediana / sem.mediana) - 1) * 100).toFixed(1)} %)`);
console.log(`Aplicar a camada (1100 edições, com os originais para repor): ${ms(aplicar)}`);
console.log(`Semana mais lenta: sem ${ms(sem.max)} · com ${ms(com.max)}; quarentena: ${com.fora}`);
