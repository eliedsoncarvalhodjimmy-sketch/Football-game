# Prompt 18 — PARAGEM B: IA dos clubes, arquétipo com desvios (5 épocas, semente 2026, modo gerado)

## 1. Desvios por arquétipo

| Arquétipo | Alvo | Decisões | Desvios | Taxa | Por decisão (desvios/decisões) |
|---|---|---|---|---|---|
| Formador | 10.0% | 23988 | 2359 | **9.8%** | vender 138/1268 · comprar 731/6527 · emprestar 333/3948 · renovar 919/8774 · despedir 11/59 · endividar 125/1706 · obras 102/1706 |
| Comprador de estrelas | 10.0% | 14286 | 1397 | **9.8%** | vender 89/712 · comprar 348/3801 · emprestar 228/2514 · renovar 613/4914 · despedir 64/511 · endividar 0/917 · obras 55/917 |
| Analítico | 8.0% | 13679 | 1105 | **8.1%** | vender 61/734 · comprar 308/3832 · emprestar 171/2036 · renovar 443/4973 · despedir 18/164 · endividar 58/970 · obras 46/970 |
| Magnata impaciente | 12.0% | 10490 | 1228 | **11.7%** | vender 80/560 · comprar 249/2788 · emprestar 186/1581 · renovar 587/3567 · despedir 98/564 · endividar 2/715 · obras 26/715 |
| Tradicional | 10.0% | 24554 | 2412 | **9.8%** | vender 159/1576 · comprar 656/6865 · emprestar 330/3531 · renovar 1024/8895 · despedir 19/169 · endividar 117/1759 · obras 107/1759 |
| Clube-vendedor | 10.0% | 17270 | 1727 | **10.0%** | vender 105/911 · comprar 453/4620 · emprestar 291/2784 · renovar 697/6309 · despedir 29/216 · endividar 72/1215 · obras 80/1215 |

### Histograma da taxa de desvio por arquétipo

```
Formador               | ████████████████████ 9.8%
Comprador de estrelas  | ████████████████████ 9.8%
Analítico              | ████████████████ 8.1%
Magnata impaciente     | ███████████████████████ 11.7%
Tradicional            | ████████████████████ 9.8%
Clube-vendedor         | ████████████████████ 10.0%
```

### Motivos registados (últimos 3000 desvios)

```
pressão do dono ou dos adeptos         | ████████████████████████████████████████ 1384
luta pelo título                       | ██████████████ 488
crise financeira ou desportiva         | ██████████████ 476
mudança de dono ou de treinador        | █████████████ 452
euforia (título, subida ou Europa)     | ██████████ 347
fim da janela                          | ████████ 267
rival a mexer-se                       | ██ 79
oportunidade rara                      | █ 48
lesão grave de um titular              | █ 26
```

Desvios sem motivo registado: **0**.

## 2. Cada arquétipo continua reconhecível

| Arquétipo | Compras | Idade média das compras | Gasto médio | Vendas de sub-21 (das vendas) | Compras parceladas | Vendas com cláusula | Tácticas usadas |
|---|---|---|---|---|---|---|---|
| Formador | 224 | 22.8 | 2,3 M€ | 91/466 (19.5%) | 0.4% | 62 | oferta inicial baixa e subida lenta 156; preço maior em parcelas 1 |
| Comprador de estrelas | 571 | 26.4 | 11,6 M€ | 33/248 (13.3%) | 10.9% | 19 | bluff com interesse noutro jogador 241; oferta forte e rápida para fechar 235; preço maior em parcelas 31 |
| Analítico | 226 | 24.2 | 2,9 M€ | 35/250 (14.0%) | 1.3% | 26 | oferta inicial baixa e subida lenta 149; ultimato: uma oferta final 29 |
| Magnata impaciente | 239 | 27.1 | 1,7 M€ | 19/149 (12.8%) | 0.4% | 13 | oferta forte e rápida para fechar 121; ultimato: uma oferta final 76; preço maior em parcelas 30 |
| Tradicional | 470 | 24.4 | 4,5 M€ | 87/507 (17.2%) | 2.6% | 73 | oferta inicial baixa e subida lenta 313; oferta forte e rápida para fechar 77 |
| Clube-vendedor | 293 | 23.3 | 2,4 M€ | 76/403 (18.9%) | 1.0% | 66 | bluff com interesse noutro jogador 109; oferta inicial baixa e subida lenta 109; preço maior em parcelas 8 |

## 3. Exemplos: um clube por arquétipo (decisões típicas e desvios explicados)

### Formador: Netherby Athletic

- Decisões típicas: 2 compras (idade média 21.0, 1,7 M€), 3 vendas (1 de sub-21, 3,1 M€).
- Desvios:
  - 2029-12-31 · emprestar: Formador desvia-se: fica com George Lingson em vez de o emprestar (mudança de dono ou de treinador) (p = 0.85)
  - 2030-01-07 · comprar: Formador desvia-se: compra um jogador feito (médio centro) (pressão do dono ou dos adeptos) (p = 0.22)
  - 2030-01-07 · emprestar: Formador desvia-se: fica com Jack Bradford em vez de o emprestar (mudança de dono ou de treinador) (p = 0.85)
  - 2030-01-14 · emprestar: Formador desvia-se: fica com James Whitham em vez de o emprestar (mudança de dono ou de treinador) (p = 0.43)
  - 2030-01-21 · comprar: Formador desvia-se: compra um jogador feito (ponta de lança) (pressão do dono ou dos adeptos) (p = 0.21)

### Comprador de estrelas: Eintracht Grünheim

- Decisões típicas: 3 compras (idade média 27.3, 39,7 M€), 0 vendas (0 de sub-21, 0,0 M€).
- Desvios:
  - 2029-12-31 · comprar: Comprador de estrelas desvia-se: aposta num jovem (ponta de lança) (crise financeira ou desportiva) (p = 0.85)
  - 2029-12-31 · comprar: Comprador de estrelas desvia-se: aposta num jovem (médio centro) (crise financeira ou desportiva) (p = 0.85)
  - 2030-01-07 · comprar: Comprador de estrelas desvia-se: aposta num jovem (defesa central) (crise financeira ou desportiva) (p = 0.85)
  - 2030-07-01 · comprar: Comprador de estrelas desvia-se: aposta num jovem (médio defensivo) (crise financeira ou desportiva) (p = 0.71)
  - 2030-07-01 · comprar: Comprador de estrelas desvia-se: aposta num jovem (ponta de lança) (crise financeira ou desportiva) (p = 0.61)

### Analítico: AC Fontefranco

- Decisões típicas: 5 compras (idade média 24.6, 11,7 M€), 2 vendas (0 de sub-21, 35,6 M€).
- Desvios:
  - 2030-02-08 · renovar: Analítico desvia-se: deixa Riccardo Vitato sair no fim do contrato (pressão do dono ou dos adeptos, crise financeira ou desportiva) (p = 0.29)
  - 2030-07-08 · renovar: Analítico desvia-se: deixa Paolo Ferotti sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.43)
  - 2030-07-08 · renovar: Analítico desvia-se: deixa Paolo Rosato sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.39)
  - 2030-07-08 · renovar: Analítico desvia-se: deixa Alessandro Belese sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.30)
  - 2030-07-08 · renovar: Analítico desvia-se: deixa Magnus Lindstrøm sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.24)

### Magnata impaciente: CD Tarrariza

- Decisões típicas: 8 compras (idade média 27.5, 42,9 M€), 1 vendas (0 de sub-21, 19,3 M€).
- Desvios:
  - 2029-11-01 · despedir: Magnata impaciente desvia-se: despede Vüqar Hüsrov antes do tempo (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.30)
  - 2029-12-31 · comprar: Magnata impaciente desvia-se: aposta num jovem (defesa esquerdo) (mudança de dono ou de treinador) (p = 0.85)
  - 2029-12-31 · comprar: Magnata impaciente desvia-se: aposta num jovem (ponta de lança) (mudança de dono ou de treinador) (p = 0.85)
  - 2029-12-31 · emprestar: Magnata impaciente desvia-se: fica com Rubén Serados em vez de o emprestar (mudança de dono ou de treinador) (p = 0.42)
  - 2030-07-01 · comprar: Magnata impaciente desvia-se: aposta num jovem (extremo direito) (crise financeira ou desportiva, mudança de dono ou de treinador) (p = 0.85)

### Tradicional: Falstadter SV

- Decisões típicas: 2 compras (idade média 26.5, 3,7 M€), 3 vendas (1 de sub-21, 8,6 M€).
- Desvios:
  - 2030-01-28 · comprar: Tradicional desvia-se: paga acima do máximo por um defesa direito (fim da janela) (p = 0.14)
  - 2030-06-01 · endividar: Tradicional desvia-se: arrisca o fair play para reforçar a equipa (pressão do dono ou dos adeptos) (p = 0.17)
  - 2030-07-01 · emprestar: Tradicional desvia-se: fica com Niklas Reinhardt em vez de o emprestar (mudança de dono ou de treinador) (p = 0.85)
  - 2030-07-08 · renovar: Tradicional desvia-se: deixa Leon Bauner sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.53)
  - 2030-07-08 · renovar: Tradicional desvia-se: deixa Kevin Sterberg sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.48)

### Clube-vendedor: AJ Sauvemont

- Decisões típicas: 0 compras (idade média 0.0, 0,0 M€), 1 vendas (0 de sub-21, 0,5 M€).
- Desvios:
  - 2029-12-31 · emprestar: Clube-vendedor desvia-se: fica com Clément Lecard em vez de o emprestar (mudança de dono ou de treinador) (p = 0.67)
  - 2030-01-07 · emprestar: Clube-vendedor desvia-se: fica com Lucas Lamon em vez de o emprestar (mudança de dono ou de treinador) (p = 0.48)
  - 2030-06-01 · obras: Clube-vendedor desvia-se: adia as obras (crise financeira ou desportiva) (p = 0.55)
  - 2030-07-08 · renovar: Clube-vendedor desvia-se: deixa Mathis Belière sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.85)
  - 2030-07-08 · renovar: Clube-vendedor desvia-se: deixa Mathis Favault sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.78)

## 4. Memória entre clubes

Pares com historial guardado: 5107 (só pares com negócios, ofertas de desrespeito, leilões ou bluffs).

## 5. Benchmark

| Semana | Média | p95 | Máx | Limite |
|---|---|---|---|---|
| fora da janela | 344 ms | 508 ms | 975 ms | 2 000 ms |
| com janela | 538 ms | 788 ms | 940 ms | 5 000 ms |
