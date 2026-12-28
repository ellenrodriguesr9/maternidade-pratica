// Avisos no celular. Precisa de vip.js. Uso: <div data-notificar></div> (só aparece para quem é VIP)
(function () {
  const PUB = "https://kwlevtqodtavhdsnvbon.supabase.co/functions/v1/avisar", T = { salto: "Salto se aproximando, uns 7 dias antes", tamanho: "Fralda quase apertando", preco: "Preço que baixou e hora de estocar" };
  const css = document.createElement("style");
  css.textContent = `.nt{background:#E7EDDD;color:#2F3F1D;border-radius:18px;padding:20px 22px;margin-top:18px}.nt h3{font:italic 900 23px/1.2 Overlock,sans-serif;margin:0 0 6px}.nt p{margin:0;color:inherit}.nt p+p{margin-top:8px}.nt ol{margin:10px 0 0;padding-left:22px}.nt li{margin:6px 0}.nt .li{display:flex;gap:12px;align-items:center;min-height:48px;cursor:pointer;font-weight:700}.nt .li input{width:26px;height:26px;min-height:0;flex:none;accent-color:#556B3A;margin:0}.nt .bb{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.nt button{min-height:50px;border-radius:12px;border:2px solid #556B3A;background:#fff;color:#2F3F1D;padding:0 18px;font:900 18px Overlock,sans-serif;cursor:pointer}.nt button.f{background:#46592F;border-color:#46592F;color:#fff}.nt button:disabled{opacity:.6}.nt .rs{margin-top:12px;font-weight:700}`;
  document.head.append(css);
  const temPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const bytes = (s) => { const b = atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const pronto = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("sw")), 10000))]);
  const inscricao = async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.pushManager ? r.pushManager.getSubscription() : null; };
  const linha = (s, id) => { const j = s.toJSON(); return { endpoint: s.endpoint, usuario: id, p256dh: j.keys.p256dh, auth: j.keys.auth }; };
  async function ligar(c) {
    if (await Notification.requestPermission() !== "granted") throw new Error("negado");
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
    const c = await window.mpConta(); if (!c || !(await window.mpVip("acesso"))) return;
    await window.mpSincronizar(["notificar"]);
    const pinta = async (msg) => {
      const b = el("section", "nt"), rs = el("p", "rs", msg || ""); rs.hidden = !msg; rs.setAttribute("role", "status");
      const botao = (t, f, forte) => { const x = el("button", forte ? "f" : "", t); x.type = "button"; x.onclick = async () => { x.disabled = true; try { await f(); } finally { x.disabled = false; } }; return x; };
      b.append(el("h3", null, "Receber no celular"));
      let s = null; if (temPush()) try { s = await inscricao(); } catch (e) {}
      let minha = false; if (s && Notification.permission === "granted") { const r = await c.sb.from("inscricoes_push").select("endpoint").eq("endpoint", s.endpoint); minha = !r.error && r.data.length > 0; }
      if (!temPush()) {
        if (ios) { const l = el("ol"); ["Abra este site no Safari.", "Toque em Compartilhar (o quadrado com a seta) e em “Adicionar à Tela de Início”.", "Abra o site pelo ícone novo e entre no VIP.", "Volte aqui e toque em “Ligar os avisos”."].forEach((t) => l.append(el("li", null, t))); b.append(el("p", null, "No iPhone, o aviso só funciona com o site na tela de início:"), l); }
        else b.append(el("p", null, "Este navegador não recebe avisos. Abra o site no Chrome do celular para ligar."));
      } else if (Notification.permission === "denied") b.append(el("p", null, "As notificações deste site estão bloqueadas neste aparelho. Libere nas configurações do navegador, em Notificações, e recarregue a página."));
      else if (!minha) {
        b.append(el("p", null, "O aviso chega sozinho, mesmo com o site fechado: salto se aproximando, fralda apertando e preço que baixou."));
        const l = el("div", "bb"); l.append(botao("Ligar os avisos", async () => { try { await ligar(c); await pinta("Pronto, os avisos estão ligados neste aparelho."); } catch (e) { await pinta(e.message === "negado" ? "Você não autorizou as notificações. Toque de novo e escolha “Permitir”." : "Não consegui ligar agora. Confira a internet e tente de novo."); } }, true)); b.append(l);
      } else {
        b.append(el("p", null, "Ligados neste aparelho. Eles chegam de manhã, só quando houver novidade. O que você quer receber?"));
        for (const k in T) { const l = el("label", "li"), i = el("input"); i.type = "checkbox"; i.checked = (window.mpLer("notificar") || {})[k] !== false; i.onchange = () => window.mpGravar("notificar", { ...(window.mpLer("notificar") || {}), [k]: i.checked }); l.append(i, el("span", null, T[k])); b.append(l); }
        if (!(window.mpLer("bebe") || {}).nasc) b.append(el("p", null, "Falta a data de nascimento: sem ela não dá para avisar dos saltos."));
        const l = el("div", "bb");
        l.append(botao("Enviar um teste", async () => { const { data, error } = await c.sb.functions.invoke("avisar", { body: { teste: true } }); rs.hidden = false; rs.textContent = error ? "O teste não saiu agora. Espere meio minuto e tente de novo." : data.enviadas ? "Enviei. Deve chegar em alguns segundos." : "O teste não chegou a nenhum aparelho. Desligue e ligue os avisos de novo."; }, true), botao("Desligar neste aparelho", async () => { await window.mpDesligarAvisos(c.sb); await pinta("Avisos desligados neste aparelho."); }));
        b.append(l);
      }
      b.append(rs); alvo.replaceChildren(b);
    };
    await pinta();
  }
  const ja = () => document.querySelectorAll("[data-notificar]").forEach((e) => montar(e).catch(() => {}));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ja); else ja();
})();
