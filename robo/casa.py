"""
Itens para casa da página "Casa e rotina".

Para cada item da lista abaixo, busca na Shopee (API de afiliada) os anúncios mais vendidos,
fica só com os bem avaliados (nota 4,7 ou mais, com vendas) que são mesmo aquele item,
e escolhe o mais barato entre eles. Grava data/casa.json, que a página casa.html lê.

Se a API falhar num item, mantém a oferta de ontem desse item.
"""

import json
import os
import sys
import unicodedata
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atualizar as base  # reaproveita a chamada assinada da API da Shopee

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, "data", "casa.json")

# grupo, item, palavra de busca, palavras obrigatórias (todas), palavras proibidas, prioridade[, preço mínimo]
ITENS = [
    # Casa nova: o que comprar primeiro
    ("Cama e banho", "Protetor de colchão casal impermeável", "protetor de colchao casal impermeavel",
     ["protetor", "colchao"], ["berco", "solteiro", "bebe"], "essencial"),
    ("Cama e banho", "Travesseiro", "travesseiro", ["travesseiro"], ["fronha", "capa", "bebe", "infantil", "kit 4", "magnet", "infravermelho", "cervical", "terapeut"], "essencial"),
    ("Cama e banho", "Jogo de lençol casal", "jogo de lencol casal", ["lencol|lencois", "casal"], ["solteiro", "berco", "king"], "essencial"),
    ("Cama e banho", "Jogo de toalhas banho e rosto", "jogo de toalhas banho rosto", ["toalha", "banho"], ["praia", "bebe", "capuz", "mesa", "piscina"], "essencial"),
    ("Cama e banho", "Tapete de banheiro antiderrapante", "tapete banheiro antiderrapante", ["tapete", "banheiro"], ["kit 3", "box"], "essencial"),
    ("Cozinha", "Jogo de panelas antiaderente", "jogo de panelas antiaderente", ["panela"], ["pressao", "eletrica", "infantil", "brinquedo"], "essencial"),
    ("Cozinha", "Faqueiro / jogo de talheres inox", "faqueiro inox 24 pecas", ["faqueiro|talher"], ["infantil", "bebe", "descartavel", "madeira", "estojo", "viagem", "3 pecas"], "essencial"),
    ("Cozinha", "Potes herméticos de vidro", "potes hermeticos vidro", ["pote", "vidro"], ["tempero"], "essencial"),
    ("Cozinha", "Panos de prato", "kit pano de prato algodao", ["pano de prato|panos de prato|pano de copa|panos de copa"], ["toalha de mesa", "arame", "aco", "esponja"], "essencial"),
    ("Limpeza", "Mop giratório", "mop giratorio balde", ["mop"], ["refil"], "essencial"),
    ("Limpeza", "Panos de microfibra", "pano microfibra limpeza kit", ["microfibra"], ["carro", "automotivo", "oculos"], "essencial"),
    ("Limpeza", "Escova sanitária com suporte", "escova sanitaria com suporte", ["escova", "sanitaria"], ["refil"], "essencial"),
    # Organização (o mais pedido por quem está montando a casa)
    ("Organização", "Organizador de gaveta", "organizador de gaveta", ["organizador", "gaveta"], ["joia", "maquiagem"], "organizar"),
    ("Organização", "Caixa organizadora com tampa", "caixa organizadora com tampa", ["caixa", "organizadora"], ["ferramenta", "pesca", "joia"], "organizar"),
    ("Organização", "Cabides de veludo antideslizantes", "cabide veludo antideslizante", ["cabide"], ["infantil", "bebe"], "organizar"),
    ("Organização", "Cesto de roupa suja", "cesto roupa suja", ["cesto"], ["infantil"], "organizar"),
    ("Organização", "Organizador de geladeira", "organizador de geladeira", ["organizador", "geladeira"], ["adesivo"], "organizar"),
    # Pode esperar (na pesquisa, uso certo para a maioria)
    ("Pode esperar", "Air fryer", "fritadeira air fryer 4 litros", ["fryer|fritadeira"], ["forma", "forminha", "papel", "cesto", "acessorio", "tapete", "capa", "silicone", "kit", "grelha", "pururuca", "pellet"], "esperar", 150),
    ("Pode esperar", "Toalha de mesa", "toalha de mesa", ["toalha", "mesa"], ["banho", "rosto", "pvc", "plastico", "transparente"], "esperar"),
    ("Pode esperar", "Jogo de taças", "jogo de tacas vidro", ["taca"], ["plastico", "acrilico", "descartavel"], "esperar"),
    # Para os filhos
    ("Para os filhos", "Lancheira térmica infantil", "lancheira termica infantil", ["lancheira"], ["adulto", "marmita eletrica"], "filhos"),
    ("Para os filhos", "Garrafa de água infantil", "garrafa agua infantil", ["garrafa"], ["termica 1l", "academia"], "filhos"),
    ("Para os filhos", "Pote para lanche com divisórias", "pote lanche infantil divisoria", ["pote"], ["racao", "pet"], "filhos"),
    ("Para os filhos", "Quadro de rotina e tarefas infantil", "quadro rotina infantil tarefas", ["rotina"], ["adulto"], "filhos"),
]


def sem_acento(t):
    t = unicodedata.normalize("NFKD", (t or "").lower())
    return "".join(c for c in t if not unicodedata.combining(c))


def combina(nome, obrig, proib):
    n = sem_acento(nome)
    # cada palavra obrigatória pode ter alternativas separadas por "|" (ex.: "lencol|lencois")
    if not all(any(sem_acento(a) in n for a in p.split("|")) for p in obrig):
        return False
    return not any(sem_acento(p) in n for p in proib)


def melhor(busca, obrig, proib, minimo=0):
    consulta = (
        'query{productOfferV2(keyword:"%s",sortType:2,page:1,limit:50){nodes{'
        "itemId productName priceMin offerLink imageUrl ratingStar sales shopName}}}" % busca.replace('"', "")
    )
    dados = base.shopee_chamar(consulta)
    if dados is None:
        return None, True
    nodes = ((dados.get("productOfferV2") or {}).get("nodes")) or []
    bons = []
    for nd in nodes:
        try:
            preco = float(nd.get("priceMin") or 0)
            nota = float(nd.get("ratingStar") or 0)
            vendas = int(nd.get("sales") or 0)
        except (TypeError, ValueError):
            continue
        if preco <= minimo or nota < 4.7 or vendas < 50:
            continue
        if not combina(nd.get("productName", ""), obrig, proib):
            continue
        bons.append((preco, nota, vendas, nd))
    if not bons:
        return None, False
    preco, nota, vendas, nd = min(bons, key=lambda x: x[0])
    return {
        "preco": round(preco, 2), "link": nd.get("offerLink"), "imagem": nd.get("imageUrl"),
        "nota": round(nota, 1), "vendas": vendas, "loja": nd.get("shopName"), "anuncio": nd.get("productName"),
    }, False


def main():
    anterior = {}
    if os.path.exists(SAIDA):
        try:
            for it in json.load(open(SAIDA, encoding="utf-8")).get("itens", []):
                anterior[it["item"]] = it
        except Exception:
            pass
    itens, achados = [], 0
    for grupo, item, busca, obrig, proib, prio, *extra in ITENS:
        oferta, falhou = melhor(busca, obrig, proib, extra[0] if extra else 0)
        if oferta is None and falhou and item in anterior:
            oferta = anterior[item].get("oferta")
        if oferta:
            achados += 1
        itens.append({"grupo": grupo, "item": item, "prioridade": prio, "oferta": oferta})
    if achados == 0 and anterior:
        print("Casa: nenhuma oferta hoje; mantendo o arquivo de ontem.")
        return
    agora = datetime.now(base.BRT).strftime("%d/%m/%Y às %H:%M")
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    json.dump({"atualizado_em": agora, "itens": itens}, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Casa: {achados} de {len(itens)} itens com oferta.")


if __name__ == "__main__":
    main()
