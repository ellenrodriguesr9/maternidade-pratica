// Favoritos: o coração em cada produto. Fica guardado junto dos avisos ({ fav: 1, l, n, i, p, item }) e vira aviso quando o preço cai. Precisa de vip.js.
(function () {
  const GRATIS = 3, MAX = 60, css = document.createElement("style");
  css.textContent = `.fvw{position:relative;display:flex;min-width:0;scroll-snap-align:start}.fvw>a{flex:1;min-width:0}.fvb{position:absolute;top:6px;right:6px;width:44px;height:44px;border-radius:50%;border:1px solid #E6D5C3;background:#FFFBF6;color:#B5441A;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;z-index:1}.fvb svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}.fvb[aria-pressed=true]{background:#B5441A;border-color:#B5441A;color:#fff}.fvb[aria-pressed=true] svg{fill:currentColor}.fvb:focus-visible{outline:3px solid #D25620;outline-offset:2px}.fvt{position:fixed;left:16px;right:16px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;max-width:460px;margin:0 auto;background:#3B2A20;color:#FFF8F0;border-radius:14px;padding:14px 16px;font:600 16px/1.4 'Nunito Sans',system-ui,sans-serif;display:flex;gap:14px;align-items:center;justify-content:space-between;box-shadow:0 8px 24px rgba(43,29,20,.3)}.fvt a{flex:none;background:#E2B48C;color:#2B1D14;border-radius:10px;min-height:44px;padding:0 14px;display:flex;align-items:center;text-decoration:none;font:900 16px Overlock,sans-serif}.fvt[hidden]{display:none}`;
  document.head.append(css);
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.100-8.500 11.200-8.500 11.200z"/></svg>';
  const tudo = () => window.mpLer("avisos") || [], favs = () => tudo().filter((a) => a.fav), tem = (l) => favs().some((a) => a.l === l);
  let vip = false, sem = false, aviso = null, tempo = 0;
  // antes de mudar a lista, junta com o que já está na conta, para não perder nada
  const pronto = (async () => {
    let marca = false; try { marca = localStorage.getItem("mp_vip") === "1"; } catch (e) {}
    if (!marca || !(await window.mpConta())) return;
    vip = !!(await window.mpVip("acesso")); if (!vip) return;
    sem = !(await window.mpSincronizar(["avisos"])); pintar();
  })().catch(() => {});
  function pintar() {
    document.querySelectorAll(".fvb").forEach((b) => { const s = tem(b.dataset.l); b.setAttribute("aria-pressed", String(s)); });
    const n = favs().length; document.querySelectorAll("[data-favoritos]").forEach((e) => { e.textContent = n ? "Meus favoritos (" + n + ")" : "Meus favoritos"; });
  }
  function diz(t, link, rot) {
    if (!aviso) { aviso = document.createElement("div"); aviso.className = "fvt"; aviso.setAttribute("role", "status"); document.body.append(aviso); }
    aviso.replaceChildren(Object.assign(document.createElement("span"), { textContent: t }));
    if (link) aviso.append(Object.assign(document.createElement("a"), { href: link, textContent: rot }));
    aviso.hidden = false; clearTimeout(tempo); tempo = setTimeout(() => { aviso.hidden = true; }, 6000);
  }
  async function tocar(o) {
    await pronto;
    if (sem) return diz("Não deu para guardar agora. Confira a internet e recarregue a página.");
    const l = tudo(), k = l.findIndex((a) => a.fav && a.l === o.l);
    if (k >= 0) { l.splice(k, 1); window.mpGravar("avisos", l); pintar(); return diz("Tirado dos favoritos."); }
    const n = favs().length;
    if (!vip && n >= GRATIS) return diz("No grátis dá para guardar " + GRATIS + ". No VIP cabem até " + MAX + ", com aviso no celular.", "planos.html#planos", "Ver o VIP");
    if (n >= MAX) return diz("Você chegou a " + MAX + " favoritos. Tire algum para guardar outro.", "alertas.html#favoritos", "Ver lista");
    l.push({ fav: 1, l: o.l, n: String(o.n).slice(0, 110), i: o.i, p: o.p, item: o.item }); window.mpGravar("avisos", l); pintar();
    diz(vip ? "Guardado! Quando o preço cair, você recebe o aviso." : "Guardado! Quando o preço cair, aparece em Meus avisos.", "alertas.html#favoritos", "Ver lista");
  }
  // coloca o coração no canto do cartão. O botão fica fora do link, para não abrir a loja sem querer
  window.mpCoracao = function (cartao, o) {
    if (!o || !/^https:\/\//.test(o.l || "") || !(o.p > 0)) return cartao;
    const w = document.createElement("div"), b = document.createElement("button");
    w.className = "fvw"; b.type = "button"; b.className = "fvb"; b.dataset.l = o.l; b.innerHTML = HEART;
    b.setAttribute("aria-label", "Favoritar: " + o.n); b.setAttribute("aria-pressed", String(tem(o.l))); b.onclick = () => tocar(o);
    w.append(cartao, b); return w;
  };
  window.mpFavoritos = { pintar, GRATIS };
  window.addEventListener("pageshow", pintar);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pintar); else pintar();
})();
