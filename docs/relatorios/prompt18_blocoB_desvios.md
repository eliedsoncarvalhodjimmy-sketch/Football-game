# Prompt 18 — PARAGEM B: IA dos clubes, arquétipo com desvios (5 épocas, semente 2026, modo gerado)

## 1. Desvios por arquétipo

| Arquétipo | Alvo | Decisões | Desvios | Taxa | Por decisão (desvios/decisões) |
|---|---|---|---|---|---|
| Formador | 10.0% | 22964 | 2291 | **10.0%** | vender 149/1390 · comprar 769/6767 · emprestar 210/2592 · renovar 935/8751 · despedir 11/60 · endividar 126/1702 · obras 91/1702 |
| Comprador de estrelas | 10.0% | 13639 | 1354 | **9.9%** | vender 87/693 · comprar 302/3816 · emprestar 205/1901 · renovar 624/4903 · despedir 81/488 · endividar 2/919 · obras 53/919 |
| Analítico | 8.0% | 12901 | 1041 | **8.1%** | vender 87/848 · comprar 318/3873 · emprestar 102/1276 · renovar 418/4791 · despedir 18/179 · endividar 57/967 · obras 41/967 |
| Magnata impaciente | 12.0% | 10556 | 1240 | **11.7%** | vender 91/624 · comprar 252/2889 · emprestar 173/1421 · renovar 588/3633 · despedir 99/563 · endividar 5/713 · obras 32/713 |
| Tradicional | 10.0% | 23821 | 2386 | **10.0%** | vender 156/1491 · comprar 696/7101 · emprestar 229/2344 · renovar 1039/9174 · despedir 24/141 · endividar 132/1785 · obras 110/1785 |
| Clube-vendedor | 10.0% | 16135 | 1616 | **10.0%** | vender 102/1043 · comprar 443/4691 · emprestar 185/1740 · renovar 694/6061 · despedir 28/208 · endividar 87/1196 · obras 77/1196 |

### Histograma da taxa de desvio por arquétipo

```
Formador               | ████████████████████ 10.0%
Comprador de estrelas  | ████████████████████ 9.9%
Analítico              | ████████████████ 8.1%
Magnata impaciente     | ███████████████████████ 11.7%
Tradicional            | ████████████████████ 10.0%
Clube-vendedor         | ████████████████████ 10.0%
```

### Motivos registados (últimos 3000 desvios)

```
pressão do dono ou dos adeptos         | ████████████████████████████████████████ 1479
luta pelo título                       | ████████████ 462
euforia (título, subida ou Europa)     | ██████████ 386
crise financeira ou desportiva         | ██████████ 385
mudança de dono ou de treinador        | ██████████ 366
fim da janela                          | █████████ 330
oportunidade rara                      | ██ 63
rival a mexer-se                       | █ 55
lesão grave de um titular              | █ 24
```

Desvios sem motivo registado: **0**.

## 2. Cada arquétipo continua reconhecível

| Arquétipo | Compras | Idade média das compras | Gasto médio | Vendas de sub-21 (das vendas) | Compras parceladas | Vendas com cláusula | Tácticas usadas |
|---|---|---|---|---|---|---|---|
| Formador | 268 | 23.4 | 1,8 M€ | 105/509 (20.6%) | 0.0% | 101 | oferta inicial baixa e subida lenta 228 |
| Comprador de estrelas | 575 | 26.2 | 11,2 M€ | 34/257 (13.2%) | 12.5% | 31 | bluff com interesse noutro jogador 262; oferta forte e rápida para fechar 212; preço maior em parcelas 39 |
| Analítico | 257 | 24.5 | 2,3 M€ | 42/294 (14.3%) | 0.8% | 41 | oferta inicial baixa e subida lenta 186; ultimato: uma oferta final 37 |
| Magnata impaciente | 255 | 27.4 | 1,5 M€ | 11/153 (7.2%) | 0.0% | 9 | oferta forte e rápida para fechar 125; ultimato: uma oferta final 85; preço maior em parcelas 32 |
| Tradicional | 574 | 24.6 | 3,7 M€ | 103/561 (18.4%) | 2.4% | 100 | oferta inicial baixa e subida lenta 400; oferta forte e rápida para fechar 98 |
| Clube-vendedor | 281 | 23.2 | 2,3 M€ | 89/436 (20.4%) | 0.4% | 94 | oferta inicial baixa e subida lenta 124; bluff com interesse noutro jogador 105; preço maior em parcelas 6 |

## 3. Exemplos: um clube por arquétipo (decisões típicas e desvios explicados)

### Formador: Jinwon Hawks

- Decisões típicas: 2 compras (idade média 24.0, 1,9 M€), 4 vendas (1 de sub-21, 5,9 M€).
- Desvios:
  - 2030-01-07 · emprestar: Formador desvia-se: fica com Yim Sung-min em vez de o emprestar (luta pelo título) (p = 0.74)
  - 2030-01-28 · comprar: Formador desvia-se: compra um jogador feito (defesa direito) (luta pelo título, euforia (título, subida ou Europa), pressão do dono ou dos adeptos) (p = 0.26)
  - 2030-01-28 · emprestar: Formador desvia-se: fica com Joi Do-yun em vez de o emprestar (luta pelo título) (p = 0.85)
  - 2030-01-28 · vender: Formador desvia-se: aceita 2.2 M€ por Daan SmitDijk, abaixo do pedido (fim da janela) (p = 0.28)
  - 2030-06-01 · endividar: Formador desvia-se: arrisca o fair play para reforçar a equipa (euforia (título, subida ou Europa), pressão do dono ou dos adeptos) (p = 0.57)

### Comprador de estrelas: Polisportiva Borgovecchio

- Decisões típicas: 5 compras (idade média 28.0, 21,7 M€), 2 vendas (0 de sub-21, 10,7 M€).
- Desvios:
  - 2029-12-31 · comprar: Comprador de estrelas desvia-se: aposta num jovem (guarda-redes) (crise financeira ou desportiva) (p = 0.43)
  - 2030-07-01 · comprar: Comprador de estrelas desvia-se: aposta num jovem (guarda-redes) (crise financeira ou desportiva, mudança de dono ou de treinador) (p = 0.85)
  - 2030-07-01 · comprar: Comprador de estrelas desvia-se: aposta num jovem (ala direito) (crise financeira ou desportiva, mudança de dono ou de treinador) (p = 0.85)
  - 2030-07-08 · renovar: Comprador de estrelas desvia-se: deixa Kevin JanMeer sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.55)
  - 2030-07-08 · renovar: Comprador de estrelas desvia-se: deixa Lorenzo Capini sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.50)

### Analítico: Slavoj Kostov

- Decisões típicas: 0 compras (idade média 0.0, 0,0 M€), 4 vendas (0 de sub-21, 26,9 M€).
- Desvios:
  - 2029-11-08 · renovar: Analítico desvia-se: renova Pavel Pokorera, que o plano dispensava (luta pelo título, euforia (título, subida ou Europa)) (p = 0.29)
  - 2030-08-08 · vender: Analítico desvia-se: aceita 3.9 M€ por Matěj Dvořý, abaixo do pedido (oportunidade rara) (p = 0.85)
  - 2030-10-08 · renovar: Analítico desvia-se: renova Julian Kelz, que o plano dispensava (euforia (título, subida ou Europa)) (p = 0.23)
  - 2030-12-30 · comprar: Analítico desvia-se: paga acima do máximo por um médio centro (luta pelo título, fim da janela) (p = 0.25)
  - 2030-12-30 · emprestar: Analítico desvia-se: fica com Michal Svoboda em vez de o emprestar (luta pelo título) (p = 0.85)

### Magnata impaciente: Ain Thuraya FC

- Decisões típicas: 4 compras (idade média 28.5, 8,2 M€), 2 vendas (1 de sub-21, 12,8 M€).
- Desvios:
  - 2030-01-01 · despedir: Magnata impaciente desvia-se: despede Víctor Benández antes do tempo (pressão do dono ou dos adeptos) (p = 0.12)
  - 2029-12-31 · comprar: Magnata impaciente desvia-se: aposta num jovem (guarda-redes) (mudança de dono ou de treinador) (p = 0.85)
  - 2030-01-07 · comprar: Magnata impaciente desvia-se: aposta num jovem (médio defensivo) (mudança de dono ou de treinador) (p = 0.85)
  - 2030-01-14 · comprar: Magnata impaciente desvia-se: aposta num jovem (ponta de lança) (mudança de dono ou de treinador) (p = 0.85)
  - 2030-01-26 · vender: Magnata impaciente desvia-se: aceita 390 mil € por Sebastián Villizo, abaixo do pedido (fim da janela) (p = 0.32)

### Tradicional: Falstadter SV

- Decisões típicas: 2 compras (idade média 26.5, 3,6 M€), 2 vendas (2 de sub-21, 1,3 M€).
- Desvios:
  - 2029-12-31 · comprar: Tradicional desvia-se: paga acima do máximo por um defesa central (luta pelo título) (p = 0.73)
  - 2030-05-08 · renovar: Tradicional desvia-se: deixa Tim Kuhner sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.31)
  - 2030-06-01 · endividar: Tradicional desvia-se: arrisca o fair play para reforçar a equipa (euforia (título, subida ou Europa), pressão do dono ou dos adeptos) (p = 0.37)
  - 2030-07-08 · renovar: Tradicional desvia-se: deixa Kevin Sterberg sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.47)
  - 2030-07-08 · renovar: Tradicional desvia-se: deixa Yonatan Barvi sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.39)

### Clube-vendedor: KAS Ronsevelde

- Decisões típicas: 0 compras (idade média 0.0, 0,0 M€), 4 vendas (2 de sub-21, 2,0 M€).
- Desvios:
  - 2029-11-08 · renovar: Formador desvia-se: deixa Sem van den Berg sair no fim do contrato (crise financeira ou desportiva, pressão do dono ou dos adeptos) (p = 0.41)
  - 2029-12-31 · comprar: Formador desvia-se: compra um jogador feito (defesa central) (pressão do dono ou dos adeptos) (p = 0.21)
  - 2030-06-01 · endividar: Clube-vendedor desvia-se: arrisca o fair play para reforçar a equipa (pressão do dono ou dos adeptos) (p = 0.20)
  - 2030-06-01 · obras: Clube-vendedor desvia-se: adia as obras (crise financeira ou desportiva) (p = 0.76)
  - 2030-07-01 · emprestar: Clube-vendedor desvia-se: fica com Mathis Belet em vez de o emprestar (mudança de dono ou de treinador) (p = 0.57)

## 4. Memória entre clubes

Pares com historial guardado: 3021 (só pares com negócios, ofertas de desrespeito, leilões ou bluffs).

## 5. Benchmark

| Semana | Média | p95 | Máx | Limite |
|---|---|---|---|---|
| fora da janela | 338 ms | 491 ms | 897 ms | 2 000 ms |
| com janela | 509 ms | 747 ms | 886 ms | 5 000 ms |
