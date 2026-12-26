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


def melhor(busca, obrig, proib, minimo=0, oficial=False, vendas_min=50):
    consulta = (
        'query{productOfferV2(keyword:"%s",sortType:2,page:1,limit:50){nodes{'
        "itemId productName priceMin offerLink imageUrl ratingStar sales shopName shopType}}}" % busca.replace('"', "")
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
        if preco <= minimo or nota < 4.7 or vendas < vendas_min:
            continue
        if base.parece_internacional(nd) or (oficial and 1 not in (nd.get("shopType") or [])):
            continue
        if not combina(nd.get("productName", ""), obrig, proib):
            continue
        bons.append((preco, nota, vendas, nd))
    if not bons:
        return None, False
    preco, nota, vendas, nd = min(bons, key=lambda x: x[0])
    return {
        "preco": round(preco, 2), "link": nd.get("offerLink"), "imagem": nd.get("imageUrl"),
        "nota": round(nota, 1), "vendas": vendas, "loja": nd.get("shopName"), "oficial": 1 in (nd.get("shopType") or []), "anuncio": nd.get("productName"),
    }, False


# Verão: praia, calor e viagem (o site mostra só na estação). True = só loja oficial da Shopee.
VERAO = [
    ("Praia", "Toalha de praia", "toalha de praia", ["toalha", "praia"], ["infantil capuz", "mesa", "suporte", "clip", "prendedor", "bolsa"], 0, False),
    ("Praia", "Canga de praia", "canga de praia", ["canga"], ["tecido por metro", "atacado", "suporte"], 0, False),
    ("Praia", "Biquíni", "biquini feminino", ["biquini"], ["infantil", "bojo avulso", "atacado", "so calcinha", "calcinha avulsa"], 15, False),
    ("Praia", "Maiô ou biquíni infantil", "maio infantil praia", ["maio|biquini", "infantil"], ["adulto", "ballet", "bale"], 0, False),
    ("Praia", "Brinquedos de praia", "brinquedo de praia balde areia infantil", ["praia|areia", "balde|brinquedo|kit"], ["cinetica", "magica", "gato", "pet", "massinha"], 0, False),
    ("Praia", "Cadeira de praia", "cadeira de praia", ["cadeira", "praia"], ["capa", "tecido", "bolsa para", "suporte", "infantil", "boneca", "refil", "lona"], 40, False),
    ("Praia", "Guarda-sol", "guarda sol praia", ["guarda sol|guarda-sol"], ["suporte", "saca areia", "base", "capa", "mini", "tecido", "ponteira", "bebe"], 40, False),
    ("Praia", "Bolsa de praia", "bolsa de praia grande", ["bolsa", "praia"], ["termica", "infantil", "chaveiro"], 0, False),
    ("Calor", "Ventilador", "ventilador de mesa 40cm", ["ventilador"], ["mini", "portatil", "usb", "helice", "capa", "grade", "motor", "suporte", "pescoco", "peca", "controle"], 80, True),
    ("Calor", "Climatizador de ar", "climatizador de ar", ["climatizador"], ["mini", "portatil usb", "usb", "filtro", "bomba", "capa", "controle", "gelo", "peca"], 200, True),
    ("Calor", "Ar-condicionado portátil", "ar condicionado portatil 9000 btus", ["ar condicionado|ar-condicionado", "btu"], ["mini", "usb", "capa", "suporte", "controle", "mangueira", "filtro", "kit", "vedacao"], 900, True),
    ("Calor", "Garrafa térmica", "garrafa termica inox", ["garrafa", "termica"], ["tampa", "capa", "escova", "borracha", "infantil"], 20, True),
    ("Calor", "Bolsa térmica", "bolsa termica cooler praia", ["termica|cooler", "bolsa|cooler"], ["gel", "compressa", "colica", "adesivo", "computador", "notebook"], 0, False),
    ("Viagem", "Mala de bordo", "mala de bordo 10kg", ["mala"], ["capa", "roda", "cadeado", "maternidade", "etiqueta", "infantil", "boneca", "balanca"], 80, False),
    ("Viagem", "Organizador de mala", "organizador de mala kit", ["organizador", "mala"], ["porta malas", "porta-malas", "carro"], 0, False),
    ("Viagem", "Necessaire de viagem", "necessaire de viagem", ["necessaire"], ["infantil", "escolar"], 0, False),
    ("Viagem", "Almofada de pescoço", "almofada de pescoco viagem", ["almofada|travesseiro", "pescoco"], ["capa", "eletrica", "massage", "cervical"], 0, False),
    ("Viagem", "Mochila de viagem", "mochila de viagem grande", ["mochila", "viagem"], ["infantil", "capa", "tatica"], 40, False),
]


def verao():
    saida = os.path.join(RAIZ, "data", "verao.json")
    anterior = {}
    if os.path.exists(saida):
        try:
            anterior = {i["item"]: i.get("oferta") for i in json.load(open(saida, encoding="utf-8")).get("itens", [])}
        except Exception:
            pass
    itens = []
    for grupo, item, busca, obrig, proib, minimo, oficial in VERAO:
        oferta, falhou = melhor(busca, obrig, proib, minimo, oficial, 20 if oficial else 50)
        if oferta is None and falhou:
            oferta = anterior.get(item)
        itens.append({"grupo": grupo, "item": item, "prioridade": sem_acento(grupo), "oferta": oferta})
        print("Verão:", item, "->", (oferta["preco"], oferta["nota"], oferta["vendas"], oferta["loja"], oferta["anuncio"][:80]) if oferta else "sem oferta")
    if not any(i["oferta"] for i in itens):
        print("Verão: nenhuma oferta hoje; mantendo o arquivo anterior.")
        return
    agora = datetime.now(base.BRT).strftime("%d/%m/%Y às %H:%M")
    json.dump({"atualizado_em": agora, "itens": itens}, open(saida, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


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
    verao()
