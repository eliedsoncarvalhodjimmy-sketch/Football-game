// Vista do entrosamento da equipa (25/12/2026): total, as quatro componentes e o que o treinador ainda tem para passar.
import { ENTROSAMENTO as E } from '../config/entrosamento.ts';
import { entrosamentoOnze, onzeHabitual, semanasAteIdeias, velocidadeTreinador, efeitoEntrosamento } from '../equipa/entrosamento.ts';
import type { World } from '../engine/world.ts';

export interface VistaEntrosamento {
  total: number; nivel: string; cor: string; efeito: number;
  partes: { nome: string; valor: number; peso: number; ajuda: string }[];
  /** Tempo do treinador no clube e o que falta para as ideias dele estarem assimiladas. */
  treinador: { nome: string; tempo: string; ideias: string; ritmo: string };
}

const duracao = (dias: number) => (dias < 45 ? `${Math.max(0, Math.round(dias / 7))} semanas` : dias < 700 ? `${Math.round(dias / 30.4)} meses` : `${Math.floor(dias / 365)} anos`);

export function vistaEntrosamento(w: World, c: number, dia: number, onze?: number[]): VistaEntrosamento | undefined {
  const t = w.motor?.treinadores[c], e = w.coesao?.clubes[c];
  if (!t || !e || !w.jogadores) return undefined;
  const js = onze?.length ? onze : onzeHabitual(w, c);
  if (!js.length) return undefined;
  const x = entrosamentoOnze(w, c, js, dia), n = E.niveis.find(([m]) => x.total >= m)!, sem = semanasAteIdeias(w, c, dia), v = velocidadeTreinador(w, c, t), P = E.pesos;
  const parte = (nome: string, valor: number, peso: number, ajuda: string) => ({ nome, valor: Math.round(valor), peso: Math.round(peso * 100), ajuda });
  return {
    total: Math.round(x.total), nivel: n[1], cor: n[2], efeito: Math.round(efeitoEntrosamento(x.total) * 1000) / 10,
    partes: [
      parte('Aceitação das tácticas', x.tactica, P.tactica, 'O que os titulares já dominam das ideias do treinador. Sobe com treino e minutos; o tecto depende da gestão, da motivação e do conhecimento táctico dele e da moral de cada jogador.'),
      parte('Química entre jogadores', x.quimica, P.quimica, 'Anos a jogar juntos, língua, moral, descontentes e a liderança do capitão. Muitas mudanças no onze baixam-na.'),
      parte('Adaptação à filosofia', x.filosofia, P.filosofia, 'Quanto a equipa já joga à maneira do treinador. O tecto depende de o plantel, o clube e o staff servirem a filosofia dele.'),
      parte('Resultados e forma', x.resultados, P.resultados, 'Resultados recentes face ao esperado e notas dos titulares.'),
    ],
    treinador: {
      nome: t.nome, tempo: duracao(dia - e.desde), ritmo: v >= 1.6 ? 'muito depressa' : v >= 1.2 ? 'depressa' : v >= 0.85 ? 'ao ritmo normal' : 'devagar',
      ideias: sem <= 2 ? 'assimiladas' : sem <= 9 ? `quase assimiladas (faltam cerca de ${sem} semanas)` : `ainda por assimilar pelo onze (faltam cerca de ${Math.max(2, Math.round(sem / 4.35))} meses)`,
    },
  };
}
