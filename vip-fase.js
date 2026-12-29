// Área VIP: a fase que ela marca traz as ferramentas que combinam para o começo; o resto vem depois.
(function () {
  const $ = (id) => document.getElementById(id), it = {}, casa = [];
  const FASES = [["casa", "Sem filhos"], ["gestante", "Gestante"], ["puerpera", "Puérpera"], ["amamentando", "Amamentando"], ["bebe", "Bebê até 2 anos"], ["crianca", "Filhos maiores"]];
  const ORDEM = {
    casa: ["cardapio", "limpeza", "tenho", "avisos", "compras", "receitas", "planner", "favoritos"],
    gestante: ["gestacao", "plano", "enxoval", "amamentacao", "mensagem", "cardapio", "avisos"],
    puerpera: ["puerperio", "amamentacao", "mensagem", "diario", "marcos", "calculadora", "avisos"],
    amamentando: ["amamentacao", "marcos", "saltos", "mensagem", "calculadora", "avisos"],
    bebe: ["comidinhas", "receitinhas", "marcos", "diario", "pratinho", "saltos", "calculadora", "avisos"],
    crianca: ["planner", "cardapio", "compras", "limpeza", "receitas", "achadinhos", "favoritos", "avisos"],
  };
  const CH = { "alertas.html#favoritos": "favoritos", "alertas.html": "avisos", "ofertas.html": "achadinhos", "comparador.html": "buscador", "organizacao.html?a=limpeza": "limpeza", "organizacao.html?a=cardapio": "cardapio", "organizacao.html?a=compras": "compras", "organizacao.html?a=receitas": "receitas", "organizacao.html?a=tenho": "tenho", "organizacao.html?a=planner": "planner", "comidinhas.html?p=pratinho": "pratinho", "marcos.html?p=saltos": "saltos", "plano-de-parto.html": "plano" };
  const garfo = '<path d="M7 3v8M4.500 3v5a2.500 2.500 0 0 0 5 0V3M7 11v10M17 3c-2 1.500-2.500 4.500-2.500 8H17M17 3v18"/>', livro = '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6"/>', cor = '<path d="M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.500C20 15 12 20 12 20z"/>', papel = '<path d="M6 3h9l4 4v14H6zM9 11l1.500 1.500L13.500 9.500M9 17h6"/>', rosto = '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.500 14.500a4.500 4.500 0 0 0 7 0"/>', dia = '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
  const IC = { cardapio: garfo, tenho: garfo, comidinhas: garfo, pratinho: garfo, receitas: livro, receitinhas: livro, limpeza: '<path d="M12 3v9M8 12h8l2 9H6zM10 17v4M14 17v4"/>', avisos: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', planner: dia, gestacao: dia, plano: papel, compras: papel, enxoval: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V5h6v3M4 13h16"/>', marcos: rosto, saltos: rosto, diario: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.500-3h5L16 7"/><circle cx="12" cy="13.500" r="3.500"/>' };
  document.querySelectorAll("#ferramentas .item").forEach((e) => { const h = e.getAttribute("href"), k = CH[h] || h.replace(".html", ""); it[k] = e; casa.push([e, e.parentNode]); });
  // a resposta do início do site (mp_perfil) vale aqui também; o que muda aqui muda lá
  const ler = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const perfil = () => { const p = ler("mp_perfil"); return p && p.v2 && Array.isArray(p.v2.fases) && p.v2.fases.length ? p : null; };
  const V = { nenhuma: "casa", bebe2: "bebe" }, inicio = perfil();
  let f = inicio ? inicio.v2.fases.map((x) => V[x] || x) : ler("mp-vip-fase");
  f = [...new Set(Array.isArray(f) ? f : [])].filter((x) => ORDEM[x]);
  function salvar() {
    try {
      localStorage.setItem("mp-vip-fase", JSON.stringify(f));
      const p = perfil(); if (!p || !f.length) return;
      const antes = p.v2.fases, novo = f.flatMap((x) => (x === "casa" ? ["nenhuma"] : x === "bebe" ? (antes.filter((y) => y === "bebe" || y === "bebe2").length ? antes.filter((y) => y === "bebe" || y === "bebe2") : ["bebe"]) : [x]));
      p.v2.fases = novo; p.fase = novo[0]; localStorage.setItem("mp_perfil", JSON.stringify(p));
    } catch (e) {}
  }
  const abrir = (v) => { $("fase-escolher").hidden = !v; $("fase-salva").hidden = v; };
  $("fase-mudar").onclick = () => { abrir(true); $("fases").querySelector("button").focus(); };
  $("fases").append(...FASES.map(([k, n]) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.dataset.f = k;
    b.onclick = () => { f = f.includes(k) ? f.filter((x) => x !== k) : k === "casa" ? ["casa"] : [...f.filter((x) => x !== "casa"), k]; salvar(); arrumar(); };
    return b;
  }));
  abrir(!f.length);
  function arrumar() {
    document.querySelectorAll("#fases button").forEach((b) => b.setAttribute("aria-pressed", f.includes(b.dataset.f)));
    $("fase-nome").textContent = FASES.filter((x) => f.includes(x[0])).map((x) => x[1]).join(", ");
    casa.forEach(([e, p]) => { e.hidden = false; p.append(e); });
    // com mais de uma fase, alterna: a primeira de cada uma, depois a segunda...
    const l = (f.length ? f : ["casa"]).map((x) => ORDEM[x]), k = [];
    for (let i = 0; i < 8; i++) l.forEach((o) => { if (o[i] && it[o[i]] && !k.includes(o[i])) k.push(o[i]); });
    $("t-primeiro").textContent = f.length ? "Primeiro, para a sua fase" : "Comece por aqui";
    $("ata").replaceChildren(...k.slice(0, 4).map((x) => {
      const o = it[x], a = document.createElement("a"), b = document.createElement("b"), t = document.createElement("span");
      a.href = o.getAttribute("href"); a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[x] || cor) + "</svg>";
      b.textContent = o.querySelector("b").textContent; t.textContent = o.querySelector("span").textContent; a.append(b, t); o.hidden = true; return a;
    }));
    const mais = f.length ? k.slice(4, 4 + 2 * f.length + 2) : [];
    $("mais-fase").append(...mais.map((x) => it[x])); $("mais-fase").hidden = !mais.length;
    document.querySelectorAll("#ferramentas .grade").forEach((g) => { const v = [...g.children].some((e) => !e.hidden); g.hidden = !v; g.previousElementSibling.hidden = !v; });
  }
  window.mpArrumar = arrumar; arrumar();
})();
