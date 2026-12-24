// Prompt 28 §10: validação das sedes ao longo de N épocas (usada por scripts/validar_finais.ts e pelos testes).
// Só corre o motor das sedes (sem jogos): verifica as regras nas sedes decididas pelo jogo (as reais ficam de fora).
import type { World } from '../../engine/world.ts';
import { FINAIS_UEFA as F, PERFIS } from '../../config/finais_uefa.ts';
import { diaInicioMundo } from '../../engine/world.ts';
import { infoEstadio, type Sede } from './estado.ts';
import { diaFinais } from './motor.ts';

export interface RelatorioFinais { epocas: number; sedes: number; retiradas: number; reabertos: number; erros: string[]; ms: number }

export function validarFinais(w: World, epocas = 30): RelatorioFinais {
  const t0 = Date.now(), erros: string[] = [], d0 = diaInicioMundo();
  const categoriaNaDecisao = new Map<Sede, number>();
  for (let d = d0; d < d0 + Math.round(365.25 * epocas); d++) {
    const antes = new Set(w.finais?.sedes ?? []);
    diaFinais(w, d, undefined);
    const st = w.finais!;
    for (const s of st.sedes) if (!antes.has(s) && s.origem !== 'real' && s.origem !== 'inicial') categoriaNaDecisao.set(s, infoEstadio(w, s.estadio)?.categoria ?? 0);
    const ano = new Date(d * 864e5).getUTCFullYear();
    // Sempre uma sede pelo menos 2 épocas à frente (as finais da época seguinte à próxima).
    for (const comp of ['UCL', 'UEL', 'UECL'] as const) if (!st.sedes.some((s) => s.comp === comp && s.ano === ano + 2 && s.estado !== 'retirada')) erros.push(`${new Date(d * 864e5).toISOString().slice(0, 10)}: sem sede da ${comp} ${ano + 2}`);
    if (erros.length > 50) break;
  }
  const st = w.finais!, activas = st.sedes.filter((s) => s.estado !== 'retirada'), jogo = activas.filter((s) => s.origem !== 'real');
  for (const s of jogo) {
    if (activas.some((o) => o !== s && o.comp === s.comp && o.cidade === s.cidade && o.ano !== s.ano && Math.abs(o.ano - s.ano) < F.intervalo_cidade)) erros.push(`${s.comp} ${s.ano}: ${s.cidade} repete-se a menos de ${F.intervalo_cidade} épocas`);
    if (s.comp !== 'UESC' && activas.some((o) => o !== s && o.ano === s.ano && o.pais === s.pais && o.comp !== 'UESC')) erros.push(`${s.ano}: ${s.pais} com mais de uma final de clubes`);
    if (activas.some((o) => o !== s && o.ano === s.ano && o.estadio === s.estadio)) erros.push(`${s.ano}: ${s.nome} com duas finais no mesmo ano`);
    const P = PERFIS[s.comp];
    if (s.capacidade < P.min || s.capacidade > (P.max ?? Infinity)) erros.push(`${s.comp} ${s.ano}: ${s.nome} com ${s.capacidade} lugares (perfil ${P.min}–${P.max ?? '∞'})`);
    const cat = categoriaNaDecisao.get(s);
    if (cat !== undefined && cat < F.categoria_min) erros.push(`${s.comp} ${s.ano}: ${s.nome} sem licença UEFA (categoria ${cat})`);
  }
  return { epocas, sedes: activas.length, retiradas: st.sedes.length - activas.length, reabertos: st.concursos.filter((c) => c.reaberto).length, erros, ms: Date.now() - t0 };
}
