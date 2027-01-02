// Prompt 10, Bloco 2: carrega `public/audio/audio.json` (escrito por `scripts/audio/preparar.ts`) e dá um `Catalogo`
// (a interface que o `AudioManager` já espera) que resolve ids para ficheiros em `public/audio/`. Manifesto em
// falta, vazio ou inválido: devolve o catálogo vazio (tudo em silêncio) — nunca lança.
import { CATALOGO_VAZIO, type Catalogo, type ItemCatalogo } from './tipos.ts';

declare const __FUTCEO_FM27_IMPORTADO__: boolean | undefined;
const PRIVADO = typeof __FUTCEO_FM27_IMPORTADO__ === 'boolean' && __FUTCEO_FM27_IMPORTADO__;

/** `privado`: junta as músicas que só existem no aparelho (`audio_privado.json`, 02/01/2027); sem o ficheiro, fica o catálogo normal.
 *  `baseUrl` é o prefixo do sítio (ex.: `import.meta.env.BASE_URL`). */
export async function carregarCatalogoReal(baseUrl = '', privado = PRIVADO): Promise<Catalogo> {
  try {
    const r = await fetch(`${baseUrl}audio/audio.json`);
    if (!r.ok) return CATALOGO_VAZIO;
    const itens = (await r.json()) as ItemCatalogo[];
    if (privado) itens.push(...await fetch(`${baseUrl}audio/audio_privado.json`).then(async (p) => (p.ok ? ((await p.json()) as ItemCatalogo[]) : [])).catch(() => []));
    const mapa = new Map(itens.map((i) => [i.id, { ...i, ficheiro: `${baseUrl}audio/${i.ficheiro}` }]));
    return { obter: (id) => mapa.get(id), ids: () => [...mapa.keys()] };
  } catch {
    return CATALOGO_VAZIO;
  }
}
