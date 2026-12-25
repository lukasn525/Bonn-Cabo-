import re
s=open('karten.html',encoding='utf-8').read()
arts=re.findall(r'<div class="card"><svg viewBox="([^"]+)"[^>]*>\n(.*?)\n</svg>',s,re.S); assert len(arts)==15
out=[]
for i,(vb,a) in enumerate(arts):
    n='b' if i==14 else i
    if i==14: a='<g transform="translate(-9.6 -39) scale(1.157)">'+a+'</g>'
    out.append(f'<g id="a{n}">{a}</g>')
t=open('vorlage.html',encoding='utf-8').read(); assert t.count('/*ART*/')==1
import sys,os
api=sys.argv[1] if len(sys.argv)>1 else 'https://tdbsxbdzebjkaynyfagp.supabase.co/functions/v1/cabo'
ziel='../public/index.html'
assert t.count('/*API*/')==1
open(ziel,'w',encoding='utf-8').write(t.replace('/*ART*/','\n'.join(out)).replace('/*API*/',api))
