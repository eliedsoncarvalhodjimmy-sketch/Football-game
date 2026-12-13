// Motor 2D táctico — Fase 5 (docs/tactics/MOTOR_2D.md, secções 10.2, 11 e 2.2): bolas paradas, penáltis, cartões,
// jogadas-padrão e apresentação por lances. Números aqui; lógica em src/engine/match2d/.

/** Bolas paradas (secção 11, "Bolas paradas (todos os estilos)"). Coordenadas no referencial de quem ataca (baliza
 *  adversária em x = 105, centro y = 34). */
import type { Fase } from '../../engine/match2d/tipos.ts';
export const BOLA_PARADA = {
  /** Variantes de canto e o seu peso (o melhor cabeceador vai à zona da variante escolhida). */
  variantes_canto: { primeiro_poste: 0.35, segundo_poste: 0.45, curto: 0.07, entrada_area: 0.13 },
  /** Zonas de ataque num canto (y relativo ao lado do canto: + = lado do canto). */
  zonas_ataque: { primeiro_poste: [100.5, 3.5], segundo_poste: [99, -4.5], centro: [99.5, 0], penalti: [94, -1], entrada_area: [87.5, 2] } as Record<string, [number, number]>,
  /** Jogadores na área num canto a favor (Catenaccio: 4, centrais incluídos). Os restantes: 2 atrás e o resto à entrada. */
  na_area: 5, na_area_catenaccio: 4, ficam_atras: 2,
  /** Defesa de canto mista: zonas (referencial de quem defende, baliza própria em x = 0; y + = lado do canto). */
  zonas_defesa: [[1.5, 3.4], [5, 1], [5, -3], [10, 0]] as [number, number][],
  /** Avançados que ficam à frente para o contra-ataque (Catenaccio: 1). */
  ficam_frente: 2,
  /** O canto curto: o colega fica a x m do marcador. */
  curto_m: 9,
  /** Altura do cruzamento de bola parada (m no ápice). */
  altura_cruzamento: 5,
  /** Tempo para todos chegarem às posições antes de marcar (s, máximo). */
  espera_posicoes_s: 12, posicao_ok_m: 2.5,
  /** Livre directo: até esta distância da baliza e com este ângulo (|y − 34| máximo). */
  livre_directo_m: 22, livre_directo_largura: 12,
  /** Livre lateral perigoso (cruzado como um canto): x mínimo no último terço. */
  livre_cruzado_x: 72,
  /** Livre lateral/afastado: parte joga-se curto (desde que só os livres perto e centrais são directos, os outros
   *  iam todos para a área e os cruzamentos passavam a faixa). */
  livre_cruzado_curto: 0.45,
  /** Barreira: jogadores por distância (< 20 m: 4; < 25 m: 3; senão 2), a 9,15 m da bola. */
  barreira_m: 9.15,
  /** P(a barreira bloquear) e o erro do remate de livre (rad) = base + por ponto abaixo de 20 em (Bolas paradas + Remate de longe)/2. */
  barreira_bloqueia: 0.16, livre_erro_base: 0.035, livre_erro_ponto: 0.006, livre_v: 25, livre_z_baliza: 2.0,
  /** Livre directo (Anexo C, C4): ao canto alto (|y| do alvo a partir do centro da baliza) com efeito (rad/s, Magnus)
   *  a contornar a barreira. */
  livre_y_canto: 3.1, livre_efeito: 0.28,
  /** Duelo aéreo num cruzamento de bola parada: o atacante ataca a bola em corrida (pontos a mais na força do duelo,
   *  na escala dos atributos; o ruído do duelo é 2). */
  duelo_ataque: 8,
  /** E chega mais longe (m a mais de alcance de cabeça): sem isto os atacantes só ganhavam 17% dos cruzamentos de bola
   *  parada (os defesas 39%, o GR 28%) e os cantos ficavam abaixo de 3%. */
  alcance_ataque: 0.6,
};

/** Balizas (Anexo C, C2): raio dos postes e da barra (cilindros, m), raio da bola e coeficiente de ressalto no ferro. */
export const BALIZA = { poste_r: 0.06, bola_r: 0.11, ressalto: 0.55 };

/** Penálti: P(golo) = base + por ponto (Finalização+Compostura+Bolas paradas)/3 − por ponto (Reflexos+Um-contra-um)/2 do GR,
 *  limitado; dos que não entram, esta fracção sai fora (o resto o GR defende). */
export const PENALTI = { base: 0.76, ponto_marcador: 0.012, ponto_gr: 0.012, min: 0.55, max: 0.92, fora: 0.3, espera_s: 3 };

/** Cartões. Amarelo numa falta = base + táctica (corta um ataque prometedor) + agressividade; vermelho directo quando
 *  a falta tira uma ocasião clara de golo (último homem, central, perto da área) ou, raro, por violência. */
export const CARTOES = {
  amarelo_base: 0.03, amarelo_tactica: 0.18, amarelo_agr: 0.008, amarelo_por_tras: 0.08,
  /** Ocasião clara: o atacante (referencial dele) com x acima disto, |y − 34| abaixo e nenhum outro defensor mais perto da baliza. */
  ocasiao_x: 80, ocasiao_largura: 12, vermelho_ocasiao: 0.05, vermelho_violento: 0.004,
  /** Ataque prometedor (para o amarelo táctico): atacante de frente com x acima disto ou equipa em transição. */
  promissor_x: 55,
  /** Na própria área o defensor arrisca muito menos a falta (dá penálti): a probabilidade multiplica por isto. */
  falta_area: 0.009,
  /** Quem já tem amarelo arrisca menos: a probabilidade de falta multiplica por isto (e o árbitro é mais brando no segundo). */
  com_amarelo: 0.5,
};

/** Cantos (secção 12: 4–6 por equipa). Na própria área: um cruzamento cortado, um alívio de cabeça ou um remate
 *  bloqueado saem muitas vezes pela linha de fundo. */
export const CANTOS = { corte_cruzamento: 0.9, corte_rasteiro: 0.35, cabeca_defensiva: 0.7, bloqueio: 0.75 };

/** Grupos de lugares usados nas jogadas ensaiadas ('TODOS': todos os jogadores de campo). */
export type GrupoLugar = 'GR' | 'DC' | 'LAT' | 'MDC' | 'MC' | 'MO' | 'EXT' | 'PL';

/** Jogadas ensaiadas por estilo (docs/tactics/estilos/futceo-estilos-taticos-detalhe.md, secções x.4; IDs do guia).
 *  São intenções, não guiões: quando o gatilho existe (src/engine/match2d/jogadas.ts) e o sorteio (`prob`) o permite,
 *  durante `duracao_s` sobem os pesos das `accoes` (acções sem bola por grupo de lugar), das `opcoes` do portador, dos
 *  passes para os `receptores` e a altura da linha (`linha_m`). Disparam sempre que a situação o pede — o CT do treinador
 *  na `fase` da jogada não as liga nem desliga (decisão do utilizador): decide a eficiência (quanto a equipa se
 *  compromete com os movimentos) e a eficácia (os `atributos` dos executantes sobem ou descem, ver JOGADA_CT).
 *  `variante`: nas bolas paradas, a variante do canto. */
export interface Jogada {
  id: string; nome: string; estilos: string[]; fase: Fase; ct_min: number; prob: number; duracao_s: number; comBola: boolean;
  accoes?: Partial<Record<GrupoLugar, Record<string, number>>>;
  opcoes?: Record<string, number>; receptores?: Partial<Record<GrupoLugar, number>>; linha_m?: number;
  atributos: Partial<Record<GrupoLugar | 'TODOS', string[]>>; variante?: string;
}
type R = Omit<Jogada, 'id' | 'nome' | 'estilos' | 'fase' | 'ct_min' | 'prob' | 'duracao_s' | 'comBola'>;
const J = (id: string, nome: string, estilo: string, fase: Fase, ct_min: number, prob: number, duracao_s: number, comBola: boolean, r: R): Jogada =>
  ({ id, nome, estilos: [estilo], fase, ct_min, prob, duracao_s, comBola, ...r });

/** CT e jogadas: q = (CT − mínimo) ÷ `escala`, entre −1 e 1 (sem CT, q = 0). Eficiência: o reforço dos pesos fica
 *  × (1 + `eficiencia` × q). Eficácia: os atributos da jogada mudam `atributo` × q pontos enquanto dura. */
export const JOGADA_CT = {
  escala: 6, eficiencia: 0.6, atributo: 3,
  /** Além dos do guia, a execução mexe nos atributos que o motor usa de facto (todos os jogadores de campo): muitos dos
   *  do guia (Resistência, Trabalho de equipa) quase não entram nas mecânicas, e a eficácia não se notava. */
  nucleo: { comBola: ['pas', 'tec', 'dec', 'ptq', 'fin', 'cru'], semBola: ['des', 'mar', 'pos', 'dec'] },
};

export const JOGADAS: Jogada[] = [
  // Tiki-Taka
  J('TIKI-01', 'Saída com o GR', 'tiki_taka', 'ATQ_CONSTRUCAO', 14, 0.8, 8, true, { accoes: { MDC: { OFERECER_APOIO: 2.2 }, LAT: { DAR_LARGURA: 2 }, MC: { OFERECER_APOIO: 1.5 } }, opcoes: { PASSE_CURTO: 1.5, PASSE_LONGO: 0.4 }, receptores: { DC: 1.3, MDC: 1.6, MC: 1.4 }, atributos: { GR: ['pas', 'tec', 'jpe'], MDC: ['dec', 'pos'], LAT: ['pas'] } }),
  J('TIKI-02', 'Terceiro homem', 'tiki_taka', 'ATQ_CRIACAO', 15, 0.55, 4, true, { accoes: { PL: { OFERECER_APOIO: 2 }, MC: { ATACAR_PROFUNDIDADE: 2 }, EXT: { ATACAR_PROFUNDIDADE: 1.4 } }, opcoes: { PASSE_PROGRESSIVO: 1.6, PASSE_CURTO: 1.2 }, receptores: { PL: 1.6, MC: 1.4 }, atributos: { PL: ['ptq', 'pas'], MC: ['msb', 'ant'] } }),
  J('TIKI-03', 'Sobreposição e recuo', 'tiki_taka', 'ATQ_FINALIZACAO', 13, 0.6, 5, true, { accoes: { LAT: { SOBREPOSICAO: 2.6 }, MC: { OCUPAR_AREA: 1.8 }, PL: { OCUPAR_AREA: 1.5 } }, opcoes: { CONDUZIR: 1.3, CRUZAMENTO: 1.3, PASSE_CURTO: 1.2 }, receptores: { LAT: 1.8 }, atributos: { LAT: ['cru', 'msb'], MC: ['msb', 'rld'] } }),
  J('TIKI-04', 'Canto curto', 'tiki_taka', 'BOLA_PARADA', 10, 0.5, 40, true, { variante: 'curto', opcoes: { PASSE_CURTO: 1.3, CRUZAMENTO: 1.2 }, atributos: { EXT: ['cru', 'bpa', 'ptq'], MC: ['cru', 'bpa', 'ptq'], LAT: ['cru', 'ptq'] } }),
  // Gegenpressen
  J('GEGEN-01', 'Armadilha no lateral', 'gegenpressen', 'DEF_ORGANIZADA', 15, 0.75, 5, false, { accoes: { EXT: { PRESSIONAR: 2.2 }, MC: { FECHAR_LINHA_PASSE: 2 }, MDC: { FECHAR_LINHA_PASSE: 1.8 }, LAT: { PRESSIONAR: 1.4 } }, atributos: { EXT: ['ant', 'res'], MC: ['teq'], MDC: ['teq'] } }),
  J('GEGEN-02', 'Pressão em pinça', 'gegenpressen', 'DEF_ORGANIZADA', 14, 0.75, 5, false, { accoes: { PL: { PRESSIONAR: 2.5 }, MO: { PRESSIONAR: 1.8 }, EXT: { PRESSIONAR: 1.6, MARCAR: 1.4 } }, linha_m: 4, atributos: { PL: ['ace', 'vel'], MO: ['ace', 'vel'], EXT: ['teq'] } }),
  J('GEGEN-03', 'Roubo e remate imediato', 'gegenpressen', 'TRANS_DEF_ATQ', 13, 0.85, 6, true, { accoes: { PL: { ATACAR_PROFUNDIDADE: 2, OCUPAR_AREA: 2 }, EXT: { ATACAR_PROFUNDIDADE: 1.8, OCUPAR_AREA: 1.6 }, MO: { OCUPAR_AREA: 1.6 } }, opcoes: { PASSE_PROGRESSIVO: 1.8, REMATAR: 1.4, PASSE_CURTO: 0.7 }, atributos: { MC: ['ptq', 'dec'], MO: ['ptq', 'dec'], PL: ['fin'] } }),
  J('GEGEN-04', 'Cruzamento e segunda bola', 'gegenpressen', 'ATQ_FINALIZACAO', 12, 0.7, 5, true, { accoes: { PL: { OCUPAR_AREA: 2.2 }, EXT: { OCUPAR_AREA: 1.6 }, MC: { OFERECER_APOIO: 1.8 } }, opcoes: { CRUZAMENTO: 1.8 }, atributos: { EXT: ['cru'], LAT: ['cru'], MC: ['res', 'rld'] } }),
  // Contra-ataque
  J('CONTRA-01', 'Passe vertical ao avançado em corrida', 'contra_ataque', 'TRANS_DEF_ATQ', 15, 0.8, 7, true, { accoes: { PL: { ATACAR_PROFUNDIDADE: 2.6 }, EXT: { ATACAR_PROFUNDIDADE: 1.8 } }, opcoes: { PASSE_LONGO: 1.8, PASSE_PROGRESSIVO: 1.6 }, receptores: { PL: 2 }, atributos: { MC: ['vis', 'plo'], MDC: ['vis', 'plo'], DC: ['plo'], PL: ['vel', 'msb'] } }),
  J('CONTRA-02', 'Dupla de avançados em V', 'contra_ataque', 'ATQ_FINALIZACAO', 13, 0.6, 5, true, { accoes: { PL: { ATACAR_PROFUNDIDADE: 2.2, OCUPAR_AREA: 1.8 } }, opcoes: { PASSE_PROGRESSIVO: 1.6, REMATAR: 1.2 }, receptores: { PL: 1.8 }, atributos: { PL: ['msb', 'fin', 'cmp'] } }),
  J('CONTRA-03', 'Condução do médio', 'contra_ataque', 'TRANS_DEF_ATQ', 14, 0.6, 7, true, { accoes: { EXT: { DAR_LARGURA: 2, ATACAR_PROFUNDIDADE: 1.5 } }, opcoes: { CONDUZIR: 2.2, PASSE_PROGRESSIVO: 1.3 }, receptores: { EXT: 1.6 }, atributos: { MC: ['dri', 'ace', 'dec'], MDC: ['dri', 'ace', 'dec'] } }),
  J('CONTRA-04', 'Bola longa para o corredor', 'contra_ataque', 'ATQ_CONSTRUCAO', 10, 0.7, 6, true, { accoes: { EXT: { ATACAR_PROFUNDIDADE: 2.4 } }, opcoes: { PASSE_LONGO: 2 }, receptores: { EXT: 2 }, atributos: { GR: ['pon', 'pas'], DC: ['plo'], EXT: ['vel'] } }),
  // Catenaccio
  J('CATEN-01', 'Líbero a varrer', 'catenaccio', 'DEF_ORGANIZADA', 14, 0.85, 5, false, { accoes: { DC: { COBRIR: 2.2, MARCAR: 1.4 } }, linha_m: -2, atributos: { DC: ['ant', 'pos', 'cmp', 'con'] } }),
  J('CATEN-02', 'Troca de marcação', 'catenaccio', 'DEF_ORGANIZADA', 13, 0.8, 5, false, { accoes: { DC: { MARCAR: 2 }, LAT: { MARCAR: 1.8 }, MDC: { COBRIR: 1.5 } }, atributos: { DC: ['teq', 'con', 'lid'], LAT: ['teq', 'con'] } }),
  J('CATEN-03', 'Contra-golpe a três', 'catenaccio', 'TRANS_DEF_ATQ', 11, 0.85, 6, true, { accoes: { PL: { APOIO_FRONTAL: 2, ATACAR_PROFUNDIDADE: 1.5 }, MO: { ATACAR_PROFUNDIDADE: 1.6 }, LAT: { ATACAR_PROFUNDIDADE: 1.3 } }, opcoes: { PASSE_LONGO: 1.8, ALIVIAR: 1.3 }, receptores: { PL: 2 }, atributos: { PL: ['for', 'cab', 'vel'] } }),
  J('CATEN-04', 'Bola parada defensiva em bloco', 'catenaccio', 'BOLA_PARADA', 11, 0.9, 40, false, { atributos: { DC: ['mar', 'imp', 'for', 'cab', 'pos'], LAT: ['mar', 'imp'], MDC: ['mar', 'imp'] } }),
  // Jogo Directo
  J('DIRETO-01', 'Alvo e queda', 'jogo_direto', 'ATQ_CRIACAO', 9, 0.85, 6, true, { accoes: { PL: { APOIO_FRONTAL: 2.2 }, MC: { APOIO_FRONTAL: 1.5, OFERECER_APOIO: 1.4 }, MO: { OFERECER_APOIO: 1.6 } }, opcoes: { PASSE_LONGO: 1.6 }, receptores: { PL: 2 }, atributos: { PL: ['cab', 'for'], MC: ['msb', 'res'] } }),
  J('DIRETO-02', 'Cruzamento ao segundo poste', 'jogo_direto', 'ATQ_FINALIZACAO', 10, 0.8, 4, true, { accoes: { PL: { OCUPAR_AREA: 2.2 }, EXT: { OCUPAR_AREA: 2 }, MC: { OCUPAR_AREA: 1.4 } }, opcoes: { CRUZAMENTO: 2 }, atributos: { EXT: ['cru'], LAT: ['cru'], PL: ['cab', 'msb'] } }),
  J('DIRETO-03', 'Arremesso longo na área', 'jogo_direto', 'BOLA_PARADA', 8, 0.8, 25, true, { accoes: { PL: { OCUPAR_AREA: 2.5 }, DC: { OCUPAR_AREA: 1.6 } }, opcoes: { CRUZAMENTO: 3, PASSE_CURTO: 0.5 }, atributos: { LAT: ['llo'], PL: ['cab', 'imp'], DC: ['cab', 'imp'] } }),
  J('DIRETO-04', 'Bola nas costas do lateral', 'jogo_direto', 'ATQ_CRIACAO', 9, 0.7, 6, true, { accoes: { EXT: { ATACAR_PROFUNDIDADE: 2.6 } }, opcoes: { PASSE_LONGO: 2 }, receptores: { EXT: 2 }, atributos: { EXT: ['vel'], DC: ['plo'], MC: ['plo'], LAT: ['plo'] } }),
  // Pelas Alas
  J('ALAS-01', 'Sobreposição clássica', 'pelas_alas', 'ATQ_CRIACAO', 12, 0.85, 6, true, { accoes: { LAT: { SOBREPOSICAO: 3 }, PL: { OCUPAR_AREA: 1.6 } }, opcoes: { CONDUZIR: 1.3, CRUZAMENTO: 1.4 }, receptores: { LAT: 2 }, atributos: { LAT: ['msb', 'res', 'cru'], EXT: ['cru'] } }),
  J('ALAS-02', 'Extremo corta para dentro', 'pelas_alas', 'ATQ_FINALIZACAO', 12, 0.6, 4, true, { accoes: { LAT: { SOBREPOSICAO: 2 }, PL: { OCUPAR_AREA: 1.6 } }, opcoes: { CONDUZIR: 1.6, DRIBLAR: 1.4, REMATAR: 1.4 }, atributos: { EXT: ['dri', 'rld', 'fin'] } }),
  J('ALAS-03', 'Mudança de flanco', 'pelas_alas', 'ATQ_CRIACAO', 13, 0.6, 6, true, { accoes: { EXT: { DAR_LARGURA: 2 } }, opcoes: { MUDANCA_FLANCO: 2.5 }, atributos: { MC: ['vis', 'plo'], DC: ['vis', 'plo'], EXT: ['dri'] } }),
  J('ALAS-04', 'Recuo à entrada da área', 'pelas_alas', 'ATQ_FINALIZACAO', 13, 0.6, 4, true, { accoes: { MC: { OCUPAR_AREA: 1.8 }, MO: { OCUPAR_AREA: 1.8 } }, opcoes: { CONDUZIR: 1.5, PASSE_CURTO: 1.4 }, receptores: { MC: 1.6, MO: 1.6 }, atributos: { EXT: ['cru'], MC: ['msb', 'rld'], MO: ['msb', 'rld'] } }),
  // Futebol Total
  J('TOTAL-01', 'Troca de posições', 'futebol_total', 'ATQ_CRIACAO', 17, 0.6, 6, true, { accoes: { LAT: { OFERECER_APOIO: 1.8 }, MC: { DAR_LARGURA: 1.8 }, EXT: { APOIO_FRONTAL: 1.6 }, MO: { OCUPAR_AREA: 1.6 } }, opcoes: { PASSE_CURTO: 1.3, CONDUZIR: 1.2 }, atributos: { TODOS: ['dec', 'msb', 'teq', 'ant'] } }),
  J('TOTAL-02', 'Central avança ao meio', 'futebol_total', 'ATQ_CONSTRUCAO', 15, 0.6, 10, true, { accoes: { MDC: { EQUILIBRIO_DEFENSIVO: 2 }, MC: { OFERECER_APOIO: 1.4 } }, opcoes: { CONDUZIR: 2.5 }, atributos: { DC: ['tec', 'ptq', 'cmp'], MDC: ['pos'], MC: ['pos'] } }),
  J('TOTAL-03', 'Avançado recua, interior ataca', 'futebol_total', 'ATQ_FINALIZACAO', 15, 0.6, 5, true, { accoes: { PL: { APOIO_FRONTAL: 2 }, MC: { ATACAR_PROFUNDIDADE: 2.2 }, EXT: { ATACAR_PROFUNDIDADE: 1.6 } }, opcoes: { PASSE_PROGRESSIVO: 1.8 }, receptores: { MC: 1.6, EXT: 1.4 }, atributos: { PL: ['vis', 'pas'], MC: ['msb'] } }),
  J('TOTAL-04', 'Pressão de bloco alto com cobertura', 'futebol_total', 'DEF_ORGANIZADA', 15, 0.7, 5, false, { accoes: { PL: { PRESSIONAR: 2.4 }, EXT: { PRESSIONAR: 1.8 }, MC: { PRESSIONAR: 1.5, MARCAR: 1.5 }, MDC: { COBRIR: 1.6 } }, linha_m: 5, atributos: { TODOS: ['ant', 'teq', 'res'] } }),
  // Bloco Médio-Baixo
  J('BLOCO-01', 'Deslizar em bloco', 'bloco_medio_baixo', 'DEF_ORGANIZADA', 13, 0.8, 6, false, { accoes: { MC: { FECHAR_LINHA_PASSE: 2 }, EXT: { COBRIR: 1.5 }, MDC: { COBRIR: 1.4 } }, atributos: { TODOS: ['con', 'teq', 'pos'] } }),
  J('BLOCO-02', 'Armadilha de fora-de-jogo', 'bloco_medio_baixo', 'DEF_ORGANIZADA', 14, 0.6, 2, false, { linha_m: 5, atributos: { DC: ['lid', 'con'], LAT: ['con'] } }),
  J('BLOCO-03', 'Passe vertical de saída', 'bloco_medio_baixo', 'TRANS_DEF_ATQ', 10, 0.8, 7, true, { accoes: { PL: { APOIO_FRONTAL: 2 }, EXT: { ATACAR_PROFUNDIDADE: 1.8 } }, opcoes: { PASSE_PROGRESSIVO: 1.5, CONDUZIR: 1.2, PASSE_LONGO: 0.8 }, receptores: { PL: 1.8, EXT: 1.4 }, atributos: { MC: ['pas'], MDC: ['pas'], PL: ['vel', 'for'] } }),
  J('BLOCO-04', 'Bola parada ofensiva de cabeça', 'bloco_medio_baixo', 'BOLA_PARADA', 10, 0.6, 40, true, { variante: 'primeiro_poste', atributos: { EXT: ['cru'], LAT: ['cru'], MC: ['cru'], DC: ['cab', 'imp'], PL: ['cab', 'imp', 'fin'] } }),
];

/** Apresentação por lances (secção 2.2, modelo FM). Tempos em s de jogo. */
export const LANCES = {
  /** Um lance começa no início da sequência, no máximo `antes_max` s antes do momento-chave, e acaba `depois` s depois
   *  (num golo, `depois_golo`). Uma bola parada mostra-se desde `antes_bola_parada` s antes do toque. */
  antes_max: 10, antes_min: 5, depois: 2.5, depois_golo: 4, antes_bola_parada: 6,
  /** Jogo corrido (resumo alargado): no máximo 1 sequência de construção a cada `corrido_janela_s` (entre as com mais
   *  passes, ≥ `corrido_passes`), mostrada até `corrido_max_s`. Nos highlights é tempero, não o prato principal. */
  corrido_janela_s: 900, corrido_passes: 5, corrido_max_s: 12,
  /** Fracção mínima do tempo mostrado em jogo corrido (resumo alargado). */
  corrido_min: 0.1,
  /** Pontuação de importância. */
  pontos: { golo: 100, penalti: 90, vermelho: 85, poste: 62, remate_perigoso: 60, defesa_dificil: 55, contra_ataque: 50, livre_directo: 45, remate_enquadrado: 35, canto: 30, cruzamento_perigoso: 30, amarelo: 25, corte_area: 20 },
  /** Remate perigoso (prioridade alta): xG ≥ isto; defesa difícil: remate com xG ≥ isto defendido. */
  xg_alto: 0.15, xg_defesa: 0.08,
  /** Contra-ataque: recuperação antes de x (referencial de quem ataca) e remate/cruzamento até s segundos depois. */
  contra_x: 50, contra_s: 12,
  /** Replay dos golos (s antes do golo, a 0,5×). */
  replay_s: 5, replay_vel: 0.5,
  /** Highlights: entre lances, corte directo (o resto do jogo não se vê) — um cartão com o minuto e o marcador
   *  durante `corte_s` segundos reais, e começa o lance seguinte. */
  corte_s: 1.5,
  /** Orçamento do "Resumo alargado" (min reais a 1×, com replays e cortes) e a tolerância. */
  orcamento_min: 4, tolerancia_min: 0.5,
};
