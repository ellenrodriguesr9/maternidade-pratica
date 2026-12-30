// Área VIP: o conteúdo fica guardado no banco e só é entregue a quem fez login e tem assinatura ativa.
(function () {
  const URL_SB = "https://kwlevtqodtavhdsnvbon.supabase.co", CHAVE = "sb_publishable_y8dYyGX5PJM4ebJqPFXtbA_Sq8wGSTx";
  const pega = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const poe = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  let sb = null, sessao = null;
  const lib = () => new Promise((ok, erro) => {
    if (window.supabase) return ok();
    const s = document.createElement("script");
    s.src = "supabase-2.121.0.js";
    s.onload = ok; s.onerror = erro; document.head.append(s);
  });
  // conta de quem está logada: { sb, id }, ou null
  window.mpConta = function (semVip) {
    if (!(semVip ? pega("sb-kwlevtqodtavhdsnvbon-auth-token") : pega("mp_vip") === "1")) return Promise.resolve(null);
    return sessao = sessao || (async () => {
      await lib();
      sb = sb || window.mpCliente || window.supabase.createClient(URL_SB, CHAVE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: "pkce" } });
      const { data: { session } } = await sb.auth.getSession();
      return session ? { sb, id: session.user.id } : null;
    })().catch(() => { sessao = null; return null; });
  };
  window.mpVip = async function (nome) {
    try {
      const c = await window.mpConta();
      if (!c) return null;
      const k = "mpv-" + nome, g = JSON.parse(sessionStorage.getItem(k) || "null");
      if (g && Date.now() - g.t < 36e5) return g.d;
      const { data, error } = await c.sb.storage.from("vip").download(nome + ".json");
      if (error || !data) return null;
      const d = JSON.parse(await data.text());
      try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
      return d;
    } catch (e) { return null; }
  };
  // arquivo para baixar (ebook): devolve um link que vale 2 minutos
  window.mpVipArquivo = async function (nome) {
    try { const c = await window.mpConta(); if (!c) return null; const { data, error } = await c.sb.storage.from("vip").createSignedUrl(nome, 120, { download: nome }); return error ? null : data.signedUrl; } catch (e) { return null; }
  };
  // Dados dela (avisos, dados do bebê, marcos): sempre no aparelho e, sendo VIP, também na conta.
  const espera = {};
  window.mpLer = function (chave) { try { return (JSON.parse(pega("mpd-" + chave)) || {}).v || null; } catch (e) { return null; } };
  window.mpGravar = function (chave, v) {
    let g = {}; try { g = JSON.parse(pega("mpd-" + chave)) || {}; } catch (e) {}
    const novo = { v, t: Date.now(), u: g.u };
    poe("mpd-" + chave, JSON.stringify(novo));
    clearTimeout(espera[chave]);
    espera[chave] = setTimeout(() => subir(chave), 600);
  };
  async function subir(chave) {
    const c = await window.mpConta(); if (!c) return false;
    let g; try { g = JSON.parse(pega("mpd-" + chave)); } catch (e) {} if (!g) return false;
    const { error } = await c.sb.from("meus_dados").upsert({ usuario: c.id, chave, valor: g.v, atualizado_em: new Date(g.t).toISOString() });
    if (!error) poe("mpd-" + chave, JSON.stringify({ ...g, u: c.id }));
    return !error;
  }
  // junta o que está na conta com o que está no aparelho: vale o mais recente
  window.mpSincronizar = async function (chaves) {
    try {
      const c = await window.mpConta(); if (!c) return false;
      const { data, error } = await c.sb.from("meus_dados").select("chave,valor,atualizado_em").in("chave", chaves);
      if (error) return false;
      for (const k of chaves) {
        let l = null; try { l = JSON.parse(pega("mpd-" + k)); } catch (e) {}
        const r = data.find((x) => x.chave === k), tr = r ? +new Date(r.atualizado_em) : 0;
        const meu = l && (!l.u || l.u === c.id);
        if (k === "avisos" && r && l && !l.u && Array.isArray(l.v) && Array.isArray(r.valor)) { // criados sem login: soma com os da conta
          const id = (a) => a.fav ? a.l : [a.tipo, a.tam, a.marca, a.item].join("|"), ja = new Set(r.valor.map(id)), v = r.valor.concat(l.v.filter((a) => !ja.has(id(a))));
          poe("mpd-" + k, JSON.stringify({ v, t: Date.now(), u: c.id })); await subir(k);
        } else if (r && (!meu || tr >= l.t)) poe("mpd-" + k, JSON.stringify({ v: r.valor, t: tr, u: c.id }));
        else if (meu) await subir(k);
        else if (l) { try { localStorage.removeItem("mpd-" + k); } catch (e) {} }
      }
      return true;
    } catch (e) { return false; }
  };
})();

// Menu: quem já entrou no VIP vê "Meu VIP" no lugar de "Entrar".
window.mpMenu = function () {
  let v = false; try { v = localStorage.getItem("mp_vip") === "1"; } catch (e) {}
  document.querySelectorAll('nav a[href="vip.html"]').forEach((a) => {
    const t = a.lastChild;
    if (t && t.nodeType === 3 && /^(Entrar|Meu VIP)$/.test(t.textContent.trim())) t.textContent = v ? "Meu VIP" : "Entrar";
  });
};
window.mpMenu();

// Contador de visitas: só soma números do dia (página, de onde veio, loja tocada). Não envia nome, e-mail nem código do aparelho.
(function () {
  const L = (a, k, v) => { try { return v === undefined ? a.getItem(k) : a.setItem(k, v); } catch (e) { return null; } };
  let ls, ss; try { ls = localStorage; ss = sessionStorage; } catch (e) { return; }
  if (!(location.hostname === "maispratica.com.br" || window.mpTesteContador) || L(ls, "mp_nao_conta") === "1" || (navigator.webdriver && !window.mpTesteContador)) return;
  const pag = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "").replace(/^index$/, "inicio").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  if (!pag || pag === "numeros") return;
  const manda = (itens) => { try { fetch("https://kwlevtqodtavhdsnvbon.supabase.co/rest/v1/rpc/contar", { method: "POST", keepalive: true, headers: { apikey: "sb_publishable_y8dYyGX5PJM4ebJqPFXtbA_Sq8wGSTx", "content-type": "application/json" }, body: JSON.stringify({ itens }) }).catch(() => {}); } catch (e) {} };
  const itens = [{ t: "pagina", c: pag }];
  if (!L(ss, "mp_visita")) {
    L(ss, "mp_visita", "1");
    let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
    if (ref !== location.hostname) { // aba nova aberta de dentro do site não é visita nova
      const tudo = ref + " " + (new URLSearchParams(location.search).get("utm_source") || "") + " " + navigator.userAgent;
      const de = /instagram|\big\b/i.test(tudo) ? "instagram" : /whatsapp|wa\.me/i.test(tudo) ? "whatsapp" : /facebook|FBAN|FBAV/i.test(tudo) ? "facebook" : /tiktok|musical_ly|bytedance/i.test(tudo) ? "tiktok" : /google\./i.test(ref) ? "google" : /hotmart/i.test(ref) ? "hotmart" : ref ? "outros" : "direto";
      itens.push({ t: "visita", c: "total" }, { t: "origem", c: de }, { t: "aparelho", c: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "celular" : "computador" });
    }
  }
  const d = new Date(), hoje = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), ult = L(ls, "mp_dia");
  if (ult !== hoje) { L(ls, "mp_dia", hoje); itens.push({ t: "pessoa", c: "dia" }); if (!ult) itens.push({ t: "pessoa", c: "nova" }); }
  manda(itens);
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    let h; try { h = new URL(a.href); } catch (x) { return; }
    if (!/^http/.test(h.protocol) || h.hostname === location.hostname) return;
    const H = h.hostname;
    if (/pay\.hotmart/.test(H)) return manda([{ t: "teste", c: "tocou" }]);
    const loja = /shopee|collshp/.test(H) ? "shopee" : /mercadoli|meli\.la/.test(H) ? "mercadolivre" : /amazon|amzn/.test(H) ? "amazon" : /paguemenos/.test(H) ? "paguemenos" : /awin/.test(H) ? "awin" : /frutae/.test(H) ? "frutae" : "";
    if (loja) manda([{ t: "loja", c: loja }]);
  }, true);
})();
