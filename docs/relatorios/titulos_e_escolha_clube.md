# Prompt 29: títulos dos clubes e novo ecrã de escolha

## Importação
- Linhas lidas: 3 679; repetidas: 0. Com fm_uid: 2 694; sem fm_uid: 985 (ficam só no histórico das competições).
- fm_uid preenchidos que não existem na base do FM27: 0. Linhas de clubes do FM27 que não estão no jogo: 4.
- Clubes com palmarés: 335 de 870; sem títulos no ficheiro: 535. Clubes do jogo sem fm_uid: 59 (11 nos 7 países cobertos).
- Os oito totais pedidos batem certo (teste automático, só onde os dados existem).
- Duas linhas de 2026 posteriores ao início da carreira ficam de fora.

## Decisões principais
- Fonte única: títulos importados + ganhos lidos do registo das épocas. Nada novo na gravação; recarregar não duplica.
- 0 só em clube dos 7 países ligado pelo fm_uid; nos outros "—", incluindo os 11 clubes cobertos sem fm_uid.
- Taças da liga e supertaças não contam em "Taças nacionais"; têm grupo próprio.
- Página da competição: campeões por época e títulos por clube, com o mesmo total do palmarés.
- Imprensa: 1.º título, prova inédita, fim de jejum (≥ 10 anos) e recorde; no máximo 3 por semana.
- Reputação, finanças e motor não mudam.

## Tamanho e tempos
- Ficheiro compacto: 123 KB, partilhado; 0 KB nas gravações. Conversão: 0,13 s.
- Dados do ecrã para todos os clubes: 10 ms. Mudar de clube: 4 ms (máx. 15 ms); a transição visual dura 160 ms.
- Palmarés de um clube: menos de 1 ms. Marcos da imprensa: menos de 4 ms por semana.

## Ecrã
- Verificado em 360×640, 390×844, 820×1180, 1024×768 e 1180×820: tablet sem scroll, nada cortado, nomes de 28 letras e clube sem emblema.

## A ter em conta
- Verba de transferências: 430 clubes começam com €0, porque é o valor que o jogo já tinha.
- Para completar os 11 clubes sem ligação falta o fm_uid deles.
