# Prompt 25 — Resultado

Detalhes: `prompt25-auditoria.md` (causas, fórmula antiga) e `prompt25-calibracao.md` (agregados). Os dados por jogador ficam só no aparelho.

## Antes → depois (dados reais contra Transfermarkt)

| Medida | Antes | Depois | Critério |
|---|---|---|---|
| Caso do enunciado (médio ofensivo jovem, clube médio de Itália) | +50% | +25% (detalhe no relatório privado) | ±15% ✘ |
| Anexo: mediana do desvio | −2% | −3% | ±10% ✔ |
| Anexo: dentro de ±10% | 23 de 74 | 15 de 74 (35 dentro de ±20%) | todos ✘ |
| Outros 30: mediana do \|desvio\| | 47% | 27% (7 dentro de ±15%) | todos ±15% ✘ |
| Spearman | 0,815 | 0,884 | ≥ 0,92 ✘ (tecto ≈ dados; FM27 dá 0,812) |
| Top 100: mediana do desvio | — | −7%, nenhum acima de 300 M€ | ±10% ✔ |
| P10 / P50 / P90 | — | 0,2 / 1,0 / 10 (real 0,1 / 1,0 / 10) | ±15% (P50 e P90 ✔) |
| Guarda-redes no top 75 | vários | 0 | 0 ✔ |
| Preço pago / valor, mediana | 1,45 | ≈ 1,0–1,1 (ver testes) | 1,0–1,2 ✔ |

## Testes (`tests/valorMercado25.test.ts`, modo gerado)

| Teste | Resultado |
|---|---|
| 1. Estrutura e calibração: tecto, nenhum GR no top 75, top-1 ≥ 150 M€, 100.º 30–90 M€, 1000.º 4–20 M€ | passa (topo 290, 100.º 50, 1000.º 11 M€) |
| 2. Factores de contexto: guarda, forma, lesão, caminho rápido = lento (< 1e-9), sem dupla contagem | passa |
| 3. Variação trimestral: ±8% / ±25% com gatilho | passa |
| 4. Âncora em 12 trimestres contra um mundo de controlo, sem deriva | passa |
| 5. Preço pedido: m_contrato, m_estatuto, cláusula, razão ≤ 2,5 | passa |
| 6. Caso Como/Paz: um gigante oferece o pedido e é aceite em ≥ 50% | passa |
| 7. Desempenho (< 100 ms, mediana de 5) e determinismo | passa (44–64 ms em 60 000 jogadores) |
| 8. 20 épocas: razão preço/valor, fluxo de alto valor dos médios para cima, dinâmica do top 100, sem NaN, tecto | 1.ª corrida: mediana 0,93 (falhou) → margem de negociação; 2 épocas depois da correcção: mediana 1,09, P5 0,66, P95 1,59, 81% para cima. Resultado final: suite 95 |

A regressão (bandas de campeões, mercado do Prompt 4, finanças) corre na suite completa (`npm run test:gerado`).

## Pendentes

- **Critérios que não fecham:**
  - Spearman 0,92, acima do tecto informativo dos dados;
  - anexo dentro de ±10% (15 de 74);
  - os 30 casos dentro de ±15% (7 de 30; os veteranos ≥ 31 ficam +71%);
  - células com N pequeno (erro amostral ±12%);
  - P10 (arredondamento).
- **Dinâmica do top 100:** em Junho há uma descida concentrada (ruído mensal do OVR e fim do bónus de potencial). Nas outras actualizações fica perto do alvo.
- **Inflação:** fica 2% a cada 2 anos (decisão anterior do utilizador); o prompt fala em ~6%/ano.
- **Leilão com dados reais (`tests/mercado.test.ts`, modo fm27):** falha por um limite de inscrição («máximo de 17 não …»). A falha já existia antes do Prompt 25; no modo gerado passa.
