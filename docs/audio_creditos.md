# Créditos de áudio (Prompt 10)

Ficheiros fornecidos pelo utilizador (`assets/audio-fonte/`, fora do git) para uso privado. **As músicas comerciais
e as intros oficiais da UEFA têm de ser substituídas por conteúdo livre de direitos (ou licenciado) antes de
qualquer publicação do jogo.**

| Ficheiro | Fonte | Licença | Autor | Link |
|---|---|---|---|---|
| `amb_estadio_cheio.mp3` | Fornecido pelo utilizador | sem licença — uso privado | desconhecido | — |
| `amb_imprensa.mp3` | Fornecido pelo utilizador | sem licença — uso privado | desconhecido | — |
| `cut_champions.mp3` | Intro oficial da UEFA Champions League | sem licença — uso privado (oficial/comercial) | UEFA | — |
| `cut_cerimonia.mp3` | Abertura da cerimónia dos prémios, fornecida pelo utilizador no protótipo (Prompt 27); em ciclo durante a cerimónia | sem licença — uso privado | desconhecido | — |
| `cut_europa.mp3` | Intro oficial da UEFA Europa League | sem licença — uso privado (oficial/comercial) | UEFA | — |
| `mus_menu.mp3` | Música comercial | sem licença — uso privado | desconhecido | — |
| `mus_gestao_1.mp3` | Música comercial | sem licença — uso privado | desconhecido | — |
| `mus_gestao_2.mp3` | Música comercial | sem licença — uso privado | desconhecido | — |
| `mus_gestao_3.mp3` | Música comercial | sem licença — uso privado | desconhecido | — |
| `mus_gestao_4.mp3` | Música comercial | sem licença — uso privado | desconhecido | — |
| `mus_gestao_5.mp3` | Anselmo Ralph — Fanatismo (Prompt 11B) | sem licença — uso privado | Anselmo Ralph | — |
| `mus_gestao_6.mp3` | Studio Bros — Trust feat. Tayra (Prompt 11B) | sem licença — uso privado | Studio Bros | — |
| `mus_gestao_7.mp3` | LSD — Genius ft. Sia, Diplo, Labrinth (Prompt 11B) | sem licença — uso privado | LSD | — |
| `mus_gestao_8.mp3` | Jay-Z & Beyoncé — '03 Bonnie & Clyde (Prompt 11B) | sem licença — uso privado | Jay-Z & Beyoncé | — |
| `mus_gestao_9.mp3` | Tems — Higher (ao vivo, Open Mic) (Prompt 11B) | sem licença — uso privado | Tems | — |
| `mus_gestao_10.mp3` | Tems — Me & U (Prompt 11B) | sem licença — uso privado | Tems | — |
| `cut_champions.mp4` (som do vídeo) | "UEFA Champions League 2026/27 Short Intro" (Prompt 11B) | sem licença — uso privado (oficial/comercial) | UEFA | — |

Em falta do catálogo fixo (ver `scripts/audio/preparar.ts`): `amb_estadio_vazio`, `amb_estadio_tensao`,
`mus_partida`. Fora do catálogo, de propósito (`assets/audio-fonte/extras/`): `extra_torcida_festa.mp3`
(não entra no jogo).

Prompt 11B: a música de gestão é qualquer `mus_gestao_N` que esteja no manifesto (sem lista fixa no código). O som da
Champions passa a vir do próprio vídeo (`public/cutscene/cut_champions.mp4`); `cut_champions.mp3` fica só como reserva.
