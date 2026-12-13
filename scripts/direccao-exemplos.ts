// Prompt 16, Bloco A: direcção de 6 clubes de exemplo (3 grandes, 3 pequenos) no início e o histórico após N épocas.
// Uso: npx tsx scripts/direccao-exemplos.ts [semente] [épocas]  → Markdown (no fm27 vai para docs/relatorios/privado/)
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ATRIBUTOS_DD, NOME_ARQ_PRESIDENTE } from '../src/config/direccao.ts';
import { nivelDD } from '../src/direccao/direccao.ts';

const semente = Number(process.argv[2] ?? 2026), N = Number(process.argv[3] ?? 3);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const dr = w.economia!.direccao;
dr.garantir(Math.floor(Date.UTC(2026, 6, 1) / 864e5));
const ano = (d: number) => new Date(d * 864e5).getUTCFullYear();
const escolher = (liga: string) => { const cs = [...w.ligaPorId(liga).clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a]); return [cs[0], cs[cs.length - 1]]; };
const [a1, a2] = escolher('POR1'), [b1, b2] = escolher('ENG1'), [c1, c2] = escolher('ESP1');
const ex = [a1, b1, c1, a2, b2, c2];
const linha = (c: number) => {
  const p = dr.presidente(c)!, d = dr.dd(c)!;
  return `| ${w.clubes[c].nome} | ${Math.round(w.reputacao[c])} | ${w.economia!.donos[c]?.tipo ?? '—'} | ${p.nome} (${p.idade}) | ${p.arquetipo ? NOME_ARQ_PRESIDENTE[p.arquetipo] : '—'} | ${p.origem} | ${d.nome} (${d.idade}) | ${nivelDD(d)} | ${ATRIBUTOS_DD.map((x) => d.atributos[x]).join(' / ')} | ${d.origem} |`;
};
const cab = '| Clube | Rep. | Dono | Presidente | Arquétipo | Origem | DD | Nível | Neg / Rede / Jov / Plan / Adapt | Origem |\n|---|---:|---|---|---|---|---|---:|---|---|';
console.log(`## Início (semente ${semente})\n\n${cab}\n${ex.map(linha).join('\n')}\n`);
const sim = new Simulador(w);
sim.simularEpocas(N);
console.log(`## Depois de ${N} épocas\n\n${cab}\n${ex.map(linha).join('\n')}\n`);
console.log(`### Histórico\n`);
for (const c of ex) {
  const h = dr.historico.get(c) ?? [];
  console.log(`**${w.clubes[c].nome}**: ${h.length ? h.map((x) => `${ano(x.dia)}: ${x.texto}`).join('; ') : 'sem mudanças'}\n`);
}
// Mundo inteiro: quantas mudanças e porquê.
const todas = [...dr.historico.values()].flat();
const conta = (re: RegExp) => todas.filter((x) => re.test(x.texto)).length;
console.log(`### Mundo inteiro em ${N} épocas\n\nDD despedidos pelo presidente: ${conta(/despede o director desportivo/)} · DD reformados: ${conta(/reforma-se/)} · presidentes que perderam eleições: ${conta(/perde as eleições/)} · presidentes reformados: ${conta(/deixa a presidência/)} · presidentes nomeados por um dono novo: ${conta(/novo dono nomeia/)} · clubes: ${dr.presidentes.filter(Boolean).length}`);
const despedidos = todas.filter((x) => /despede o director desportivo/.test(x.texto)).slice(0, 3);
if (despedidos.length) console.log(`\nExemplos do porquê: ${despedidos.map((x) => `"${x.texto}"`).join('; ')}`);
