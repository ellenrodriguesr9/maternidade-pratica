import json,sys,os,re,collections
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import atualizar as b, casa
def p(*a): print("RESULT",*a)
d=b.shopee_chamar('query{__type(name:\\"ProductOfferV2\\"){fields{name description}}}'.replace('\\\\"','"').replace('\\"','"'))
for f in ((d or {}).get("__type") or {}).get("fields") or []: p("campo",f["name"],"|",(f.get("description") or "")[:160])
d=b.shopee_chamar('query{__type(name:"Query"){fields{name args{name description}}}}')
for f in ((d or {}).get("__type") or {}).get("fields") or []: p("query",f["name"],[(a["name"],(a.get("description") or "")[:90]) for a in f["args"]])
pre=collections.Counter()
for g,i,q,o,pr,*_ in casa.ITENS[::3]:
    d=b.shopee_chamar('query{productOfferV2(keyword:"%s",sortType:2,page:1,limit:50){nodes{itemId productName priceMin imageUrl ratingStar sales shopName shopType shopId productLink}}}'%q)
    for n in ((d or {}).get("productOfferV2") or {}).get("nodes") or []:
        k=n["imageUrl"].split("/file/")[-1].split("-")[0] if "-" in n["imageUrl"] else "antigo";pre[k]+=1
        if k in("cn","sg") and pre[k]<14: p(k,n["itemId"],n["shopId"],n["shopType"],n["shopName"],"|",n["productName"][:60],n["priceMin"],n["ratingStar"],n["sales"])
p("prefixos",dict(pre))
c=collections.Counter()
for x in json.load(open("data/produtos.json"))["produtos"]:
    if not any(l["loja"]=="Shopee" and l.get("preco") for l in x["lojas"]): continue
    o=b.shopee_melhor_oferta(x["marca"],x["linha"],x["tamanho"],x["quantidade"])
    if o:
        n=float(o["nota"] or 0); c["boa" if n>=4.7 else "4.5-4.7" if n>=4.5 else "sem nota" if n==0 else "baixa"]+=1
        if n<4.7: p("fralda",x["id"],o["preco"],n,o.get("vendas"),o.get("loja"))
p("fraldas",dict(c))
