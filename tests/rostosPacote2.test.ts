// Pacote 2 de rostos (Prompt 34): 384 rostos e etiquetas; reservados só do dono; reserva geral com tom, perfil, idade e cargo certos,
// sem repetir no plantel; gravações antigas mudam uma vez e só quem deve; galeria do editor. Os testes com os dados reais só
// correm com a importação do FM27 (os nomes e ids ficam fora do repositório).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao, type RegistoJogo } from '../src/jogo/sessao.ts';
import { entrouDepois, rostoDeJogador, rostoDePessoa } from '../src/jogo/rostosPack.ts';
import { avatarFixo, candidatosNovos, definirAvatares, escolherNovo, etiquetaRosto, familiaRosto, ROSTOS_ANTIGOS, ROSTOS_NOVOS, rostoDoCaminho } from '../src/players/rostosPacote2.ts';
import { ROSTOS_PACOTE2 as P } from '../src/config/rostosPacote2.ts';
import { generatePlayerFace, gerarTracos } from '../src/players/faceGenerator.ts';
import { fotosGaleria } from '../src/editor/runtime.ts';
import { lerFicheiroEdicoes } from '../src/editor/ficheiro.ts';
import { parseCsv } from '../src/data/csv.ts';
import { FONTE_PEDIDA } from '../src/config/fm27.ts';
import type { World } from '../src/engine/world.ts';

const pessoa = (id: string) => ({ id, nome: '', nacionalidade: 'POR', idade: 25, posicao: '', clubeId: '' });
const plantel = (w: World, c: number) => { const st = w.jogadores!, l: number[] = []; for (let j = 0; j < st.n; j++) if (st.clube[j] === c) l.push(j); return l; };
const reservados = new Set(ROSTOS_NOVOS.filter((r) => r.reservado).map((r) => r.id));
const novoJogo = async () => { const s = new Sessao(fontePacotes()); const paises = await s.novoMundo(2026); s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' }); return s; };

describe('Pacote 2 de rostos', () => {
  afterEach(() => { fotosGaleria.clear(); });

  it('384 imagens WebP 256×256, uma etiqueta por imagem, sem ids repetidos; 271 de jogadores e 113 de staff', () => {
    const fich = readdirSync('public/rostos2').sort();
    expect(fich.length).toBe(384);
    expect(new Set(ROSTOS_NOVOS.map((r) => r.id)).size).toBe(384);
    expect(ROSTOS_NOVOS.map((r) => `${r.id}.webp`).sort()).toEqual(fich);
    expect(ROSTOS_NOVOS.filter((r) => r.papel === 'j').length).toBe(271);
    expect(reservados.size).toBe(141);
    expect(ROSTOS_NOVOS.every((r) => r.tom >= 1 && r.tom <= 6 && (!r.reservado || r.papel === 'j'))).toBe(true);
    for (const f of fich) {
      const b = readFileSync(`public/rostos2/${f}`);
      expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12)).toBe('RIFFWEBP');
    }
    expect(ROSTOS_ANTIGOS.length).toBe(804);
  });

  it('reserva geral: nunca um reservado, um rosto de staff num jogador ou um perfil de outro povo; corpulentos fora do campo; raros só dos 18 aos 30', () => {
    const paises = ['POR', 'BRA', 'JPN', 'KOR', 'NGA', 'MAR', 'SWE', 'IND', 'THA', 'ENG', 'SEN', 'ARG'];
    let novos = 0, raros = 0;
    for (let k = 0; k < 12000; k++) {
      const pais = paises[k % 12], id = `x_a${k}`, conj = k % 5 === 4 ? 's' as const : 'j' as const, idade = conj === 's' ? 0 : (k % 30) - 5, cargo = k % 2 ? 'coach' : 'olheiro';
      const t = gerarTracos({ ...pessoa(id), nacionalidade: pais });
      const p = { semente: id, conj, pele: t.pele, cabelo: t.corCabelo, pais, idade, cargo }, ref = escolherNovo(p, 40);
      if (!ref) continue;
      novos++;
      const r = etiquetaRosto(ref)!;
      expect(reservados.has(ref)).toBe(false);
      expect(r.papel).toBe(conj);
      expect(P.tons[t.pele]).toContain(r.tom);
      expect(['JPN', 'KOR'].includes(pais)).toBe(r.perfil === 'asia_oriental');
      if (cargo === 'coach') expect(r.extras).not.toContain('corpulento');
      if (conj === 'j') { expect(r.extras).not.toContain('oculos'); expect(Math.abs(r.idade - Math.max(18, idade)) <= P.idade_max || r.cor === 'cor_fantasia' || r.extras.includes('tatuagem_ou_marca_na_cara')).toBe(true); }
      if (r.cor === 'cor_fantasia' || r.extras.includes('tatuagem_ou_marca_na_cara')) { raros++; if (conj === 'j') { expect(idade).toBeGreaterThanOrEqual(18); expect(idade).toBeLessThanOrEqual(30); } }
      expect(escolherNovo(p, 40)).toBe(ref);
    }
    expect(novos).toBeGreaterThan(1000);
    expect(raros / novos).toBeLessThan(0.05);
    expect(candidatosNovos({ semente: 'a', conj: 'j', pele: 6, cabelo: 'preto', pais: 'SEN', idade: 17 }).every((r) => r.tom >= 5)).toBe(true);
  });

  it('avatar próprio: só do dono, foto do utilizador ganha, libertar no editor, colegas de plantel mudam de rosto', async () => {
    const s = await novoJogo(), w = s.w!, st = w.jogadores!;
    const [a, b] = plantel(w, s.clube), id0 = st.ids[a], id1 = st.ids[b], cr = [...reservados][0];
    try {
      definirAvatares({ versao: 1, jogador: { 9000001: cr, 9000002: 'silhueta' }, reservados: { [cr]: '9000001' } });
      expect(avatarFixo('fm9000001')).toBe(cr);
      expect(generatePlayerFace(pessoa('fm9000001'))).toContain(`rostos2/${cr}.webp`);
      expect(generatePlayerFace(pessoa('fm9000002'))).not.toContain('<image');
      expect(generatePlayerFace(pessoa('fm9000003'))).not.toContain(cr);
      fotosGaleria.set('fm9000001', '/edicoes/j/minha.webp');
      expect(generatePlayerFace(pessoa('fm9000001'))).toContain('/edicoes/j/minha.webp');
      fotosGaleria.clear();
      // Libertado: outra pessoa fica com o rosto e o dono volta ao automático.
      fotosGaleria.set('fm9000003', `rostos2/${cr}.webp`);
      expect(avatarFixo('fm9000001')).toBeNull();
      expect(generatePlayerFace(pessoa('fm9000003'))).toContain(cr);
    } finally { st.ids[a] = id0; st.ids[b] = id1; definirAvatares(null); }
    expect(rostoDoCaminho('rostos2/cr_99_99.webp')).toBeNull();
    expect(rostoDoCaminho('https://x/rostos2/cr_03_01.webp')).toBeNull();
  }, 300000);

  it('jogo novo: sem rostos repetidos nem quase iguais no plantel, ninguém com um reservado; gravação antiga muda só quem entra depois', async () => {
    const s = await novoJogo(), w = s.w!, st = w.jogadores!, gerado = w.fonte !== 'fm27';
    expect(w.rostos2?.todos).toBe(gerado);
    let novos = 0, total = 0;
    for (let c = 0; c < 40; c++) {
      const refs = plantel(w, c).map((j) => rostoDeJogador(w, j).rosto).filter((x): x is string => !!x);
      total += refs.length; novos += refs.filter((r) => r[0] === 'c').length;
      expect(new Set(refs.map(familiaRosto)).size).toBe(refs.length);
      expect(refs.some((r) => reservados.has(r))).toBe(false);
      const staff = (w.economia!.staff.porClube[c] ?? []).map((m) => rostoDePessoa(w, m.id, m.pais ?? w.clubes[c].pais, c).rosto).filter((x): x is string => !!x);
      expect(new Set(staff.map(familiaRosto)).size).toBe(staff.length);
      expect(staff.every((r) => r[0] === 'r' || etiquetaRosto(r)!.papel === 's')).toBe(true);
    }
    if (gerado) { expect(total).toBeGreaterThan(500); expect(novos / total).toBeGreaterThan(0.05); }

    // A mesma carreira gravada por uma versão anterior (sem a marca).
    const { rostos2: _m, ...velho } = structuredClone(s.registo) as RegistoJogo;
    const s2 = new Sessao(fontePacotes());
    await s2.carregar(velho);
    const w2 = s2.w!, m = w2.rostos2!;
    expect(m.todos).toBe(false);
    expect(s2.registo!.rostos2).toEqual(m);
    const caras = (x: World) => Array.from({ length: 3000 }, (_, k) => JSON.stringify({ ...rostoDeJogador(x, k * 7), evitar: undefined }));
    const antes = caras(w2);
    expect(antes.every((x) => !x.includes('"rosto"'))).toBe(true);
    expect(w2.jogadores!.ids.some((id) => entrouDepois(m, id))).toBe(false);
    expect(entrouDepois(m, `abc_001_a${m.academia + 1}`)).toBe(true);
    // Reabrir não volta a marcar nem muda nada.
    const s3 = new Sessao(fontePacotes());
    await s3.carregar(structuredClone(s2.registo!));
    expect(s3.w!.rostos2).toEqual(m);
    expect(caras(s3.w!)).toEqual(antes);
    expect(st.n).toBe(s3.w!.jogadores!.n);
  }, 600000);

  it('editor: um rosto da galeria guarda-se como caminho e passa na importação de edições', () => {
    const ok = lerFicheiroEdicoes(JSON.stringify({ versao: 1, tipo: 'futceo_edicoes_app', jogador: { fm1: { foto: 'rostos2/cr_03_01.webp' } } }));
    expect(ok.erros).toEqual([]);
    const mau = lerFicheiroEdicoes(JSON.stringify({ versao: 1, tipo: 'futceo_edicoes_app', jogador: { fm1: { foto: 'rostos2/../x.webp' } } }));
    expect(mau.erros.length).toBe(1);
  });
});

const REAL = FONTE_PEDIDA === 'fm27' && existsSync('packs-fm27/_fm27/avatares.json') && existsSync('data/fm27/principais_jogadores.csv');
describe.skipIf(!REAL)('Avatares dos principais jogadores (dados reais, privados)', () => {
  it('cada um mostra o que deve na ficha, no plantel e no mercado; tom certo; fotos intactas', async () => {
    const linhas = parseCsv(readFileSync('data/fm27/principais_jogadores.csv', 'utf8').replace(/^\uFEFF/, '')).map((l) => [l.fm_uid, l.tom_pele_1a6, l.avatar_id]);
    const ed = JSON.parse(readFileSync('packs-fm27/_fm27/edicoes.json', 'utf8')) as { jogador: Record<string, { foto?: string }>; novos?: Record<string, { foto?: string }> };
    const naoTrocar = new Set(readFileSync('data/fm27/avatares_nao_trocar.txt', 'utf8').split('\n').map((l) => l.split('#')[0].trim()).filter(Boolean));
    const s = await novoJogo(), w = s.w!, st = w.jogadores!;
    const falta: string[] = [], mal: string[] = [], refs: string[] = [];
    let comAvatar = 0;
    for (const [uid, tom, avatar] of linhas) {
      const id = `fm${uid}`, j = st.idx(id);
      if (j === undefined) { falta.push(uid); continue; }
      const foto = ed.jogador[uid]?.foto ?? ed.novos?.[uid]?.foto;
      const svg = generatePlayerFace({ ...pessoa(id), nacionalidade: st.paises[st.pais[j]] }, rostoDeJogador(w, j));
      if (foto) { if (!svg.includes(foto)) mal.push(uid); continue; }
      if (naoTrocar.has(uid)) { if (avatarFixo(id)) mal.push(uid); continue; }
      const ref = avatarFixo(id)!, r = etiquetaRosto(ref);
      if (avatar) { comAvatar++; if (ref !== avatar) mal.push(uid); }
      if (!svg.includes(`/${ref}.webp`)) mal.push(uid);
      if (!r || !(r.tom === +tom || (r.tom <= 2 && +tom <= 2))) mal.push(uid);
      refs.push(ref);
    }
    expect(falta).toEqual([]);
    expect(mal).toEqual([]);
    expect(new Set(refs.map(familiaRosto)).size).toBeGreaterThanOrEqual(refs.length - 6);
    expect(new Set(refs).size).toBe(refs.length);
    expect(comAvatar).toBeGreaterThanOrEqual(130);
    // Ninguém mais no mundo tem um rosto reservado.
    const donoDe = new Map(linhas.filter((l) => l[2]).map((l) => [l[2], `fm${l[0]}`]));
    for (let j = 0; j < st.n; j += 3) { const o = rostoDeJogador(w, j).rosto; if (o && donoDe.has(o)) expect(donoDe.get(o)).toBe(st.ids[j]); }
    // Num plantel com avatares próprios ninguém repete o rosto de outro.
    for (const c of new Set(linhas.map((l) => st.clube[st.idx(`fm${l[0]}`)!]).filter((c) => c >= 0)).values()) {
      const img = plantel(w, c).map((j) => ({ j, h: /href="([^"]+)"/.exec(generatePlayerFace({ ...pessoa(st.ids[j]), nacionalidade: st.paises[st.pais[j]] }, rostoDeJogador(w, j)))?.[1] ?? '' }));
      for (const x of img) if (avatarFixo(st.ids[x.j]) && x.h.includes('rostos')) expect(img.filter((y) => y.h === x.h).length).toBe(1);
    }
  }, 600000);

  it('as fotos escolhidas pelo utilizador são as mesmas, byte a byte', () => {
    const f = 'docs/relatorios/privado/protegidas_hashes.json';
    if (!existsSync(f)) return;
    const h = JSON.parse(readFileSync(f, 'utf8')) as Record<string, string>;
    let n = 0;
    for (const [cam, sha] of Object.entries(h)) { const p = [cam, `data/fm27/edicoes/fotos/${cam}`].find((x) => existsSync(x)); if (!p) continue; n++; expect(createHash('sha256').update(readFileSync(p)).digest('hex')).toBe(sha); }
    expect(n).toBeGreaterThan(150);
  });
});

