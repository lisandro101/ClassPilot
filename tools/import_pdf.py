"""Convertí localmente una presentación PDF a una clase importable."""
import argparse
import base64
import json
from pathlib import Path
import pymupdf

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('pdf',type=Path)
parser.add_argument('--title',default='')
parser.add_argument('--width',type=int,default=1450)
parser.add_argument('--minutes',type=int,default=3)
parser.add_argument('--output',type=Path,default=Path('clase-privada.json'))
args=parser.parse_args()
slides=[]
with pymupdf.open(args.pdf) as pdf:
    if len(pdf)>300 or not 1<=args.minutes<=240 or not 320<=args.width<=3000:
        parser.error('Máximo 300 páginas, 1 a 240 minutos y ancho de 320 a 3000 px')
    for i,p in enumerate(pdf,1):
        scale=args.width/max(p.rect.width,p.rect.height)
        image=p.get_pixmap(matrix=pymupdf.Matrix(scale,scale),alpha=False)
        data=base64.b64encode(image.tobytes('jpeg',jpg_quality=86)).decode()
        title=next((s.strip() for s in p.get_text().splitlines() if len(s.strip())>7 and s.strip()!='En alianza con'),f'Diapositiva {i}')
        slides.append(dict(id=f's{i}',title=title[:150],minutes=args.minutes,image='data:image/jpeg;base64,'+data,notes=''))
out=json.dumps(dict(title=args.title or args.pdf.stem,slides=slides),ensure_ascii=False).encode()
if len(out)>31*1024*1024:
    parser.error('Reducí --width o dividí el PDF en dos clases')
args.output.write_bytes(out)
print(f'{len(slides)} diapositivas · {args.output}')
