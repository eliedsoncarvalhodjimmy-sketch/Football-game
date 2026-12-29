// Ficheiro de edições (Prompt 17, Paragem 3; DECISIONS 279): exportar a camada para `edicoes.json` (com as fotos em data URL)
// e ler um ficheiro para importar. Aceita o formato da app (`futceo_edicoes_app`) e o do Editor em artefacto
// (`futceo_edicoes`: jogadores e staff por fm_uid, clubes por id_clube_folhas). Puro: a validação dos ids é no worker.
import { EDITOR } from '../config/editor.ts';
import { camadaVazia, validarJogador, type CamadaEdicoes, type EdicaoJogador, type EdicaoPlana } from './camada.ts';
import { rostoDoCaminho } from '../players/rostosPacote2.ts';

export interface LeituraEdicoes {
  camada: CamadaEdicoes;
  formato: 'app' | 'artefacto';
  /** Erros que impedem a importação de uma entrada (ou do ficheiro). */
  erros: string[];
  /** Campos ignorados e outras notas (não impedem). */
  avisos: string[];
  /** Entradas lidas por tipo. */
  contagem: { jogador: number; treinador: number; staff: number; clube: number; pais: number };
}

const CAMPOS_JOGADOR = new Set(['nome', 'nacionalidade', 'nascimento', 'altura_cm', 'peso_kg', 'pe_esquerdo', 'pe_direito', 'atr', 'ocu', 'potencial', 'posicao', 'fam', 'foto', '_semente']);
const FOTO = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Exporta a camada (texto JSON). */
export function exportarCamada(c: CamadaEdicoes, agora = new Date()): string {
  const { registo, ...resto } = c;
  return JSON.stringify({ ...resto, versao: EDITOR.ficheiro.versao, tipo: EDITOR.ficheiro.tipoApp, exportado: agora.toISOString(), ...(registo?.length ? { registo } : {}) });
}

function lerJogador(id: string, e: unknown, erros: string[], avisos: string[]): EdicaoJogador | null {
  if (!obj(e)) { erros.push(`jogador ${id}: entrada inválida.`); return null; }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(e)) {
    if (!CAMPOS_JOGADOR.has(k)) { avisos.push(`jogador ${id}: campo "${k}" ignorado.`); continue; }
    if (k === 'foto' && v !== '' && (typeof v !== 'string' || !(FOTO.test(v) || rostoDoCaminho(v)))) { erros.push(`jogador ${id}: foto inválida (data URL WebP, JPG ou PNG).`); return null; }
    out[k] = v;
  }
  const er = validarJogador(out as EdicaoJogador);
  if (er.length) { for (const x of er) erros.push(`jogador ${id}: ${x}`); return null; }
  return out as EdicaoJogador;
}

function lerPlano(alvo: string, id: string, e: unknown, erros: string[], avisos: string[], artefacto: boolean): EdicaoPlana | null {
  if (!obj(e)) { erros.push(`${alvo} ${id}: entrada inválida.`); return null; }
  // Formato da app: { campos, foto?, _semente? }. Artefacto: campos soltos (a foto à parte).
  const src = artefacto ? e : (obj(e.campos) ? e.campos : null);
  if (!src) { erros.push(`${alvo} ${id}: sem campos.`); return null; }
  const campos: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k === 'foto' || k === 'nome_original' || k === '_semente') continue;
    if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) campos[k] = v;
    else avisos.push(`${alvo} ${id}: campo "${k}" ignorado (valor não é texto nem número).`);
  }
  const foto = e.foto;
  if (foto !== undefined && foto !== '' && (typeof foto !== 'string' || !(FOTO.test(foto) || rostoDoCaminho(foto)))) { erros.push(`${alvo} ${id}: foto inválida.`); return null; }
  const p: EdicaoPlana = { campos };
  if (typeof foto === 'string') p.foto = foto;
  if (typeof e._semente === 'number') p._semente = e._semente;
  if (!Object.keys(campos).length && p.foto === undefined) { avisos.push(`${alvo} ${id}: sem campos para aplicar.`); return null; }
  return p;
}

/** Lê e valida um ficheiro de edições. Com erros no ficheiro todo (JSON, tipo, versão), a camada vem vazia. */
export function lerFicheiroEdicoes(texto: string): LeituraEdicoes {
  const erros: string[] = [], avisos: string[] = [];
  const contagem = { jogador: 0, treinador: 0, staff: 0, clube: 0, pais: 0 };
  const camada = camadaVazia();
  let d: unknown;
  try { d = JSON.parse(texto.replace(/^﻿/, '')); } catch { return { camada, formato: 'app', erros: ['O ficheiro não é JSON válido.'], avisos, contagem }; }
  if (!obj(d)) return { camada, formato: 'app', erros: ['O ficheiro não tem um objecto de edições.'], avisos, contagem };
  const F = EDITOR.ficheiro;
  if (d.tipo !== F.tipoApp && d.tipo !== F.tipoArtefacto) return { camada, formato: 'app', erros: [`Tipo desconhecido: "${String(d.tipo)}" (esperado ${F.tipoApp} ou ${F.tipoArtefacto}).`], avisos, contagem };
  const artefacto = d.tipo === F.tipoArtefacto;
  const versao = Number(d.versao ?? 1);
  if (versao > F.versao) return { camada, formato: artefacto ? 'artefacto' : 'app', erros: [`Versão ${versao} mais recente do que a do jogo (${F.versao}): actualiza a app.`], avisos, contagem };

  if (artefacto) {
    const ed = obj(d.edicoes) ? d.edicoes : {};
    for (const [uid, e] of Object.entries(obj(ed.jogador) ? ed.jogador : {})) { const x = lerJogador(`fm${uid}`, e, erros, avisos); if (x) { camada.jogador[`fm${uid}`] = x; contagem.jogador++; } }
    for (const [uid, e] of Object.entries(obj(ed.staff) ? ed.staff : {})) { const x = lerPlano('staff', `fm${uid}`, e, erros, avisos, true); if (x) { (camada.staff ??= {})[`fm${uid}`] = x; contagem.staff++; } }
    for (const [id, e] of Object.entries(obj(ed.clube) ? ed.clube : {})) { const x = lerPlano('clube', id, e, erros, avisos, true); if (x) { (camada.clube ??= {})[id] = x; contagem.clube++; } }
    if (obj(d.staff_por_nome) && Object.keys(d.staff_por_nome).length) avisos.push(`${Object.keys(d.staff_por_nome).length} fotos de staff por nome ignoradas: entram pela importação dos dados do FM27 (scripts/edicoes-importar.ts).`);
    if (Array.isArray(d.jogadores_novos) && d.jogadores_novos.length) avisos.push(`${d.jogadores_novos.length} jogadores novos ignorados: entram pela importação dos dados do FM27 (scripts/edicoes-importar.ts).`);
    return { camada, formato: 'artefacto', erros, avisos, contagem };
  }
  for (const [id, e] of Object.entries(obj(d.jogador) ? d.jogador : {})) { const x = lerJogador(id, e, erros, avisos); if (x) { camada.jogador[id] = x; contagem.jogador++; } }
  for (const alvo of ['treinador', 'staff', 'clube', 'pais'] as const) {
    const m = d[alvo];
    for (const [id, e] of Object.entries(obj(m) ? m : {})) { const x = lerPlano(alvo, id, e, erros, avisos, false); if (x) { (camada[alvo] ??= {})[id] = x; contagem[alvo]++; } }
  }
  if (Array.isArray(d.registo)) camada.registo = d.registo.filter(obj) as unknown as CamadaEdicoes['registo'];
  return { camada, formato: 'app', erros, avisos, contagem };
}
