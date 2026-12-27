# O que cada atributo do staff faz (Prompt 31; só agregados, o exemplo com nomes está no relatório privado)

Medido com dados reais, no mesmo clube: staff fraco → forte só nesse atributo, o resto na mediana. `E` = `src/staff/efeitos.ts`, `J` = `src/match/staffJogo.ts`, `B` = `src/staff/balneario.ts`, `S` = `src/staff/staff.ts`.

| Atributo | Lido em | Efeito medido (fraco → forte) |
|---|---|---|
| Ataque | E, J | preparação da finalização 30 → 62; treino da finalização ×0,74 → ×1,28 |
| Defesa | E, J | preparação da defesa organizada 26 → 75; treino do desarme ×0,73 → ×1,27 |
| Posse de bola | E, J | preparação da construção 28 → 63; treino do passe ×0,71 → ×1,30 |
| Técnico | E, J | preparação da construção 27 → 60; treino do drible ×0,74 → ×1,30 |
| Táctico | E, J | correcção ao intervalo −1,0% → +0,9%; decisões e concentração no treino |
| Conhecimento táctico | E, J, `coaches/ct.ts` | revê a táctica 7,5 min mais tarde → 7,5 min mais cedo |
| Preparação física | E, J, S | cansaço em jogo +8% → −7%; recuperação −10% → +9%; declínio dos veteranos +10% → −9% |
| Bolas paradas | E, J | perigo de bola parada −10% → +10% |
| Guarda-redes | E, J | defesas −1% → +1%; penáltis −2 → +2 pontos percentuais |
| Trabalho com jovens | E, `academia/academia.ts` | evolução dos jovens −8% → +8% |
| Motivação | B, J | reacção a um golo sofrido 14 → 6 min; recuperação da moral −8% → +9% |
| Determinação | J | a perder, depois dos 70 min: −1% → +1% |
| Autoridade | B, J | cartões totais +3% → −3% (±10% nos de protesto) |
| Gestão de pessoas | B, J | quedas de moral +9% → −9%; palestra rende −15% → +15% |
| Adaptabilidade | E, J | peso do treinador em jogo −0,5% → −0,3%; adaptação a país novo |
| Fisioterapia | S, `economia/motorEconomico.ts` | paragens +8% → −10%; recaídas; largura da previsão de regresso |
| Ciência do desporto | S, `match/onze.ts` | risco de lesão +10% → −10%; aviso antes do jogo |
| Análise de dados | J, `gabinete/gabinete.ts` | acerta no ponto fraco do adversário 37% → 80% dos jogos |
| Avaliar capacidade | `scouting/conhecimento.ts` | intervalo do OVR 37 → 20 pontos |
| Avaliar potencial | `scouting/conhecimento.ts` | intervalo do potencial 28 → 22 pontos |
| Avaliar staff | `jogo/vistaFichaStaff.ts` | nível do avaliador 7 → 15 (intervalos das fichas do staff) |
| Negociação | E, `mercado/valor.ts`, `mercado/mercado.ts` | preço de compra +5% → −7%; salários +5% → −2% |

**Efeitos antigos retirados:** bónus do OVR do treinador na força; bónus do treinador de GR, do analista e do assistente em jogo; bónus de treino do staff; «desenvolvimento» do treinador; taxas e dias de lesão antigos; «táctica» derivada do Prompt 30; nível de olheiro do Prompt 23; peso antigo do director desportivo no preço e no desconto dos excedentes.

**Testes:** staff forte contra fraco no mesmo plantel, 3000 jogos: +0,24 pontos por jogo (gerado) e +0,26 (reais); alvo 0,10–0,30. Staff mediano: 2,65 golos esperados contra 2,64 sem staff (gerado) e 3,11 contra 3,10 (reais).
Lesão de 30 dias: 27 / 30 / 33 com Fisioterapia 19 / 13,8 / 9. 1000 combinações aleatórias: nenhum tecto passado. Cinco épocas com treino de ataque forte: finalização +2,0 contra +1,0; OVR +12,7 contra +12,2.
Golos por jogo no mundo, 20 semanas, dados reais: 2,60 (antes 2,59). Os dois treinadores pedidos (Gegenpressing e Tiki-Taka) passam o mínimo da fase-chave: 17 para 16 e 18 para 15.
**20 épocas, OVR médio por liga:** gerado +2,0 (antes +1,9), com 11 das 48 ligas acima de 3 pontos (antes 10); reais +0,4 (antes +0,2), com 14 das 48 (antes 14). O critério «≤ 3 em cada liga» não se cumpre, e já não se cumpria antes do Prompt 31. Distância dos ricos à média da liga: gerado 12,8 (antes 13,0); reais 11,4 (antes 11,6). Medido antes dos três últimos acertos (desconto dos excedentes, orçamento do staff, taças).
**Sanções financeiras em 3 épocas, quatro mundos:** média de 205 (antes 199), entre 172 e 240. No mundo do teste dão 209, para um limite de 209,8.
**Tempos (dados reais):** semana do mundo 0,83 s (antes 0,75 s); limite 2 s. As 22 áreas de todos os clubes: 55 ms. Gravações da 1.3.17 abrem com o estado e as edições à mão e continuam a jogar.
