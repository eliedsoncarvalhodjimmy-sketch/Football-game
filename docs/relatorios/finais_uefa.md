# Finais da UEFA em campo neutro (Prompt 28)

**Auditoria (o que já existia).** `j.neutro` já tirava a vantagem de casa (quickSim, golos rápidos, 2D) e a bilheteira dos jogos neutros (o motor económico salta-os e cobra viagens aos dois). A final continental era um jogo único `X_ko` marcado como neutro, mas com o "visitado" = melhor classificado e o estádio/cidade do clube da casa no ecrã de jogo e na cutscene. As finais das taças nacionais já são neutras por regra de cada taça (`final_neutra`); a Super Cup também (`neutra`). Não havia sedes, concurso, bilhetes por finalista nem receitas do anfitrião.

**Feito.** `src/config/finais_uefa.ts` (números), `src/competicoes/finaisUefa/` (estado, sedes, motor diário, Caminho, frequência, validação):
- Sedes reais até 2029 e calendário sempre com ≥3 épocas; ciclo de 2 em 2 anos (abertura 15/9, interesse 15/11, dossiers 15/2, decisão 20/9).
- Pontuação 0–100 (estádio 30, cidade 25, garantias 15, rotação 15, história 10, geografia 5, ruído ±5), candidaturas da IA por federação, prioridade nacional, reabertura com reservas (<2 candidatos), retirada por garantias (reserva até 3 épocas da final, reabertura mais longe), inspecção ~90 dias antes.
- A final joga-se na sede: lado "casa" por sorteio determinístico, lotação esgotada, 16–20 mil bilhetes por finalista (receita da UEFA), taxa + receitas indirectas para o clube anfitrião, organização (0–100) que pesa nas candidaturas seguintes.
- Candidatura do utilizador: cartão do director comercial (perfil, lacunas, custo, prazo, risco, ganhos) com esta final / qualquer / não / adiar; desistência com multa e reputação.
- "Caminho para ___" desde o fim das meias (config `caminhoFinal.inicio`), notícia e conselho se o utilizador é finalista.
- UI: ecrã "Sedes das finais" (Competições e ficha do estádio), mensagens e notícias na categoria nova `finais`, Definições → Todas/Essenciais/Mínimo (omissão Essenciais).

**Validação** (`scripts/validar_finais.ts`, 30 e 60 épocas, ~0,4 s / 1 s): 0 erros — sem cidade repetida na mesma prova <3 épocas, máx. 1 final de clubes por país e época, capacidade no perfil, só categoria UEFA 4, sempre sede 2 épocas à frente.

**Sedes reais** (fonte: uefa.com, decisões do Comité Executivo):
| Ano | Champions | Liga Europa | Conference | Super Cup |
|---|---|---|---|---|
| 2026 | Puskás Aréna | Beşiktaş Park | RB Arena Leipzig | Salzburgo |
| 2027 | Metropolitano | Frankfurt (o prompt dizia "por confirmar"; nomeada em Maio 2024) | Beşiktaş Park | Johan Cruyff ArenA |
| 2028 | Munich Football Arena | Arena Națională Bucareste | Juventus Stadium | Astana Arena |
| 2029 | Camp Nou | Estádio Nacional da Sérvia | Puskás Aréna | — (concurso do jogo) |

**Estádios reais que ficaram "gerado".** Os 34 estádios-sede da config (incluindo todos os da tabela) não existem no mundo gerado como estádios de clubes: entram com nome, cidade e capacidade aproximada, origem `gerado`. No modo de dados reais ligam-se ao clube só quando o nome do estádio coincide (sem mapa de clubes reais no repositório).

**Por testar no aparelho.** Ecrã "Sedes das finais" e botões de candidatura (sem capturas), o estádio/cidade da sede na cutscene (testado só nos dados), o filtro de frequência nas listas de Imprensa e Reuniões.
