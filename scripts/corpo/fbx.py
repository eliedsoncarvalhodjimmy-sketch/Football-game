# Leitor de FBX binário (6.1 e 7.x): devolve a árvore crua de nós. Usado por extrair.py (corpo dos jogadores, Anexo E1).
import struct, zlib, sys
def ler(path):
    b = open(path, 'rb').read()
    ver = struct.unpack_from('<I', b, 23)[0]
    w = 8 if ver >= 7500 else 4
    def prop(o):
        t = chr(b[o]); o += 1
        if t == 'Y': return struct.unpack_from('<h', b, o)[0], o + 2
        if t == 'C': return b[o] != 0, o + 1
        if t == 'I': return struct.unpack_from('<i', b, o)[0], o + 4
        if t == 'F': return struct.unpack_from('<f', b, o)[0], o + 4
        if t == 'D': return struct.unpack_from('<d', b, o)[0], o + 8
        if t == 'L': return struct.unpack_from('<q', b, o)[0], o + 8
        if t in 'SR':
            n = struct.unpack_from('<I', b, o)[0]; s = b[o + 4:o + 4 + n]
            return (s.decode('utf8', 'replace') if t == 'S' else s), o + 4 + n
        if t in 'fdlib':
            n, enc, cl = struct.unpack_from('<III', b, o); o += 12
            raw = b[o:o + cl]; o += cl
            if enc: raw = zlib.decompress(raw)
            fmt = {'f': 'f', 'd': 'd', 'l': 'q', 'i': 'i', 'b': 'B'}[t]
            return list(struct.unpack('<%d%s' % (n, fmt), raw)), o
        raise ValueError('tipo %r em %d' % (t, o))
    def no(o):
        if w == 8: end, np_, pl = struct.unpack_from('<QQQ', b, o); o += 24
        else: end, np_, pl = struct.unpack_from('<III', b, o); o += 12
        nl = b[o]; o += 1
        if end == 0: return None, o
        nome = b[o:o + nl].decode('latin1'); o += nl
        props = []
        for _ in range(np_):
            v, o = prop(o); props.append(v)
        filhos = []
        while o < end:
            f, o2 = no(o)
            if f is None: o = o2; break
            filhos.append(f); o = o2
        return {'n': nome, 'p': props, 'c': filhos}, end
    o = 27; raiz = []
    while o < len(b) - 200:
        try: f, o = no(o)
        except Exception as e: break
        if f is None: break
        raiz.append(f)
    return ver, raiz
if __name__ == '__main__':  # mostra a árvore: python3 -I fbx.py <ficheiro> [profundidade]
    ver, r = ler(sys.argv[1]); print('versão', ver)
    def show(n, d):
        if d > int(sys.argv[2] if len(sys.argv) > 2 else 3): return
        ps = [ (str(p)[:30] if not isinstance(p, list) else 'arr[%d]' % len(p)) for p in n['p'][:5]]
        print('  ' * d + n['n'], ps, '(%d filhos)' % len(n['c']))
        for c in n['c'][:14]: show(c, d + 1)
    for n in r: show(n, 0)
def arr(n):
    p = n['p']
    return p[0] if len(p) == 1 and isinstance(p[0], list) else p
