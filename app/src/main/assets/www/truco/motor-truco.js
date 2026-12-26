/* =========================================================
   TRUCO — Motor do jogo (roda só no celular do ANFITRIÃO)
   Regras: Truco Mineiro (manilhas fixas) ou Truco Paulista (vira).
   4 lugares em duas duplas: lugares 0 e 2 = dupla "Nós/A", 1 e 3 = dupla "B".
   ========================================================= */
(function (global) {
  "use strict";

  var ORDEM = ["4", "5", "6", "7", "Q", "J", "K", "A", "2", "3"];
  var NAIPES = ["O", "E", "C", "P"]; // ouros, espadas, copas, paus (ordem de força das manilhas no paulista)
  var REGRAS = {
    mineiro: { nome: "Truco Mineiro", alvo: 12, valores: [2, 4, 6, 10, 12], maoEspecial: 10, valorEspecial: 4, fugaEspecial: 2 },
    paulista: { nome: "Truco Paulista", alvo: 12, valores: [1, 3, 6, 9, 12], maoEspecial: 11, valorEspecial: 3, fugaEspecial: 1 }
  };
  var NOMES_PEDIDO = { 1: "", 2: "", 3: "TRUCO", 4: "TRUCO", 6: "SEIS", 9: "NOVE", 10: "NOVE", 12: "DOZE" };
  var TEMPOS = [0, 15, 30, 45]; // segundos por jogada (0 = sem limite)
  var FRASES_PE = { deixa: "DEIXA AQUI!", faz: "FAZ AÍ!" };
  var PALAVRA = { TRUCO: "truco", SEIS: "seis", NOVE: "nove", DOZE: "doze" };

  // Os malandros da mesa (fotos do jogo). Os números são só o estilo de cada um: não mudam as regras.
  var PERSONAGENS = [
    { id: "mestre", nome: "Mestre Valdo", titulo: "O terror da mesa", desc: "Joga truco nesse balcão há mais de 40 anos. Se gritar truco, ele dobra sorrindo.", naipe: "♠ Espadilha", blefe: 98, resenha: 120, atrib: [95, 90, 85, 80],
      ativo: { rot: "Parceiro", ic: "groups" }, poderes: [
        ["Dobra sorrindo", "Quando ele aumenta o pedido (seis, nove, doze), os robôs correm muito mais.", "local_fire_department"],
        ["Respeito da casa", "Os adversários pensam duas vezes: pedem truco só metade das vezes.", "stars"],
        ["Quarenta anos de mesa", "Botão Parceiro, uma vez por partida: mostra as cartas do seu parceiro até o fim da mão.", "groups"]
      ] },
    { id: "morena", nome: "Morena do Ás", titulo: "Rainha do blefe", desc: "Sorriso de quem tem a espadilha guardada na mão. Ninguém lê o jogo dela.", naipe: "♥ Copas", blefe: 96, resenha: 115, atrib: [97, 88, 70, 86],
      ativo: { rot: "Charme", ic: "stars" }, poderes: [
        ["Sorriso enganador", "Quando ela tem jogo bom e pede truco, os robôs acham que é blefe e aceitam mais.", "casino"],
        ["Deboche", "Solte um bordão: até o fim da mão os adversários perdem a paciência e aceitam truco mais fácil.", "record_voice_over"],
        ["Charme", "Botão Charme, uma vez por partida, na sua vez: o próximo adversário se distrai e joga a carta mais fraca.", "stars"]
      ] },
    { id: "chapeu", nome: "Juninho do Chapéu", titulo: "Cria do rancho", desc: "Óculos escuros para ninguém ler o blefe. Bate a carta na mesa sem dó.", naipe: "♣ Zap", blefe: 88, resenha: 110, atrib: [85, 92, 96, 75],
      ativo: { rot: "Espiar", ic: "casino" }, poderes: [
        ["Tapa relâmpago", "Jogou com Bater forte, assustou: os adversários não pedem truco naquela rodada.", "pan_tool"],
        ["Pé quente", "Quando a mão vem toda fraca, em metade das vezes uma carta já chega melhor.", "bolt"],
        ["Óculos escuros", "Botão Espiar, uma vez por partida: ninguém vê ele olhando a melhor carta de um adversário.", "casino"]
      ] },
    { id: "barba", nome: "Barbudo", titulo: "Intimidação fria", desc: "Cara fechada, carta boa. Nunca ri antes de ver o zap na mesa.", naipe: "♦ Pica-fumo", blefe: 90, resenha: 95, atrib: [90, 78, 88, 84],
      ativo: { rot: "Sair frio", ic: "logout" }, poderes: [
        ["Olhar gelado", "Quando ele pede truco, os robôs sentem o frio e correm mais.", "local_fire_department"],
        ["Faro de zap", "Avisa quando a maior manilha está na mão dos adversários.", "stars"],
        ["Sangue frio", "Botão Sair frio, uma vez por partida: corre do truco sem dar nenhum ponto.", "logout"]
      ] },
    { id: "gordinho", nome: "Gordinho Vida Loka", titulo: "Jogador lendário de truco", desc: "“No truco eu não jogo… eu amasso!”", naipe: "♣ Zap", blefe: 99, resenha: 125, atrib: [99, 94, 87, 82], bordao: "NO TRUCO EU NÃO JOGO… EU AMASSO!", ativo: { rot: "Manga", ic: "style" },
      poderes: [
        ["Blefe monstro", "Quando você pede truco, os robôs caem mais fácil, mesmo com mão ruim.", "casino"],
        ["Grito de truco", "Seu pedido intimida: até o fim da mão, os adversários não pedem nem aumentam.", "record_voice_over"],
        ["Olhar de malandro", "Quando pedem truco pra você, ele avisa se cheira a blefe. Acerta 8 em cada 10.", "stars"],
        ["Carta na manga", "Botão Manga, uma vez por partida, na sua vez: troca sua carta mais fraca por uma melhor.", "style"]
      ] }
  ];
  var NOMES_ROBOS = ["Robô Tonho", "Robô Dita", "Robô Vavá", "Robô Quinha", "Robô Bastião", "Robô Nena"];

  function embaralhar(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function baralho() { var b = []; ORDEM.forEach(function (r) { NAIPES.forEach(function (n) { b.push(r + n); }); }); return b; }
  function time(lugar) { return lugar % 2; }

  function Truco(opts) {
    opts = opts || {};
    this.agora = opts.agora || function () { return Date.now(); };
    this.rand = opts.rand || Math.random;
    this.s = opts.estado || {
      codigo: opts.codigo || "", fase: "lobby", hostId: null,
      jogadores: {}, assentos: [null, null, null, null],
      config: { regra: "mineiro", cenario: "rancho", tento: "milho", tempo: 30 },
      placar: [0, 0], partidas: [0, 0], mao: null, chat: [], eventos: [], seq: 1, distribuidor: 3
    };
    if (TEMPOS.indexOf(this.s.config.tempo) < 0) this.s.config.tempo = 30; // mesa salva em versão antiga
    this.quadros = opts.quadros || null; // { ler(chave), gravar(chave, quadro) }: guarda o quadro de cada dupla no celular do anfitrião
    this.prazo = null; // relógio da jogada: fica fora do estado salvo, então recomeça ao reabrir a mesa
  }
  Truco.PERSONAGENS = PERSONAGENS;
  Truco.REGRAS = REGRAS;
  var P = Truco.prototype;

  P.novoId = function (p) { return p + (this.s.seq++); };
  P.nome = function (id) { var j = this.s.jogadores[id]; return j ? j.nome : "?"; };
  P.regra = function () { return REGRAS[this.s.config.regra] || REGRAS.mineiro; };
  P.lugarDe = function (id) { return this.s.assentos.indexOf(id); };
  P.sistema = function (texto) { this.s.chat.push({ id: this.novoId("c"), sistema: true, texto: texto, ts: this.agora() }); if (this.s.chat.length > 120) this.s.chat.shift(); };
  P.evento = function (e) { e.id = this.novoId("e"); e.ts = this.agora(); this.s.eventos.push(e); if (this.s.eventos.length > 40) this.s.eventos.shift(); };
  P.ehRobo = function (id) { var j = this.s.jogadores[id]; return !!(j && j.robo); };

  /* ---------------- Força das cartas ---------------- */
  P.forca = function (c) {
    var m = this.s.mao, r = c.slice(0, -1), n = c.slice(-1);
    if (this.s.config.regra === "paulista") {
      var vira = m && m.vira, manilha = vira ? ORDEM[(ORDEM.indexOf(vira.slice(0, -1)) + 1) % 10] : null;
      if (r === manilha) return 10 + NAIPES.indexOf(n);
      return ORDEM.indexOf(r);
    }
    if (c === "4P") return 13; // zap
    if (c === "7C") return 12; // sete de copas
    if (c === "AE") return 11; // espadilha
    if (c === "7O") return 10; // pica-fumo
    return ORDEM.indexOf(r);
  };
  P.ehManilha = function (c) { return this.forca(c) >= 10; };

  /* ---------------- Sala ---------------- */
  P.entrar = function (token, nome, ehHost) {
    var s = this.s;
    nome = String(nome || "").trim().slice(0, 18) || "Jogador";
    for (var id in s.jogadores) if (token && s.jogadores[id].token === token) { s.jogadores[id].online = true; return { ok: true, id: id }; }
    var humanos = Object.keys(s.jogadores).filter(function (k) { return !s.jogadores[k].robo; }).length;
    if (humanos >= 4) return { ok: false, erro: "A mesa já está cheia (4 jogadores)." };
    if (s.fase !== "lobby" && s.assentos.indexOf(null) < 0 && !this.temRoboSentado()) return { ok: false, erro: "A partida já começou e a mesa está cheia." };
    var usados = Object.keys(s.jogadores).map(function (k) { return s.jogadores[k].nome.toLowerCase(); });
    var base = nome, n = 2;
    while (usados.indexOf(nome.toLowerCase()) >= 0) nome = base + " " + n++;
    var nid = this.novoId("j");
    s.jogadores[nid] = { id: nid, nome: nome, token: token, online: true, robo: false, personagem: null };
    if (ehHost) s.hostId = nid;
    // senta no primeiro lugar livre (ou no lugar de um robô, se a partida já começou)
    var livre = s.assentos.indexOf(null);
    if (livre >= 0) s.assentos[livre] = nid;
    else if (s.fase !== "lobby") this.trocarRoboPorGente(nid);
    if (!ehHost) this.sistema(nome + " chegou na mesa.");
    return { ok: true, id: nid };
  };
  P.temRoboSentado = function () { var self = this; return this.s.assentos.some(function (id) { return id && self.ehRobo(id); }); };
  P.trocarRoboPorGente = function (nid) {
    var s = this.s, self = this;
    for (var i = 0; i < 4; i++) {
      var id = s.assentos[i];
      if (id && self.ehRobo(id)) {
        s.jogadores[nid].personagem = s.jogadores[id].personagem;
        delete s.jogadores[id];
        s.assentos[i] = nid;
        this.sistema(s.jogadores[nid].nome + " entrou no lugar de um robô.");
        return true;
      }
    }
    return false;
  };
  P.desconectar = function (id) {
    var j = this.s.jogadores[id];
    if (!j) return;
    j.online = false;
    if (this.s.fase === "lobby" && id !== this.s.hostId) {
      var l = this.lugarDe(id); if (l >= 0) this.s.assentos[l] = null;
      delete this.s.jogadores[id];
      this.sistema(j.nome + " saiu da mesa.");
    }
  };
  P.personagensUsados = function () { var s = this.s; return Object.keys(s.jogadores).map(function (k) { return s.jogadores[k].personagem; }).filter(Boolean); };

  P.acao = function (jid, a) {
    var s = this.s, j = s.jogadores[jid];
    if (!j) return { ok: false, erro: "Jogador desconhecido." };
    var ehHost = jid === s.hostId;
    switch (a && a.tipo) {
      case "chat": {
        var t = String(a.texto || "").trim().slice(0, 200);
        if (!t) return { ok: false };
        s.chat.push({ id: this.novoId("c"), autorId: jid, autor: j.nome, texto: t, ts: this.agora() });
        if (s.chat.length > 120) s.chat.shift();
        this.evento({ tipo: "chat", jid: jid });
        return { ok: true };
      }
      case "personagem": {
        if (!PERSONAGENS.some(function (p) { return p.id === a.id; })) return { ok: false };
        var dono = null, selfP = this;
        Object.keys(s.jogadores).forEach(function (k) { if (k !== jid && s.jogadores[k].personagem === a.id) dono = k; });
        if (dono && !this.ehRobo(dono)) return { ok: false, erro: "Esse personagem já foi escolhido por outro jogador." };
        var antigo = j.personagem;
        j.personagem = a.id;
        // se um robô estava com ele, o robô troca de personagem
        if (dono) s.jogadores[dono].personagem = antigo || PERSONAGENS.map(function (x) { return x.id; }).filter(function (x) { return selfP.personagensUsados().indexOf(x) < 0; })[0] || null;
        return { ok: true };
      }
      case "sentar": {
        if (s.fase !== "lobby") return { ok: false, erro: "A partida já começou." };
        var l = Number(a.lugar);
        if (!(l >= 0 && l < 4)) return { ok: false };
        var ocupante = s.assentos[l];
        if (ocupante && !this.ehRobo(ocupante)) return { ok: false, erro: "Esse lugar já tem dono." };
        if (ocupante) { delete s.jogadores[ocupante]; }
        var atual = this.lugarDe(jid);
        if (atual >= 0) s.assentos[atual] = null;
        s.assentos[l] = jid;
        return { ok: true };
      }
      case "config": {
        if (!ehHost || s.fase !== "lobby") return { ok: false, erro: "Só o anfitrião muda as regras, antes de começar." };
        if (a.regra && REGRAS[a.regra]) s.config.regra = a.regra;
        if (a.cenario) s.config.cenario = String(a.cenario).slice(0, 20);
        if (TEMPOS.indexOf(a.tempo) >= 0) s.config.tempo = a.tempo;
        if (a.tento === "milho" || a.tento === "feijao") s.config.tento = a.tento;
        return { ok: true };
      }
      case "cenario": { // dá para trocar o cenário no meio do jogo também
        if (!ehHost) return { ok: false };
        s.config.cenario = String(a.cenario || "").slice(0, 20);
        return { ok: true };
      }
      case "robos": {
        if (!ehHost || s.fase !== "lobby") return { ok: false };
        this.completarComRobos();
        return { ok: true };
      }
      case "tirarRobo": {
        if (!ehHost || s.fase !== "lobby") return { ok: false };
        var rid = s.assentos[Number(a.lugar)];
        if (rid && this.ehRobo(rid)) { delete s.jogadores[rid]; s.assentos[Number(a.lugar)] = null; }
        return { ok: true };
      }
      case "iniciar": return ehHost ? this.iniciar() : { ok: false, erro: "Só o anfitrião começa." };
      case "jogar": return this.jogar(jid, a.carta, !!a.coberta, !!a.forte);
      case "bordao": {
        var t2 = String(a.texto || "").trim().slice(0, 60);
        if (!t2) return { ok: false };
        j.ultBordao = j.ultBordao || 0;
        if (this.agora() - j.ultBordao < 2500) return { ok: false, erro: "Calma, deixa o povo respirar!" };
        j.ultBordao = this.agora();
        if (s.mao && !s.mao.fim && this.temPoder(this.lugarDe(jid), "morena")) s.mao.provocado = 1 - time(this.lugarDe(jid));
        this.evento({ tipo: "bordao", lugar: this.lugarDe(jid), jid: jid, texto: t2 });
        return { ok: true };
      }
      case "poder": return this.usarPoder(jid);
      case "pe": return this.falarDoPe(jid, a.frase);
      case "truco": return this.pedirTruco(jid);
      case "responder": return this.responder(jid, a.resposta);
      case "maoEspecial": return this.decidirMaoEspecial(jid, a.jogar);
      case "novaPartida": return ehHost ? this.novaPartida() : { ok: false };
      case "voltarLobby": return ehHost ? this.voltarLobby() : { ok: false };
    }
    return { ok: false, erro: "Ação inválida." };
  };

  P.completarComRobos = function () {
    var s = this.s, nomes = embaralhar(NOMES_ROBOS, this.rand), k = 0, self = this;
    for (var i = 0; i < 4; i++) {
      if (s.assentos[i]) continue;
      var livres = PERSONAGENS.map(function (p) { return p.id; }).filter(function (p) { return self.personagensUsados().indexOf(p) < 0; });
      var id = this.novoId("r");
      s.jogadores[id] = { id: id, nome: nomes[k++] || "Robô", token: null, online: true, robo: true, personagem: livres[Math.floor(this.rand() * livres.length)] || null };
      s.assentos[i] = id;
    }
  };

  P.iniciar = function () {
    var s = this.s, self = this;
    if (s.fase !== "lobby") return { ok: false };
    if (s.assentos.indexOf(null) >= 0) return { ok: false, erro: "Faltam lugares na mesa. Chame mais gente ou complete com robôs." };
    // robôs sem personagem pegam os que sobraram
    s.assentos.forEach(function (id) {
      var jj = s.jogadores[id];
      if (jj.robo && !jj.personagem) jj.personagem = PERSONAGENS.map(function (x) { return x.id; }).filter(function (x) { return self.personagensUsados().indexOf(x) < 0; })[0] || null;
    });
    var sem = s.assentos.filter(function (id) { return !s.jogadores[id].personagem; }).map(function (id) { return s.jogadores[id].nome; });
    if (sem.length) return { ok: false, erro: "Falta escolher personagem: " + sem.join(", ") + "." };
    s.placar = [0, 0];
    s.poderUsado = false;
    s.fase = "jogo";
    this.prepararQuadro();
    s.distribuidor = Math.floor(this.rand() * 4);
    this.sistema("Começou o " + this.regra().nome + "! Partida até " + this.regra().alvo + " tentos.");
    this.novaMao();
    return { ok: true };
  };

  P.novaMao = function () {
    var s = this.s, R = this.regra();
    s.distribuidor = (s.distribuidor + 1) % 4;
    var cartas = embaralhar(baralho(), this.rand);
    var maos = [[], [], [], []];
    for (var r = 0; r < 3; r++) for (var i = 1; i <= 4; i++) maos[(s.distribuidor + i) % 4].push(cartas.pop());
    var primeiro = (s.distribuidor + 1) % 4;
    s.mao = {
      num: (s.mao ? s.mao.num : 0) + 1,
      maos: maos, vira: s.config.regra === "paulista" ? cartas.pop() : null,
      mesa: [], vazas: [], inicio: primeiro, vez: primeiro,
      valor: R.valores[0], ultimoAumento: -1, pedido: null, especial: null, fim: null, jogadas: []
    };
    this.peQuente(cartas);
    // mão de 10 (mineiro) / mão de 11 (paulista)
    var lim = R.maoEspecial, a = s.placar[0] === lim, b = s.placar[1] === lim;
    if (a && b) { s.mao.ferro = true; this.sistema("Mão de ferro: as duas duplas estão com " + lim + ". Sem truco nesta mão!"); }
    else if (a || b) {
      s.mao.especial = { time: a ? 0 : 1, decidido: false };
      this.sistema("Mão de " + lim + ": a dupla com " + lim + " tentos vê as cartas do parceiro e decide se joga (vale " + R.valorEspecial + ") ou corre.");
    }
    this.evento({ tipo: "distribuir", distribuidor: s.distribuidor, num: s.mao.num });
  };

  /* ---------------- Jogadas ---------------- */
  P.podeAgir = function (jid) {
    var s = this.s, m = s.mao;
    if (s.fase !== "jogo" || !m || m.fim) return "Agora não.";
    if (m.especial && !m.especial.decidido) return "Esperando a decisão da mão de " + this.regra().maoEspecial + ".";
    if (m.pedido) return "Esperando a resposta do pedido.";
    if (this.lugarDe(jid) !== m.vez) return "Não é a sua vez.";
    return null;
  };

  P.jogar = function (jid, carta, coberta, forte) {
    var s = this.s, m = s.mao, erro = this.podeAgir(jid);
    if (erro) return { ok: false, erro: erro };
    var l = this.lugarDe(jid), mao = m.maos[l], i = mao.indexOf(carta);
    if (i < 0) return { ok: false, erro: "Essa carta não está na sua mão." };
    // carta coberta (escondida) só a partir da segunda vaza, e não vale nada
    if (coberta && m.vazas.length === 0) return { ok: false, erro: "Só dá para jogar coberta a partir da segunda rodada." };
    mao.splice(i, 1);
    m.mesa.push({ lugar: l, carta: carta, coberta: !!coberta });
    m.jogadas.push({ lugar: l, carta: carta, coberta: !!coberta, vaza: m.vazas.length });
    this.evento({ tipo: "jogou", lugar: l, carta: coberta ? null : carta, forte: !!forte });
    if (forte && this.temPoder(l, "chapeu")) m.tapa = { time: 1 - time(l), vaza: m.vazas.length };
    if (m.mesa.length < 4) { m.vez = (l + 1) % 4; return { ok: true }; }
    this.fecharVaza();
    return { ok: true };
  };

  /* ---------------- O pé fala com o parceiro ----------------
     O pé (último a jogar na rodada) pode dizer "Deixa aqui" ou "Faz aí" antes do parceiro jogar.
     Com a mesa só de robôs, o parceiro obedece. Com gente de verdade na mesa, é só a frase. */
  P.podeFalarDoPe = function (jid) {
    var s = this.s, m = s.mao, l = this.lugarDe(jid);
    if (s.fase !== "jogo" || !m || m.fim || m.pedido || l < 0) return false;
    if (m.especial && !m.especial.decidido) return false;
    if ((m.inicio + 3) % 4 !== l) return false;
    return m.mesa.length < 2; // o parceiro é o segundo a jogar
  };
  P.soRobosComigo = function (jid) { var self = this; return this.s.assentos.every(function (id) { return id === jid || self.ehRobo(id); }); };
  P.falarDoPe = function (jid, frase) {
    if (!FRASES_PE[frase]) return { ok: false };
    if (!this.podeFalarDoPe(jid)) return { ok: false, erro: "Só o pé fala isso, antes do parceiro jogar." };
    var m = this.s.mao, l = this.lugarDe(jid);
    if (m.falaPe === frase) return { ok: true };
    if (m.falaPe && this.agora() - m.falaPeEm < 1000) return { ok: false, erro: "Calma, uma de cada vez!" };
    m.falaPe = frase; m.falaPeEm = this.agora();
    if (this.soRobosComigo(jid)) m.ordem = frase;
    this.evento({ tipo: "bordao", lugar: l, jid: jid, texto: FRASES_PE[frase] });
    return { ok: true };
  };
  // Carta que o parceiro robô joga quando recebe ordem do pé
  P.cartaDaOrdem = function (lugar, ordem) {
    var m = this.s.mao, self = this;
    var cs = m.maos[lugar].slice().sort(function (a, b) { return self.forca(a) - self.forca(b); });
    if (ordem === "deixa") return cs[0];
    var max = -1;
    m.mesa.forEach(function (j) { if (!j.coberta) max = Math.max(max, self.forca(j.carta)); });
    var forte = cs[cs.length - 1];
    return this.forca(forte) > max ? forte : cs[0]; // não mata? descarta a mais fraca
  };

  /* ---------------- Poderes dos malandros ----------------
     Só valem quando uma pessoa joga com o malandro numa mesa de robôs. Com mais gente na mesa, todo mundo joga igual. */
  P.temPoder = function (lugar, quem) {
    var id = this.s.assentos[lugar], j = id && this.s.jogadores[id];
    return !!(j && !j.robo && j.personagem === (quem || "gordinho") && this.soRobosComigo(id));
  };
  P.contra = function (lugar, quem) { var o = 1 - time(lugar); return this.temPoder(o, quem) || this.temPoder(o + 2, quem); };
  P.podeManga = function (jid) {
    var l = this.lugarDe(jid);
    return l >= 0 && this.temPoder(l) && !this.s.poderUsado && !this.podeAgir(jid) && this.s.mao.maos[l].length > 0;
  };
  // O botão de cada malandro (uma vez por partida). Devolve quem é, se der para usar agora.
  P.podePoder = function (jid) {
    var s = this.s, m = s.mao, l = this.lugarDe(jid), q = l >= 0 && s.jogadores[jid].personagem;
    if (!q || !m || m.fim || s.fase !== "jogo" || s.poderUsado || !this.temPoder(l, q)) return null;
    if (q === "barba") return m.pedido && m.pedido.deTime !== time(l) ? q : null; // só respondendo truco
    if (this.podeAgir(jid) || !m.maos[l].length) return null;
    if (q === "morena" && m.mesa.length === 3) return null; // ela é a última: não tem quem distrair
    if (q === "chapeu" && !m.maos[(l + 1) % 4].length && !m.maos[(l + 3) % 4].length) return null;
    if (q === "mestre" && !m.maos[(l + 2) % 4].length) return null;
    return q;
  };
  P.usarPoder = function (jid) {
    var q = this.podePoder(jid), s = this.s, m = s.mao, l = this.lugarDe(jid), self = this;
    if (!q) return { ok: false, erro: s.poderUsado ? "Esse poder já foi usado nesta partida." : "Agora não dá para usar." };
    if (q === "gordinho") return this.usarManga(jid);
    s.poderUsado = true;
    var frase = { mestre: "40 ANOS DE MESA!", morena: "OLHA PRA MIM, BEM…", chapeu: "TÔ VENDO TUDO!", barba: "HOJE NÃO." }[q];
    this.evento({ tipo: "poder", lugar: l, jid: jid, texto: frase });
    if (q === "mestre") { m.verParceiro = l; return { ok: true, aviso: "Olha as cartas do parceiro, lá em cima!" }; }
    if (q === "morena") { m.charme = (l + 1) % 4; return { ok: true, aviso: this.nome(s.assentos[m.charme]) + " ficou no mundo da lua!" }; }
    if (q === "chapeu") {
      var alvo = m.maos[(l + 1) % 4].length ? (l + 1) % 4 : (l + 3) % 4;
      m.espiada = { de: l, lugar: alvo, carta: m.maos[alvo].slice().sort(function (a, b) { return self.forca(b) - self.forca(a); })[0] };
      return { ok: true, aviso: "Essa é a melhor carta de " + this.nome(s.assentos[alvo]) + "." };
    }
    this.encerrarMao(m.pedido.deTime, 0, "frio");
    return { ok: true };
  };
  P.maiorManilha = function () { var self = this; return baralho().sort(function (a, b) { return self.forca(b) - self.forca(a); })[0]; };
  // Pé quente do Juninho: mão toda fraca pode chegar com uma carta melhor
  P.peQuente = function (monte) {
    for (var l = 0; l < 4; l++) {
      if (!this.temPoder(l, "chapeu")) continue;
      var self = this, mao = this.s.mao.maos[l];
      if (mao.some(function (c) { return self.forca(c) >= 7; }) || this.rand() >= 0.5) continue;
      var boas = monte.filter(function (c) { return self.forca(c) >= 7; });
      if (boas.length) mao[Math.floor(this.rand() * 3)] = boas[Math.floor(this.rand() * boas.length)];
    }
  };
  P.usarManga = function (jid) {
    if (!this.podeManga(jid)) return { ok: false, erro: this.s.poderUsado ? "A carta na manga já foi usada nesta partida." : "Agora não dá para usar a carta na manga." };
    var s = this.s, m = s.mao, l = this.lugarDe(jid), self = this;
    var fora = m.jogadas.map(function (j) { return j.carta; }).concat(m.maos[0], m.maos[1], m.maos[2], m.maos[3], m.vira ? [m.vira] : []);
    var fraca = m.maos[l].slice().sort(function (a, b) { return self.forca(a) - self.forca(b); })[0], f = this.forca(fraca);
    var melhores = baralho().filter(function (c) { return fora.indexOf(c) < 0 && self.forca(c) > f; });
    var boas = melhores.filter(function (c) { return self.forca(c) >= 7; }); // ás, dois, três ou manilha
    if (boas.length) melhores = boas;
    if (!melhores.length) return { ok: false, erro: "Sua mão já é a melhor que dá!" };
    var nova = melhores[Math.floor(this.rand() * melhores.length)];
    m.maos[l][m.maos[l].indexOf(fraca)] = nova;
    s.poderUsado = true;
    this.evento({ tipo: "manga", lugar: l, jid: jid });
    return { ok: true, saiu: fraca, entrou: nova };
  };
  // Olhar de malandro: palpite sobre o pedido do adversário (certo em 80% das vezes)
  P.lerPedido = function (l) {
    var alvo = 1 - time(l), blefe = this.forcaMao(l) <= 6;
    if (!this.temPoder(alvo) && !this.temPoder(alvo + 2)) return null;
    if (this.rand() < 0.2) blefe = !blefe;
    return blefe ? "blefe" : "forte";
  };

  /* ---------------- Limite de tempo ---------------- */
  // Quem a mesa está esperando agora (só gente online: robôs e quem caiu já jogam sozinhos)
  P.esperando = function () {
    var s = this.s, m = s.mao, self = this;
    if (s.fase !== "jogo" || !m || m.fim) return null;
    var tipo, lugares;
    if (m.especial && !m.especial.decidido) { tipo = "especial"; lugares = [m.especial.time, m.especial.time + 2]; }
    else if (m.pedido) { tipo = "responder"; lugares = [1 - m.pedido.deTime, 3 - m.pedido.deTime]; }
    else { tipo = "jogar"; lugares = [m.vez]; }
    lugares = lugares.filter(function (l) { var id = s.assentos[l]; return !self.ehRobo(id) && s.jogadores[id].online; });
    if (!lugares.length) return null;
    return { tipo: tipo, lugares: lugares, chave: [m.num, m.jogadas.length, tipo, m.pedido ? m.pedido.valor : 0, m.valor].join("-") };
  };
  P.atualizarPrazo = function () {
    var e = this.s.config.tempo ? this.esperando() : null;
    if (!e) { this.prazo = null; return; }
    if (this.prazo && this.prazo.chave === e.chave) return;
    var folga = this.s.mao.jogadas.length ? 0 : 2600; // espera a distribuição das cartas
    this.prazo = { chave: e.chave, ate: this.agora() + this.s.config.tempo * 1000 + folga };
  };
  // Acabou o tempo: joga uma carta sozinho, ou corre do pedido. Devolve true se mudou alguma coisa.
  P.conferirTempo = function () {
    this.atualizarPrazo();
    if (!this.prazo || this.agora() < this.prazo.ate) return false;
    var e = this.esperando(), l = e.lugares[0], id = this.s.assentos[l];
    this.prazo = null;
    this.evento({ tipo: "tempo", lugar: l, jid: id });
    this.sistema("⏰ Acabou o tempo de " + this.nome(id) + (e.tipo === "jogar" ? ": o jogo soltou uma carta." : ": a dupla correu."));
    if (e.tipo === "jogar") this.jogar(id, this.escolherCarta(l), false, false);
    else if (e.tipo === "responder") this.responder(id, "corro");
    else this.decidirMaoEspecial(id, false);
    return true;
  };

  P.fecharVaza = function () {
    var s = this.s, m = s.mao, self = this;
    m.ordem = null; m.falaPe = null; m.charme = null;
    var max = -1;
    m.mesa.forEach(function (j) { var f = j.coberta ? -1 : self.forca(j.carta); if (f > max) max = f; });
    var melhores = m.mesa.filter(function (j) { return !j.coberta && self.forca(j.carta) === max; });
    var times = {};
    melhores.forEach(function (j) { times[time(j.lugar)] = true; });
    var empate = Object.keys(times).length > 1;
    var vaza = { time: empate ? -1 : time(melhores[0].lugar), lugar: melhores[0].lugar, cartas: m.mesa.slice() };
    m.vazas.push(vaza);
    m.mesaAnterior = m.mesa;
    m.mesa = [];
    m.inicio = vaza.lugar;
    m.vez = vaza.lugar;
    this.evento({ tipo: "vaza", time: vaza.time, lugar: vaza.lugar, n: m.vazas.length });
    var venc = this.vencedorDaMao();
    if (venc !== null) this.encerrarMao(venc, m.valor, "vazas");
  };

  // null = continua; 0/1 = dupla vencedora
  P.vencedorDaMao = function () {
    var v = this.s.mao.vazas.map(function (x) { return x.time; });
    var c = [0, 0];
    v.forEach(function (t) { if (t >= 0) c[t]++; });
    if (c[0] >= 2) return 0;
    if (c[1] >= 2) return 1;
    if (v.length === 2) {
      if (v[0] === -1 && v[1] >= 0) return v[1];
      if (v[0] >= 0 && v[1] === -1) return v[0];
      return null;
    }
    if (v.length === 3) {
      if (v[2] >= 0) return v[2];
      var primeiro = v[0] >= 0 ? v[0] : v[1];
      if (primeiro >= 0) return primeiro;
      return time((this.s.distribuidor + 1) % 4); // tudo empatado: ganha a dupla do "mão"
    }
    return null;
  };

  P.encerrarMao = function (timeVenc, pontos, motivo) {
    var s = this.s, m = s.mao, R = this.regra();
    if (m.fim) return;
    s.placar[timeVenc] += pontos;
    m.fim = { time: timeVenc, pontos: pontos, motivo: motivo };
    m.pedido = null;
    this.evento({ tipo: "fimMao", time: timeVenc, pontos: pontos, motivo: motivo });
    var nomes = this.nomesDupla(timeVenc);
    this.sistema(nomes + " " + (motivo === "frio" ? "não levaram nada (correram no sangue frio)" : motivo === "correu" ? "levaram (a outra dupla correu)" : "ganharam a mão") + (pontos ? ": +" + pontos + " tento" + (pontos > 1 ? "s" : "") : "") + ".");
    if (s.placar[timeVenc] >= R.alvo) {
      s.placar[timeVenc] = Math.max(s.placar[timeVenc], R.alvo);
      s.partidas[timeVenc]++;
      s.fase = "fim";
      s.vencedor = timeVenc;
      s.ultimaMarca = this.marcarPartida(timeVenc);
      this.evento({ tipo: "fimPartida", time: timeVenc, marca: s.ultimaMarca });
      this.sistema("🏆 " + nomes + " venceram a partida!");
    }
  };
  /* ---------------- Quadro: pedras, boi, toco, retoco e raiz (jeito do Norte de Minas) ----------------
     Cada partida ganha é uma pedra. Duas pedras = apontado de dois. Se a outra dupla ganha, quebra (tira uma pedra).
     Apontado de dois e ganhou de novo: passa a marca e as pedras zeram.
       - ninguém devia nada, ou o outro já devia boi: mais um boi pra ele
       - eu devia boi: desço o que devo e passo o TOCO
       - eu devia toco (ou retoco): desço e passo o RETOCO
       - o outro já devia toco/retoco: ganha mais uma RAIZ
     A combinar para a próxima versão: se quem quebra também ganha pedra, raiz a cada partida, descer
     um boi por vez e se as raízes vão junto no retoco. Tudo isso se resolve só nesta função. */
  function quadroNovo() { return { pedras: { time: -1, n: 0 }, divida: null }; }
  P.marcarPartida = function (t) {
    this.prepararQuadro();
    var q = this.s.quadro, p = q.pedras, r = { time: t };
    if (p.n > 0 && p.time !== t) { p.n--; r.tipo = "quebra"; r.pedras = p.n; if (!p.n) p.time = -1; }
    else {
      p.time = t; p.n++;
      if (p.n < 3) { r.tipo = "pedra"; r.pedras = p.n; }
      else {
        var d = q.divida, o = 1 - t;
        q.pedras = { time: -1, n: 0 };
        if (d && d.time === t) { r.desceu = d; q.divida = d = { time: o, tipo: d.tipo === "boi" ? "toco" : "retoco", bois: 0, raizes: 0 }; r.tipo = d.tipo; }
        else if (!d) { q.divida = { time: o, tipo: "boi", bois: 1, raizes: 0 }; r.tipo = "boi"; }
        else if (d.tipo === "boi") { d.bois++; r.tipo = "boi"; }
        else { d.raizes++; r.tipo = "raiz"; }
      }
    }
    if (this.quadros) this.quadros.gravar(this.s.quadroChave, this.quadroVirado(q));
    return r;
  };
  // Identifica as duas duplas. "vira" diz se a dupla 0 é a segunda da chave (elas podem trocar de lado).
  P.chaveDuplas = function () {
    var s = this.s, self = this;
    var ks = [0, 1].map(function (t) { return [t, t + 2].map(function (l) { var id = s.assentos[l]; return self.ehRobo(id) ? "robo" : String(s.jogadores[id].token); }).sort().join("+"); });
    return { chave: ks.slice().sort().join(" x "), vira: ks[0] > ks[1] };
  };
  P.quadroVirado = function (q) {
    q = JSON.parse(JSON.stringify(q));
    if (this.s.quadroVira) { if (q.pedras.time >= 0) q.pedras.time = 1 - q.pedras.time; if (q.divida) q.divida.time = 1 - q.divida.time; }
    return q;
  };
  // Mesmas duplas: continua o quadro. Dupla mudou: busca o quadro dela, ou começa do zero.
  P.prepararQuadro = function () {
    var s = this.s, c = this.chaveDuplas();
    if (s.quadro && s.quadroChave === c.chave && s.quadroVira === c.vira) return;
    s.quadroChave = c.chave; s.quadroVira = c.vira;
    var g = this.quadros && this.quadros.ler(c.chave);
    s.quadro = g && g.pedras ? this.quadroVirado(g) : quadroNovo();
  };
  P.nomesDupla = function (t) { var s = this.s, self = this; return [s.assentos[t], s.assentos[t + 2]].map(function (id) { return self.nome(id); }).join(" e "); };

  // chamado pelo app depois de uma pausa, para todo mundo ver as cartas da última vaza
  P.proximaMao = function () {
    var s = this.s;
    if (s.fase !== "jogo" || !s.mao || !s.mao.fim) return false;
    this.novaMao();
    return true;
  };

  /* ---------------- Truco, seis, nove, doze ---------------- */
  P.proximoValor = function () {
    var m = this.s.mao, vs = this.regra().valores, base = m.pedido ? m.pedido.valor : m.valor;
    var i = vs.indexOf(base);
    return i >= 0 && i < vs.length - 1 ? vs[i + 1] : null;
  };
  P.podeTrucar = function (jid) {
    var s = this.s, m = s.mao;
    if (s.fase !== "jogo" || !m || m.fim || m.pedido || m.ferro) return false;
    if (m.especial) return false;
    var l = this.lugarDe(jid);
    if (l !== m.vez) return false;
    if (m.ultimoAumento === time(l)) return false;
    return this.proximoValor() !== null;
  };
  P.pedirTruco = function (jid) {
    var s = this.s, m = s.mao;
    if (!this.podeTrucar(jid)) return { ok: false, erro: m && m.especial ? "Na mão de " + this.regra().maoEspecial + " não tem truco." : m && m.ferro ? "Na mão de ferro não tem truco." : "Agora não dá para pedir." };
    var l = this.lugarDe(jid), v = this.proximoValor(), nome = NOMES_PEDIDO[v];
    m.pedido = { valor: v, deTime: time(l), deLugar: l, anterior: m.valor, respostas: {}, leitura: this.lerPedido(l) };
    if (this.temPoder(l)) m.intimidado = 1 - time(l);
    this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: PALAVRA[nome], texto: nome + "!", monstro: this.temPoder(l) });
    return { ok: true };
  };
  P.responder = function (jid, resp) {
    var s = this.s, m = s.mao;
    if (!m || !m.pedido || m.fim) return { ok: false, erro: "Não há pedido para responder." };
    var l = this.lugarDe(jid), pe = m.pedido;
    if (l < 0 || time(l) === pe.deTime) return { ok: false, erro: "Quem responde é a outra dupla." };
    if (resp === "aceito") {
      m.valor = pe.valor; m.ultimoAumento = pe.deTime; m.pedido = null;
      this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: "aceito", texto: "DESCE!" });
      this.sistema(this.nome(jid) + " aceitou. A mão vale " + m.valor + ".");
      return { ok: true };
    }
    if (resp === "corro") {
      this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: "corro", texto: "CORRI!" });
      this.encerrarMao(pe.deTime, pe.anterior, "correu");
      return { ok: true };
    }
    if (resp === "aumento") {
      var vs = this.regra().valores, i = vs.indexOf(pe.valor);
      if (i < 0 || i >= vs.length - 1) return { ok: false, erro: "Não dá para aumentar mais." };
      var nv = vs[i + 1], nome = NOMES_PEDIDO[nv];
      m.valor = pe.valor;           // aumentar = aceitar o pedido anterior
      m.ultimoAumento = pe.deTime;
      m.pedido = { valor: nv, deTime: time(l), deLugar: l, anterior: pe.valor, respostas: {}, aumento: true, leitura: this.lerPedido(l) };
      if (this.temPoder(l)) m.intimidado = 1 - time(l);
      this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: PALAVRA[nome], texto: nome + "!", monstro: this.temPoder(l) });
      return { ok: true };
    }
    return { ok: false };
  };

  // mão de 10/11: a dupla decide se joga ou corre
  P.decidirMaoEspecial = function (jid, jogar) {
    var s = this.s, m = s.mao, R = this.regra();
    if (!m || !m.especial || m.especial.decidido) return { ok: false };
    var l = this.lugarDe(jid);
    if (time(l) !== m.especial.time) return { ok: false, erro: "Quem decide é a dupla da mão de " + R.maoEspecial + "." };
    m.especial.decidido = true;
    if (jogar) {
      m.valor = R.valorEspecial;
      this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: "aceito", texto: "VAMO!" });
      this.sistema(this.nome(jid) + " decidiu jogar a mão de " + R.maoEspecial + ". Vale " + m.valor + ".");
    } else {
      this.evento({ tipo: "grito", lugar: l, jid: jid, palavra: "corro", texto: "CORRI!" });
      this.encerrarMao(1 - m.especial.time, R.fugaEspecial, "correu");
    }
    return { ok: true };
  };

  P.novaPartida = function () {
    var s = this.s;
    if (s.fase !== "fim") return { ok: false };
    s.placar = [0, 0]; s.fase = "jogo"; s.vencedor = null; s.mao = null; s.poderUsado = false;
    this.prepararQuadro();
    this.sistema("Nova partida!");
    this.novaMao();
    return { ok: true };
  };
  P.voltarLobby = function () {
    var s = this.s, self = this;
    s.fase = "lobby"; s.mao = null; s.placar = [0, 0];
    Object.keys(s.jogadores).forEach(function (id) { if (!s.jogadores[id].online && !self.ehRobo(id) && id !== s.hostId) { var l = self.lugarDe(id); if (l >= 0) s.assentos[l] = null; delete s.jogadores[id]; } });
    return { ok: true };
  };

  /* ---------------- Robôs ---------------- */
  P.forcaMao = function (lugar) {
    var self = this, cs = this.s.mao.maos[lugar].map(function (c) { return self.forca(c); }).sort(function (a, b) { return b - a; });
    var pts = 0;
    cs.forEach(function (f, i) { pts += (f >= 10 ? 4 + (f - 10) : f >= 8 ? 2.2 : f >= 6 ? 1 : 0.2) * (i === 0 ? 1.2 : 1); });
    var m = this.s.mao, minhas = m.vazas.filter(function (v) { return v.time === time(lugar); }).length;
    var deles = m.vazas.filter(function (v) { return v.time === 1 - time(lugar); }).length;
    return pts + minhas * 3 - deles * 3;
  };
  // Devolve a próxima ação de um robô (ou null). Quem chama aplica com this.acao().
  P.planoRobo = function () {
    var s = this.s, m = s.mao, self = this, rand = this.rand;
    if (s.fase !== "jogo" || !m || m.fim) return null;
    function robosDoTime(t) { return [t, t + 2].filter(function (l) { var id = s.assentos[l]; return self.ehRobo(id) || !s.jogadores[id].online; }); }
    function humanoOnlineNoTime(t) { return [t, t + 2].some(function (l) { var id = s.assentos[l]; return !self.ehRobo(id) && s.jogadores[id].online; }); }
    // mão de 10/11
    if (m.especial && !m.especial.decidido) {
      var t = m.especial.time;
      if (humanoOnlineNoTime(t)) return null;
      var l0 = robosDoTime(t)[0], f = this.forcaMao(l0) + this.forcaMao(l0 === t ? t + 2 : t) * 0.6;
      return { lugar: l0, a: { tipo: "maoEspecial", jogar: f > 7 || rand() < 0.25 } };
    }
    // responder pedido
    if (m.pedido) {
      var tr = 1 - m.pedido.deTime;
      if (humanoOnlineNoTime(tr)) return null;
      var lr = robosDoTime(tr)[0], fr = this.forcaMao(lr) + this.forcaMao((lr + 2) % 4) * 0.5;
      var exige = { 3: 3.5, 4: 3.5, 6: 5.5, 9: 7, 10: 7, 12: 8.5 }[m.pedido.valor] || 5;
      var dl = m.pedido.deLugar, cai = this.temPoder(dl) ? 0.4 : 0.12; // blefe monstro: aceitam mais com mão ruim
      if (this.temPoder(dl, "morena") && this.forcaMao(dl) > 6) cai = 0.55; // sorriso enganador
      if (m.provocado === tr) cai = Math.max(cai, 0.4); // deboche
      if (this.temPoder(dl, "mestre") && m.pedido.aumento) exige += 3.5; // dobra sorrindo
      if (this.temPoder(dl, "barba")) exige += 2.5; // olhar gelado
      var resp = m.intimidado !== tr && fr >= exige + 4 && this.proximoValor() !== null && rand() < 0.5 ? "aumento" : (fr >= exige || rand() < cai) ? "aceito" : "corro";
      return { lugar: lr, a: { tipo: "responder", resposta: resp } };
    }
    if (m.especial && !m.especial.decidido) return null;
    var lv = m.vez, id = s.assentos[lv];
    if (!(this.ehRobo(id) || !s.jogadores[id].online)) return null;
    // charme da Morena: o adversário se distrai e joga a mais fraca
    if (m.charme === lv && this.ehRobo(id)) return { lugar: lv, a: { tipo: "jogar", carta: this.cartaDaOrdem(lv, "deixa") } };
    // o pé mandou: o parceiro obedece
    if (m.ordem && lv === (m.inicio + 1) % 4 && this.ehRobo(id)) return { lugar: lv, a: { tipo: "jogar", carta: this.cartaDaOrdem(lv, m.ordem) } };
    // pedir truco?
    var assustado = m.intimidado === time(lv) || (m.tapa && m.tapa.time === time(lv) && m.tapa.vaza === m.vazas.length) || (this.contra(lv, "mestre") && rand() < 0.5);
    if (this.podeTrucar(id) && !assustado) {
      var fm = this.forcaMao(lv);
      if ((fm > 9 && rand() < 0.45) || (fm > 6 && rand() < 0.15) || rand() < 0.04) return { lugar: lv, a: { tipo: "truco" } };
    }
    return { lugar: lv, a: { tipo: "jogar", carta: this.escolherCarta(lv) } };
  };
  P.escolherCarta = function (lugar) {
    var m = this.s.mao, self = this;
    var cs = m.maos[lugar].slice().sort(function (a, b) { return self.forca(a) - self.forca(b); });
    if (!m.mesa.length) {
      // abre a rodada: na primeira vaza joga a do meio; depois, a mais forte se precisa ganhar
      if (cs.length === 3) return cs[1];
      return cs[cs.length - 1];
    }
    var max = -1, dono = -1;
    m.mesa.forEach(function (j) { var f = j.coberta ? -1 : self.forca(j.carta); if (f > max) { max = f; dono = j.lugar; } });
    if (dono >= 0 && time(dono) === time(lugar)) return cs[0]; // parceiro ganhando: joga a menor
    for (var i = 0; i < cs.length; i++) if (self.forca(cs[i]) > max) return cs[i]; // menor que ganha
    return cs[0];
  };

  /* ---------------- Visão de cada jogador ---------------- */
  P.visao = function (jid) {
    var s = this.s, m = s.mao, self = this, eu = this.lugarDe(jid), R = this.regra();
    var v = {
      jogo: "truco", codigo: s.codigo, fase: s.fase, meuId: jid, hostId: s.hostId, souHost: jid === s.hostId, meuLugar: eu,
      config: s.config, regra: { id: s.config.regra, nome: R.nome, alvo: R.alvo, maoEspecial: R.maoEspecial },
      placar: s.placar, partidas: s.partidas, quadro: s.quadro || null, ultimaMarca: s.ultimaMarca || null, vencedor: s.vencedor,
      chat: s.chat.slice(-60), eventos: s.eventos.slice(-20), agora: this.agora(),
      personagensUsados: this.personagensUsados(),
      jogadores: Object.keys(s.jogadores).map(function (id) { var j = s.jogadores[id]; return { id: id, nome: j.nome, robo: !!j.robo, online: j.online, personagem: j.personagem, lugar: self.lugarDe(id) }; }),
      assentos: s.assentos.map(function (id, l) {
        if (!id) return null;
        var j = s.jogadores[id];
        return { id: id, nome: j.nome, robo: !!j.robo, online: j.online, personagem: j.personagem, cartas: m ? m.maos[l].length : 0 };
      })
    };
    if (m) {
      var meuTime = eu >= 0 ? time(eu) : -1;
      v.mao = {
        num: m.num, vira: m.vira, distribuidor: s.distribuidor,
        mesa: m.mesa.map(function (j) { return { lugar: j.lugar, carta: j.coberta ? null : j.carta, coberta: j.coberta }; }),
        ultimaVaza: m.mesaAnterior && m.mesa.length === 0 ? m.mesaAnterior.map(function (j) { return { lugar: j.lugar, carta: j.coberta ? null : j.carta, coberta: j.coberta }; }) : null,
        vazas: m.vazas.map(function (x) { return { time: x.time, lugar: x.lugar }; }),
        vez: m.vez, valor: m.valor, proximoValor: m.fim ? null : this.proximoValor(),
        nomeProximo: NOMES_PEDIDO[this.proximoValor()] || "",
        pedido: m.pedido ? { valor: m.pedido.valor, nome: NOMES_PEDIDO[m.pedido.valor], deTime: m.pedido.deTime, deLugar: m.pedido.deLugar, nomeAumento: NOMES_PEDIDO[this.proximoValor()] || "" } : null,
        especial: m.especial, ferro: !!m.ferro, fim: m.fim,
        minhasCartas: eu >= 0 ? m.maos[eu].slice() : [],
        restam: this.prazo ? Math.max(0, this.prazo.ate - this.agora()) : null,
        pe: (m.inicio + 3) % 4, podeFalarDoPe: this.podeFalarDoPe(jid), falaPe: eu === (m.inicio + 3) % 4 ? m.falaPe || null : null,
        poder: eu >= 0 && s.jogadores[jid].personagem && this.temPoder(eu, s.jogadores[jid].personagem) ? s.jogadores[jid].personagem : null, podePoder: !!this.podePoder(jid), poderUsado: !!s.poderUsado,
        vistas: eu < 0 ? null : m.verParceiro === eu ? { lugar: (eu + 2) % 4, cartas: m.maos[(eu + 2) % 4].slice() } : m.espiada && m.espiada.de === eu && m.maos[m.espiada.lugar].indexOf(m.espiada.carta) >= 0 ? { lugar: m.espiada.lugar, cartas: [m.espiada.carta] } : null,
        faro: eu >= 0 && !m.fim && this.temPoder(eu, "barba") && m.maos[(eu + 1) % 4].concat(m.maos[(eu + 3) % 4]).indexOf(this.maiorManilha()) >= 0,
        leitura: m.pedido && eu >= 0 && time(eu) !== m.pedido.deTime && this.temPoder(eu) ? m.pedido.leitura || null : null,
        podeTruco: eu >= 0 && this.podeTrucar(jid),
        possoResponder: !!(m.pedido && eu >= 0 && time(eu) !== m.pedido.deTime && !m.fim),
        possoDecidirEspecial: !!(m.especial && !m.especial.decidido && eu >= 0 && time(eu) === m.especial.time),
        manilhas: s.config.regra === "paulista" && m.vira ? ORDEM[(ORDEM.indexOf(m.vira.slice(0, -1)) + 1) % 10] : null
      };
      // na mão de 10/11, a dupla vê as cartas do parceiro
      if (m.especial && meuTime === m.especial.time && !m.especial.decidido) v.mao.cartasParceiro = m.maos[(eu + 2) % 4].slice();
      if (eu >= 0) v.mao.forcas = v.mao.minhasCartas.map(function (c) { return self.forca(c); });
      if (m.fim) v.mao.reveladas = m.jogadas.map(function (j) { return { lugar: j.lugar, carta: j.carta, vaza: j.vaza }; });
    }
    return v;
  };
  P.exportar = function () { return JSON.parse(JSON.stringify(this.s)); };

  global.Truco = Truco;
  if (typeof module !== "undefined") module.exports = Truco;
})(typeof window !== "undefined" ? window : globalThis);
