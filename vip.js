// Conteúdo da Área VIP: fica guardado no banco e só é entregue a quem fez login e tem assinatura ativa.
(function () {
  const URL_SB = "https://kwlevtqodtavhdsnvbon.supabase.co", CHAVE = "sb_publishable_y8dYyGX5PJM4ebJqPFXtbA_Sq8wGSTx";
  let sb = null;
  const lib = () => new Promise((ok, erro) => {
    if (window.supabase) return ok();
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
    s.onload = ok; s.onerror = erro; document.head.append(s);
  });
  window.mpVip = async function (nome) {
    try {
      if (localStorage.getItem("mp_vip") !== "1") return null;
      const k = "mpv-" + nome, g = JSON.parse(sessionStorage.getItem(k) || "null");
      if (g && Date.now() - g.t < 36e5) return g.d;
      await lib();
      sb = sb || window.supabase.createClient(URL_SB, CHAVE, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: "pkce" } });
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      const { data, error } = await sb.storage.from("vip").download(nome + ".json");
      if (error || !data) return null;
      const d = JSON.parse(await data.text());
      try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
      return d;
    } catch (e) { return null; }
  };
})();
