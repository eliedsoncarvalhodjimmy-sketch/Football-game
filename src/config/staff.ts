// Staff (cargos do utilizador: data/staff/cargos.md e src/config/cargos.ts). Cada membro tem atributos 1–20 do seu cargo;
// "nivel" sai do OVR (config/staffOvr.ts, Prompt 30). Efeitos limitados (neutros em 10). O treinador principal vive em coaches/.
import { CARGOS_STAFF } from './cargos.ts';

export const CARGOS = ['chefe_juvenil', 'treinador_sub21', 'treinador_sub18', 'chefe_recrutamento', 'olheiro', 'olheiro_jovens', 'treinador_assistente', 'coach', 'treinador_gr', 'preparador_fisico', 'fisioterapeuta', 'diretor_financeiro', 'diretor_comercial',
  'analista', 'medico', 'cientista', 'treinador_bolas_paradas'] as const;
/** Cargos novos do Prompt 30 (gerados à parte, para o resto do mundo gerado não mudar). */
export const CARGOS_NOVOS: Cargo[] = ['analista', 'medico', 'cientista', 'treinador_bolas_paradas'];
export type Cargo = (typeof CARGOS)[number];

export const NOME_CARGO = Object.fromEntries(CARGOS_STAFF.map((c) => [c.id, c.nome])) as Record<Cargo, string>;

export const STAFF = {
  /** Olheiros (aprovado): 1 por cada 2 níveis do Recrutamento, máximo 5. Olheiros de jovens: 0–3 pela reputação (1 por cada x). */
  olheiros_por_niveis: 2,
  olheiros_max: 5,
  olheiros_jovens_reputacao: 25,
  olheiros_jovens_max: 3,
  /** Salário anual = receita do clube × peso do cargo × (0,5 + nível/20), mínimo. 27/12/2026: ×0,82 — com mais cargos e
   *  OVR mais altos (Prompt 30) o staff custava mais 20% e punha clubes em sanções; volta ao custo de antes. */
  peso_salario: {
    chefe_juvenil: 0.00164, treinador_sub21: 0.00123, treinador_sub18: 0.00098, chefe_recrutamento: 0.00164, olheiro: 0.00066, olheiro_jovens: 0.00049,
    treinador_assistente: 0.00328, coach: 0.00123, treinador_gr: 0.00123, preparador_fisico: 0.00164, fisioterapeuta: 0.00164, diretor_financeiro: 0.00246, diretor_comercial: 0.00246,
    analista: 0.00066, medico: 0.00098, cientista: 0.00066, treinador_bolas_paradas: 0.00049,
  } as Record<Cargo, number>,
  /** 27/12/2026: 15 000 → 10 000 — há mais 4 cargos por clube, nos clubes pequenos quase todos ganham o mínimo e esses clubes têm piores directores a negociar salários. */
  salario_minimo: 10_000,
  anos: [1, 4] as [number, number],
  livres: 2000,
  /** Livres dos cargos novos, à parte da reserva. */
  livres_novos: 300,
  /** Reputação mínima do clube para ter treinador de bolas paradas. */
  bolas_paradas_reputacao: 60,
  compensacao: 0.5,
  melhoria_minima: 3,
  prob_melhoria: 0.25,
  /** Folga do orçamento de staff dos clubes da IA para melhorar um cargo, em fracção da receita prevista (além dos 10%). */
  folga_fraccao: 0.027,
};

/** Efeitos (fracção por ponto acima/abaixo de 10; limites). */
export const EFEITOS_STAFF = {
  /** Assistente: cada atributo do treinador abaixo do atributo correspondente do assistente sobe x da diferença. */
  adjunto: 0.3,
  /** Limite de cada efeito do staff com as instalações (config/staffEfeitos.ts tem os efeitos). */
  limite: 0.15,
};
