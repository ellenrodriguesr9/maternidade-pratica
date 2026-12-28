// Avisos no celular. Precisa de vip.js. Uso: <div data-notificar></div> (só aparece para quem é VIP)
(function () {
  const PUB = "https://kwlevtqodtavhdsnvbon.supabase.co/functions/v1/avisar", T = { salto: "Salto se aproximando, uns 7 dias antes", tamanho: "Fralda quase apertando", preco: "Preço que baixou e hora de estocar" };
  const css = document.createElement("style");
  css.textContent = `.nt{background:#E7EDDD;color:#2F3F1D;border-radius:18px;padding:20px 22px;margin-top:18px}.nt h3{font:italic 900 23px/1.2 Overlock,sans-serif;margin:0 0 6px}.nt p{margin:0;color:inherit}.nt p+p{margin-top:8px}.nt ol{margin:10px 0 0;padding-left:22px}.nt li{margin:6px 0}.nt .li{display:flex;gap:12px;align-items:center;min-height:48px;cursor:pointer;font-weight:700}.nt .li input{width:26px;height:26px;min-height:0;flex:none;accent-color:#556B3A;margin:0}.nt .bb{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.nt button,.nt .bb a{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;min-height:50px;border-radius:12px;border:2px solid #556B3A;background:#fff;color:#2F3F1D;padding:0 18px;font:900 18px Overlock,sans-serif;cursor:pointer}.nt button.f,.nt .bb a.f{background:#46592F;border-color:#46592F;color:#fff}.nt button:disabled{opacity:.6}.nt .rs{margin-top:12px;font-weight:700}`;
  document.head.append(css);
  const temPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const dentro = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|; wv\)/i.test(navigator.userAgent), android = /Android/.test(navigator.userAgent);
  const passos = () => android ? ["Abra as Configurações do celular, toque em Apps e depois em Chrome.", "Toque em Notificações e deixe ligado.", "Volte aqui e recarregue a página. Se ainda não perguntar, toque no ícone ao lado do endereço do site, em Permissões, e libere Notificações."]
    : ios ? ["Abra os Ajustes do iPhone e toque em Notificações.", "Procure Mais Prática e ligue “Permitir Notificações”.", "Feche e abra de novo o site pelo ícone."]
    : ["Toque no ícone ao lado do endereço do site, no alto da tela.", "Em Notificações, escolha Permitir.", "Recarregue a página."];
  const lista = (l) => { const o = el("ol"); l.forEach((t) => o.append(el("li", null, t))); return o; };
  const bytes = (s) => { const b = atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const pronto = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("sw")), 10000))]);
  const inscricao = async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.pushManager ? r.pushManager.getSubscription() : null; };
  const linha = (s, id) => { const j = s.toJSON(); return { endpoint: s.endpoint, usuario: id, p256dh: j.keys.p256dh, auth: j.keys.auth }; };
  async function ligar(c, demora) {
    const t = setTimeout(demora, 2500), p = await Notification.requestPermission(); clearTimeout(t);
    if (p !== "granted") throw new Error("negado");
    const reg = await pronto(), r = await fetch(PUB); if (!r.ok) throw new Error("chave");
    const op = { userVisibleOnly: true, applicationServerKey: bytes((await r.json()).chave) };
    let s = await reg.pushManager.getSubscription();
    if (s) { const { error } = await c.sb.from("inscricoes_push").upsert(linha(s, c.id)); if (!error) return; await s.unsubscribe(); } // aparelho que era de outra conta: inscreve de novo
    s = await reg.pushManager.subscribe(op);
    const { error } = await c.sb.from("inscricoes_push").upsert(linha(s, c.id));
    if (error) { await s.unsubscribe(); throw error; }
  }
  // também usado ao sair da conta
  window.mpDesligarAvisos = async function (sb) { try { const s = temPush() && await inscricao(); if (!s) return; await sb.from("inscricoes_push").delete().eq("endpoint", s.endpoint); await s.unsubscribe(); } catch (e) {} };
  async function montar(alvo) {
    const c = await window.mpConta();
    if (!c || !(await window.mpVip("acesso"))) {
      const b = el("section", "nt"), l = el("div", "bb");
      b.append(el("h3", null, "Receber no celular"), el("p", null, "Os avisos no celular são do VIP. Já é VIP? Entre neste aparelho para poder ligar."));
      [["vip.html", "Entrar no VIP", "f"], ["planos.html#planos", "Conhecer o VIP", ""]].forEach(([h, t, k]) => { const a = el("a", k, t); a.href = h; l.append(a); });
      b.append(l); alvo.replaceChildren(b); return;
    }
    await window.mpSincronizar(["notificar"]);
    const pinta = async (msg, ajuda) => {
      const b = el("section", "nt"), rs = el("p", "rs", msg || ""); rs.hidden = !msg || (ajuda && Notification.permission === "denied"); rs.setAttribute("role", "status");
      const botao = (t, f, forte) => { const x = el("button", forte ? "f" : "", t); x.type = "button"; x.onclick = async () => { x.disabled = true; try { await f(); } finally { x.disabled = false; } }; return x; };
      b.append(el("h3", null, "Receber no celular"));
      let s = null; if (temPush()) try { s = await inscricao(); } catch (e) {}
      let minha = false; if (s && Notification.permission === "granted") { const r = await c.sb.from("inscricoes_push").select("endpoint").eq("endpoint", s.endpoint); minha = !r.error && r.data.length > 0; }
      if (dentro) b.append(el("p", null, "Você abriu o site por dentro de outro aplicativo, e ali o aviso não funciona. Toque nos três pontinhos, no alto da tela, e escolha “Abrir no navegador”."));
      else if (!temPush()) {
        if (ios) { const l = el("ol"); ["Toque em Compartilhar (o quadrado com a seta).", "Escolha “Adicionar à Tela de Início”.", "Abra o site pelo ícone novo e entre no VIP.", "Volte aqui e toque em “Ligar os avisos”."].forEach((t) => l.append(el("li", null, t))); b.append(el("p", null, "No iPhone, o aviso só funciona com o site na tela de início:"), l); }
        else b.append(el("p", null, "Este navegador não recebe avisos. Abra o site no Chrome do celular para ligar."));
      } else if (Notification.permission === "denied") b.append(el("p", null, "As notificações estão bloqueadas neste aparelho, por isso ele não pergunta. Para liberar:"), lista(passos()));
      else if (!minha) {
        b.append(el("p", null, "O aviso chega sozinho, mesmo com o site fechado: salto se aproximando, fralda apertando e preço que baixou."));
        const l = el("div", "bb"); l.append(botao("Ligar os avisos", async () => { try { await ligar(c, () => { rs.hidden = false; rs.textContent = "Não apareceu a pergunta? Faça assim:"; if (!b.querySelector("ol")) rs.after(lista(passos())); }); await pinta("Pronto, os avisos estão ligados neste aparelho."); } catch (e) { await pinta(e.message === "negado" ? "O celular não autorizou as notificações. Faça assim:" : "Não consegui ligar agora. Confira a internet e tente de novo.", e.message === "negado"); } }, true)); b.append(l);
      } else {
        b.append(el("p", null, "Ligados neste aparelho. Eles chegam de manhã, só quando houver novidade. O que você quer receber?"));
        for (const k in T) { const l = el("label", "li"), i = el("input"); i.type = "checkbox"; i.checked = (window.mpLer("notificar") || {})[k] !== false; i.onchange = () => window.mpGravar("notificar", { ...(window.mpLer("notificar") || {}), [k]: i.checked }); l.append(i, el("span", null, T[k])); b.append(l); }
        if (!(window.mpLer("bebe") || {}).nasc) b.append(el("p", null, "Falta a data de nascimento: sem ela não dá para avisar dos saltos."));
        const l = el("div", "bb");
        l.append(botao("Enviar um teste", async () => { const { data, error } = await c.sb.functions.invoke("avisar", { body: { teste: true } }); rs.hidden = false; rs.textContent = error ? "O teste não saiu agora. Espere meio minuto e tente de novo." : data.enviadas ? "Enviei. Deve chegar em alguns segundos." : "O teste não chegou a nenhum aparelho. Desligue e ligue os avisos de novo."; }, true), botao("Desligar neste aparelho", async () => { await window.mpDesligarAvisos(c.sb); await pinta("Avisos desligados neste aparelho."); }));
        b.append(l);
      }
      b.append(rs); if (ajuda && !b.querySelector("ol")) b.append(lista(passos())); alvo.replaceChildren(b);
    };
    await pinta();
  }
  const ja = () => document.querySelectorAll("[data-notificar]").forEach((e) => montar(e).catch(() => {}));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ja); else ja();
})();
