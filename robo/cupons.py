"""
Cupons da Shopee: todo dia confere as campanhas da Shopee que falam de cupom e grava data/cupons-shopee.json
com o link de afiliada da página de cupons. Nas datas iguais (01/01, 02/02...), o robô roda mais vezes no dia.
A Shopee não entrega os códigos por aqui: o site avisa o dia e leva para a página onde a pessoa resgata.
"""

import json
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atualizar as base

SAIDA = os.path.join(base.RAIZ, "data", "cupons-shopee.json")
PAGINA = "https://shopee.com.br/m/cupom-de-desconto"


def main():
    antes = {}
    try:
        antes = json.load(open(SAIDA, encoding="utf-8"))
    except Exception:
        pass
    agora = datetime.now(base.BRT)
    link = antes.get("link")
    if not link:
        d = base.shopee_chamar('mutation{generateShortLink(input:{originUrl:"%s",subIds:["cupom"]}){shortLink}}' % PAGINA)
        link = ((d or {}).get("generateShortLink") or {}).get("shortLink")
    campanhas, falhou = [], True
    for palavra in ("cupom", "%d.%d" % (agora.month, agora.month)):
        d = base.shopee_chamar('query{shopeeOfferV2(keyword:"%s",sortType:1,page:1,limit:20){nodes{offerName offerLink periodStartTime periodEndTime}}}' % palavra)
        if d is None:
            continue
        falhou = False
        for n in ((d.get("shopeeOfferV2") or {}).get("nodes")) or []:
            nome, fim = " ".join((n.get("offerName") or "").split()), int(n.get("periodEndTime") or 0)
            if "cupo" not in base._sem_acento(nome).lower() or not str(n.get("offerLink") or "").startswith("https://"):
                continue
            if fim and fim < agora.timestamp() or any(c["l"] == n["offerLink"] for c in campanhas):
                continue
            campanhas.append({"n": nome[:90], "l": n["offerLink"], **({"ate": datetime.fromtimestamp(fim, base.BRT).strftime("%Y-%m-%d")} if 0 < fim < 4e9 else {})})
    if falhou:
        campanhas = [c for c in antes.get("campanhas", []) if c.get("ate", "9") >= agora.strftime("%Y-%m-%d")]
    json.dump({"em": agora.strftime("%d/%m/%Y às %H:%M"), "link": link, "campanhas": campanhas[:6]}, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Cupons Shopee:", "link ok" if link else "sem link", "|", len(campanhas), "campanhas", "(API falhou)" if falhou else "")


if __name__ == "__main__":
    main()
