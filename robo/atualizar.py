"""
Robô de preços da Maternidade Prática.

Roda todo dia (GitHub Actions) e:
1. lê a planilha de produtos (Google Sheets, exportada como CSV);
2. busca o menor preço de cada produto de catálogo no Mercado Livre (API oficial);
3. usa o preço da Amazon que está na planilha (até a API da Amazon ser liberada);
4. calcula o preço por fralda e grava tudo em data/produtos.json, que o site lê.

Variáveis de ambiente (guardadas nos "Secrets" do GitHub):
  SHEET_ID            id da planilha (obrigatório)
  ML_CLIENT_ID        app de desenvolvedor do Mercado Livre (opcional)
  ML_CLIENT_SECRET    idem
  ML_REFRESH_TOKEN    token de renovação do Mercado Livre
  GH_PAT + GITHUB_REPOSITORY  para guardar o novo token de renovação (o ML troca a cada uso)
"""

import base64
import csv
import io
import json
import os
import re
import sys
import time
from datetime import datetime, timezone, timedelta

import requests

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, "data", "produtos.json")
BRT = timezone(timedelta(hours=-3))
UA = {"User-Agent": "MaternidadePratica/1.0 (+https://github.com/ellenrodriguesr9/maternidade-pratica)"}


def ler_planilha(sheet_id, gid=0):
    url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export?format=csv&gid={gid}"
    r = requests.get(url, headers=UA, timeout=30)
    r.raise_for_status()
    r.encoding = "utf-8"
    return list(csv.DictReader(io.StringIO(r.text)))


def num(texto):
    """'R$ 1.234,56' -> 1234.56 ; '' -> None"""
    if texto is None:
        return None
    t = str(texto).replace("R$", "").replace(" ", "").strip()
    if not t:
        return None
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    try:
        return float(t)
    except ValueError:
        return None


def campo(linha, *nomes):
    for n in nomes:
        for k, v in linha.items():
            if k and k.strip().lower().startswith(n.lower()):
                return (v or "").strip()
    return ""


# ---------- Mercado Livre ----------

ML_REDIRECT = "https://ellenrodriguesr9.github.io/maternidade-pratica/"


def ml_primeiro_acesso(cid, sec, codigo):
    """Troca o código de autorização (TG-...) pelo primeiro token e guarda o refresh token."""
    r = requests.post(
        "https://api.mercadolibre.com/oauth/token",
        data={"grant_type": "authorization_code", "client_id": cid, "client_secret": sec,
              "code": codigo.strip(), "redirect_uri": ML_REDIRECT},
        headers={"accept": "application/json"},
        timeout=30,
    )
    if r.status_code != 200:
        print("Mercado Livre: código de autorização recusado:", r.status_code, r.text[:300])
        return None
    dados = r.json()
    if dados.get("refresh_token"):
        guardar_segredo("ML_REFRESH_TOKEN", dados["refresh_token"])
    return dados.get("access_token")


def ml_token():
    cid, sec, ref = (os.getenv("ML_CLIENT_ID"), os.getenv("ML_CLIENT_SECRET"), os.getenv("ML_REFRESH_TOKEN"))
    codigo = os.getenv("ML_AUTH_CODE")
    if cid and sec and codigo:
        return ml_primeiro_acesso(cid, sec, codigo)
    if not (cid and sec and ref):
        print("Mercado Livre: credenciais ausentes, preços do ML ficam em branco.")
        return None
    r = requests.post(
        "https://api.mercadolibre.com/oauth/token",
        data={"grant_type": "refresh_token", "client_id": cid, "client_secret": sec, "refresh_token": ref},
        headers={"accept": "application/json"},
        timeout=30,
    )
    if r.status_code != 200:
        print("Mercado Livre: não consegui renovar o token:", r.status_code, r.text[:300])
        return None
    dados = r.json()
    novo = dados.get("refresh_token")
    if novo and novo != ref:
        guardar_segredo("ML_REFRESH_TOKEN", novo)
    return dados.get("access_token")


def guardar_segredo(nome, valor):
    """Atualiza um Secret do repositório (o ML só aceita cada refresh token uma vez)."""
    pat, repo = os.getenv("GH_PAT"), os.getenv("GITHUB_REPOSITORY")
    if not (pat and repo):
        print(f"Aviso: sem GH_PAT, não salvei o novo {nome}. Na próxima execução o token antigo pode falhar.")
        return
    from nacl import encoding, public

    h = {"Authorization": f"Bearer {pat}", "Accept": "application/vnd.github+json"}
    chave = requests.get(f"https://api.github.com/repos/{repo}/actions/secrets/public-key", headers=h, timeout=30).json()
    pk = public.PublicKey(chave["key"].encode(), encoding.Base64Encoder())
    cifrado = base64.b64encode(public.SealedBox(pk).encrypt(valor.encode())).decode()
    r = requests.put(
        f"https://api.github.com/repos/{repo}/actions/secrets/{nome}",
        headers=h,
        json={"encrypted_value": cifrado, "key_id": chave["key_id"]},
        timeout=30,
    )
    print(f"Secret {nome} atualizado: HTTP {r.status_code}")


ML_STATUS = {}


def ml_menor_preco(token, catalogo):
    """Menor preço entre os vendedores ativos daquele produto de catálogo."""
    if not (token and catalogo):
        return None
    h = {"Authorization": f"Bearer {token}", **UA}
    precos = []
    try:
        r = requests.get(f"https://api.mercadolibre.com/products/{catalogo}/items", headers=h, timeout=30)
        ML_STATUS[f"items {r.status_code}"] = ML_STATUS.get(f"items {r.status_code}", 0) + 1
        if r.status_code != 200 and "items_erro" not in ML_STATUS:
            ML_STATUS["items_erro"] = r.text[:300]
        if r.status_code == 200:
            for it in r.json().get("results", []):
                p = it.get("price")
                if p:
                    precos.append(float(p))
        if not precos:
            r = requests.get(f"https://api.mercadolibre.com/products/{catalogo}", headers=h, timeout=30)
            ML_STATUS[f"produto {r.status_code}"] = ML_STATUS.get(f"produto {r.status_code}", 0) + 1
            if r.status_code != 200 and "produto_erro" not in ML_STATUS:
                ML_STATUS["produto_erro"] = r.text[:300]
            if r.status_code == 200:
                bb = (r.json() or {}).get("buy_box_winner") or {}
                if bb.get("price"):
                    precos.append(float(bb["price"]))
    except requests.RequestException as e:
        print("Erro ML", catalogo, e)
    time.sleep(0.4)
    return min(precos) if precos else None


# ---------- Shopee (API oficial de afiliados) ----------

SHOPEE_URL = "https://open-api.affiliate.shopee.com.br/graphql"
TAMANHOS = ["RN", "RN+", "P", "P/M", "M", "M/G", "G", "G/XG", "XG", "XXG", "XXXG"]
PALAVRAS_LINHA = {
    "confort sec": ["confort"],
    "premium care": ["premium"],
    "pants ajuste total": ["ajuste"],
    "supersec": ["supersec", "super sec", "sequinha"],
    "maxima protecao": ["maxima", "supreme"],
    "natural care": ["natural care"],
    "tripla protecao": ["tripla"],
    "dia & noite": ["dia"],
    "ultrasec": ["ultra"],
    "protek": ["protek"],
    "baby": [""],
    "little swimmers": ["swimmer"],
    "splashers": ["splasher"],
    "premium care pants": ["premium"],
    "natural care pants": ["natural"],
    "pants roupinha": ["roupinha", "pants"],
    "shortinho": ["shortinho", "pants", "calca"],
}
PALAVRAS_MARCA = {
    "pampers": ["pampers"],
    "huggies": ["huggies"],
    "mamypoko": ["mamypoko", "mamy poko"],
    "babysec": ["babysec", "baby sec"],
    "pom pom": ["pom pom", "pompom"],
    "turma da monica": ["turma da monica"],
}
LINHAS_CALCA = {"pants ajuste total", "dia & noite", "premium care pants", "natural care pants",
                "pants roupinha", "shortinho", "little swimmers", "splashers"}
LINHAS_SO_CALCA = {"premium care pants", "natural care pants", "pants roupinha", "shortinho"}
LINHAS_PRAIA = {"little swimmers", "splashers"}


def _tam_token(t):
    return t.lower().replace("+", "plus").replace("/", "")


def _sem_acento(t):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


SHOPEE_FALHOU = False  # True quando a última consulta deu erro da API (não "sem resultado")


def shopee_chamar(consulta, tentativas=3):
    """Chama a API de afiliados da Shopee; tenta de novo quando ela devolve erro de sistema."""
    import hashlib
    global SHOPEE_FALHOU

    app, sec = os.getenv("SHOPEE_APP_ID"), os.getenv("SHOPEE_SECRET")
    if not (app and sec):
        return None
    corpo = json.dumps({"query": consulta}, separators=(",", ":"))
    for n in range(tentativas):
        ts = str(int(time.time()))
        assinatura = hashlib.sha256((app + ts + corpo + sec).encode()).hexdigest()
        h = {
            "Content-Type": "application/json",
            "Authorization": f"SHA256 Credential={app}, Timestamp={ts}, Signature={assinatura}",
        }
        try:
            r = requests.post(SHOPEE_URL, data=corpo, headers=h, timeout=30)
            dados = r.json()
        except Exception as e:
            dados = {"errors": [str(e)]}
        if not dados.get("errors"):
            SHOPEE_FALHOU = False
            time.sleep(0.6)
            return dados.get("data")
        time.sleep(2 * (n + 1))
    print("Shopee: erro da API depois de", tentativas, "tentativas:", str(dados["errors"])[:200])
    SHOPEE_FALHOU = True
    return None


def _tokens(nome):
    import re
    t = _sem_acento(nome)
    t = re.sub(r"rn\s*(\+|mais|plus)", " rnplus ", t)
    t = re.sub(r"\b(p|m|g|xg)\s*/\s*(m|g|xg|xxg)\b", r" \1\2 ", t)
    toks = re.findall(r"[a-z0-9]+", t)
    return ["xxg" if x == "xgg" else x for x in toks]


def shopee_combina(nome, marca, linha, tamanho, qtd):
    """Só aceita o anúncio se for exatamente a mesma marca, linha, tamanho e quantidade."""
    n = _sem_acento(nome)
    toks = _tokens(nome)
    m, li = _sem_acento(marca), _sem_acento(linha)
    if not any(p in n for p in PALAVRAS_MARCA.get(m, [m])):
        return False
    if m == "turma da monica" and "huggies" in n:
        return False
    if "kit" in toks or "combo" in toks:
        return False
    # "4 pacotes com 46": o preço é de vários pacotes juntos
    if re.search(r"\b([2-9]|[1-9]\d)\s*(pacotes|pcts?|pacs|embalagens|caixas)\b", n):
        return False
    if not any(p in n for p in PALAVRAS_LINHA.get(li, [li])):
        return False
    calca = any(x in toks for x in ("pants", "roupinha", "shortinho", "calca"))
    praia = any(x in n for x in ("swimmer", "splasher", "piscina", "praia", "nadar"))
    if li not in LINHAS_CALCA and calca:
        return False
    if li in LINHAS_SO_CALCA and not calca:
        return False
    if (li in LINHAS_PRAIA) != praia:
        return False
    tam = _tam_token(tamanho)
    outros = [_tam_token(t) for t in TAMANHOS if _tam_token(t) != tam]
    if tam not in toks or any(o in toks for o in outros):
        return False
    q = str(qtd)
    return any(t == q or t in (q + "un", q + "u", q + "unidades") for t in toks)


NOTA_MINIMA = 4.7


def parece_internacional(nd):
    """A API da Shopee não informa de onde o produto sai. Estes sinais costumam indicar vendedor
    de fora do Brasil; na dúvida, o anúncio não entra nas listas nacionais."""
    foto = (nd.get("imageUrl") or "").split("/file/")[-1]
    return foto.startswith("cn-") or (nd.get("shopName") or "").strip().lower().endswith(".br")


def shopee_melhor_oferta(marca, linha, tamanho, qtd):
    busca = f"{marca} {linha} {tamanho} {qtd}".replace('"', "").replace("&", "e")
    consulta = (
        'query{productOfferV2(keyword:"%s",sortType:2,page:1,limit:50){nodes{'
        "itemId productName priceMin priceMax offerLink imageUrl ratingStar sales shopName shopType}}}" % busca
    )
    dados = shopee_chamar(consulta)
    if not dados:
        return None
    nodes = ((dados.get("productOfferV2") or {}).get("nodes")) or []
    avaliados, sem_nota = [], []
    for nd in nodes:
        try:
            preco = float(nd.get("priceMin") or 0)
            nota = float(nd.get("ratingStar") or 0)  # nota do PRODUTO (não da loja); 0 = produto sem avaliação
        except (TypeError, ValueError):
            continue
        if preco <= 0 or parece_internacional(nd):
            continue
        if not shopee_combina(nd.get("productName", ""), marca, linha, tamanho, qtd):
            continue
        if nota >= NOTA_MINIMA:
            avaliados.append((preco, nd))
        elif nota == 0:
            sem_nota.append((preco, nd))
        # nota baixa fica de fora
    # produto bem avaliado vem primeiro; sem avaliação só entra se não houver outro, e o site avisa
    bons = avaliados or sem_nota
    if not bons:
        return None
    preco, nd = min(bons, key=lambda x: x[0])
    return {"preco": preco, "link": nd.get("offerLink"), "imagem": nd.get("imageUrl"),
            "nota": round(float(nd.get("ratingStar") or 0), 1), "vendas": int(nd.get("sales") or 0),
            "loja": nd.get("shopName"), "anuncio": nd.get("productName")}


# ---------- montagem ----------

PM_UTM = "utm_source=mais&utm_medium=maisplataforma&utm_campaign=cupombabybrasil"


def pague_menos_melhor_oferta(marca, linha, tamanho, qtd):
    """Procura o pacote na busca pública da Pague Menos e devolve o menor preço com link da lojinha."""
    import urllib.parse
    termo = f"fralda {marca} {linha} {tamanho} {qtd}".replace("&", "e")
    url = ("https://www.paguemenos.com.br/api/catalog_system/pub/products/search?ft="
           + urllib.parse.quote(termo) + "&_from=0&_to=49")
    try:
        r = requests.get(url, timeout=30, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"})
        if r.status_code not in (200, 206):
            print("Pague Menos", r.status_code, termo)
            return None
        dados = r.json()
    except Exception as e:
        print("Pague Menos erro", termo, e)
        return None
    melhor = None
    for prod in dados:
        nome = prod.get("productName", "")
        if not shopee_combina(nome, marca, linha, tamanho, qtd):
            continue
        for item in prod.get("items", []):
            for vend in item.get("sellers", []):
                of = vend.get("commertialOffer", {})
                preco = of.get("Price")
                if preco and of.get("AvailableQuantity", 0) > 0 and (melhor is None or preco < melhor["preco"]):
                    imgs = item.get("images") or []
                    melhor = {"preco": round(float(preco), 2),
                              "link": f"https://www.paguemenos.com.br/{prod.get('linkText')}/p?{PM_UTM}",
                              "imagem": imgs[0].get("imageUrl") if imgs else None,
                              "anuncio": nome}
    return melhor


def montar():
    sheet_id = os.getenv("SHEET_ID")
    if not sheet_id:
        sys.exit("Falta o SHEET_ID.")
    linhas = ler_planilha(sheet_id)
    if not linhas or not any(k and k.strip().lower().startswith("linha") for k in linhas[0]):
        sys.exit("A planilha não veio no formato esperado (está pública? as colunas mudaram?). Nada foi alterado no site.")
    token = ml_token()

    anterior = {}
    if os.path.exists(SAIDA):
        try:
            for p in json.load(open(SAIDA, encoding="utf-8")).get("produtos", []):
                anterior[p["id"]] = p
        except Exception:
            pass

    produtos = []
    for i, l in enumerate(linhas):
        if campo(l, "Mostrar").lower().startswith("n"):
            continue
        linha_nome = campo(l, "Linha")
        tamanho = campo(l, "Tamanho").upper()
        qtd = num(campo(l, "Fraldas no pacote", "Quantidade"))
        if not (linha_nome and tamanho and qtd):
            continue
        catalogo = campo(l, "ID cat")
        pid = f"{campo(l, 'Marca')}-{linha_nome}-{tamanho}-{int(qtd)}".lower().replace(" ", "-")

        lojas = []
        link_ml = campo(l, "Link Mercado")
        if link_ml:
            preco = ml_menor_preco(token, catalogo)
            if preco is None and pid in anterior:
                antigo = next((x for x in anterior[pid]["lojas"] if x["loja"] == "Mercado Livre"), None)
                preco = antigo and antigo.get("preco")
            lojas.append({"loja": "Mercado Livre", "link": link_ml, "preco": preco})
        link_sp = campo(l, "Link Shopee")
        oferta = shopee_melhor_oferta(campo(l, "Marca") or "Pampers", linha_nome, tamanho, int(qtd))
        if oferta and oferta.get("link"):
            lojas.append({"loja": "Shopee", "link": oferta["link"], "preco": oferta["preco"], "anuncio": oferta.get("anuncio"),
                          "nota": oferta.get("nota"), "vendas": oferta.get("vendas")})
        elif SHOPEE_FALHOU and pid in anterior and any(x["loja"] == "Shopee" for x in anterior[pid]["lojas"]):
            # a API falhou hoje: mantém a oferta de ontem em vez de sumir com ela
            antigo = next(x for x in anterior[pid]["lojas"] if x["loja"] == "Shopee")
            lojas.append({"loja": "Shopee", "link": antigo["link"], "preco": antigo.get("preco"), "anuncio": antigo.get("anuncio"),
                          "nota": antigo.get("nota"), "vendas": antigo.get("vendas")})
        elif link_sp:
            lojas.append({"loja": "Shopee", "link": link_sp, "preco": None})
        oferta_pm = pague_menos_melhor_oferta(campo(l, "Marca") or "Pampers", linha_nome, tamanho, int(qtd))
        if oferta_pm:
            lojas.append({"loja": "Pague Menos", "link": oferta_pm["link"], "preco": oferta_pm["preco"], "anuncio": oferta_pm.get("anuncio")})
        link_az = campo(l, "Link Amazon")
        if link_az:
            # As regras da Amazon só permitem mostrar preço vindo da API oficial (atualizado em até 24 h).
            # Até a API ser liberada, o site mostra "ver preço na loja" e a coluna "Preço Amazon" é ignorada.
            lojas.append({"loja": "Amazon", "link": link_az, "preco": None})

        for lj in lojas:
            lj["por_unidade"] = round(lj["preco"] / qtd, 4) if lj["preco"] else None
        imagem = ((oferta_pm or {}).get("imagem") or (oferta or {}).get("imagem")
                  or campo(l, "Imagem") or (anterior.get(pid) or {}).get("imagem"))
        produtos.append({
            "id": pid,
            "categoria": campo(l, "Categoria") or "Fraldas",
            "tipo": campo(l, "Tipo") or "Fita",
            "marca": campo(l, "Marca"),
            "linha": linha_nome,
            "tamanho": tamanho,
            "quantidade": int(qtd),
            "imagem": imagem,
            "esgotado": not lojas,
            "lojas": lojas,
        })

    print("Mercado Livre (respostas da API):", ML_STATUS or "token ausente")
    descartar_precos_absurdos(produtos)

    # Trava de segurança: se algo deu muito errado (planilha vazia, lojas fora do ar),
    # não apaga o site; mantém os dados de ontem.
    antes = len(anterior)
    com_link = sum(1 for p in produtos if not p["esgotado"])
    if antes and (len(produtos) < 0.6 * antes or com_link < 0.5 * len(produtos)):
        sys.exit(f"Resultado suspeito ({len(produtos)} produtos, {com_link} com link; antes eram {antes}). "
                 "Mantive os dados anteriores.")

    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    agora = datetime.now(BRT)
    json.dump(
        {"atualizado_em": agora.strftime("%d/%m/%Y às %H:%M"), "produtos": produtos},
        open(SAIDA, "w", encoding="utf-8"),
        ensure_ascii=False,
        indent=1,
    )
    com_preco = sum(1 for p in produtos for lj in p["lojas"] if lj["preco"])
    print(f"{len(produtos)} produtos gravados, {com_preco} preços encontrados.")


def descartar_precos_absurdos(produtos):
    """Tira ofertas com preço por fralda fora da realidade (kit com vários pacotes, anúncio errado).
    Compara com a mediana do mesmo tipo e tamanho: abaixo de 45% ou acima de 2x é descartado."""
    import statistics
    grupos = {}
    for p in produtos:
        for lj in p["lojas"]:
            if lj["por_unidade"]:
                grupos.setdefault((p["tipo"], p["tamanho"]), []).append(lj["por_unidade"])
    for p in produtos:
        valores = grupos.get((p["tipo"], p["tamanho"]), [])
        if len(valores) < 5:
            continue
        mediana = statistics.median(valores)
        manter = []
        for lj in p["lojas"]:
            u = lj["por_unidade"]
            if u and (u > 2 * mediana or u < 0.45 * mediana):
                print(f"Descartado (preço fora da curva): {p['id']} {lj['loja']} R$ {lj['preco']} ({u:.2f}/fralda)")
                continue
            manter.append(lj)
        p["lojas"] = manter
        p["esgotado"] = not manter


GID_CUPONS = 888
SAIDA_CUPONS = os.path.join(RAIZ, "data", "cupons.json")


def montar_cupons():
    """Lê a aba Cupons e grava data/cupons.json SEM os códigos: o site grátis só mostra
    que existe cupom VIP naquela loja. Os códigos ficam para a Área VIP (com login)."""
    sheet_id = os.getenv("SHEET_ID")
    try:
        linhas = ler_planilha(sheet_id, GID_CUPONS)
    except Exception as e:
        print("Aba Cupons não lida:", e)
        return
    hoje = datetime.now(BRT).date()
    cupons = []
    for l in linhas:
        codigo = campo(l, "Código", "Codigo")
        loja = campo(l, "Loja")
        if not (codigo and loja):
            continue
        if not campo(l, "Mostrar").lower().startswith("s"):
            continue
        validade = campo(l, "Válido", "Valido")
        if validade:
            try:
                if datetime.strptime(validade, "%d/%m/%Y").date() < hoje:
                    continue
            except ValueError:
                pass
        cupons.append({
            "loja": loja,
            "desconto": campo(l, "Desconto"),
            "minimo": campo(l, "Compra m"),
            "validade": validade,
            "vale_para": campo(l, "Vale para") or "Tudo",
        })
    json.dump({"cupons": cupons}, open(SAIDA_CUPONS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(cupons)} cupons gravados.")


if __name__ == "__main__":
    montar()
    montar_cupons()
