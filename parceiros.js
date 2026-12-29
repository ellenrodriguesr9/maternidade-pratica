// Lojas parceiras (Awin). Para ligar uma loja, tire o "off". Quando a marca liberar o cupom, coloque em "cupom".
(() => {
  const ID = "3179390", link = (m, u) => "https://www.awin1.com/cread.php?awinmid=" + m + "&awinaffid=" + ID + "&ued=" + encodeURIComponent(u);
  const CAM = "https://www.camicado.com.br/campanha/", MAD = "https://www.madeiramadeira.com.br/";
  const LOJAS = {
    camicado: { n: "Camicado", id: 70754, cor: "#8A1622", cupom: "" },
    madeira: { n: "MadeiraMadeira", id: 131797, cor: "#B5430F", cupom: "" },
    malwee: { n: "Malwee", id: 83225, cor: "#2F5E73", cupom: "", off: 1 } // loja em manutenção em 29/12/2026
  };
  // setor: [loja, texto do botão, página]
  const P = {
    cama: [["camicado", "Travesseiros", CAM + "travesseiros/-/N-cq3n69"], ["camicado", "Kits de banheiro", CAM + "kits-de-banheiro/-/N-7rwx1k"], ["madeira", "Cama, mesa e banho", MAD + "cama-mesa-e-banho"]],
    cozinha: [["camicado", "Panelas", CAM + "panelas/-/N-1vhck42"], ["camicado", "Potes", CAM + "potes/-/N-3f67kj"], ["camicado", "Faqueiros", CAM + "faqueiros/-/N-11nj44p"]],
    decor: [["camicado", "Almofadas", CAM + "almofadas/-/N-4rbzh9"], ["camicado", "Mantas", CAM + "mantas/-/N-83gwhe"], ["camicado", "Toalhas de mesa", CAM + "toalhas-de-mesa/-/N-1ahxui0"]],
    eletro: [["camicado", "Fritadeiras", CAM + "fritadeiras/-/N-1pkjg7y"], ["camicado", "Cafeteiras", CAM + "cafeteiras/-/N-19si55f"]],
    primeiro: [["camicado", "Panelas", CAM + "panelas/-/N-1vhck42"], ["camicado", "Travesseiros", CAM + "travesseiros/-/N-cq3n69"], ["madeira", "Cama, mesa e banho", MAD + "cama-mesa-e-banho"]],
    enxoval: [["madeira", "Berços", MAD + "moveis/moveis-para-quarto-de-bebe/bercos"], ["madeira", "Quarto de bebê completo", MAD + "moveis/moveis-para-quarto-de-bebe/quarto-de-bebe-completo"], ["malwee", "Roupas infantis", "https://www.malwee.com.br/"]],
    filhos: [["malwee", "Roupas infantis", "https://www.malwee.com.br/"]]
  };
  window.mpParceiros = (alvo, setor) => {
    const l = (P[setor] || []).filter(([k]) => !LOJAS[k].off); alvo.replaceChildren(); alvo.hidden = !l.length; if (!l.length) return;
    alvo.className = "mpp"; const t = document.createElement("p"); t.className = "mppt"; t.textContent = "Veja também nestas lojas"; const g = document.createElement("div"); g.className = "mppg";
    l.forEach(([k, n, u]) => { const j = LOJAS[k], a = document.createElement("a"), b = document.createElement("b"), s = document.createElement("span"); a.href = link(j.id, u); a.target = "_blank"; a.rel = "sponsored noopener"; b.textContent = n; s.textContent = "na " + j.n + (j.cupom ? " · cupom " + j.cupom : ""); s.style.color = j.cor; a.append(b, s); g.append(a); });
    const p = document.createElement("small"); p.textContent = "Publicidade: links de afiliada."; alvo.append(t, g, p);
  };
  document.querySelectorAll("[data-parceiros]").forEach((e) => mpParceiros(e, e.dataset.parceiros));
})();
