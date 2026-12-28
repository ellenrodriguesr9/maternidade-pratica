"""
Itens para casa da página "Casa e rotina".

Para cada item da lista abaixo, busca na Shopee (API de afiliada) os anúncios mais vendidos,
fica só com os bem avaliados (nota 4,7 ou mais, com vendas) que são mesmo aquele item,
e escolhe o mais barato entre eles. Grava data/casa.json, que a página casa.html lê.

Se a API falhar num item, mantém a oferta de ontem desse item.
"""

import json
import os
import re
import sys
import time
import unicodedata
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalogo import CATALOGO, COMECO, NUNCA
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


def no_comeco(nome, termos, palavras=5):
    inicio = " ".join(re.findall(r"[a-z0-9]+", sem_acento(nome))[:palavras])
    return any(sem_acento(x).replace("-", " ") in inicio for x in termos.split("|"))


_CACHE = {}  # guarda a resposta de cada busca, para o mesmo item não ser pedido duas vezes no dia


def buscar_bons(busca, obrig, proib, minimo=0, oficial=False, vendas_min=50, comeco=None):
    """Anúncios bem avaliados que são mesmo o item: ([(preço, nota, vendas, anúncio)], falhou)."""
    if busca not in _CACHE:
        consulta = (
            'query{productOfferV2(keyword:"%s",sortType:2,page:1,limit:50){nodes{'
            "itemId productName priceMin priceMax offerLink imageUrl ratingStar sales shopName shopType}}}" % busca.replace('"', "")
        )
        dados = base.shopee_chamar(consulta)
        if dados is None:
            return [], True
        _CACHE[busca] = ((dados.get("productOfferV2") or {}).get("nodes")) or []
    bons = []
    for nd in _CACHE[busca]:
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
        if comeco and not no_comeco(nd.get("productName", ""), comeco):
            continue
        bons.append((preco, nota, vendas, nd))
    return bons, False


def melhor(busca, obrig, proib, minimo=0, oficial=False, vendas_min=50, comeco=None):
    bons, falhou = buscar_bons(busca, obrig, proib, minimo, oficial, vendas_min, comeco)
    if not bons:
        return None, falhou
    preco, nota, vendas, nd = min(bons, key=lambda x: x[0])
    return {
        "preco": round(preco, 2), "link": nd.get("offerLink"), "imagem": nd.get("imageUrl"),
        "nota": round(nota, 1), "vendas": vendas, "loja": nd.get("shopName"), "oficial": 1 in (nd.get("shopType") or []), "anuncio": nd.get("productName"),
    }, False


POR_ITEM = 16  # quantos anúncios de cada item vão para a página de ofertas
SETOR = {"Cama e banho": "cama", "Cozinha": "cozinha", "Limpeza": "limpeza", "Organização": "organizar", "Para os filhos": "filhos",
         "Praia": "praia", "Brinquedos": "brincar", "Calor": "calor", "Viagem": "viagem"}
SETOR_ITEM = {"Piscina infantil": "piscina", "Air fryer": "eletro", "Toalha de mesa": "cozinha", "Jogo de taças": "cozinha"}


def serve(nome):
    n = " " + " ".join(re.findall(r"[a-z0-9]+", sem_acento(nome))) + " "
    return not any(" " + x + " " in n for x in NUNCA)


def ofertas():
    """Página "Ofertas": vários anúncios de cada item. Grava data/ofertas.json."""
    saida = os.path.join(RAIZ, "data", "ofertas.json")
    antes = {}
    if os.path.exists(saida):
        try:
            antes = {i["item"]: i["ofertas"] for i in json.load(open(saida, encoding="utf-8")).get("itens", [])}
        except Exception:
            pass
    pedidos = []
    for grupo, item, busca, obrig, proib, prio, *extra in ITENS:
        comeco, fora = COMECO.get(item, (None, []))
        pedidos.append((SETOR_ITEM.get(item) or SETOR[grupo], item, prio == "essencial", busca, obrig, proib + fora, extra[0] if extra else 0, False, comeco))
    for setor, item, busca, comeco, obrig, proib, minimo, oficial in CATALOGO:
        pedidos.append((setor, item, False, busca, obrig, proib, minimo, oficial, comeco))
    for grupo, item, busca, obrig, proib, minimo, oficial, comeco in VERAO:
        pedidos.append((SETOR_ITEM.get(item) or SETOR[grupo], item, False, busca, obrig, proib, minimo, oficial, comeco))
    itens, vistos, total = [], set(), 0
    for setor, item, essencial, busca, obrig, proib, minimo, oficial, comeco in pedidos:
        bons, falhou = buscar_bons(busca, obrig, proib, minimo, oficial, 20 if oficial else 50, comeco)
        if falhou and item not in antes:  # item novo e a API falhou: espera e tenta mais uma vez
            time.sleep(25)
            bons, falhou = buscar_bons(busca, obrig, proib, minimo, oficial, 20 if oficial else 50, comeco)
        if falhou:
            lista = antes.get(item, [])
        else:
            lista, titulos = [], set()
            for preco, nota, vendas, nd in sorted(bons, key=lambda x: -x[2]):  # os mais vendidos primeiro
                chave, titulo = str(nd.get("itemId")), sem_acento(nd.get("productName"))[:45]
                if not serve(nd.get("productName")):
                    continue
                if chave in vistos or titulo in titulos or not str(nd.get("offerLink") or "").startswith("https://"):
                    continue
                vistos.add(chave)
                titulos.add(titulo)
                o = {"n": " ".join((nd.get("productName") or "").split())[:110], "p": round(preco, 2), "l": nd.get("offerLink"),
                     "i": nd.get("imageUrl"), "e": round(nota, 1), "v": vendas}
                try:
                    if float(nd.get("priceMax") or 0) > preco * 1.05:
                        o["d"] = 1  # o anúncio tem opções mais caras: o site mostra "a partir de"
                except (TypeError, ValueError):
                    pass
                if 1 in (nd.get("shopType") or []):
                    o["o"] = 1
                lista.append(o)
                if len(lista) == (24 if setor in ("praia", "brincar", "piscina", "viagem") else POR_ITEM):
                    break
        total += len(lista)
        print("Ofertas:", setor, "|", item, "->", len(lista), "(API falhou, lista de ontem)" if falhou else "")
        if lista:
            itens.append({"setor": setor, "item": item, **({"primeiro": 1} if essencial else {}), "ofertas": lista})
    if total < 100:
        print("Ofertas: poucas ofertas hoje; mantendo o arquivo anterior.")
        return
    agora = datetime.now(base.BRT).strftime("%d/%m/%Y às %H:%M")
    json.dump({"atualizado_em": agora, "itens": itens}, open(saida, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # versão leve para a página inicial: só os 3 mais vendidos de cada item
    leve = [{**i, "ofertas": i["ofertas"][:3]} for i in itens]
    json.dump({"atualizado_em": agora, "itens": leve}, open(os.path.join(RAIZ, "data", "ofertas-inicio.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"Ofertas: {total} links em {len(itens)} itens.")


# Verão: praia, calor e viagem (o site mostra só na estação). True = só loja oficial da Shopee.
VERAO = [
    # grupo, item, busca, obrigatórias, proibidas, preço mínimo, só loja oficial, começo do título
    ("Praia", "Toalha de praia", "toalha de praia", ["toalha", "praia"], ["rosto", "35x", "mao", "cabelo", "mesa", "suporte", "clip", "prendedor"], 12, False, "toalha"),
    ("Praia", "Canga de praia", "canga de praia", ["canga"], ["short", "curta", "amarracao", "saia", "infantil", "atacado", "suporte", "prendedor", "argola", "bolsa"], 10, False, "canga|kit canga"),
    ("Praia", "Biquíni", "biquini conjunto feminino", ["biquini"], ["infantil", "top concha", "atacado", "calcinha avulsa", "sutia", "bojo", "sex shop", "saida"], 25, False, "biquini"),
    ("Praia", "Maiô ou biquíni infantil", "maio infantil praia", ["maio|biquini", "infantil"], ["ballet", "bale", "ginastica"], 0, False, "maio|biquini"),
    ("Praia", "Cadeira de praia", "cadeira de praia", ["cadeira", "praia"], ["capa", "tecido", "suporte", "infantil", "boneca", "refil", "lona"], 40, False, "cadeira"),
    ("Praia", "Guarda-sol", "guarda sol praia", ["guarda sol|guarda-sol"], ["suporte", "saca", "base", "capa", "mini", "tecido", "ponteira"], 40, False, "guarda sol"),
    ("Praia", "Bolsa de praia", "bolsa de praia grande", ["bolsa", "praia"], ["infantil", "chaveiro", "lenco"], 15, False, "bolsa|sacola"),
    ("Brinquedos", "Balde e brinquedos de areia", "brinquedo de praia balde areia infantil", ["praia|areia", "balde|baldinho|brinquedo"], ["cinetica", "magica", "gato", "pet", "massinha"], 0, False, "balde|baldinho|brinquedo|kit"),
    ("Brinquedos", "Piscina infantil", "piscina inflavel infantil", ["piscina"], ["bomba", "capa", "forro", "cloro", "fralda", "boia", "bolinha", "reparo", "lona"], 30, False, "piscina"),
    ("Brinquedos", "Lançador de água", "pistola de agua brinquedo infantil", ["agua", "pistola|arminha|lancador|lanca"], ["gel", "orbeez", "lavadora", "jardim", "pressao"], 0, False, "pistola|arminha|lancador|lanca|kit"),
    ("Calor", "Ventilador", "ventilador de mesa", ["ventilador"], ["mini", "portatil", "usb", "helice", "capa", "grade", "motor", "pescoco", "peca", "controle"], 80, True, "ventilador|kit"),
    ("Calor", "Climatizador de ar", "climatizador de ar", ["climatizador"], ["mini", "usb", "filtro", "bomba", "capa", "controle", "peca"], 200, True, "climatizador"),
    ("Calor", "Ar-condicionado", "ar condicionado 9000 btus", ["ar condicionado|ar-condicionado", "btu"], ["mini", "usb", "capa", "suporte", "controle", "mangueira", "filtro", "kit instal", "vedacao", "placa"], 900, True, "ar condicionado"),
    ("Calor", "Garrafa térmica", "garrafa termica inox", ["garrafa", "termica"], ["tampa para", "capa", "escova", "borracha", "infantil"], 20, True, "garrafa"),
    ("Calor", "Bolsa térmica", "bolsa termica cooler", ["bolsa", "termica"], ["gel", "compressa", "colica", "computador", "notebook", "agua quente"], 15, False, "bolsa termica"),
    ("Viagem", "Mala de bordo", "mala de bordo 10kg", ["mala"], ["capa", "cadeado", "maternidade", "etiqueta", "infantil", "balanca"], 80, False, "mala"),
    ("Viagem", "Organizador de mala", "organizador de mala kit", ["organizador", "mala"], ["porta malas", "porta-malas", "carro", "maternidade", "vacuo", "edredom", "cinto"], 0, False, "organizador|kit"),
    ("Viagem", "Necessaire de viagem", "necessaire viagem feminina", ["necessaire"], ["infantil", "escolar", "sabonete"], 12, False, "necessaire|kit"),
    ("Viagem", "Almofada de pescoço", "almofada de pescoco viagem", ["almofada|travesseiro", "pescoco"], ["capa", "eletrica", "massage", "cervical", "bebe", "cadeirinha", "infantil"], 0, False, "almofada|travesseiro"),
    ("Viagem", "Mochila de viagem", "mochila de viagem", ["mochila", "viagem"], ["infantil", "capa", "tatica", "escolar", "faculdade"], 40, False, "mochila"),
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
    for grupo, item, busca, obrig, proib, minimo, oficial, comeco in VERAO:
        for _ in range(3):  # a API da Shopee falha bastante; tenta de novo antes de desistir
            oferta, falhou = melhor(busca, obrig, proib, minimo, oficial, 20 if oficial else 50, comeco)
            if oferta or not falhou:
                break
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
    if "so-verao" not in sys.argv:
        main()
    verao()
    if "so-verao" not in sys.argv:
        ofertas()
