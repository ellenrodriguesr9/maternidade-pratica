import json,re,urllib.request
u=[p['imagem'] for p in json.load(open('data/produtos.json'))['produtos'] if p.get('imagem')]+[i['oferta']['imagem'] for i in json.load(open('data/casa.json'))['itens'] if i.get('oferta')]
u=list(dict.fromkeys(u))
def mini(x):
    if 'vteximg' in x: return re.sub(r'(/arquivos/ids/\d+)(?=/)',r'\1-320-320',x)
    if 'shopee' in x: return x.split('?')[0]+'_tn'
    return x
def pega(x):
    try:
        r=urllib.request.urlopen(urllib.request.Request(x,headers={'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'}),timeout=25);b=r.read()
        return r.status,len(b),r.headers.get('content-type')
    except Exception as e: return str(e)[:60],0,''
to=tm=0;mx=0;ruins=[]
for x in u:
    a=pega(x);b=pega(mini(x));to+=a[1];tm+=b[1];mx=max(mx,a[1])
    if b[0]!=200 or not str(b[2]).startswith('image') or b[1]<1500: ruins.append((x,a,b))
print('RESULT fotos',len(u),'media original KB',to//len(u)//1024,'maior KB',mx//1024,'media mini KB',tm//len(u)//1024,'ruins',len(ruins))
for r in ruins[:15]: print('RESULT',r)
