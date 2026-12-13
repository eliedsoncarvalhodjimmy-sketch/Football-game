// Ficheiro de edições do Editor de base de dados (`edicoes.json`, tipo futceo_edicoes; DECISIONS 273, 290) → índice do jogo
// (`_fm27/edicoes.json`) e fotos à parte. Função pura: usada pelo script de Node (scripts/edicoes-importar.ts, que grava as
// fotos em data/fm27/edicoes/fotos/) e pela importação no aparelho (src/dadosReais/importarZip.ts, que as guarda no IndexedDB).
// Junta-se ao índice anterior: o ficheiro novo ganha, campo a campo. Uso pessoal: nada disto vai para o repositório.
import { chaveNome, type IndiceEdicoes } from '../players/fotosEditadas.ts';
import { linhaJogadorNovoFm } from './importador.ts';

export interface ContextoEdicoes {
  /** fm_uid → nome no save (staff), para o registo de mudanças de nome. */
  nomeStaff: Map<string, string>;
  /** fm_uid dos jogadores existentes (para avisar dos que não existem); vazio = não verifica. */
  idsJog: Set<string>;
  /** Clubes da camada do FM27 (pacote, id, liga, país e nomes), para os jogadores novos. */
  clubes: { pacote: string; id: string; liga: string; pais: string; nomes: string[] }[];
}
export interface ResultadoEdicoes {
  ind: IndiceEdicoes;
  /** Fotos: caminho relativo a `edicoes/` (ex.: `j/123.webp`) → bytes. */
  fotos: Map<string, Uint8Array>;
  conta: { jogador: number; staff: number; clube: number; staffPorNome: number; novos: number };
  naoEncontrados: string[];
}

export const indiceVazio = (): IndiceEdicoes => ({ versao: 1, jogador: {}, staff: {}, clube: {}, staffPorNome: {}, novos: {}, importado: [] });

function base64(b64: string): Uint8Array {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

/** Converte o ficheiro do editor; `anterior` é o índice já guardado (ou null). */
export function converterEdicoes(d: Record<string, unknown>, anterior: IndiceEdicoes | null, ctx: ContextoEdicoes, quando = new Date().toISOString()): ResultadoEdicoes {
  if (d.tipo !== 'futceo_edicoes' || !d.edicoes) throw new Error('O edicoes.json não é um ficheiro de edições do FutCEO (tipo futceo_edicoes).');
  const ed = d.edicoes as Record<string, Record<string, Record<string, unknown>> | undefined>;
  const ind: IndiceEdicoes = anterior ? structuredClone(anterior) : indiceVazio();
  ind.novos ??= {};
  const fotos = new Map<string, Uint8Array>();
  const slug = (n: string) => chaveNome(n).replace(/ /g, '-');
  const gravarFoto = (dataUrl: string, rel: string): string => {
    const m = /^data:image\/(webp|jpeg|png);base64,(.+)$/.exec(dataUrl);
    if (!m) throw new Error(`foto inválida em ${rel}`);
    const f = `${rel}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fotos.set(f, base64(m[2]));
    return `edicoes/${f}`;
  };
  /** Copia os campos; a foto passa a caminho de ficheiro ('' = remover a foto). */
  const entrada = (e: Record<string, unknown>, rel: string): Record<string, unknown> => {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(e)) o[k] = k === 'foto' && typeof v === 'string' && v ? gravarFoto(v, rel) : v;
    return o;
  };
  const conta = { jogador: 0, staff: 0, clube: 0, staffPorNome: 0, novos: 0 };
  const naoEncontrados: string[] = [];
  for (const [uid, e] of Object.entries(ed.jogador ?? {})) { ind.jogador[uid] = { ...ind.jogador[uid], ...entrada(e, `j/${uid}`) }; conta.jogador++; if (ctx.idsJog.size && !ctx.idsJog.has(uid)) naoEncontrados.push(`jogador ${uid}`); }
  for (const [uid, e] of Object.entries(ed.staff ?? {})) {
    const o = entrada(e, `s/${uid}`);
    if (ctx.nomeStaff.has(uid)) o.nome_original = ctx.nomeStaff.get(uid);
    ind.staff[uid] = { ...ind.staff[uid], ...o }; conta.staff++;
    if (ctx.nomeStaff.size && !ctx.nomeStaff.has(uid)) naoEncontrados.push(`staff ${uid}`);
  }
  for (const [id, e] of Object.entries(ed.clube ?? {})) { ind.clube[id] = { ...ind.clube[id], ...entrada(e, `c/${id}`) }; conta.clube++; }
  for (const [nome, e] of Object.entries((d.staff_por_nome ?? {}) as Record<string, Record<string, unknown>>)) { ind.staffPorNome[chaveNome(nome)] = { nome, ...entrada(e, `n/${slug(nome)}`) }; conta.staffPorNome++; }
  // Jogadores novos: linha de players.csv (as mesmas conversões do importador do FM27) no pacote do clube.
  for (const r0 of (d.jogadores_novos ?? []) as Record<string, unknown>[]) {
    const r = Object.fromEntries(Object.entries(r0).filter(([k]) => k !== 'foto').map(([k, v]) => [k, Array.isArray(v) ? v.join(';') : String(v ?? '')]));
    const c = ctx.clubes.find((x) => x.liga === r.liga_futceo && x.nomes.includes(r.clube));
    if (!c) { naoEncontrados.push(`clube do jogador novo ${r.fm_uid} (${r.liga_futceo} ${r.clube})`); continue; }
    r.equipa = /sub|youth|jun/i.test(r.escalao ?? '') ? 'secundaria' : 'principal';
    const linha = linhaJogadorNovoFm(r, c.id, c.pais);
    if (!linha) { naoEncontrados.push(`posição do jogador novo ${r.fm_uid} (${r.posicao})`); continue; }
    const escalao = /18/.test(r.escalao ?? '') ? 'sub18' : /21|23/.test(r.escalao ?? '') ? 'sub21' : '';
    ind.novos[r.fm_uid] = { pacote: c.pacote, escalao, linha, nome: r.nome, altura_cm: r.altura_cm, peso_kg: r.peso_kg, ...(typeof r0.foto === 'string' && r0.foto ? { foto: gravarFoto(r0.foto, `j/${r.fm_uid}`) } : {}) };
    conta.novos++;
  }
  ind.importado.push(`${quando} (ficheiro de ${(d.gerado as string | undefined) ?? '?'})`);
  return { ind, fotos, conta, naoEncontrados };
}
