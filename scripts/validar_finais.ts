// Prompt 28 §10: valida 30 épocas de sedes das finais UEFA (sem jogos). Uso: FUTCEO_FONTE=gerado npx tsx scripts/validar_finais.ts [épocas]
import { mundo } from '../tests/helpers.ts';
import { validarFinais } from '../src/competicoes/finaisUefa/validar.ts';

const n = Number(process.argv[2] ?? 30);
const w = await mundo(2026);
const r = validarFinais(w, n);
console.log(`${r.epocas} épocas · ${r.sedes} sedes · ${r.retiradas} retiradas · ${r.reabertos} concursos reabertos · ${r.ms} ms`);
for (const e of r.erros) console.log('ERRO', e);
const porAno = new Map<number, string[]>();
for (const s of w.finais!.sedes.filter((x) => x.estado !== 'retirada')) porAno.set(s.ano, [...(porAno.get(s.ano) ?? []), `${s.comp} ${s.cidade} (${s.pais}, ${s.capacidade.toLocaleString('pt-PT')})`]);
for (const [a, l] of [...porAno].sort((x, y) => x[0] - y[0])) console.log(a, '·', l.join(' | '));
process.exit(r.erros.length ? 1 : 0);
