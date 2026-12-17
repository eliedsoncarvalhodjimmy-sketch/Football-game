# Caras fotográficas do pack FM27 (relatório público)

Só contagens. A lista com os nomes das fotos PROTEGIDAS fica em `docs/relatorios/privado/faces_fm27.md`, porque o `.gitignore` não deixa entrar no repositório listas de jogadores derivadas do FM27.

## Fotos PROTEGIDAS (inventário de 17/12/2026, antes da importação)

| Origem | Fotos |
|---|---|
| a) edicoes.json: 160 jogadores, 1 jogador novo, 25 staff, 8 staff por nome e 2 treinadores livres | 196 |
| b) enviadas directamente no chat (todas gravadas também em a) | 10 |
| c) escolhidas à mão no jogo ou no editor | 0 no repositório. Ficam no save de cada aparelho e ganham sempre no código |
| d) outras que não são cartoon | 0 |

Nenhuma foto teve origem duvidosa. O hash SHA-256 de cada ficheiro fica no inventário privado e é verificado pelo `tests/rostosFm27.test.ts`.

## Pack

| | |
|---|---|
| Imagens no pack | 14 000 (7000 masculinas, 7000 femininas) |
| Importadas | 7000 masculinas |
| Para jogadores (sem barba) | 5013 |
| Para staff (com barba) | 1360 |
| Fora (renderizações 3D antigas) | 627 |
| Formato | WebP 256×256, qualidade 75, fundo liso |
| Tamanho no jogo | 27,2 MB (6373 ficheiros) + índice de 84 KB |
| Tamanho no save | 0 (as caras saem do id e da nacionalidade) |
