// Editor de base de dados (Prompt 17; DECISIONS 275). Números, limites e avisos.

/** Palavra-passe do editor: só o hash SHA-256 (nunca o texto). Pede-se sempre, ao abrir o editor; guardar ou sair volta a
 *  trancar. É uma tranca contra toques acidentais, não segurança real. */
export const EDITOR_SENHA_SHA256 = '7714d19d0dae30cd54dbcab1d527ac41c5df06ad23ca57844c6e77871861d4bf';

export const EDITOR = {
  /** Foto: quadrado em WebP (lado em px e qualidade). */
  foto: { lado: 256, qualidade: 0.85, tipo: 'image/webp' },
  /** Avisos (não bloqueios): o editor deixa gravar na mesma. */
  avisos: { altura: [150, 205], idade: [15, 45], imc: [17, 30], atributoAcimaDoClube: 6 },
  /** Limites absolutos dos campos. */
  limites: { atributo: [1, 20], altura: [120, 230], peso: [35, 150], potencial: [1, 100], pe: [1, 20] },
  /** Treinador, staff e clube (Paragem 2): máximo dos valores em euros e da capacidade do estádio. */
  limitesEntidade: { dinheiro: 5e9, capacidade: 150_000 },
  /** Resultados por página na lista (a lista é paginada, não renderiza o mundo todo). */
  porPagina: 50,
  /** Em carreira, o potencial só se edita depois de desbloquear à parte (decisão do utilizador). */
  potencialBloqueadoEmCarreira: true,
  /** Registo de alterações (Paragem 3): entradas guardadas (as mais antigas saem) e linhas mostradas por pesquisa. */
  registoMaximo: 5000,
  registoLinhas: 300,
  /** Ficheiro de edições: versão do formato da app e tipos aceites na importação. */
  ficheiro: { versao: 1, tipoApp: 'futceo_edicoes_app', tipoArtefacto: 'futceo_edicoes' },
} as const;
