// Política de contratações por origem (25/12/2026, pedido do utilizador): o Athletic Club só joga com futebolistas bascos ou
// formados no País Basco (Biscaia, Guipúscoa, Álava, Navarra e País Basco francês). A origem vem dos dados reais (marca
// `basco` do PlayerStore) e, nos jovens criados pelo jogo, da academia onde se formam. Sem estes clubes (mundo gerado), nada muda.
export const POLITICA_BASCA = {
  nome: 'Filosofia do clube: só jogadores bascos ou formados no País Basco',
  recusa: 'a filosofia do clube só permite jogadores bascos ou formados no País Basco',
  /** Clubes que seguem a política (nome no jogo, sem acentos nem maiúsculas). */
  clubes: ['athletic club', 'athletic bilbao', 'athletic de bilbao', 'atletico de bilbao'],
  /** Outros clubes da região: quem se forma lá também é elegível. */
  formadores: ['real sociedad', 'ca osasuna', 'osasuna', 'deportivo alaves', 'alaves', 'sd eibar', 'eibar'],
  pais: 'ESP',
  /** Jovens espanhóis de outras academias com origem basca. */
  prob_outros: 0.02,
  /** Jovens das academias bascas com nome basco (sem herança estrangeira). */
  prob_nome: 0.75,
  /** O clube conhece todos os elegíveis: conhecimento mínimo mantido pelo scouting. */
  conhecimento: 45,
  /** Vende só pela cláusula: quem conta para o clube, até esta idade, tem como preço a cláusula, que vale pelo menos isto × o valor. */
  so_clausula_idade: 32, clausula_minimo: 2,
  /** Jogar no clube da terra: soma à decisão do jogador elegível; e recusa menos vezes renovar (×). */
  interesse_casa: 0.35, recusa_renovar: 0.5,
} as const;

/** Nomes e apelidos bascos comuns (para os jovens criados pelo jogo). */
export const NOMES_BASCOS = {
  proprios: ['Aimar', 'Aitor', 'Ander', 'Andoni', 'Aritz', 'Asier', 'Beñat', 'Danel', 'Egoitz', 'Ekain', 'Eneko', 'Endika', 'Eñaut', 'Gaizka', 'Gorka', 'Haritz', 'Hodei', 'Ibai', 'Ibon', 'Iker', 'Imanol', 'Iñaki', 'Iñigo', 'Jokin', 'Jon', 'Josu', 'Julen', 'Kepa', 'Kerman', 'Koldo', 'Lander', 'Markel', 'Mikel', 'Oier', 'Oihan', 'Peio', 'Peru', 'Telmo', 'Unai', 'Unax', 'Urko', 'Xabier', 'Xabi', 'Zuhaitz'],
  apelidos: ['Agirre', 'Aldasoro', 'Altuna', 'Aranburu', 'Arana', 'Arregi', 'Arrieta', 'Azkue', 'Barrutia', 'Basterretxea', 'Bengoetxea', 'Bilbao', 'Egaña', 'Eguren', 'Elizalde', 'Elorza', 'Etxabe', 'Etxeberria', 'Gabilondo', 'Garate', 'Garmendia', 'Goikoetxea', 'Goñi', 'Gorostiza', 'Ibarra', 'Iriarte', 'Iturbe', 'Izagirre', 'Larrañaga', 'Lasa', 'Lekue', 'Lizarraga', 'Loizaga', 'Mendizabal', 'Mugika', 'Olabarria', 'Olaizola', 'Orbea', 'Oregi', 'Otaegi', 'Sagastume', 'Salaberria', 'Uranga', 'Urrutia', 'Zabala', 'Zubiaurre', 'Zubizarreta', 'Zulueta'],
};
