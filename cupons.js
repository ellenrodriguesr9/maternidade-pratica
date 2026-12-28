// Dia de cupom na Shopee: datas iguais (01/01, 02/02...). Usado na área VIP.
(function () {
  const dois = (n) => String(n).padStart(2, "0");
  window.mpCupons = {
    hoje: () => { const d = new Date(); return d.getDate() === d.getMonth() + 1; },
    proximo: () => { const d = new Date(); let m = d.getMonth() + 1; if (d.getDate() >= m) m = m % 12 + 1; return dois(m) + "/" + dois(m); },
    data: () => { const d = new Date(); return dois(d.getDate()) + "/" + dois(d.getMonth() + 1); },
    shopee: () => fetch("data/cupons-shopee.json").then((r) => r.ok ? r.json() : null).catch(() => null),
  };
})();
