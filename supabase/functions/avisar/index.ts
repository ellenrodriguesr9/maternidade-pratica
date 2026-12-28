// @ts-nocheck
// Mais Prática · envia os avisos no celular (saltos, tamanho da fralda e preço).
// Supabase → Edge Functions → nome: avisar (com "Verify JWT" DESLIGADO; a função confere sozinha quem está chamando).
// Gerado por gera/avisar.py: a conta é a mesma do avisos.js. Não precisa de nenhum segredo cadastrado à mão.
//   GET                      → chave pública, para o navegador se inscrever
//   POST com x-segredo       → envio do dia (chamado pelo agendamento do banco)
//   POST {teste:true} logada → manda um teste para os aparelhos da própria pessoa

import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SITE = "https://maispratica.com.br/";
const CORS = { "Access-Control-Allow-Origin": "https://maispratica.com.br", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const resp = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });

  const OMS = {"f":[[0.3809,3.2322,0.14171],[0.1714,4.1873,0.13724],[0.0962,5.1282,0.13],[0.0402,5.8458,0.12619],[-0.005,6.4237,0.12402],[-0.043,6.8985,0.12274],[-0.0756,7.297,0.12204],[-0.1039,7.6422,0.12178],[-0.1288,7.9487,0.12181],[-0.1507,8.2254,0.12199],[-0.17,8.48,0.12223],[-0.1872,8.7192,0.12247],[-0.2024,8.9481,0.12268],[-0.2158,9.1699,0.12283],[-0.2278,9.387,0.12294],[-0.2384,9.6008,0.12299],[-0.2478,9.8124,0.12303],[-0.2562,10.0226,0.12306],[-0.2637,10.2315,0.12309],[-0.2703,10.4393,0.12315],[-0.2762,10.6464,0.12323],[-0.2815,10.8534,0.12335],[-0.2862,11.0608,0.1235],[-0.2903,11.2688,0.12369],[-0.2941,11.4775,0.1239],[-0.2975,11.6864,0.12414],[-0.3005,11.8947,0.12441],[-0.3032,12.1015,0.12472],[-0.3057,12.3059,0.12506],[-0.308,12.5073,0.12545],[-0.3101,12.7055,0.12587],[-0.312,12.9006,0.12633],[-0.3138,13.093,0.12683],[-0.3155,13.2837,0.12737],[-0.3171,13.4731,0.12794],[-0.3186,13.6618,0.12855],[-0.3201,13.8503,0.12919],[-0.3216,14.0385,0.12988],[-0.323,14.2265,0.13059],[-0.3243,14.414,0.13135],[-0.3257,14.601,0.13213],[-0.327,14.7873,0.13293],[-0.3283,14.9727,0.13376],[-0.3296,15.1573,0.1346],[-0.3309,15.341,0.13545],[-0.3322,15.524,0.1363],[-0.3335,15.7064,0.13716],[-0.3348,15.8882,0.138],[-0.3361,16.0697,0.13884],[-0.3374,16.2511,0.13968],[-0.3387,16.4322,0.14051],[-0.34,16.6133,0.14132],[-0.3414,16.7942,0.14213],[-0.3427,16.9748,0.14293],[-0.344,17.1551,0.14371],[-0.3453,17.3347,0.14448],[-0.3466,17.5136,0.14525],[-0.3479,17.6916,0.146],[-0.3492,17.8686,0.14675],[-0.3505,18.0445,0.14748],[-0.3518,18.2193,0.14821]],"m":[[0.3487,3.3464,0.14602],[0.2297,4.4709,0.13395],[0.197,5.5675,0.12385],[0.1738,6.3762,0.11727],[0.1553,7.0023,0.11316],[0.1395,7.5105,0.1108],[0.1257,7.934,0.10958],[0.1134,8.297,0.10902],[0.1021,8.6151,0.10882],[0.0917,8.9014,0.10881],[0.082,9.1649,0.10891],[0.073,9.4122,0.10906],[0.0644,9.6479,0.10925],[0.0563,9.8749,0.10949],[0.0487,10.0953,0.10976],[0.0413,10.3108,0.11007],[0.0343,10.5228,0.11041],[0.0275,10.7319,0.11079],[0.0211,10.9385,0.11119],[0.0148,11.143,0.11164],[0.0087,11.3462,0.11211],[0.0029,11.5486,0.11261],[-0.0028,11.7504,0.11314],[-0.0083,11.9514,0.11369],[-0.0137,12.1515,0.11426],[-0.0189,12.3502,0.11485],[-0.024,12.5466,0.11544],[-0.0289,12.7401,0.11604],[-0.0337,12.9303,0.11664],[-0.0385,13.1169,0.11723],[-0.0431,13.3,0.11781],[-0.0476,13.4798,0.11839],[-0.052,13.6567,0.11896],[-0.0564,13.8309,0.11953],[-0.0606,14.0031,0.12008],[-0.0648,14.1736,0.12062],[-0.0689,14.3429,0.12116],[-0.0729,14.5113,0.12168],[-0.0769,14.6791,0.1222],[-0.0808,14.8466,0.12271],[-0.0846,15.014,0.12322],[-0.0883,15.1813,0.12373],[-0.092,15.3486,0.12425],[-0.0957,15.5158,0.12478],[-0.0993,15.6828,0.12531],[-0.1028,15.8497,0.12586],[-0.1063,16.0163,0.12643],[-0.1097,16.1827,0.127],[-0.1131,16.3489,0.12759],[-0.1165,16.515,0.12819],[-0.1198,16.6811,0.1288],[-0.123,16.8471,0.12943],[-0.1262,17.0132,0.13005],[-0.1294,17.1792,0.13069],[-0.1325,17.3452,0.13133],[-0.1356,17.5111,0.13197],[-0.1387,17.6768,0.13261],[-0.1417,17.8422,0.13325],[-0.1447,18.0073,0.13389],[-0.1477,18.1722,0.13453],[-0.1506,18.3366,0.13517]]}; // peso por idade da OMS, 0 a 60 meses: [L, M, S]
  // Faixa de peso (kg) informada pelas marcas para cada tamanho: [de, até]
  const PESO = {
    "Pampers": { RN: [0, 4], "RN+": [3, 6], P: [5, 8], M: [6, 10], G: [9, 13], XG: [11, 15], XXG: [14, 18], XXXG: [19, null] },
    "Huggies": { RN: [0, 4], P: [3.5, 6], M: [5.5, 9.5], G: [9, 12.5], XG: [12, 15], XXG: [14, null] },
    "Babysec": { P: [0, 6], M: [5, 9.5], G: [8.5, 12], XG: [11, 14], XXG: [13, null], XXXG: [19, null] },
    "MamyPoko": { P: [3, 9], M: [6, 10], G: [9, 14], XG: [12, 17], XXG: [15, 26] },
    "Pom Pom": { RN: [0, 5], P: [3, 6], M: [4, 9], G: [8, 13], XG: [12, 15], XXG: [14, 18] },
    "Turma da Mônica": { RN: [0, 4.5], P: [3, 5], M: [4, 9], G: [7, 11], XG: [9, 13], XXG: [13, 17] },
  };
  const DIA = 864e5, MES = 30.4375, hoje = () => { const d = new Date(Date.now() - 3 * 36e5); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); };
  const data = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3], 12) : null; };
  const R = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }), kg = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " kg";
  const dm = (d) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(d.getFullYear() !== hoje().getFullYear() ? { year: "numeric" } : {}) });
  // quem nasceu antes da hora: a conta usa a data prevista do parto até os 2 anos
  function base(b, d) { const n = data(b.nasc), p = data(b.prev); return p && n && p - n > 21 * DIA && (d - n) / DIA < 730 ? p : n; }
  const lms = (sexo, mes) => {
    const m = Math.min(60, Math.max(0, mes)), i = Math.min(59, Math.floor(m)), f = m - i, um = (t) => t[i].map((x, k) => x + (t[i + 1][k] - x) * f);
    if (sexo === "f" || sexo === "m") return um(OMS[sexo]);
    const a = um(OMS.f), c = um(OMS.m); return a.map((x, k) => (x + c[k]) / 2);
  };
  const peso = (z, [L, M, S]) => M * Math.pow(1 + L * S * z, 1 / L);
  function curva(b) {
    const n = data(b.nasc), q = data(b.em), p = +b.kg; if (!n || !q || !(p > 0) || q < n) return null;
    const ini = base(b, q), mes = (d) => (d - ini) / DIA / MES, [L, M, S] = lms(b.sexo, mes(q)), z = (Math.pow(p / M, L) - 1) / (L * S);
    if (mes(q) > 58 || mes(q) < 0) return null;
    // fora da curva (número trocado, por exemplo): não estima
    if (!isFinite(z) || Math.abs(z) > 4) return { fora: true };
    return { em: (d) => peso(z, lms(b.sexo, mes(d))), quando: (alvo) => { const h = hoje(); for (let k = 0; k < 900; k++) { const d = new Date(+h + k * DIA); if (mes(d) > 60) break; if (peso(z, lms(b.sexo, mes(d))) >= alvo) return d; } return null; } };
  }
  function tamanho(b) {
    const t = PESO[b.marca], f = t && t[b.tam], c = curva(b); if (!f || !c) return null; if (c.fora) return { fora: true };
    const nomes = Object.keys(t), prox = nomes[nomes.indexOf(b.tam) + 1] || null, agora = c.em(hoje()), r = { faixa: f, agora, prox, faixaProx: prox && t[prox], velho: (hoje() - data(b.em)) / DIA > 60 };
    r.serve = nomes.filter((k) => agora >= t[k][0] && (t[k][1] == null || agora <= t[k][1]));
    if (prox) r.podeProx = agora >= t[prox][0] ? hoje() : c.quando(t[prox][0]);
    r.fim = f[1] == null ? null : agora >= f[1] ? hoje() : c.quando(f[1]);
    r.dias = r.fim ? Math.round((r.fim - hoje()) / DIA) : null;
    return r;
  }
  const lojas = (p) => (p.lojas || []).filter((l) => l.por_unidade && l.por_unidade < 4 && /^https:\/\//.test(l.link)).sort((a, c) => a.por_unidade - c.por_unidade);
  function fralda(P, tipo, tam, marca) { let m = null; for (const p of P) if (p.tipo === tipo && p.tamanho === tam && (!marca || p.marca === marca)) { const l = lojas(p)[0]; if (l && (!m || l.por_unidade < m.l.por_unidade)) m = { p, l }; } return m; }
  function item(O, nome) { const i = O.find((x) => x.item === nome); if (!i) return null; const v = i.ofertas.filter((o) => /^https:\/\//.test(o.l)).sort((a, c) => a.p - c.p)[0]; return v || null; }
  function achar(O, l) { for (const i of O) for (const o of i.ofertas) if (o.l === l) return o; return null; }
  // compara o preço de hoje com os dias guardados
  function historico(H, tipo, tam, marca) {
    const s = H && H.f && H.f[tipo + "|" + tam + "|" + (marca || "")]; if (!s) return null;
    const v = s.slice(-60).filter((x) => x != null); if (v.length < 7) return null;
    const h = v[v.length - 1], antes = v.slice(0, -1).sort((a, c) => a - c), meio = antes[Math.floor(antes.length / 2)];
    return { dias: v.length, hoje: h, menor: Math.min(...v), meio, estocar: h <= Math.min(...antes) && h <= meio * 0.96 };
  }
  const nomeF = (a) => "Fralda " + (a.marca ? a.marca + " " + a.tam : a.tam + " de qualquer marca") + (a.tipo === "Shortinho" ? " (shortinho)" : "");
  const SEMANAS = [5, 8, 12, 17, 26, 36, 44, 52, 61, 72]; // saltos, contados da data prevista do parto
  function proximoSalto(b) {
    const d = data(b.prev) || data(b.nasc); if (!d) return null;
    for (const w of SEMANAS) { const q = new Date(+d + w * 7 * DIA), dias = Math.round((q - hoje()) / DIA); if (dias >= 0) return { w, quando: q, dias }; }
    return null;
  }
  // lista do que avisar hoje. c identifica o aviso, para o celular não receber o mesmo duas vezes
  function lista(av, b, D, vip) {
    const r = [];
    const todos = av || [], favs = todos.filter((a) => a.fav).slice(0, vip ? 60 : 3);
    for (const f of favs) { // favorito: avisa quando o mesmo anúncio cai 5% ou mais. Queda acima de 60% costuma ser opção trocada
      const o = achar(D.O, f.l); if (!o || !(o.p <= f.p * 0.95 && o.p >= f.p * 0.4)) continue;
      const nome = f.n.length > 60 ? f.n.slice(0, 57).trim() + "…" : f.n;
      r.push({ k: "fav", c: "fav-" + f.l.split("/").pop() + "-" + Math.floor(Math.log(o.p) * 20), t: "Seu favorito baixou", x: nome + ": de " + R(f.p) + " por " + R(o.p) + ".", l: o.l });
    }
    for (const a of todos.filter((a) => !a.fav).slice(0, vip ? 40 : 1)) {
      if (a.tipo) {
        const m = fralda(D.P, a.tipo, a.tam, a.marca), h = historico(D.H, a.tipo, a.tam, a.marca);
        if (m && m.l.por_unidade <= a.alvo + 0.0001) r.push({ k: "preco", c: "preco-" + [a.tipo, a.tam, a.marca, a.alvo].join("-"), t: "Baixou: " + nomeF(a), x: m.p.marca + " " + m.p.linha + ", pacote com " + m.p.quantidade + " por " + R(m.l.preco) + " na " + m.l.loja + ". Sai a " + R(m.l.por_unidade) + " cada, e você pediu até " + R(a.alvo) + ".", l: m.l.link });
        else if (vip && m && h && h.estocar) r.push({ k: "estocar", c: "estocar-" + [a.tipo, a.tam, a.marca].join("-"), t: "Hora de estocar: " + nomeF(a), x: "Menor preço dos últimos " + h.dias + " dias: " + R(m.l.por_unidade) + " cada, na " + m.l.loja + ".", l: m.l.link });
      } else { const o = item(D.O, a.item); if (o && o.p <= a.alvo + 0.001) r.push({ k: "preco", c: "preco-" + a.item + "-" + a.alvo, t: "Baixou: " + a.item, x: o.n + ", " + (o.d ? "a partir de " : "por ") + R(o.p) + ". Você pediu até " + R(a.alvo) + ".", l: o.l }); }
    }
    if (vip && b) {
      const t = tamanho(b);
      if (t && t.fim && t.dias <= 21) { const m = t.prox && fralda(D.P, b.tipo || "Fita", t.prox, b.marca); r.unshift({ k: "tamanho", c: "tamanho-" + [b.marca, b.tam, t.dias <= 0 ? "agora" : "perto", b.nasc].join("-"), t: t.dias <= 0 ? "Hora de trocar o " + b.tam : "O " + b.tam + " está quase apertando", x: (t.dias <= 0 ? "Pela conta, o bebê já chegou a " + kg(t.faixa[1]) + ", o limite do " + b.tam + " da " + b.marca + "." : "Pela conta, ele chega ao limite do " + b.tam + " por volta de " + dm(t.fim) + ". Não faça estoque grande desse tamanho.") + (m ? " O " + t.prox + " hoje sai a " + R(m.l.por_unidade) + " cada, na " + m.l.loja + "." : ""), l: m ? m.l.link : null }); }
      else if (t && t.velho) r.push({ k: "tamanho", c: "peso-" + b.em, t: "Atualize o peso do bebê", x: "Já faz mais de 2 meses que você anotou. Com o peso novo, o aviso de tamanho fica certo." , a: "alertas.html#tamanho" });
      const p = proximoSalto(b);
      if (p && p.dias <= 7) r.unshift({ k: "salto", c: "salto-" + p.w + "-" + (b.prev || b.nasc), t: "Um salto pode estar chegando", x: (p.dias === 0 ? "Por volta de hoje" : "Por volta de " + dm(p.quando)) + ", o bebê pode ou não ficar mais chatinho: pedir mais colo ou dormir diferente. Veja o que ajuda.", a: "marcos.html#saltos" });
    }
    return r;
  }

function chaveServico() {
  const antiga = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"); if (antiga) return antiga;
  const novas = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  try { const v = Object.values(JSON.parse(novas))[0]; if (typeof v === "string") return v; } catch { /* não é JSON */ }
  return novas;
}
function iguais(a, b) { if (!a || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

async function chaves(sb) {
  let { data: c, error } = await sb.from("push_chaves").select("*").eq("id", 1).single();
  if (error) throw error;
  if (!c.publica) { // primeira vez: cria o par de chaves e guarda no banco, onde só o servidor lê
    const k = webpush.generateVAPIDKeys();
    await sb.from("push_chaves").update({ publica: k.publicKey, privada: k.privateKey }).eq("id", 1).is("publica", null);
    ({ data: c } = await sb.from("push_chaves").select("*").eq("id", 1).single());
  }
  return c;
}
async function mandar(sb, c, aparelho, msg) {
  try {
    const d = webpush.generateRequestDetails({ endpoint: aparelho.endpoint, keys: { p256dh: aparelho.p256dh, auth: aparelho.auth } }, JSON.stringify(msg), { TTL: 43200, vapidDetails: { subject: SITE, publicKey: c.publica, privateKey: c.privada } });
    const h = { ...d.headers }; delete h["Content-Length"];
    const r = await fetch(d.endpoint, { method: "POST", headers: h, body: d.body, redirect: "error", signal: AbortSignal.timeout(10000) });
    await r.body?.cancel();
    if (r.status === 404 || r.status === 410) await sb.from("inscricoes_push").delete().eq("endpoint", aparelho.endpoint);
    if (!r.ok) console.log("envio recusado", r.status);
    return r.ok;
  } catch (e) { console.log("falha no envio", String(e?.message ?? e).slice(0, 120)); return false; }
}
const PAUSA = { cupom: 3650, fav: 3650, preco: 7, estocar: 14, tamanho: 3650, salto: 3650 }; // dias até poder repetir o mesmo aviso
// datas iguais (01/01, 02/02...): dia de cupom na Shopee
function diaDeCupom() {
  const h = hoje(), d = h.getDate(), m = h.getMonth() + 1; if (d !== m) return [];
  const x = String(d).padStart(2, "0"), t = x + "/" + x;
  return [{ k: "cupom", c: "cupom-" + h.getFullYear() + "-" + x, t: "Hoje é " + t + ": dia de cupom na Shopee", x: "Os cupons costumam sair à meia-noite, às 9h, às 12h e às 20h, e acabam rápido.", l: null }];
}
function escolher(dados, D, enviados, agora = Date.now()) {
  const pref = { salto: true, tamanho: true, preco: true, ...(dados.notificar || {}) };
  return diaDeCupom().concat(lista(dados.avisos || [], dados.bebe || null, D, true)).filter((x) => {
    if (pref[x.k === "estocar" || x.k === "fav" || x.k === "cupom" ? "preco" : x.k] === false) return false;
    const u = enviados.find((e) => e.chave === x.c);
    return !u || agora - +new Date(u.enviado_em) > PAUSA[x.k] * DIA;
  });
}
function mensagem(l) {
  if (l.length === 1) return { titulo: l[0].t, texto: l[0].x, link: l[0].k === "salto" ? "marcos.html#saltos" : l[0].k === "cupom" ? "vip.html#cupons" : l[0].k === "fav" ? "alertas.html#favoritos" : "alertas.html", tag: l[0].c };
  return { titulo: l.length + " avisos para você", texto: l.slice(0, 3).map((x) => x.t).join("\n") + (l.length > 3 ? "\ne mais " + (l.length - 3) : ""), link: "alertas.html", tag: "avisos" };
}
async function diario(sb, c) {
  const pega = async (n) => { const r = await fetch(SITE + "data/" + n + ".json"); if (!r.ok) throw new Error(n + " " + r.status); return await r.json(); };
  const [p, h, o] = await Promise.all([pega("produtos"), pega("historico"), pega("ofertas")]);
  const D = { P: p.produtos.filter((x) => x.tipo !== "Praia"), H: h, O: o.itens };
  const { data: gente, error } = await sb.rpc("push_destinos"); if (error) throw error;
  let pessoas = 0, enviadas = 0;
  for (const g of gente) {
    try {
      const l = escolher(g.dados || {}, D, g.enviados || []); if (!l.length) continue;
      const r = await Promise.all(g.aparelhos.map((a) => mandar(sb, c, a, mensagem(l)))), n = r.filter(Boolean).length;
      if (!n) continue;
      pessoas++; enviadas += n;
      await sb.from("push_enviados").upsert(l.map((x) => ({ usuario: g.usuario, chave: x.c.slice(0, 200), enviado_em: new Date().toISOString() })));
    } catch (e) { console.log("pessoa pulada", String(e?.message ?? e).slice(0, 120)); }
  }
  return { inscritas: gente.length, pessoas, enviadas };
}
async function teste(sb, c, req) {
  const { data: { user } } = await sb.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
  if (!user) return resp({ erro: "entre de novo" }, 401);
  const { data: u } = await sb.from("push_enviados").select("enviado_em").eq("usuario", user.id).eq("chave", "teste").maybeSingle();
  if (u && Date.now() - +new Date(u.enviado_em) < 20000) return resp({ erro: "espere um pouco" }, 429);
  await sb.from("push_enviados").upsert({ usuario: user.id, chave: "teste", enviado_em: new Date().toISOString() });
  const { data: ap } = await sb.from("inscricoes_push").select("endpoint,p256dh,auth").eq("usuario", user.id).limit(10);
  const { data: b } = await sb.from("meus_dados").select("valor").eq("usuario", user.id).eq("chave", "bebe").maybeSingle();
  const s = b?.valor && proximoSalto(b.valor);
  const m = { titulo: "Os avisos estão ligados", texto: s ? "O próximo salto deve ser perto de " + dm(s.quando) + ". Você recebe um aviso cerca de 7 dias antes." : "Quando tiver novidade, ela chega assim.", link: s ? "marcos.html#saltos" : "alertas.html", tag: "teste" };
  const r = await Promise.all((ap ?? []).map((a) => mandar(sb, c, a, m)));
  return resp({ enviadas: r.filter(Boolean).length });
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL"), chaveServico(), { auth: { persistSession: false } });
    const c = await chaves(sb);
    if (req.method === "GET") return resp({ chave: c.publica });
    if (req.method !== "POST") return resp({ erro: "não" }, 405);
    const seg = req.headers.get("x-segredo");
    if (seg !== null) return iguais(seg, c.segredo) ? resp(await diario(sb, c)) : resp({ erro: "não" }, 401);
    return await teste(sb, c, req);
  } catch (e) { console.log("erro", String(e?.message ?? e).slice(0, 200)); return resp({ erro: "tente de novo" }, 500); }
});
