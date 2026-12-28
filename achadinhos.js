// Achadinhos: os destaques do dia de cada seção. Precisa de vip.js. Uso: <div data-achadinhos="cama,cozinha"></div> ou mpAchadinhos(elemento, "cama")
(function () {
  const css = document.createElement("style");
  css.textContent = `.ach{margin:0 0 22px;color:#3B2A20}.ach h2{font:italic 900 24px/1.15 Overlock,sans-serif;margin:0}.ach .ex{margin:4px 0 12px;font-size:15px;line-height:1.45;color:#5C463A}.ach .fx{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(164px,188px);gap:12px;overflow-x:auto;padding:3px 3px 10px;margin:0 -3px;scroll-snap-type:x proximity}.ach .cc{scroll-snap-align:start;background:#fff;border:2px solid #E2B48C;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;color:#3B2A20;text-decoration:none}.ach .im{aspect-ratio:1/1;background:#fff}.ach .im img{width:100%;height:100%;object-fit:contain;display:block}.ach .tt{background:#FFFBF6;padding:10px 12px 12px;display:flex;flex-direction:column;gap:4px;flex:1}.ach .pq2{align-self:flex-start;background:#E7EDDD;color:#3E5228;font-size:13px;line-height:1.3;font-weight:800;border-radius:6px;padding:3px 7px}.ach .no{font-size:14.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ach .de{font-size:13px;color:#6E5A4D;margin-top:auto}.ach .vv{font:italic 900 24px/1.1 Overlock,sans-serif}.ach .bt{margin-top:6px;min-height:44px;border-radius:10px;background:#B5441A;color:#fff;display:flex;align-items:center;justify-content:center;font:900 17px Overlock,sans-serif}.ach .tr{background:#3B2A20;border-color:#3B2A20;color:#FFF8F0;padding:16px;gap:10px;justify-content:center;font-size:15px;line-height:1.45}.ach .tr b{font:italic 900 21px/1.2 Overlock,sans-serif}.ach .tr span:last-child{background:#E2B48C;color:#2B1D14;border-radius:10px;min-height:48px;display:flex;align-items:center;justify-content:center;text-align:center;font:900 17px/1.15 Overlock,sans-serif;padding:6px 10px}`;
  document.head.append(css);
  const R = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), https = (x) => /^https:\/\//.test(x || "");
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let pedido = null, vip = null;
  const dados = () => pedido = pedido || fetch("data/achadinhos.json").then((r) => r.ok ? r.json() : Promise.reject()).catch(() => { pedido = null; return { itens: [] }; });
  const ehVip = () => vip = vip || (window.mpVip ? window.mpVip("acesso") : Promise.resolve(null)).then((d) => !!d);
  const porque = (o) => o.b ? "Baixou de " + R(o.b) : o.m ? o.m + "% abaixo do comum" : o.v >= 5000 ? "Muito vendido e bem avaliado" : "Bom preço e nota alta";
  function card(o) {
    const a = el("a", "cc"), i = el("div", "im"), t = el("div", "tt");
    a.href = o.l; a.target = "_blank"; a.rel = "sponsored noopener";
    if (https(o.i)) { const m = el("img"); m.alt = ""; m.loading = "lazy"; m.decoding = "async"; let vez = 0; m.onerror = () => { if (vez++) m.remove(); else m.src = o.i; }; m.src = /cf\.shopee/.test(o.i) ? o.i.split("?")[0] + "_tn" : o.i; i.append(m); }
    t.append(el("span", "pq2", porque(o)), el("span", "no", o.n), el("span", "de", o.u ? R(o.u) + " cada, na " + o.loja : (o.e ? "★ " + String(o.e).replace(".", ",") + " · " + o.v.toLocaleString("pt-BR") + " vendidos" : "")), el("span", "vv", (o.d ? "desde " : "") + R(o.p)), el("span", "bt", "Ver na loja"));
    a.append(i, t); return window.mpCoracao && !o.loja ? window.mpCoracao(a, o) : a;
  }
  // mistura as seções pedidas: uma de cada por vez
  function escolher(itens, quais, max) {
    const g = (quais.length ? quais : [...new Set(itens.map((o) => o.setor))]).map((s) => itens.filter((o) => o.setor === s)), r = [];
    for (let k = 0; k < 6; k++) for (const l of g) if (l[k] && r.length < max) r.push(l[k]);
    return r;
  }
  window.mpAchadinhos = async function (alvo, setores) {
    const n = alvo._n = (alvo._n || 0) + 1, quais = (setores || "").split(",").filter(Boolean), [d, v] = await Promise.all([dados(), ehVip()]);
    if (n !== alvo._n) return;
    const todos = escolher(d.itens || [], quais, 12), ver = v ? todos : todos.slice(0, 2);
    alvo.replaceChildren(); alvo.hidden = !todos.length; if (!todos.length) return;
    const s = el("div", "ach"), f = el("div", "fx");
    f.tabIndex = 0; f.setAttribute("role", "group"); f.setAttribute("aria-label", "Achadinhos de hoje");
    s.append(el("h2", null, "Achadinhos de hoje"), el("p", "ex", "Os destaques do dia, escolhidos pela nota, pelas vendas e pelo preço."));
    f.append(...ver.map(card));
    if (!v && todos.length > 2) { const t = el("a", "cc tr"), q = todos.length - 2; t.href = "planos.html#planos"; t.append(el("b", null, q === 1 ? "Mais 1 achadinho aqui" : "Mais " + q + " achadinhos aqui"), el("span", null, "No VIP você vê todos, em cada seção do site."), el("span", null, "Testar 7 dias grátis")); f.append(t); }
    s.append(f); alvo.append(s);
  };
  const ligar = () => { document.querySelectorAll("[data-achadinhos]").forEach((e) => window.mpAchadinhos(e, e.dataset.achadinhos)); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ligar); else ligar();
})();
