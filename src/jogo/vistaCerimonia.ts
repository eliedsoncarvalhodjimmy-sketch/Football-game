// Prompt 27: dados da cutscene da cerimónia dos prémios. Só lê o que ficou gravado no histórico no dia do cálculo (a
// fotografia de cada nomeado: idade e clube à data da cerimónia, estatísticas e títulos da janela). Gravações de antes do
// Prompt 27 não têm a fotografia: o que faltar fica em branco (nada se inventa) e a cerimónia corre na mesma.
import { POSICOES } from '../config/papeis.ts';
import { CALENDARIO_PREMIOS as CAL } from '../config/premios.ts';
import { CERIMONIA_CUTSCENE as CC } from '../config/cerimonia.ts';
import { ISO2_BANDEIRA } from '../config/bandeiras.ts';
import { generatePlayerFace } from '../players/faceGenerator.ts';
import { rostoPackJogador } from './rostosPack.ts';
import { hash32 } from '../core/rng.ts';
import type { World } from '../engine/world.ts';

export interface NomeadoVista {
  /** Chave na cerimónia (prémio e jogador; não revela a posição). */
  k: string;
  lugar: number; nome: string; idade: number | null; clube: string; cores: [string, string]; pos: string; pais: string; bandeira: string;
  rosto: string;
  /** Estatísticas da janela (clubes + selecção); null quando a gravação não as tem. */
  j: number | null; g: number | null; a: number | null;
  titulos: string[];
  /** Guarda-redes: jogos sem sofrer, golos sofridos, defesas, penáltis defendidos (clubes). */
  gr: { cs: number; gs: number; df: number; pen: number } | null;
  /** Jogador do clube do utilizador (no dia da cerimónia). */
  me: boolean;
}
export interface PremioCerimonia { id: string; nome: string; cor: string; lista: NomeadoVista[] }
export interface VistaCerimonia {
  ano: number; data: string;
  /** Pela ordem da cerimónia: Lev Yashin, Golden Boy, Bola de Ouro (os que existirem). */
  premios: PremioCerimonia[];
  /** Chave da cerimónia (clube, ano e resultados), para retomar e marcar como vista. A semente é a mesma em todas as
   *  carreiras: sozinha dava por vista a cerimónia de uma carreira nova. */
  chave: string;
}

/** Bandeira (emoji) de um país pelo código do jogo (FIFA); Inglaterra, Escócia e País de Gales com as suas. */
export function bandeira(pais: string): string {
  const esp: Record<string, string> = { ENG: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}', SCO: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', WAL: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}' };
  if (esp[pais]) return esp[pais];
  const iso = ISO2_BANDEIRA[pais] ?? (pais.length === 2 ? pais : '');
  return /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '';
}

/** A cerimónia do ano `ano` (null se o jogo não atribuiu prémios nesse ano). `c` = clube do utilizador. */
export function vistaCerimonia(w: World, ano: number, c: number): VistaCerimonia | null {
  const h = w.historico, st = w.jogadores;
  if (!h || !st) return null;
  const linhas = CAL.ordem.map((id) => h.premiosJogo.find((p) => p.premio === id && p.ano === ano)).filter((p) => !!p);
  if (!linhas.length) return null;
  const dia = linhas[0].dia ?? Math.floor(Date.UTC(ano, 6, 30) / 864e5);
  const premios = linhas.map((p) => ({
    id: p.premio, nome: CC.nomes[p.premio] ?? p.premio, cor: CC.cores[p.premio] ?? '#e8b83e',
    lista: (p.finalistas ?? []).map((x, i): NomeadoVista => {
      const f = x.f, j = x.idx, valido = j >= 0 && j < st.n;
      const clubeIdx = f?.c ?? -1;
      const cores = (clubeIdx >= 0 ? w.clubes[clubeIdx]?.cores : undefined) ?? (['#555', '#ddd'] as [string, string]);
      const pos = f?.p ?? (valido ? POSICOES[st.posNat[j]] : '');
      const pais = f?.n ?? (valido ? st.paises[st.pais[j]] ?? '' : '');
      const idade = f?.i ?? null;
      return {
        k: `${p.premio}:${j}`, lugar: i + 1, nome: x.jogador, idade, clube: x.clube, cores, pos, pais, bandeira: bandeira(pais),
        rosto: valido ? generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: w.academia?.juventude.paisRosto(j) ?? pais, idade: idade ?? Math.floor(st.idade(j, dia)), posicao: pos, clubeId: clubeIdx >= 0 ? w.clubes[clubeIdx].id : '' },
          { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, rostoFm27: rostoPackJogador(w, j) }) : '',
        j: f ? f.j : null, g: f ? f.g : null, a: f ? f.a : null, titulos: f?.t ?? [],
        gr: f?.gr ? { cs: f.gr[0], gs: f.gr[1], df: f.gr[2], pen: f.gr[3] } : null,
        me: clubeIdx >= 0 ? clubeIdx === c : x.clube === w.clubes[c]?.nome,
      };
    }),
  })).filter((p) => p.lista.length);
  if (!premios.length) return null;
  const chave = `${w.semente}|${w.clubes[c]?.id ?? ''}|${ano}|${hash32(...linhas.flatMap((p) => (p.finalistas ?? []).flatMap((x) => [x.idx, x.pontos]))).toString(36)}`;
  return { ano, data: new Date(dia * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }), premios, chave };
}
