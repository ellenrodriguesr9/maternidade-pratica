"""
Histórico de preços e achadinhos do dia.

Roda depois de atualizar.py e casa.py e grava:
  data/historico.json   menor preço de cada dia, por tipo/tamanho/marca de fralda (preço por fralda) e por item da casa
  data/achadinhos.json  até 6 produtos por seção: nota 4,8 ou mais, bastante vendidos e com preço abaixo do comum daquele item

"python robo/historico.py desde-o-inicio" refaz o histórico com as versões antigas guardadas no repositório.
"""

import json
import math
import os
import re
import statistics
import subprocess
import sys
from datetime import datetime, timedelta, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRT = timezone(timedelta(hours=-3))
DIAS = 90
# segurança: estes itens continuam em Ofertas, mas o site não destaca como achadinho
SEM_DESTAQUE = {"Boia infantil", "Boia de braço e colete", "Piscina infantil", "Banheira de bebê"}
HIST = os.path.join(RAIZ, "data", "historico.json")
ACH = os.path.join(RAIZ, "data", "achadinhos.json")


def ler(nome, versao=None):
    try:
        if versao:
            r = subprocess.run(["git", "show", f"{versao}:data/{nome}.json"], capture_output=True, text=True, cwd=RAIZ, encoding="utf-8")
            return json.loads(r.stdout) if r.returncode == 0 else None
        return json.load(open(os.path.join(RAIZ, "data", nome + ".json"), encoding="utf-8"))
    except Exception:
        return None


def dia_de(dados):
    m = re.match(r"(\d\d)/(\d\d)/(\d{4})", (dados or {}).get("atualizado_em") or "")
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def melhor_loja(p):
    lojas = [l for l in p.get("lojas", []) if l.get("por_unidade") and l["por_unidade"] < 4 and str(l.get("link")).startswith("https://")]
    return min(lojas, key=lambda l: l["por_unidade"]) if lojas else None


def fraldas_do_dia(produtos):
    saida = {}
    for p in (produtos or {}).get("produtos", []):
        l = melhor_loja(p)
        if p.get("tipo") == "Praia" or not l:
            continue
        for marca in (p["marca"], ""):
            k = f"{p['tipo']}|{p['tamanho']}|{marca}"
            saida[k] = min(saida.get(k, 99), round(l["por_unidade"], 3))
    return saida


def itens_do_dia(ofertas):
    return {i["item"]: min(o["p"] for o in i["ofertas"]) for i in (ofertas or {}).get("itens", []) if i.get("ofertas")}


def juntar(hist, dia, parte, valores):
    if dia and valores:
        hist.setdefault(dia, {})[parte] = valores


def gravar_historico(hist):
    limite = (datetime.now(BRT) - timedelta(days=DIAS)).strftime("%Y-%m-%d")
    dias = sorted(d for d in hist if d >= limite)
    saida = {"dias": dias}
    for parte in ("f", "i"):
        chaves = sorted({k for d in dias for k in hist[d].get(parte, {})})
        saida[parte] = {k: [hist[d].get(parte, {}).get(k) for d in dias] for k in chaves}
    json.dump(saida, open(HIST, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"Histórico: {len(dias)} dias, {len(saida['f'])} fraldas, {len(saida['i'])} itens.")


def abrir_historico():
    h = ler("historico")
    return {} if not h else {d: {p: {k: v[n] for k, v in h.get(p, {}).items() if v[n] is not None} for p in ("f", "i")} for n, d in enumerate(h["dias"])}


def baixas(ofertas, antes):
    """Mesmo anúncio (link igual) com preço pelo menos 8% menor que na versão anterior do arquivo."""
    velho = {o["l"]: o["p"] for i in (antes or {}).get("itens", []) for o in i["ofertas"]}
    # queda maior que 60% costuma ser opção trocada no anúncio, não promoção
    return {o["l"]: velho[o["l"]] for i in ofertas["itens"] for o in i["ofertas"] if o["l"] in velho and velho[o["l"]] * 0.4 <= o["p"] <= velho[o["l"]] * 0.92}


def achadinhos(ofertas, produtos, antes):
    queda, saida = baixas(ofertas, antes), []
    setores = {}
    for i in ofertas["itens"]:
        lista = [o for o in i["ofertas"] if str(o.get("l")).startswith("https://")]
        if len(lista) < 4 or i["item"] in SEM_DESTAQUE:
            continue
        meio = statistics.median(o["p"] for o in lista)
        cand = []
        for o in lista:
            b = queda.get(o["l"])
            if not (b or (o["e"] >= 4.8 and o["v"] >= 300 and o["p"] <= meio * 0.9)):
                continue
            pontos = (o["e"] - 4.7) * 10 + math.log10(max(o["v"], 1)) + (1 - o["p"] / meio) * 1.5 + (4 if b else 0) + (0.5 if o.get("o") else 0)
            cand.append((pontos, {**o, "item": i["item"], "setor": i["setor"], **({"b": b} if b else {})}))
        if cand:
            setores.setdefault(i["setor"], []).append(max(cand, key=lambda x: x[0]))
    for lista in setores.values():
        saida += [o for _, o in sorted(lista, key=lambda x: -x[0])[:6]]
    # fraldas: um pacote por tamanho, bem abaixo do preço comum daquele tipo e tamanho
    grupos = {}
    for p in (produtos or {}).get("produtos", []):
        l = melhor_loja(p)
        if l and p["tipo"] != "Praia":
            grupos.setdefault((p["tipo"], p["tamanho"]), []).append((l["por_unidade"], p, l))
    fr = {}
    for (tipo, tam), lista in grupos.items():
        if len(lista) < 4:
            continue
        meio = statistics.median(x[0] for x in lista)
        bons = [x for x in lista if x[0] <= meio * 0.9 and (x[2].get("nota") is None or x[2]["nota"] >= 4.7)]
        if bons:
            u, p, l = min(bons, key=lambda x: x[0])
            o = {"setor": "fraldas", "item": f"Fralda tamanho {tam}", "n": f"{p['marca']} {p['linha']} {tam}, {p['quantidade']} fraldas", "p": l["preco"],
                 "l": l["link"], "i": p["imagem"], "u": round(u, 2), "loja": l["loja"], "m": round((1 - u / meio) * 100)}
            if tam not in fr or o["m"] > fr[tam]["m"]:
                fr[tam] = o
    saida += sorted(fr.values(), key=lambda o: -o["m"])[:6]
    if len(saida) < 10:
        print("Achadinhos: poucos hoje; mantendo os de ontem.")
        return
    json.dump({"atualizado_em": ofertas["atualizado_em"], "itens": saida}, open(ACH, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"Achadinhos: {len(saida)} em {len({o['setor'] for o in saida})} seções, {sum(1 for o in saida if o.get('b'))} com queda de preço.")


def main():
    ofertas, produtos = ler("ofertas"), ler("produtos")
    hist = abrir_historico()
    if "desde-o-inicio" in sys.argv:
        for nome, parte, f in (("produtos", "f", fraldas_do_dia), ("ofertas", "i", itens_do_dia)):
            r = subprocess.run(["git", "log", "--reverse", "--format=%h", "--", f"data/{nome}.json"], capture_output=True, text=True, cwd=RAIZ)
            for v in r.stdout.split():
                d = ler(nome, v)
                juntar(hist, dia_de(d), parte, f(d) if d else None)
    juntar(hist, dia_de(produtos), "f", fraldas_do_dia(produtos))
    juntar(hist, dia_de(ofertas), "i", itens_do_dia(ofertas))
    gravar_historico(hist)
    if ofertas:
        achadinhos(ofertas, produtos, ler("ofertas", "HEAD"))


if __name__ == "__main__":
    main()
