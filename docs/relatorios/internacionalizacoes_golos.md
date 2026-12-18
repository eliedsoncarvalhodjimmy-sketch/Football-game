# Internacionalizações e golos por jogador (18/12/2026)

## 1. Colunas do CSV do FM27
O `futceo_jogadores_fm27.csv` (76 colunas) **não tem** jogos de carreira, golos de carreira, internacionalizações nem golos pela selecção; `selecoes_fm27.json` só traz seleccionadores. A única coluna aceite é a `internacionalizacoes` opcional dos pacotes (Prompt 6B), que o FM27 não preenche.
Por isso, jogos, golos e assistências pelo clube e golos pela selecção **contam a partir de zero**, desde o início do jogo. As internacionalizações iniciais continuam as estimadas no Prompt 6B (idade e lugar entre os melhores do país), marcadas «est.».

## 2. Regras
- **Clube (jogos oficiais):** liga, play-offs, barragens, taças, supertaças e provas europeias (com qualificações).
- **Selecção A:** qualificações do Mundial e do Europeu, Mundial, Europeu, Copa América, CAN, Taça Asiática, Gold Cup, Liga das Nações e amigáveis internacionais.
- **O que não conta:** amigáveis de pré-temporada dos clubes (não são oficiais e o motor deles não tem marcadores). Não há Mundial de Clubes nem sub-21/sub-23/olímpicos no jogo.
- **Jogo:** conta quem entrou em campo (titular ou suplente usado); o suplente não usado não conta.
- **Golo:** conta com penáltis e prolongamento, mas sem autogolos (motor rápido: 3% sem marcador; motor 2D: o último toque é do adversário) nem penáltis do desempate.
- **Um fecho por jogo:** `fecharJogoClube` em `Temporada.simularOnze` (todos os jogos de clubes, motor rápido e 2D) e `fecharJogoSelecao` em `MundoSelecoes.jogar`. O jogo fica marcado e um segundo fecho não conta.

## 3. Armazenamento, gravação e tempos
- **PlayerStore:** cJogos, cGolos, cAssist e selGolos (Uint16); eSelJogos e eSelGolos (Uint8). São 10 bytes por jogador.
- **Registo por época** (`CarreiraEpocas`): uma linha de 19 bytes por jogador e época em que jogou.
- **Base completa FM27 (64 149 jogadores):** o PlayerStore gravado passa de 19,29 para 19,96 MB (**+0,67 MB**, medido com um campo a mais que entretanto saiu: agora +0,61 MB). O registo por época soma cerca de 0,5–0,7 MB por época (≈ 30 000 jogadores com jogos; é uma estimativa). A gravação de comandos não muda.
- **Tempos FM27** (duas corridas de cada, mesmos resultados nas duas versões):
  - arranque: 6,3–6,8 s antes, 6,2–6,9 s depois;
  - semana do mundo: média 2,8–3,0 s antes, 2,9–3,2 s depois;
  - semana com o jogo 2D do utilizador: 12,1–13,2 s antes, 12,6–14,3 s depois.
  - A diferença é ruído: o perfil desta semana mostra o Motor2D e o recolector de lixo, nada do código novo.
- **Tempos gerado:** arranque 3,1 → 2,7 s; semana média 1,69 → 1,82 s.
- **Gravações antigas:** abrem sem erro. Uma gravação de outra versão refaz-se pelos comandos, e a contagem começa do zero como num jogo novo. O estado semanal só se usa na mesma compilação. Numa gravação antiga, a ficha mostra o que se jogou desde o início da carreira.

## 4. Interface
- **Ficha do jogador, secção «Carreira»:** totais pelo clube, a linha «Selecção (país): X jogos, Y golos» e uma tabela por época (clube e selecção), com a época corrente em destaque.
- **Convocatórias (Selecções):** internacionalizações e golos pela selecção, com «est.» quando há estimativa.
- **Competições → Rankings:**
  - melhores marcadores de sempre, mais internacionalizações e melhores marcadores das selecções;
  - na carreira ou nesta época;
  - filtro pela liga escolhida, pelos jogadores do país dela ou o mundo.
- **Imprensa:** só marcos redondos (50/100/150 jogos pela selecção; 100…500 golos de carreira; 25…100 golos pela selecção) e recordes de golos de selecção, no máximo 3 por semana.

## 5. Influências
Os números só pesam onde já pesavam: as internacionalizações entram na visibilidade do valor de mercado. Propostas, **não implementadas**:
- moral +1 num marco;
- reputação do jogador e procura de camisolas nos recordistas;
- «capitão da selecção» com peso na liderança;
- prémio de carreira ao retirar.

## 6. Testes (`tests/carreira.test.ts`)
- **Jogo conhecido:** clube e selecção somam o que o jogo teve, só uma vez.
- **Autogolo e desempate:** o autogolo no motor 2D não tem marcador; os penáltis do desempate não entram.
- **Semanas do mundo até 20/10/2026:**
  - todos os jogos fecham;
  - carreira = época, jogador a jogador;
  - mais de 100 suplentes usados contam;
  - internacionalizações = jogos em que entrou;
  - os convocados que ficaram no banco não ganham nada.
- **Recarregar a meio:** recarregar a gravação a meio não conta a dobrar.
- **Época inteira:** golos dos jogadores = golos dos jogos − autogolos (1–6%); o registo da época guarda as linhas.

## 7. Exemplos (modo gerado, ecrã da ficha a 25/11/2026)
Os exemplos com jogadores reais do FM27 ficam em `docs/relatorios/privado/internacionalizacoes_golos_fm27.md` (dados privados, fora do repositório).

| Exemplo | Jogador | Pos., idade | País | Clube: carreira | Selecção: carreira | Épocas |
|---|---|---|---|---|---|---|
| Avançado de topo (mais golos de carreira) | Jack Fairstone | PL, 20 | ENG | 20 j, 24 g, 2 a | 9 j, 5 g (est.) | 2026/27 Brackcombe Town: 20 j 24 g; sel. 6 j 5 g |
| Melhor marcador da época | Jack Fairstone | PL, 20 | ENG | 20 j, 24 g, 2 a | 9 j, 5 g (est.) | 2026/27 Brackcombe Town: 20 j 24 g; sel. 6 j 5 g |
| Guarda-redes mais internacional | Bruno Valinho | GR, 39 | POR | 19 j, 0 g, 0 a | 138 j, 0 g (est.) | 2026/27 Atlético de Torre de Carvide: 19 j 0 g; sel. 6 j 0 g |
| Jogador mais internacional | Bruno Valinho | GR, 39 | POR | 19 j, 0 g, 0 a | 138 j, 0 g (est.) | 2026/27 Atlético de Torre de Carvide: 19 j 0 g; sel. 6 j 0 g |
| Melhor marcador pelas selecções | Abdoulaye Ndié | MC, 30 | COD | 20 j, 3 g, 4 a | 74 j, 10 g (est.) | 2026/27 CF Alcormonte: 20 j 3 g; sel. 5 j 10 g |
| Jovem com a 1.ª internacionalização | Karim Ben Rachidi | ED, 18 | EGY | 18 j, 4 g, 5 a | 2 j, 0 g (est.) | 2026/27 Olympique Dar Ghaba: 18 j 4 g; sel. 2 j 0 g |
| Defesa-central com mais jogos | Jordan Hartstone | DC, 25 | ENG | 23 j, 0 g, 0 a | 0 j, 0 g | 2026/27 Thornminster United: 23 j 0 g; sel. 0 j 0 g |
| Médio com mais assistências na carreira | Felipe Naseira | MC, 25 | BRA | 21 j, 0 g, 12 a | 0 j, 0 g | 2026/27 Grêmio Campo do Cajueiro: 21 j 0 g; sel. 0 j 0 g |
| Golos pela selecção nesta época | Abdoulaye Ndié | MC, 30 | COD | 20 j, 3 g, 4 a | 74 j, 10 g (est.) | 2026/27 CF Alcormonte: 20 j 3 g; sel. 5 j 10 g |
| Jogador do clube do utilizador com mais jogos na época | Mathis Favet | PL, 23 | FRA | 20 j, 9 g, 0 a | 0 j, 0 g | 2026/27 Clube Desportivo de Vila do Vale: 20 j 9 g; sel. 0 j 0 g |
