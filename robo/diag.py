import json,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import atualizar as base
B=["berco bebe","berco","mini berco","berco portatil","berco americano","berco 3 em 1","saquinho pote armazenar leite materno","saquinho leite materno","pote leite materno","armazenamento leite materno","saco para leite materno"]
R={}
for b in B:
    l=[]
    for s in(2,1):
        d=base.shopee_chamar('query{productOfferV2(keyword:"%s",sortType:%d,page:1,limit:50){nodes{itemId productName priceMin offerLink ratingStar sales shopName shopType}}}'%(b,s))
        for n in((d or {}).get("productOfferV2")or{}).get("nodes")or[]:
            x=[n["itemId"],n["productName"][:110],n["priceMin"],n["ratingStar"],n["sales"],n["shopName"],n["shopType"]]
            if x not in l:l.append(x)
    R[b]=l
json.dump(R,open("data/diag.json","w"),ensure_ascii=False,indent=0)
