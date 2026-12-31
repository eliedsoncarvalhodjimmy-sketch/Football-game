// Equipa técnica que o treinador principal quer trazer (31/12/2026, pedido do utilizador).
import type { Cargo } from './staff.ts';

export const EQUIPA_TECNICA = {
  /** Corpo técnico principal, pela ordem em que o treinador os pede. */
  cargos: ['treinador_assistente', 'coach', 'treinador_gr', 'preparador_fisico', 'analista', 'treinador_bolas_paradas'] as Cargo[],
  /** Preferência do treinador, em pontos de OVR: quem já trabalhou com ele, quem pensa o jogo como ele, quem é do país dele. */
  colega: 8, mesmo_estilo: 4, compatriota: 2,
  /** Gente livre da confiança do treinador (conhecem-se de outros tempos): probabilidade por pessoa, do país dele ou de outro.
   *  É sempre a mesma para o mesmo par. */
  circulo: { compatriota: 0.35, outro: 0.12 },
  /** Só pede a troca de quem lá está se o preferido for melhor (com a preferência) por mais do que isto. */
  margem: 2,
  /** Quem já trabalhou com ele segue-o mais facilmente (soma à conta de aceitar deixar o clube). */
  segue: 1.5,
  /** A lista vale estes dias; o presidente só pode pedir outra passados `intervalo` dias da última. */
  prazo: 30, intervalo: 90,
  /** Moral do treinador por cada nome aceite e por cada nome recusado. */
  moral_aceite: 3, moral_recusa: -2,
};
