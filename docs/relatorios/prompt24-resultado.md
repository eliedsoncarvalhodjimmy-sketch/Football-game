# Prompt 24 — Resultado: classes juvenis e intakes realistas

## O que mudou

- **Passo A: classe nacional** (`src/academia/classeNacional.ts`). Cada país tem uma classe anual:
  - universo de Poisson (coorte × cultura × k);
  - factor de geração AR(1), com ouro, boa, normal e fraca;
  - PA em t de Student (5 graus de liberdade), truncado em [−2; 2,85] desvios.
- **Passo B: captação (draft)** (`src/academia/juventude.ts`, `draftar`). Os candidatos com PA ≥55 são distribuídos pelos clubes por ordem de PA:
  - cada clube vê o PA com ruído do seu scouting;
  - aborda o jovem se o PA percebido passar o seu limiar;
  - o jovem escolhe por softmax (reputação, liga, campos, oportunidade, dinheiro, proximidade);
  - há a joia local (3–6%), a regra FIFA dos menores (art. 19) e as vagas clip(3–16);
  - a massa (PA <55) preenche o resto;
  - a realização é 0,82 + 0,18 × qualidade de formação.
- **O clube do utilizador** entra no mesmo draft. A página «Classes juvenis» mostra os jovens que não conseguimos captar.
- **Países sem liga.** Só se materializam os captados e os de PA percebido ≥55, que vão para o pool exterior (máximo 500 por ano).
  - Saem do radar aos 20 anos.
  - Há descoberta tardia (5%, PA ≥70).
- **Diáspora.** Quotas por país de formação, elegibilidade por pai/avô/residência, vínculo por jogo oficial e troca única.
  - Os passaportes contam como não estrangeiro.
- **Editor.** Nova secção «País (juventude)», com reposição de valores.
- **UI.** Separador «Classes juvenis» nas Selecções, e cartão de formação e elegibilidade na ficha do jogador.
- **Notícias.** Gerações de ouro, jovens de topo e escolhas de selecção.
- **Configuração.** Em `src/config/juventude/`: `juventude.json`, `heranca.json`, `elegibilidade.json`, os CSV e `dados.json`.

## Testes (`tests/juventude.test.ts`: 50 épocas × 3 sementes, modo gerado)

| Teste | Alvo | Medido |
|---|---|---|
| 1. Raridade por época | ≥90: 4–10 · ≥85: 25–50 · ≥80: 120–250 · ≥70: centenas a ~1500 | 5,7 · 41,7 · 174 · 1 040 |
| Volume PA ≥55 nos clubes | 3 006 ± 15% | 3 014 |
| 2. Concentração top-10 (PA ≥85) | 45–65% | 48,0% |
| 2. 100 mais pequenos com joia em 10 épocas | ≥8% | 10,5% (decil do país; 6,7% com o decil mundial) |
| 3. Corr. parcial campos × PA base | ≈0 | 0,076 |
| 3. Corr. parcial campos × PA realizado | 0,15–0,35 | 0,226 |
| 4. Gerações de ouro | ~5% | 4,36% |
| 5. Utilizador × IA (KS) | p > 0,05 | p = 0,873 |
| 6. Países sem liga: candidatos captados | uma parte, sem explosão | 11,2% |
| 7. Herança (±20% da quota) | 12 países | FRA 30,6 · SUI 33,4 · BEL 31,9 · NED 28,5 · GER 20,8 · AUT 23,6 · USA 18,4 · ENG 15,2 · DEN 13,5 · POR 10,7 · ESP 8,2 · ITA 8,9 |
| 7. Vínculo e troca única | regras | ok |
| 8. Draft anual: tempo e determinismo | — | 451 ms (teste completo); a mesma semente dá o mesmo resultado |

## Antes e depois (quantis do potencial no intake, mesma escala)

- **Antes:** p10 31 · p50 49 · p90 73 · p98 85 · p99,9 98.
- **Depois:** 32 · 51 · 74 · 91 · 98.
- A raridade do teste 1 está na escala PA da classe (0–100 do prompt). O potencial do jogo vem do PA pela tabela `escala.nos`, ajustada por quantis, para a distribuição no jogo ficar como antes e as outras mecânicas (cortes, valores, ratings) não se desequilibrarem.

## Lacunas

Ver `prompt24-lacunas.md`.
