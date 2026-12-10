// Editor de base de dados (Prompt 17; DECISIONS 275). Números, limites e avisos.

/** Palavra-passe do editor: só o hash SHA-256 (nunca o texto). É uma tranca contra toques acidentais, não segurança real. */
export const EDITOR_SENHA_SHA256 = '8ca93f808c34dbd9f5b1c99c9f7676d495bce0272ec0b5a082e3d523e9f70e45';

export const EDITOR = {
  /** Foto: quadrado em WebP (lado em px e qualidade). */
  foto: { lado: 256, qualidade: 0.85, tipo: 'image/webp' },
  /** Avisos (não bloqueios): o editor deixa gravar na mesma. */
  avisos: { altura: [150, 205], idade: [15, 45], imc: [17, 30], atributoAcimaDoClube: 6 },
  /** Limites absolutos dos campos. */
  limites: { atributo: [1, 20], altura: [120, 230], peso: [35, 150], potencial: [1, 100], pe: [1, 20] },
  /** Resultados por página na lista (a lista é paginada, não renderiza o mundo todo). */
  porPagina: 50,
  /** Em carreira, o potencial só se edita depois de desbloquear à parte (decisão do utilizador). */
  potencialBloqueadoEmCarreira: true,
} as const;
