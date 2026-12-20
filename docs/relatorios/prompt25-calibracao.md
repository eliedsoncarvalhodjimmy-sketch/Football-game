# Prompt 25 — Calibração do valor de mercado

Só agregados. Os valores por jogador (anexo, amostra de 30, top 100) estão em `docs/relatorios/privado/prompt25-calibracao-medidas.md` (não versionado). O ficheiro de validação (`data/validacao/`) e a referência (`data/referencia/`) também não são versionados.

## Método

- **Modelo log-linear** (`src/mercado/valorModelo.ts`, coeficientes em `src/config/valorModelo.json`, gerado por `scripts/valor25.ts calibracao`). Os termos são:
  - segmentos do ln(ranking mundial por OVR) e um termo «elite» 200/(200+rank);
  - curvas por idade **interpoladas** entre centros de grupo (sem saltos nos aniversários): idade, idade×elite e idade×força da liga;
  - potencial × diferença PA−CA, que desvanece até aos 26,5 anos;
  - anos de contrato, interpolados (sem degrau a 1 de Julho);
  - posição e posição×elite, liga, escalão do clube (e clube×jovem) e internacionalizações.
- **Ajuste:**
  - mínimos quadrados ponderados com limites (KKT), por exemplo GR de elite ≤ −1,9;
  - penalização de suavidade nas curvas;
  - depois, 6 ciclos de **mapa de distribuição** (quantis, nós até ao top 1) → raking das medianas (posição, clube, liga) → ajuste de elite ao anexo.
- **Guarda:** clube × visibilidade × forma limitado a [0,7; 1,35]. A liga fica fora da guarda (é estrutural).
- **Dataset:**
  - 10 916 jogadores ligados por nome e nascimento ao Transfermarkt (CC0, até 6/7/2026);
  - mais 75 casos do anexo (20/12/2026) e 30 casos de controlo.

## Resultados globais

| Medida | Resultado | Critério |
|---|---|---|
| Spearman | **0,884** | ≥ 0,92 (tecto informativo: o valor do próprio FM27 dá 0,812) |
| Razão jogo/real, mediana | 1,00 (P10 0,42, P90 2,44) | — |
| Percentis do valor: P10 / P50 / P90 | 0,2 / 1,0 / 10 M€ (real 0,1 / 1,0 / 10) | ±15% (o P10 falha por arredondamento a 0,1 M€) |
| Top 100 real: mediana do desvio | −7% | ±10% ✔ |
| Top 100: dentro de ±20% | 45 de 100 | todos ✘ |
| Top 100: acima de 300 M€ | 0 | 0 ✔ |
| Anexo: mediana do desvio / do \|desvio\| | −3% / 22% | — |
| Anexo: dentro de ±10% / ±20% | 15 / 35 de 74 | todos ✘ |
| Outros 30: dentro de ±15% | 7 de 30 (mediana \|desvio\| 27%; antes 47%) | todos ✘ |
| Guarda-redes no top 75 | 0 (o primeiro está em #102) | 0 ✔ |

## Medianas por grupo (M€, real → jogo)

| Grupo | N | Real | Jogo | Desvio |
|---|---|---|---|---|
| **Por idade** | | | | |
| 22–24 | 2417 | 1.0 | 1.2 | +20% |
| 25–27 | 2578 | 1.5 | 1.6 | +7% |
| 28–30 | 2225 | 1.5 | 1.6 | +7% |
| 31+ | 2390 | 0.6 | 0.6 | -4% |
| ≤21 | 1306 | 0.7 | 0.6 | -11% |
| **Por posição** | | | | |
| DC | 1940 | 1.0 | 1.0 | +0% |
| EXT | 1820 | 1.2 | 1.3 | +8% |
| GR | 1142 | 0.5 | 0.5 | +11% |
| LAT | 1688 | 1.0 | 0.9 | -5% |
| MC | 1293 | 1.3 | 1.2 | -8% |
| MDC | 972 | 1.2 | 1.3 | +8% |
| MO | 713 | 1.2 | 1.3 | +8% |
| PL | 1348 | 1.1 | 1.2 | +9% |
| **Por escalão de liga** | | | | |
| resto | 5907 | 0.6 | 0.6 | +0% |
| secundaria | 2938 | 1.5 | 1.3 | -17% |
| top5 | 2071 | 7.5 | 7.5 | +0% |
| **Por escalão do clube** | | | | |
| gigante | 390 | 18 | 19 | +6% |
| grande | 693 | 7.5 | 7.5 | +0% |
| médio | 1825 | 3.5 | 3.3 | -6% |
| pequeno | 8008 | 0.7 | 0.7 | +4% |
| **Por anos de contrato** | | | | |
| 1–2 | 3362 | 0.5 | 0.5 | -10% |
| 2–3 | 3188 | 1.0 | 0.9 | -7% |
| 3+ | 4360 | 2.5 | 2.5 | +0% |

**Ligas (individualmente):** a maioria está dentro de ±10% (por exemplo ENG1 +5%, ESP1 0%, GER1 0%, FRA1 −1%, ITA1 +14%, BRA1 −5%, TUR1 −6%). Os desvios maiores são USA1 (−25%) e POR1 (+20%), e ligas com N < 50, onde a mediana é ruidosa. O −17% das «secundárias» é um efeito de agregação: liga a liga, a maior parte está dentro de ±8%.

**Células posição × idade × escalão de liga:** 73 de 120 ficam fora de ±10%. Com N ≥ 150, ficam 8 de 19. Com N ≈ 50, só o erro amostral da mediana já é cerca de ±12%. A regressão comprime a dispersão dentro de cada célula, o que desloca a mediana quando a célula é assimétrica.

**Amostra de 30 por grupo:**
- jovens de potencial alto: −13%;
- topo: −10%;
- veteranos ≥ 31: +71% (a maior falha restante: o mercado real desconta os veteranos de elite mais do que o OVR deixa ver).

## Actualização trimestral

- Meses: Setembro, Dezembro, Março e Junho.
- Suavização: 0,6 do novo e 0,4 do anterior.
- Variação máxima: ±8%, ou ±25% com gatilho (lesão, salto de OVR, mudança de clube, contrato a acabar, forma).
- Âncora: no máximo 15% quando o preço pago fica dentro de [0,7; 1,5] × valor.
- Banda morta: 3%.
- O ranking de referência é fixo por época (calculado em Setembro).

Dinâmica do top 100 numa época simulada (dados reais), em percentagem igual / sobe / desce:

| Mês | Igual | Sobe | Desce |
|---|---|---|---|
| Setembro | 59 | 23 | 18 |
| Dezembro | 45 | 39 | 16 |
| Março | 48 | 29 | 23 |
| Junho | 23 | 17 | 60 |

O alvo é ~50–60 / 25–30 / ~15. Em Junho há uma descida concentrada, por duas razões: o ruído mensal do OVR e o fim do bónus de potencial de quem faz anos.
