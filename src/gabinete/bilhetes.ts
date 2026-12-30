// Prompt 35: mensagens do director comercial sobre bilhetes de época e quotas (15 de Junho, 10 e 15 de Julho).
import { BILHETES as K } from '../config/bilhetesEpoca.ts';
import type { World } from '../engine/world.ts';
import type { Mensagem } from './gabinete.ts';

const n = (x: number) => Math.round(x).toLocaleString('pt-PT');
const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : `${n(x / 1e3)} mil €`);
export const nomeSocio = (w: World, c: number) => K.nome_socio[w.ligas[w.liga[c]]?.regras.id.slice(0, 3) ?? ''] ?? 'sócio';
export const pluralSocio = (s: string) => (s === 'membro' ? 'membros' : s === 'sócio-torcedor' ? 'sócios-torcedores' : 'sócios');
const epoca = (a: number) => `${a}/${String(a + 1).slice(2)}`;
const face = (a: number, b: number) => (b > 0 ? `${a >= b ? '+' : '−'}${Math.abs(Math.round((a / b - 1) * 100))}%` : 'sem comparação');

export function mensagemBilhetes(w: World, c: number, hoje: number, q: 'pedido' | 'prazo' | 'resultado') {
  const g = w.gabinete, e = w.economia, d = e?.decisaoBilhetes;
  if (!g || !e) return;
  const s = nomeSocio(w, c), pr = `${K.datas.prazo[1]} de Julho`, pôr = (m: Omit<Mensagem, 'id' | 'dia' | 'autor' | 'tipo'>) => g.publicar({ dia: hoje, autor: 'comercial', tipo: 'bilhetes', ...m });
  if (q === 'pedido' && d) {
    const so = K.so_socios.includes(w.ligas[w.liga[c]]?.regras.id.slice(0, 3) ?? '');
    pôr({ titulo: `Bilhetes de época e quotas ${epoca(d.ano)}`, bil: d.ano, linhas: [
      `Presidente, temos de fixar os preços da época ${epoca(d.ano)}: a quota anual de ${s} e o bilhete de época (preço médio, para os ${d.jogos} jogos em casa da liga).`,
      `${so ? `Só os ${pluralSocio(s)} têm desconto e prioridade no bilhete de época. ` : ''}Depois de confirmados, os preços ficam fechados até à próxima época. Se não decidir até ${pr}, aplico os recomendados. A ${K.datas.resultado[1]} de Julho digo-lhe como correu.`,
    ] });
  } else if (q === 'prazo' && d) {
    pôr({ titulo: 'Bilhetes de época: apliquei os preços recomendados', bil: d.ano, linhas: [`Presidente, o prazo acabou sem uma decisão sua. Fiquei com os preços recomendados: quota de ${n(d.quota!)} € e bilhete de época a ${n(d.lugar!)} €. As vendas continuam até ${K.datas.resultado[1]} de Julho.`] });
  } else if (q === 'resultado' && e.resultadoBilhetes) {
    const r = e.resultadoBilhetes, dentro = r.vendas >= r.previsto[0] && r.vendas <= r.previsto[1];
    pôr({ titulo: `Bilhetes de época ${epoca(r.ano)}: resultado das vendas`, bilRes: r.ano, linhas: [
      `Presidente, vendemos ${n(r.vendas)} bilhetes de época (${Math.round((100 * r.vendas) / Math.max(1, r.cap))}% da lotação): ${n(r.renovacoes)} renovações e ${n(r.novos)} novos. ${r.fila > 0 ? `Ficaram ${n(r.fila)} pessoas em lista de espera. ` : ''}Renderam ${M(r.receita)}.`,
      `Temos ${n(r.socios)} ${pluralSocio(s)}, que pagaram ${M(r.receitaQuotas)} em quotas. O dinheiro já entrou na caixa.`,
      `Face ao ano passado: ${face(r.vendas, r.vendasAnt)} em bilhetes de época e ${face(r.socios, r.sociosAnt)} em ${pluralSocio(s)}. A previsão era de ${n(r.previsto[0])} a ${n(r.previsto[1])}: ficámos ${dentro ? 'dentro do intervalo' : r.vendas > r.previsto[1] ? 'acima' : 'abaixo'}. Somos o ${r.posicao}.º de ${r.nLiga} na liga em bilhetes de época.`,
      r.causa,
    ] });
  }
}
