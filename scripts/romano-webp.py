# Prompt 16, Bloco D: converte as fotos do jornalista (romano/*.jpg, privadas, fora do repositório) para 256 px WebP em
# romano/web/. Só para a construção privada (fm27). Uso: python3 scripts/romano-webp.py
import os
from PIL import Image

raiz = os.path.join(os.path.dirname(__file__), '..', 'romano')
saida = os.path.join(raiz, 'web')
os.makedirs(saida, exist_ok=True)
for n in sorted(os.listdir(raiz)):
    if not n.lower().endswith(('.jpg', '.jpeg', '.png')):
        continue
    im = Image.open(os.path.join(raiz, n)).convert('RGB')
    w, h = im.size
    lado = min(w, h)
    # Recorte quadrado (centrado; um pouco acima para o rosto) e 256 px.
    x0, y0 = (w - lado) // 2, max(0, int((h - lado) * 0.25))
    im = im.crop((x0, y0, x0 + lado, y0 + lado)).resize((256, 256), Image.LANCZOS)
    destino = os.path.join(saida, os.path.splitext(n)[0].lower() + '.webp')
    im.save(destino, 'WEBP', quality=82, method=6)
    print(destino, os.path.getsize(destino), 'bytes')
