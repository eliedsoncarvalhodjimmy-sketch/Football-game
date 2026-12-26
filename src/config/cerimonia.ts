// Prompt 27: cutscene da cerimónia dos prémios (Lev Yashin, Golden Boy, Bola de Ouro). Tempos em segundos (cerca de
// 4 min 20 s no protótipo aprovado), cores de cada prémio e volumes da música. A linha de tempo está em
// src/cutscene/cerimonia/guiao.ts.

export const CERIMONIA_CUTSCENE = {
  tempos: {
    abertura: 5, titulo: 4, top10: 2.5,
    /** Nomeados (por ordem alfabética, sem posições): até 5 / mais de 5. */
    nomeados_poucos: 7, nomeados_muitos: 12,
    /** Ecrãs de 10 (30.º–21.º e 20.º–11.º), com as linhas a entrar uma a uma. */
    ecra_10: 6.5, entrada_linha: 0.3,
    /** Cartão individual (10.º–4.º e os 5.º/4.º do Lev Yashin); na Bola de Ouro um pouco mais. */
    cartao: 4, cartao_bola: 4.5,
    /** Final: suspense entre três, "em terceiro lugar...", o 3.º, suspense entre dois, "o vencedor é...", o vencedor. */
    suspense_tres: 4, suspense_terceiro: 3.5, terceiro: 4.5, suspense_dois: 4, suspense_vencedor: 5,
    /** Bola de Ouro: pausas mais longas no top 3. */
    extra_bola: 1.5,
    transicao: 6, vence: 9, vence_bola: 12,
    /** O ecrã de 10 rola até ao fim a partir daqui (telemóvel). */
    rolar_depois: 2.5,
  },
  /** Acento de cada prémio: Lev Yashin prateado, Golden Boy ouro claro, Bola de Ouro ouro intenso. */
  cores: { guarda_redes: '#cfd8e6', golden_boy: '#f0d488', melhor_do_mundo: '#e8b83e' } as Record<string, string>,
  nomes: { guarda_redes: 'Prémio Lev Yashin', golden_boy: 'Golden Boy', melhor_do_mundo: 'Bola de Ouro' } as Record<string, string>,
  subtitulos: { guarda_redes: 'Melhor guarda-redes', golden_boy: 'Os 30 melhores sub-21', melhor_do_mundo: 'O top 30' } as Record<string, string>,
  /** Volume da música (fracção do canal das cutscenes): normal, suspense, revelação, transição. */
  volume: { normal: 0.85, suspense: 0.22, vence: 0.6, transicao: 0.3 },
  /** Emblema do clube (px): linhas e nomeados; cartão do jogador (o tamanho no ecrã está também em estilo.css). */
  emblema: { linha: 18, cartao: 40 },
  /** Partículas na revelação (0 com prefers-reduced-motion). */
  particulas: { vencedor: 140, vencedor_bola: 320 },
  /** localStorage: o passo em que a cerimónia ia (retoma no mesmo bloco) e as cerimónias já vistas. */
  chave_progresso: 'futceo:cerimonia',
};
