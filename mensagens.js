// Mensagem do dia. Aqui ficam só as 5 de cada fase que são de todo mundo; as do VIP vêm da área protegida (mensagens.json). Usado em mensagem.html e para-voce.html. Precisa de vip.js.
(function () {
  const FASES = [["gestante", "Gestante"], ["puerpera", "Puérpera (até 3 meses)"], ["amamentando", "Amamentando"], ["bebe", "Mãe de bebê até 1 ano"], ["bebe2", "Mãe de bebê de 1 a 2 anos"], ["crianca", "Mãe de criança maior"], ["nenhuma", "Ainda não sou mãe"]];
  const DE = {
    gestante: [
      "Você não precisa ter tudo pronto para ser uma boa mãe. Hoje, separe cinco minutos só para respirar e sentir o seu bebê.",
      "Seu corpo está fazendo algo enorme, mesmo quando parece que você só está sentada no sofá.",
      "Nem toda gestação é só alegria, e tudo bem. Sentir medo não quer dizer que você não quer ou não ama.",
      "O enxoval pode ser simples. O que o bebê mais vai usar é o seu colo.",
      "Se o cansaço chegou cedo hoje, escute. Deitar meia hora também é cuidar do bebê.",
    ],
    puerpera: [
      "Chorar nestes dias não é fraqueza: seu corpo e sua vida estão mudando ao mesmo tempo. Peça ajuda com uma tarefa hoje.",
      "Você também acabou de nascer, como mãe. Dê tempo para as duas chegadas.",
      "Hoje, comer sentada e tomar banho já é uma boa lista.",
      "Se o amor não veio como nos filmes, calma. Para muita mãe ele cresce aos poucos, no dia a dia.",
      "Visita boa é a que traz comida e lava a louça. Você pode escolher quem entra.",
    ],
    amamentando: [
      "Cada mamada é cuidado, mesmo quando é difícil. Se doer ou cansar demais, procurar ajuda também é amor.",
      "Deixe um copo de água onde você amamenta. É um carinho pequeno que você vai agradecer.",
      "Amamentar se aprende, você e o bebê. Ninguém começa sabendo.",
      "O valor de uma mãe não se mede em mililitros.",
      "Dor que continua não é para aguentar calada. Um banco de leite ou uma consultora pode te ajudar.",
    ],
    bebe: [
      "Não existe rotina perfeita. Existe a rotina possível de hoje, e ela é suficiente.",
      "Hoje ele pode não querer comer, dormir ou colaborar. Não é sobre você.",
      "Cada bebê tem o seu tempo. O do vizinho não é régua para o seu.",
      "Sente no chão com ele por dez minutos. É o brinquedo favorito: você.",
      "A louça vai estar lá amanhã. Essa risada, não.",
    ],
    crianca: [
      "Seu filho não precisa de uma mãe perfeita, precisa de uma mãe presente. Escolha um momento hoje para estar inteira com ele.",
      "Pergunte qual foi a melhor parte do dia dele. E conte a sua.",
      "Por trás da birra quase sempre tem sono, fome ou um sentimento grande demais.",
      "Pedir desculpa para o seu filho não tira a sua autoridade. Ensina a dele.",
      "Deixe que ele te ajude hoje, mesmo que demore o dobro.",
    ],
    nenhuma: [
      "Cuidar de você agora também é preparar o futuro. O que te faria bem hoje?",
      "A sua casa pode ser simples e ainda assim ser o melhor lugar do dia.",
      "Você não está atrasada. Cada vida tem o seu calendário.",
      "Separe hoje um dinheirinho, mesmo pouco, para um plano seu.",
      "Mande mensagem para aquela amiga de quem você lembrou esses dias.",
    ],
  };
  DE.bebe2 = DE.bebe;
  const CUIDADO = [
    "Beba um copo de água agora, antes de fazer qualquer outra coisa.", "Passe protetor solar no rosto, mesmo que você só vá até a janela.", "Solte os ombros, gire o pescoço devagar e respire fundo três vezes.",
    "Coma uma fruta sentada, sem celular.", "Tome banho sem pressa hoje. Peça para alguém segurar as pontas por 15 minutos.", "Passe um creme nas mãos com calma, dedo por dedo.", "Deixe o celular fora do quarto na hora de dormir.",
    "Ouça a sua música favorita inteira.", "Abra as janelas e deixe o ar da casa trocar por alguns minutos.", "Separe hoje a roupa de amanhã. A manhã fica mais leve.", "Tome o seu café, chá ou leite sentada, até o fim.",
    "Ligue para alguém que te faz rir.", "Vá para a cama 20 minutos mais cedo.", "Escreva três coisas boas do seu dia, por menores que sejam.",
  ];
  const dia = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  let VIP = null;
  function lista(f) { const v = VIP && VIP[f === "bebe2" && !VIP.bebe2 ? "bebe" : f]; return v && v.length ? v : DE[f] || DE.nenhuma; }
  // devolve true quando a pessoa é VIP e as mensagens dela chegaram
  const pronto = (window.mpVip ? window.mpVip("mensagens") : Promise.resolve(null)).then((d) => { VIP = d && d.fases || null; return !!VIP; }).catch(() => false);
  const perfil = () => { try { return JSON.parse(localStorage.getItem("mp_perfil") || "null"); } catch (e) { return null; } };
  window.mpMensagem = {
    FASES, lista, perfil, pronto,
    fase: () => { const p = perfil(); return p && FASES.some((x) => x[0] === p.fase) ? p.fase : null; },
    nome: (f) => (FASES.find((x) => x[0] === f) || [, ""])[1],
    salvar: (f) => { try { localStorage.setItem("mp_perfil", JSON.stringify({ rotinas: [], interesses: ["ofertas"], idade: "1-4", ...(perfil() || {}), fase: f })); } catch (e) {} },
    hoje: (f) => { const l = lista(f); return l[dia() % l.length]; }, cuidado: () => CUIDADO[dia() % CUIDADO.length],
  };
})();
