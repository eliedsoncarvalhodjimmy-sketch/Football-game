# Carga física, viagens e rotação (Prompt 32; só agregados)

**Efeitos antigos removidos:** perda fixa de 22 por jogo e +6 por dia; tectos da condição por fadiga e ritmo; moral na recuperação; limiar de rotação dos treinadores; parcelas «cansaço» e «pré-temporada» na força; cansaço das instruções; lesão por condição; multiplicadores de recuperação e lesão do treino; perda de condição por conforto ou imprevisto da viagem; profundidade fixa do plantel.

| Medida (uma época, semente 2026) | Banda | Real antes | Real depois | Gerado depois |
|---|---|---|---|---|
| Alterações por jogo, 1.ª divisão inglesa | 1,5–3,0 | 2,75 | 2,26 | 1,65 |
| Clube que menos e que mais roda | 1–3,5 | 0,89–5,19 | 1,22–3,14 | 0,76–2,86 (fora) |
| Clubes com Europa / outros (todas as ligas) | mais / menos | 3,64 / 1,67 | 2,79 / 1,71 | 2,02 / 1,23 |
| Taças, clubes com Europa | mais ainda | – | 2,99 | 2,21 |
| Dez jogadores com mais jogos | 65–76 | 72–65 | 70–68 | 70–68 |
| Condição ao fim da semana: selecção > 8 000 km / sem viagem distante | menor | – | 85,4 / 91,0 | 84,5 / 89,9 |
| Lesões no mundo | igual | 4 579 | 4 561 | 5 631 (antes 5 674) |
| Lesões por clube de elite | banda actual | 2–10 | 2–10 | 1–15 |
| Golos por jogo | Prompt 2 | 2,58 | 2,59 | 2,57 |
| Vitórias em casa / empates | Prompt 2 | 45,0% / 27,1% | 45,5% / 26,9% | 45,2% / 25,5% |
| Amarelos / vermelhos | Prompt 2 | 3,46 / 0,12 | 3,47 / 0,12 | 3,46 / 0,12 |

**Outra semente (7, real):** 2,21 alterações, clubes entre 1,05 e 3,46.

**Tabelas do documento:** recuperação 81, 89, 94, 96, 98, 99; fadiga 21, 64, 74 e 72 → 44: todas dentro de ±2.

**55 jogos, mundo gerado (150 épocas cada):** plantel de 24: 80,9 pontos esperados, 28,3 depois de Fevereiro; de 16: 78,4 e 27,2, com +1,3% de lesões musculares esperadas. A diferença nas lesões é pequena. Repetir sempre o onze: 80,0; rodar tudo: 66,2; treinador: 80,9.

**10 épocas, dados reais:** campeões diferentes por primeira divisão 4,16 (antes 4,06); desvio do OVR médio por liga −0,09 (antes −0,04), ligas a mais de 3 pontos 11 (antes 14).

**Valores que ajustei:** taxa base de lesões × 0,89 (manter o total); custo de usar um jogador × 10 e tendência do treinador entre 0,75 e 1,2 (bandas de rotação); no máximo 4 alterações ao onze-tipo, também na liga normal (o documento pede 6 só acima de 60: com 6, um clube inglês chegava a 3,6–3,9); bónus de ritmo 0,27 (os suplentes não ficarem parados); 45% das lesões são musculares; entradas com menos de 30 minutos não contam para o descanso.

**Não aplicado:** calor (não há clima nos jogos) e pausa de Inverno por liga (calendário único).

**Países sem ponto de referência (usei a capital; editar em `data/geo/paises.csv`):** AND FRO GIB SMR LIE UGA LBR EQG BDI RWA CHA NIG ETH SOM STP ERI DJI MWI NAM BOT LES SWZ MRI SLV GUA NCA BLZ CUB PUR LCA ATG BRB VIN SKN DMA MSR GUF ARU BOE BER LBN PLE KUW BHR OMA YEM AFG PAK KGZ TJK TKM MNG NEP BAN SRI MYA THA VIE CAM LAO MAS SGP PHI TPE HKG PRK PNG FIJ NCL 

**Tempos, semana mundial (média / máximo), antes → depois:** real 653 / 1 717 → 686 / 1 641 ms; gerado 546 / 1 418 → 609 / 1 375 ms. A média sobe 5 a 12%; a semana mais pesada não. Ecrã «Calendário e carga»: 14 ms.
