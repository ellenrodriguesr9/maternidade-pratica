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
    if (pega("mp-gratis") === "1" || !(semVip ? pega("sb-kwlevtqodtavhdsnvbon-auth-token") : pega("mp_vip") === "1")) return Promise.resolve(null);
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
        if (r && (!meu || tr >= l.t)) poe("mpd-" + k, JSON.stringify({ v: r.valor, t: tr, u: c.id }));
        else if (meu) await subir(k);
        else if (l) { try { localStorage.removeItem("mpd-" + k); } catch (e) {} }
      }
      return true;
    } catch (e) { return false; }
  };
  // Faixa que só aparece para quem abriu a página de prévia
  window.mpPrevia = pega("mp-previa") === "1";
  if (window.mpPrevia) document.addEventListener("DOMContentLoaded", () => {
    const g = pega("mp-gratis") === "1", d = document.createElement("div");
    d.style.cssText = "background:#FFF1C9;color:#4A3500;font:700 15px/1.4 'Nunito Sans',sans-serif;padding:8px 14px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center";
    const t = document.createElement("span"); t.textContent = "Prévia. Vendo como: " + (g || pega("mp_vip") !== "1" ? "grátis" : "VIP");
    const b = document.createElement("button"); b.type = "button"; b.style.cssText = "min-height:44px;padding:0 14px;border:2px solid #6B4A00;border-radius:10px;background:#fff;color:#4A3500;font-size:16px;cursor:pointer";
    if (pega("mp_vip") !== "1") { b.textContent = "Entrar para ver o VIP"; b.onclick = () => location.href = "vip.html"; }
    else { b.textContent = g ? "Ver como VIP" : "Ver como grátis"; b.onclick = () => { poe("mp-gratis", g ? "0" : "1"); location.reload(); }; }
    const v = document.createElement("a"); v.href = "previa.html"; v.textContent = "Lista da prévia"; v.style.cssText = "color:#4A3500;min-height:44px;display:inline-flex;align-items:center";
    d.append(t, b, v); document.body.prepend(d);
  });
})();
