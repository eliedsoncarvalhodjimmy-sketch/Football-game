# Prompt 16 — Imprensa, NXGN 50, Romano, Deadline Day e direcção dos clubes

Contexto: lê primeiro os Prompts 3 (donos, IA, staff), 4 (mercado, scouting), 5 (jornada, notícias, relatório semanal), 6 (IA de mercado por necessidade), 7 (staff) e 12 (finanças). Isto EXTENDE o que já existe; não dupliques sistemas. Onde já houver notícias ou relatório semanal, reaproveita e melhora.

Regras gerais
- Tudo determinístico (RNG com semente), sem rede e sem IA em tempo real: textos por modelos com variantes (ficheiro de i18n), preenchidos com dados reais do motor.
- Sem custo na semana mundial: usa resultados e eventos que o motor já produz; nada de simular extra. Corre o benchmark antes e depois (limite do Prompt 5 mantém-se).
- Nomes reais de pessoas e marcas (Fabrizio Romano, "NXGN 50") ficam em `config/nomes_reais.json` com alternativa genérica. No modo publicável (`DATA_SOURCE = gerado`) usa SEMPRE as alternativas ("Fabio Rossi, jornalista de mercado", "Next 50") e nunca fotos reais. A frase "Here we go!" é só tom; não copies textos reais de ninguém.
- Armazenamento: guarda para sempre só o que é pequeno (listas NXGN, top 50 por janela, resumos); o resto entra na poda do Prompt 5.
- Cada bloco acaba com paragem: mostra o que funciona, números, pendências, e espera a minha aprovação.

## BLOCO A — Direcção dos clubes (base de tudo)
1. Cada clube tem Presidente e Director Desportivo (DD). Usa os dados importados (`presidente_fm27`, staff FM27 com função de director desportivo, quando existir); onde faltar, gera e marca "gerado". Não inventes treinadores reais.
2. Presidente: arquétipo (ambicioso, financeiro prudente, tradicionalista, vaidoso/mediático, formador). Define orçamento de mercado, tolerância à dívida (liga com Prompt 12), paciência com o treinador, resposta a ofertas pelos ídolos, e dá-me/dá objectivos e pressão (modo Director).
3. DD: atributos (negociação, rede de scouting, olho para jovens, planeamento, adaptação ao estilo do treinador). Transmite as necessidades do plantel (Prompt 6) ao mercado e conduz as negociações da IA: um DD bom consegue preços melhores e acha pechinchas; um mau paga a mais, perde alvos e aceita mal.
4. IA dos clubes: presidente e DD entram no plano de plantel de cada clube e nas decisões de despedir treinador, vender o ídolo, aceitar ofertas, renovar, pedir empréstimos. Cada decisão guarda o "porquê" (para o relatório e para as notícias).
5. Para mim: ecrã do clube com Presidente e DD (nome, perfil, reputação, histórico). No modo Director, reuniões periódicas com o presidente; no modo Dono, o DD e o treinador são contratados por mim. Presidentes e DD também mudam (despedimento, reforma, compra do clube).
6. Testes: mesmo clube com DD fraco vs forte ao longo de 5 épocas (preços, qualidade das contratações); nenhum clube sem presidente ou DD.

## BLOCO B — Scouting: NXGN 50 e conselhos dos olheiros
1. NXGN 50: lista de 50 jovens mais promissores do mundo, publicada a 1 de Agosto de cada época (data em config; IDADE MÁXIMA DECIDIDA: 18 anos a 1 de Agosto; inclui jogadores do pool exterior). Ranking = potencial, nível actual, trajectória e minutos, com ruído pequeno e determinístico. Cobre todo o mundo do jogo, incluindo o pool exterior.
2. A lista é pública: mostra nome, idade, posição, clube, país e posição no ranking; NUNCA mostra o potencial exacto (o meu nevoeiro mantém-se: os detalhes só aparecem se os meus olheiros o conhecerem). Histórico de listas anteriores, quem subiu e desceu, quem falhou. Entrar na lista dá visibilidade: sobe o valor de mercado e o interesse de clubes de forma limitada (config) e gera notícias.
3. Feedback e conselhos dos olheiros: relatório semanal e relatórios por jogador visto, com o nível de confiança ligado à qualidade do olheiro (Prompt 4). Tipos: recomendação de contratar (porquê, preço sugerido), aviso (caro demais, atributo oculto preocupante, lesões), alternativa mais barata, jogador do meu plantel a perder valor, janela de oportunidade (contrato a acabar, clube em crise). Os conselhos podem estar errados com a taxa que o olheiro permite; não há conselhos perfeitos.
4. Caixa de entrada de scouting com filtros (posição, idade, país, orçamento) e acção directa: seguir, propor ao treinador, abrir negociação.
5. Testes: a precisão média dos conselhos sobe com a qualidade dos olheiros; a lista NXGN não revela o potencial exacto; 10 listas seguidas têm mistura realista de países e posições.

## BLOCO C — Imprensa
1. Botão Imprensa ao lado do Calendário, com contador de itens novos. Dentro: Notícias, Rumores, Relatório semanal, Resultados da jornada, Destaques (cada um com a sua separação).
2. Relatório semanal da imprensa (por semana de jogo, mais curto fora de época): equipa e jogador da semana, resultado surpresa, luta pelo título, descida e Europa, crises (treinador em risco, presidente a falar), movimento de mercado, lesões graves, e como a imprensa avalia o meu clube. Cada item liga ao ecrã respectivo.
3. Fim de cada jornada: ecrã com TODOS os resultados das outras equipas da minha liga (e selector para ver outras ligas e copas) e os destaques da imprensa: goleada, hat-trick, expulsões, derbis, treinadores despedidos, golos importantes, recordes. Só resultados e eventos que o motor já guarda.
4. Reuniões de imprensa e conferências: se já existirem no jogo, ligam aqui; se não, deixa só o gancho (não implementes as conferências agora; pergunta-me).
5. A imprensa reage à realidade: o tom depende da forma, da posição, das expectativas do clube e da pressão (Prompt 5 secção 3). Não inventa factos que não aconteceram, salvo rumores marcados como rumores.
6. Testes: nenhum texto com campos por preencher; variedade (sem a mesma frase duas semanas seguidas); cada destaque corresponde a um evento real.

## BLOCO D — Mercado em directo: Romano, Top 50 e Deadline Day
1. Anunciante de transferências: o jornalista "Fabrizio Romano" (alternativa genérica no modo publicável) publica rumores e confirmações a partir dos estados REAIS das negociações da IA (Prompt 4/6): interesse, conversas, oferta, acordo verbal, exames, oficial. Taxa de rumores errados em config (por defeito 10 a 15%, marcados depois como "caiu"). O jornalista tem credibilidade própria: nunca mente nas confirmações finais.
2. "Here we go!": só nas contratações relevantes. CRITÉRIO DECIDIDO: (a) jogador com OVR acima de 84, ou (b) jovem de potencial enorme (limiar em config, sobre o potencial real, não o que eu vejo) que vai para um clube grande (limiar de reputação em config), quando o acordo está fechado a nível pessoal. Aparece como notificação e no feed da Imprensa, com o cartão do jogador. Não abuses: máximo por semana em config.
3. As minhas negociações aparecem também no feed quando o jornalista "descobre" (com atraso e sem revelar tudo), e posso ter fugas de informação que afectam o preço.
4. Top 50 das maiores contratações da janela: tabela por janela com jogador, idade, posição, valor (fixo + bónus garantidos), clube de origem, clube comprador, contrato, e a informação do jogador que eu conheço (nevoeiro). Empréstimos ficam fora (lista própria opcional). Histórico de todas as janelas a contar de 2026/27, filtro por época e janela, e recorde absoluto.
5. Deadline Day: no último dia de cada janela (a seguir à data em config), modo especial hora a hora (por exemplo de manhã a meia-noite). Feed em directo, contagem decrescente, contratações de última hora, negócios que caem por segundos, empréstimos, jogadores livres, clubes em pânico a pagar acima. Concentra uma fatia da janela neste dia (faixa em config, ligada ao pico do Prompt 4 secção 31). Eu posso fechar negócios até ao fim; fora de tempo, fico sem o jogador. Resumo do dia no fim.
6. Testes: Romano só anuncia o que acontece (excepto a taxa de rumores errados declarada); o Top 50 bate com o registo de transferências; a janela tem pico no Deadline Day; benchmark da janela dentro do limite do Prompt 5.

## PARAGENS
- A: Direcção dos clubes: exemplos de 6 clubes, comparação DD fraco vs forte, regressão das 6 sementes.
- B: NXGN 50 (uma lista e histórico) e relatórios de olheiros.
- C: Imprensa: botão, relatório semanal, ecrã de resultados da jornada, exemplos de textos.
- D: Mercado em directo: Romano, Top 50, Deadline Day de uma janela completa, benchmark.
No fim: DECISIONS.md actualizado, docs/relatorios/ com os relatórios, testes verdes, commit por bloco.

## Perguntas que me deves fazer (não decidas sozinho)
1. Se queres conferências de imprensa agora ou mais tarde.

## Imagens do anunciante (uso privado)
Pasta `romano/` (fora do repo, no Drive + .gitignore, como os logos): `romano_perfil.jpg` é a foto de perfil do anunciante no feed e no ecrã Imprensa; `romano_herewego_1.jpg` e `romano_herewego_2.jpg` ilustram as notícias "Here we go!" (alterna entre as duas, determinístico por id da transferência). Recorta em círculo/quadrado, 256 px, WebP, sem esticar. Carregamento opcional: se faltarem, ou no modo publicável (`DATA_SOURCE = gerado`), usa um avatar genérico (silhueta) e o nome alternativo. Nunca incluir estas fotos no build publicável.
