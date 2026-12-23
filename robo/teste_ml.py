"""Diagnóstico rápido da API do Mercado Livre (3 produtos). Não grava nada no site."""
import json, os, requests

cid, sec, ref = os.getenv("ML_CLIENT_ID"), os.getenv("ML_CLIENT_SECRET"), os.getenv("ML_REFRESH_TOKEN")
import sys
sys.path.insert(0, os.path.dirname(__file__))
from atualizar import ml_token  # renova e guarda o refresh token novo

tok = ml_token()
h = {"Authorization": f"Bearer {tok}", "User-Agent": "Mozilla/5.0"}
for cat in ["MLB17335903", "MLB18392518", "MLB70413607"]:
    r = requests.get(f"https://api.mercadolibre.com/products/{cat}", headers=h, timeout=30)
    d = r.json()
    print(cat, r.status_code, "chaves:", sorted(d.keys()))
    print("  buy_box_winner:", json.dumps(d.get("buy_box_winner"))[:400])
    print("  price_range:", json.dumps(d.get("buy_box_winner_price_range"))[:300])
    for url in [f"https://api.mercadolibre.com/sites/MLB/search?product_id={cat}",
                f"https://api.mercadolibre.com/products/{cat}/items?limit=5"]:
        r2 = requests.get(url, headers=h, timeout=30)
        print("  ", url.split(".com")[1][:50], r2.status_code, r2.text[:250].replace("\n", " "))
