# Prompt 25 — Auditoria do valor de mercado (fórmula antiga)

Só agregados. Os casos por jogador estão em `docs/relatorios/privado/` (não versionado).

## Medidas da fórmula antiga (dados reais, contra Transfermarkt)

| Medida | Antiga | Critério |
|---|---|---|
| Anexo (75 casos de 20/12/2026): mediana do desvio | −2% | ±10% |
| Anexo: mediana do \|desvio\| | 16% | — |
| Anexo: casos dentro de ±10% | 23 de 74 | todos (±20% máx.) |
| Spearman (≈10 900 jogadores ligados) | 0,815 | ≥ 0,92 |
| Preço pedido / valor (mediana das transferências) | 1,45 | 1,0–1,2 |

## Causas encontradas

1. **Bónus de potencial até aos 24 anos** (+8% por ponto de diferença PA−CA, factor até ×1,71) sem desvanecer: um médio de 21–23 anos com potencial alto valia 1,5× o real. O caso do enunciado (médio ofensivo de 21 anos num clube médio de Itália, +50% sobre o real) vem quase todo daqui; o passo a passo está no relatório privado.
2. **Sem efeito de clube nem de liga dentro das 5 grandes ligas:** um titular de um clube médio de Itália valia o mesmo que um de um gigante. Um clube médio recebia o mesmo tratamento que um gigante.
3. **Enviesamentos sistemáticos por idade** (jovens sobrevalorizados, veteranos ≥31 sobrevalorizados), **por posição** (guarda-redes de topo muito acima do real) e **por liga** (ligas secundárias e extra-europeias desalinhadas).
4. **Curva por OVR exponencial única** sem mapa de distribuição: a cauda de cima ficava comprimida e o meio inflacionado.
5. **Preço pedido** = valor × prémios cumulativos (contrato, estatuto, rival) sem tecto pela cláusula, o que dava 1,45 de mediana.
6. **Sem actualização trimestral:** o valor era recalculado a cada leitura, sem âncora nem suavização, e mudava aos saltos (aniversários, 1 de Julho).
7. **Vontade de vender determinista:** uma estrela «intocável» recusava sempre, mesmo perante o preço pedido por um gigante.
