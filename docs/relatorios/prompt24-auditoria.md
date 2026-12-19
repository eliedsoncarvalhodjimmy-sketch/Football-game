# Prompt 24 — Auditoria do que existia (antes das alterações)

Feita antes de mexer no código. Cobre os jovens novos (newgens), o intake, o scouting de jovens, as nacionalidades e as selecções.

## 1. Intake (Prompt 4 §3.3 e Prompt 7, Bloco C)

- **Onde estava.** `src/academia/academia.ts`:
  - `Academia.mes(dia)` corria `intake(c, dia)` para todos os clubes com liga em Junho (`INTAKE.mes = 5`).
  - `intake` criava `volumeIntake(c)` jovens de 15–16 anos directamente no Sub-18.
- **Volume.** Entre 6 e 12 jovens por clube.
  - Fórmula: mínimo + (máximo − mínimo) × (0,4 × dimensão do país + 0,3 × academia/10 + 0,3 × reputação/100).
- **Potencial (Prompt 7, Bloco C).** `sortearJovem(c)` sorteava um escalão da `TABELA_JOVENS` (10 escalões) e o potencial e o OVR aos 18 dentro dele.
  - As probabilidades dos escalões eram inclinadas pela qualidade do clube (`potencialMedio`: reputação, academia, coordenador, recrutamento, força juvenil do país, arquétipo).
  - Havia também a âncora da liga e o desconto dos clubes fracos.
  - Resultado: **o clube determinava o potencial do jovem.** Não havia classe nacional nem competição entre clubes pelo mesmo jovem.
- **País do jovem.** O do clube, ou um vizinho da mesma confederação com 0–20% de probabilidade (`fraccaoVizinhos`, Prompt 23, residência).
- **Distribuição medida** (modo gerado, semente 2026, 874 clubes, 3 intakes):
  - 7 566 jovens por época.
  - Potencial p10 31, p50 49, p90 73, p99 90, p99,9 98.
  - Por época: 3 006 jovens com potencial ≥55, 1 061 com ≥70, 372 com ≥80, 170 com ≥85, 84 com ≥90.
- **Outros usos do modelo antigo, que se mantêm:**
  - `iniciarClube`: arranque do mundo, Sub-18/Sub-21 iniciais.
  - `iniciarClubeFm`: completa os juniores dos clubes reais.
  - `potencialEsperado`: corte de qualidade na passagem de época (`CORTE_RELATIVO`).

## 2. Scouting de jovens

- **Missões** (`src/scouting/missoesJovens.ts`). Escolhem entre os jovens das academias do jogo no país e jovens "externos" gerados no momento.
  - Os externos usavam `sortearJovem` do clube que procura, com `clube = −2`, e ficavam disponíveis 120 dias.
- **Cobertura e precisão** (Prompt 23). `coberturaScouting(e, c)` (0–1) e `precisaoScout`: jovens 0,25 × nível + 0,75 × cobertura.
- **Aliciamento e destaques.** Os clubes maiores levam jovens de 16–18 de clubes menores do mesmo país (Julho; destaques no Inverno).

## 3. Nacionalidade, passaportes, selecções

- `PlayerStore.pais` é a nacionalidade.
- `pais2` é a segunda nacionalidade (+1), vinda dos dados reais. No modo gerado estava sempre vazia.
- Inscrição (Prompt 20): local se `pais === país do clube` ou `pais2 === país do clube`.
- Selecções (`MundoSelecoes.convocar`): os jogadores agrupavam-se por `st.pais`.
  - Não havia elegibilidade, escolha de selecção, vínculo por jogo oficial nem troca.
- Os nomes e os rostos gerados seguiam `st.pais`. Não havia diáspora.

## 4. Dados

- Não havia índice juvenil por país.
- A força juvenil vinha da força desportiva da 1.ª liga, com um bónus para 13 "exportadores" (`FORCA_JUVENIL`). Os países sem liga tinham um valor fixo (0,5).

## 5. O que o Prompt 24 substitui e o que reutiliza

- **Substitui:**
  - O intake por clube (6–12 jovens, pela tabela). Passa a haver uma classe nacional anual + um draft mundial (`src/academia/juventude.ts`).
  - O potencial atribuído pelo clube.
  - O volume pela dimensão do país (`INTAKE.minimo/maximo/volume` e `dimensao` removidos).
- **Mantém e reutiliza:**
  - As curvas de evolução (Prompt 7).
  - Os escalões, os cortes e o aliciamento.
  - As missões, agora com o pool exterior.
  - A cobertura e a precisão do scouting, os campos juvenis e a residência (Prompt 23).
  - As listas do Prompt 4 §3 (Sub-18) e a âncora das ligas.
