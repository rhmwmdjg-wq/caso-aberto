/* =========================================================
   POKER — Motor do jogo (roda só no celular do ANFITRIÃO)
   Texas Hold'em sem limite, de 2 a 5 jogadores, com fichas de
   brincadeira. Regras tradicionais, sem poderes: os personagens
   são só o rosto de cada um.
   ========================================================= */
(function (global) {
  "use strict";
  var LUGARES = 5;
  var RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"], NAIPES = ["O", "E", "C", "P"];
  var PLURAL = ["dois", "três", "quatro", "cincos", "seis", "setes", "oitos", "noves", "dez", "valetes", "damas", "reis", "ases"];
  var SING = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "valete", "dama", "rei", "ás"];
  var NIVEIS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [500, 1000], [1000, 2000]];
  var MAOS_POR_NIVEL = 8, TEMPOS = [0, 15, 30, 45], FICHAS = [1000, 2000, 5000];
  // "jeito" é só como o ROBÔ daquele personagem costuma apostar. Para gente de verdade não muda nada.
  var PERSONAGENS = [
    { id: "mestre", nome: "Mestre Valdo", titulo: "Paciência de quem já viu de tudo", desc: "Espera a carta certa. Quando aposta, é bom pensar duas vezes.", jeito: { solto: -0.03, bravo: 0.6, blefe: 0.06 } },
    { id: "morena", nome: "Morena do Ás", titulo: "Rainha do blefe", desc: "O sorriso é o mesmo com par de ases ou com nada na mão.", jeito: { solto: 0.02, bravo: 0.6, blefe: 0.2 } },
    { id: "chapeu", nome: "Juninho do Chapéu", titulo: "Joga pra frente", desc: "Óculos escuros, ficha na mão e pouca vontade de desistir.", jeito: { solto: 0.06, bravo: 0.5, blefe: 0.12 } },
    { id: "barba", nome: "Barbudo", titulo: "Cara de pedra", desc: "Fala pouco e paga menos ainda. Ninguém lê o que ele tem.", jeito: { solto: -0.05, bravo: 0.4, blefe: 0.04 } },
    { id: "gordinho", nome: "Gordinho Vida Loka", titulo: "Pressão na mesa", desc: "“No poker eu não jogo… eu amasso!”", jeito: { solto: 0.05, bravo: 0.75, blefe: 0.14 } }
  ];

  /* ---------------- Cartas e força das mãos ---------------- */
  function rk(c) { return RANKS.indexOf(c.slice(0, -1)); }
  function np(c) { return NAIPES.indexOf(c.slice(-1)); }
  function baralho() { var b = []; RANKS.forEach(function (r) { NAIPES.forEach(function (n) { b.push(r + n); }); }); return b; }
  function sorteio() { // número de 0 a 1 do gerador seguro do aparelho, quando existe
    try { var a = new Uint32Array(1); global.crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); }
  }
  function embaralhar(a, rand) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function nota(cat, k) { var v = cat; for (var i = 0; i < 5; i++) v = v * 13 + (k[i] || 0); return v; }
  function sequencia(m) { // maior carta da sequência numa máscara de ranks, ou -1 (A-2-3-4-5 vale até o 5)
    for (var h = 12; h >= 4; h--) if (((m >> (h - 4)) & 31) === 31) return h;
    return (m & 4111) === 4111 ? 3 : -1;
  }
  // R e N: ranks (0-12) e naipes (0-3) de 5 a 7 cartas. Devolve um número: maior ganha, igual empata.
  function avaliar(R, N) {
    var q = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], porNaipe = [0, 0, 0, 0], cont = [0, 0, 0, 0], m = 0, i, r;
    for (i = 0; i < R.length; i++) { q[R[i]]++; m |= 1 << R[i]; porNaipe[N[i]] |= 1 << R[i]; cont[N[i]]++; }
    var fl = -1; for (i = 0; i < 4; i++) if (cont[i] >= 5) fl = i;
    if (fl >= 0) { var sf = sequencia(porNaipe[fl]); if (sf >= 0) return nota(8, [sf]); }
    var quadra = -1, trincas = [], pares = [], altas = [];
    for (r = 12; r >= 0; r--) { if (q[r] === 4) { if (quadra < 0) quadra = r; } else if (q[r] === 3) trincas.push(r); else if (q[r] === 2) pares.push(r); if (q[r]) altas.push(r); }
    function resto(fora, n) { return altas.filter(function (x) { return fora.indexOf(x) < 0; }).slice(0, n); }
    if (quadra >= 0) return nota(7, [quadra].concat(resto([quadra], 1)));
    if (trincas.length && (trincas.length > 1 || pares.length)) return nota(6, [trincas[0], Math.max(trincas.length > 1 ? trincas[1] : -1, pares.length ? pares[0] : -1)]);
    if (fl >= 0) { var f = []; for (r = 12; r >= 0 && f.length < 5; r--) if (porNaipe[fl] >> r & 1) f.push(r); return nota(5, f); }
    var st = sequencia(m); if (st >= 0) return nota(4, [st]);
    if (trincas.length) return nota(3, [trincas[0]].concat(resto([trincas[0]], 2)));
    if (pares.length > 1) return nota(2, [pares[0], pares[1]].concat(resto([pares[0], pares[1]], 1)));
    if (pares.length) return nota(1, [pares[0]].concat(resto([pares[0]], 3)));
    return nota(0, altas.slice(0, 5));
  }
  function avaliarCartas(cs) { return avaliar(cs.map(rk), cs.map(np)); }
  function nomeDaNota(v) {
    var k = []; for (var i = 0; i < 5; i++) { k.unshift(v % 13); v = Math.floor(v / 13); }
    switch (v) {
      case 8: return k[0] === 12 ? "Royal flush" : "Straight flush até " + SING[k[0]];
      case 7: return "Quadra de " + PLURAL[k[0]];
      case 6: return "Full house: " + PLURAL[k[0]] + " com " + PLURAL[k[1]];
      case 5: return "Flush, " + SING[k[0]] + " alto";
      case 4: return "Sequência até " + SING[k[0]];
      case 3: return "Trinca de " + PLURAL[k[0]];
      case 2: return "Dois pares: " + PLURAL[k[0]] + " e " + PLURAL[k[1]];
      case 1: return "Par de " + PLURAL[k[0]];
    }
    return "Carta alta: " + SING[k[0]];
  }
  // As melhores cinco cartas (para destacar na mesa)
  function melhorCinco(cs) {
    if (cs.length < 5) return { nota: avaliarCartas(cs), cinco: cs.slice() };
    var best = -1, sel = null, n = cs.length;
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) for (var c = b + 1; c < n; c++) for (var d = c + 1; d < n; d++) for (var e = d + 1; e < n; e++) {
      var x = [cs[a], cs[b], cs[c], cs[d], cs[e]], v = avaliarCartas(x); if (v > best) { best = v; sel = x; }
    }
    return { nota: best, cinco: sel };
  }

  function Poker(opts) {
    opts = opts || {};
    this.agora = opts.agora || function () { return Date.now(); };
    this.rand = opts.rand || sorteio;
    this.simulacoes = opts.simulacoes || 220;
    this.s = opts.estado || {
      codigo: opts.codigo || "", fase: "lobby", hostId: null, jogadores: {}, assentos: [null, null, null, null, null],
      config: { fichas: 1000, sobe: true, tempo: 30, cenario: "boteco" }, botao: -1, nMao: 0, mao: null, ranking: null, chat: [], eventos: [], seq: 1
    };
    this.prazo = null;
  }
  Poker.PERSONAGENS = PERSONAGENS; Poker.LUGARES = LUGARES; Poker.FICHAS = FICHAS; Poker.TEMPOS = TEMPOS; Poker.MAOS_POR_NIVEL = MAOS_POR_NIVEL;
  Poker.avaliarCartas = avaliarCartas; Poker.avaliar = avaliar; Poker.nomeDaNota = nomeDaNota; Poker.melhorCinco = melhorCinco; Poker.baralho = baralho;
  var P = Poker.prototype;

  P.novoId = function (p) { return p + (this.s.seq++); };
  P.jog = function (l) { return this.s.jogadores[this.s.assentos[l]] || null; };
  P.nome = function (l) { var j = this.jog(l); return j ? j.nome : "?"; };
  P.lugarDe = function (id) { return this.s.assentos.indexOf(id); };
  P.ehRobo = function (id) { var j = this.s.jogadores[id]; return !!(j && j.robo); };
  P.sistema = function (t) { this.s.chat.push({ id: this.novoId("c"), sistema: true, texto: t, ts: this.agora() }); if (this.s.chat.length > 120) this.s.chat.shift(); };
  P.evento = function (e) { e.id = this.novoId("e"); e.ts = this.agora(); this.s.eventos.push(e); if (this.s.eventos.length > 60) this.s.eventos.shift(); };
  P.vivos = function () { var r = []; for (var l = 0; l < LUGARES; l++) { var j = this.jog(l); if (j && j.fichas > 0) r.push(l); } return r; };
  P.blinds = function () { var n = this.s.config.sobe ? Math.min(NIVEIS.length - 1, Math.floor(Math.max(0, this.s.nMao - 1) / MAOS_POR_NIVEL)) : 0; return NIVEIS[n]; };

  /* ---------------- Sala ---------------- */
  P.livres = function () { var u = this.usados(); return PERSONAGENS.map(function (p) { return p.id; }).filter(function (p) { return u.indexOf(p) < 0; }); };
  P.usados = function () { var s = this.s; return Object.keys(s.jogadores).map(function (k) { return s.jogadores[k].personagem; }).filter(Boolean); };
  function nomePers(id) { return PERSONAGENS.filter(function (p) { return p.id === id; })[0].nome; }
  P.entrar = function (token, nome, ehHost) {
    var s = this.s, id;
    for (id in s.jogadores) if (token && s.jogadores[id].token === token) { s.jogadores[id].online = true; return { ok: true, id: id }; }
    nome = String(nome || "").trim().slice(0, 18) || "Jogador";
    var robo = -1, livre = s.assentos.indexOf(null);
    for (var l = 0; l < LUGARES; l++) if (s.assentos[l] && this.ehRobo(s.assentos[l]) && (s.fase === "lobby" || this.jog(l).fichas > 0)) { robo = l; break; }
    if (s.fase !== "lobby") livre = -1;
    if (livre < 0 && robo < 0) return { ok: false, erro: s.fase === "lobby" ? "A mesa já está cheia (5 jogadores)." : "A partida já começou e não tem lugar de robô para trocar." };
    var usados = Object.keys(s.jogadores).map(function (k) { return s.jogadores[k].nome.toLowerCase(); }), base = nome, n = 2;
    while (usados.indexOf(nome.toLowerCase()) >= 0) nome = base + " " + n++;
    id = this.novoId("j");
    var novo = { id: id, nome: nome, token: token, online: true, robo: false, personagem: null, fichas: 0 };
    if (livre < 0) { // senta no lugar de um robô e herda as fichas dele
      var velho = this.jog(robo); novo.personagem = velho.personagem; novo.fichas = velho.fichas; delete s.jogadores[velho.id]; livre = robo;
      if (s.fase !== "lobby") this.sistema(nome + " entrou no lugar de um robô.");
    }
    s.jogadores[id] = novo; s.assentos[livre] = id;
    if (ehHost) s.hostId = id; else this.sistema(nome + " chegou na mesa.");
    return { ok: true, id: id };
  };
  P.desconectar = function (id) {
    var j = this.s.jogadores[id]; if (!j) return;
    j.online = false;
    if (this.s.fase === "lobby" && id !== this.s.hostId) { this.s.assentos[this.lugarDe(id)] = null; delete this.s.jogadores[id]; this.sistema(j.nome + " saiu da mesa."); }
  };
  P.porRobos = function (quantos) {
    var s = this.s;
    for (var l = 0; l < LUGARES && quantos > 0; l++) {
      if (s.assentos[l]) continue;
      var lv = this.livres(), p = lv[Math.floor(this.rand() * lv.length)], id = this.novoId("r");
      s.jogadores[id] = { id: id, nome: nomePers(p), token: null, online: true, robo: true, personagem: p, fichas: 0 };
      s.assentos[l] = id; quantos--;
    }
  };

  P.acao = function (jid, a) {
    var s = this.s, j = s.jogadores[jid], self = this;
    if (!j || !a) return { ok: false, erro: "Jogador desconhecido." };
    var host = jid === s.hostId, l = this.lugarDe(jid);
    switch (a.tipo) {
      case "chat": {
        var t = String(a.texto || "").trim().slice(0, 200); if (!t) return { ok: false };
        s.chat.push({ id: this.novoId("c"), autorId: jid, autor: j.nome, texto: t, ts: this.agora() }); if (s.chat.length > 120) s.chat.shift();
        this.evento({ tipo: "fala", lugar: l, jid: jid, texto: t }); return { ok: true };
      }
      case "personagem": {
        if (!PERSONAGENS.some(function (p) { return p.id === a.id; })) return { ok: false };
        if (s.fase !== "lobby") return { ok: false, erro: "Só dá para trocar antes de começar." };
        var dono = Object.keys(s.jogadores).filter(function (k) { return k !== jid && s.jogadores[k].personagem === a.id; })[0];
        if (dono && !this.ehRobo(dono)) return { ok: false, erro: "Esse personagem já foi escolhido." };
        var antigo = j.personagem; j.personagem = a.id;
        if (dono) { var d = s.jogadores[dono]; d.personagem = null; d.personagem = antigo || self.livres()[0]; d.nome = nomePers(d.personagem); }
        return { ok: true };
      }
      case "config": {
        if (!host || s.fase !== "lobby") return { ok: false, erro: "Só o anfitrião muda, antes de começar." };
        if (FICHAS.indexOf(a.fichas) >= 0) s.config.fichas = a.fichas;
        if (TEMPOS.indexOf(a.tempo) >= 0) s.config.tempo = a.tempo;
        if (typeof a.sobe === "boolean") s.config.sobe = a.sobe;
        if (a.cenario) s.config.cenario = String(a.cenario).slice(0, 20);
        return { ok: true };
      }
      case "cenario": if (!host) return { ok: false }; s.config.cenario = String(a.cenario || "").slice(0, 20); return { ok: true };
      case "robo": if (!host || s.fase !== "lobby") return { ok: false }; this.porRobos(a.todos ? LUGARES : 1); return { ok: true };
      case "tirarRobo": {
        var id = s.assentos[Number(a.lugar)]; if (!host || s.fase !== "lobby" || !this.ehRobo(id)) return { ok: false };
        delete s.jogadores[id]; s.assentos[Number(a.lugar)] = null; return { ok: true };
      }
      case "iniciar": return host ? this.iniciar() : { ok: false, erro: "Só o anfitrião começa." };
      case "novaPartida": return host && s.fase === "fim" ? (s.fase = "lobby", this.limparAusentes(), this.iniciar()) : { ok: false };
      case "voltarLobby": if (!host) return { ok: false }; s.fase = "lobby"; s.mao = null; s.ranking = null; this.limparAusentes(); return { ok: true };
      case "jogada": return this.jogada(l, a.jogada, a.valor);
    }
    return { ok: false, erro: "Ação inválida." };
  };
  P.limparAusentes = function () { var s = this.s; for (var l = 0; l < LUGARES; l++) { var j = this.jog(l); if (j && !j.robo && !j.online && j.id !== s.hostId) { delete s.jogadores[j.id]; s.assentos[l] = null; } } };

  P.iniciar = function () {
    var s = this.s, self = this, ocup = s.assentos.filter(Boolean);
    if (s.fase !== "lobby") return { ok: false };
    if (ocup.length < 2) return { ok: false, erro: "Precisa de pelo menos 2 jogadores. Chame alguém ou ponha um robô." };
    var sem = ocup.filter(function (id) { return !s.jogadores[id].personagem; }).map(function (id) { return s.jogadores[id].nome; });
    if (sem.length) return { ok: false, erro: "Falta escolher personagem: " + sem.join(", ") + "." };
    ocup.forEach(function (id) { s.jogadores[id].fichas = s.config.fichas; s.jogadores[id].saiuEm = 0; });
    s.fase = "jogo"; s.nMao = 0; s.ranking = null;
    s.botao = self.lugarDe(ocup[Math.floor(this.rand() * ocup.length)]);
    this.sistema("Começou! Cada um com " + s.config.fichas + " fichas.");
    this.novaMao();
    return { ok: true };
  };

  /* ---------------- A mão ---------------- */
  P.depois = function (l, lista) { for (var i = 1; i <= LUGARES; i++) if (lista.indexOf((l + i) % LUGARES) >= 0) return (l + i) % LUGARES; return -1; };
  function zeros(v) { return [v, v, v, v, v]; }
  P.novaMao = function () {
    var s = this.s, vivos = this.vivos(), antes = this.blinds(), self = this;
    s.nMao++;
    var b = this.blinds();
    s.botao = this.depois(s.botao, vivos);
    var monte = embaralhar(baralho(), this.rand), cartas = [null, null, null, null, null];
    // mano a mano: o botão é o small blind
    var sb = vivos.length === 2 ? s.botao : this.depois(s.botao, vivos), bb = this.depois(sb, vivos);
    var m = s.mao = { num: s.nMao, monte: monte, cartas: cartas, mesa: [], rodada: 0, apostas: zeros(0), total: zeros(0), dentro: zeros(false), allin: zeros(false), nivel: zeros(-1), feito: [null, null, null, null, null], atual: 0, minAum: b[1], aumentos: 0, vez: -1, sb: sb, bb: bb, blinds: b, corrida: false, fim: null };
    for (var v = 0; v < 2; v++) { var l = s.botao; for (var i = 0; i < vivos.length; i++) { l = this.depois(l, vivos); (cartas[l] = cartas[l] || []).push(monte.pop()); } }
    vivos.forEach(function (x) { m.dentro[x] = true; });
    this.evento({ tipo: "distribuir", botao: s.botao, n: vivos.length });
    if (antes[1] !== b[1]) { this.sistema("Os blinds subiram para " + b[0] + "/" + b[1] + "."); this.evento({ tipo: "blinds", sb: b[0], bb: b[1] }); }
    this.pagar(sb, b[0]); this.pagar(bb, b[1]);
    m.feito[sb] = "SB " + m.apostas[sb]; m.feito[bb] = "BB " + m.apostas[bb];
    m.atual = b[1];
    this.passarVez(bb);
    void self;
  };
  P.pagar = function (l, v) {
    var m = this.s.mao, j = this.jog(l); v = Math.min(v, j.fichas);
    j.fichas -= v; m.apostas[l] += v; m.total[l] += v; if (!j.fichas) m.allin[l] = true;
    return v;
  };
  P.podemAgir = function (menos) { var m = this.s.mao, r = []; for (var l = 0; l < LUGARES; l++) if (l !== menos && m.dentro[l] && !m.allin[l]) r.push(l); return r; };
  // Até quanto este lugar precisa cobrir. Se os outros já estão todos all-in, basta igualar o maior deles.
  P.alvo = function (l) {
    var m = this.s.mao; if (this.podemAgir(l).length) return m.atual;
    var mx = 0; for (var i = 0; i < LUGARES; i++) if (i !== l && m.dentro[i]) mx = Math.max(mx, m.apostas[i]);
    return Math.min(m.atual, mx);
  };
  P.precisaAgir = function (l) {
    var m = this.s.mao; if (!m.dentro[l] || m.allin[l]) return false;
    if (m.apostas[l] < this.alvo(l)) return true;
    return m.nivel[l] < 0 && this.podemAgir(l).length > 0;
  };
  P.passarVez = function (l) {
    var m = this.s.mao;
    for (var i = 1; i <= LUGARES; i++) { var x = (l + i) % LUGARES; if (this.precisaAgir(x)) { m.vez = x; return; } }
    this.fecharRodada();
  };
  P.opcoes = function (l) {
    var s = this.s, m = s.mao; if (s.fase !== "jogo" || !m || m.fim || m.vez !== l || l < 0) return null;
    var j = this.jog(l), falta = Math.min(this.alvo(l) - m.apostas[l], j.fichas), max = m.apostas[l] + j.fichas;
    // só reabre o aumento para quem já falou se veio um aumento completo depois dele
    var pode = this.podemAgir(l).length > 0 && max > m.atual && (m.nivel[l] < 0 || m.atual - m.nivel[l] >= m.minAum);
    return { pagar: Math.max(0, falta), aumentar: pode, min: Math.min(m.atual + m.minAum, max), max: max, pote: this.pote() };
  };
  P.pote = function () { return this.s.mao.total.reduce(function (a, b) { return a + b; }, 0); };
  P.jogada = function (l, tipo, valor) {
    var s = this.s, m = s.mao, op = this.opcoes(l), j = this.jog(l);
    if (!op) return { ok: false, erro: "Não é a sua vez." };
    if (tipo === "desistir") {
      m.dentro[l] = false; m.feito[l] = "Desistiu";
      this.evento({ tipo: "jogada", lugar: l, jogada: "desistir" });
      var rest = m.dentro.filter(Boolean).length;
      if (rest === 1) { this.ganharSemMostrar(m.dentro.indexOf(true)); return { ok: true }; }
    } else if (tipo === "mesa") {
      if (op.pagar > 0) return { ok: false, erro: "Tem aposta na mesa: pague " + op.pagar + ", aumente ou desista." };
      m.nivel[l] = m.atual; m.feito[l] = "Mesa"; this.evento({ tipo: "jogada", lugar: l, jogada: "mesa" });
    } else if (tipo === "pagar") {
      if (!op.pagar) return { ok: false, erro: "Não tem nada para pagar." };
      var v = this.pagar(l, op.pagar); m.nivel[l] = m.atual; m.feito[l] = m.allin[l] ? "All-in " + m.apostas[l] : "Pagou " + v;
      this.evento({ tipo: "jogada", lugar: l, jogada: "pagar", valor: v, allin: m.allin[l] });
    } else if (tipo === "aumentar") {
      valor = Math.round(Number(valor));
      if (!op.aumentar) return { ok: false, erro: "Agora só dá para pagar ou desistir." };
      if (!(valor <= op.max)) return { ok: false, erro: "Você não tem tudo isso de ficha." };
      if (valor < op.min) return { ok: false, erro: "O mínimo é " + op.min + "." };
      var abriu = m.atual === 0, soma = valor - m.atual;
      this.pagar(l, valor - m.apostas[l]);
      if (soma >= m.minAum) m.minAum = soma; // all-in menor que o mínimo não muda o tamanho do aumento
      m.atual = valor; m.nivel[l] = valor; m.aumentos++;
      m.feito[l] = m.allin[l] ? "All-in " + valor : (abriu ? "Apostou " : "Aumentou ") + valor;
      this.evento({ tipo: "jogada", lugar: l, jogada: abriu ? "apostar" : "aumentar", valor: valor, allin: m.allin[l] });
    } else return { ok: false };
    void j; void s;
    this.passarVez(l);
    return { ok: true };
  };
  P.fecharRodada = function () {
    var m = this.s.mao;
    m.vez = -1;
    if (m.apostas.some(function (x) { return x > 0; })) this.evento({ tipo: "recolher" });
    if (m.rodada === 3) { this.mostrar(); return; }
    // ninguém mais pode apostar: abrem as cartas e a mesa corre sozinha, uma rua por vez
    if (this.podemAgir().length < 2) { if (!m.corrida) { m.corrida = true; this.evento({ tipo: "corrida" }); } return; }
    this.abrirRua();
    this.passarVez(this.s.botao);
  };
  P.abrirRua = function () {
    var m = this.s.mao, b = m.blinds[1];
    m.apostas = zeros(0); m.nivel = zeros(-1); m.atual = 0; m.minAum = b; m.aumentos = 0; m.rodada++;
    for (var l = 0; l < LUGARES; l++) m.feito[l] = m.dentro[l] ? (m.allin[l] ? "All-in" : null) : m.feito[l] ? "Desistiu" : null;
    m.monte.pop(); // queima uma
    for (var i = m.rodada === 1 ? 3 : 1; i > 0; i--) m.mesa.push(m.monte.pop());
    this.evento({ tipo: "rua", rodada: m.rodada });
  };
  // Chamado pelo app, com pausa, quando a mesa corre com gente all-in
  P.seguir = function () { var m = this.s.mao; if (this.s.fase !== "jogo" || !m || !m.corrida || m.fim) return false; if (m.rodada < 3) this.abrirRua(); else this.mostrar(); return true; };

  P.devolverSobra = function () { // parte da maior aposta que ninguém cobriu volta para o dono
    var m = this.s.mao, ord = m.total.slice().sort(function (a, b) { return b - a; }), sobra = ord[0] - ord[1];
    if (sobra <= 0) return;
    var l = m.total.indexOf(ord[0]); m.total[l] -= sobra; m.apostas[l] = Math.max(0, m.apostas[l] - sobra); this.jog(l).fichas += sobra; m.sobra = { lugar: l, valor: sobra };
  };
  P.ganharSemMostrar = function (l) {
    var m = this.s.mao; this.devolverSobra();
    var v = this.pote(), g = zeros(0); g[l] = v; this.jog(l).fichas += v;
    m.vez = -1; m.fim = { tipo: "desistencia", ganhos: g, potes: [{ valor: v, ganhadores: [l] }], maos: null };
    this.sistema(this.nome(l) + " levou " + v + ": todo mundo desistiu.");
    this.evento({ tipo: "fimMao", ganhos: g, desistencia: true });
    this.conferirFim();
  };
  P.montarPotes = function () {
    var m = this.s.mao, niveis = [], potes = [], ant = 0;
    m.total.forEach(function (t, l) { if (m.dentro[l] && niveis.indexOf(t) < 0) niveis.push(t); });
    niveis.sort(function (a, b) { return a - b; });
    niveis.forEach(function (n) {
      var v = 0, quem = [];
      m.total.forEach(function (t, l) { v += Math.max(0, Math.min(t, n) - ant); if (m.dentro[l] && t >= n) quem.push(l); });
      ant = n;
      var u = potes[potes.length - 1];
      if (u && u.quem.join() === quem.join()) u.valor += v; else if (v) potes.push({ valor: v, quem: quem });
    });
    var falta = this.pote() - potes.reduce(function (a, p) { return a + p.valor; }, 0);
    if (falta > 0) potes[potes.length - 1].valor += falta;
    return potes;
  };
  P.mostrar = function () {
    var s = this.s, m = s.mao, self = this, maos = {}, g = zeros(0);
    this.devolverSobra();
    for (var l = 0; l < LUGARES; l++) if (m.dentro[l]) { var x = melhorCinco(m.cartas[l].concat(m.mesa)); maos[l] = { nota: x.nota, cinco: x.cinco, nome: nomeDaNota(x.nota) }; }
    var potes = this.montarPotes();
    potes.forEach(function (p) {
      var best = Math.max.apply(null, p.quem.map(function (q) { return maos[q].nota; }));
      p.ganhadores = p.quem.filter(function (q) { return maos[q].nota === best; });
      var cada = Math.floor(p.valor / p.ganhadores.length), resto = p.valor - cada * p.ganhadores.length, q = s.botao;
      p.ganhadores.forEach(function (w) { g[w] += cada; });
      while (resto-- > 0) { q = self.depois(q, p.ganhadores); g[q]++; } // ficha que sobra vai para o primeiro à esquerda do botão
    });
    g.forEach(function (v, q) { if (v) self.jog(q).fichas += v; });
    m.vez = -1; m.fim = { tipo: "mostrar", ganhos: g, potes: potes, maos: maos };
    potes.forEach(function (p, i) { self.sistema((potes.length > 1 ? (i ? "Pote paralelo: " : "Pote principal: ") : "") + p.ganhadores.map(function (w) { return self.nome(w); }).join(" e ") + (p.ganhadores.length > 1 ? " dividiram " : " levou ") + p.valor + " com " + maos[p.ganhadores[0]].nome.toLowerCase() + "."); });
    this.evento({ tipo: "fimMao", ganhos: g, desistencia: false });
    this.conferirFim();
  };
  P.conferirFim = function () {
    var s = this.s, self = this, vivos = this.vivos();
    for (var l = 0; l < LUGARES; l++) { var j = this.jog(l); if (j && j.fichas <= 0 && !j.saiuEm) { j.saiuEm = s.nMao; this.sistema(j.nome + " ficou sem fichas."); this.evento({ tipo: "quebrou", lugar: l }); } }
    var gente = vivos.filter(function (x) { return !self.jog(x).robo; }).length;
    if (vivos.length > 1 && gente > 0) return;
    s.mao.acabou = true; // a tela mostra a última mão antes de fechar a partida
  };
  P.proximaMao = function () {
    var s = this.s, self = this; if (s.fase !== "jogo" || !s.mao || !s.mao.fim) return false;
    if (!s.mao.acabou) { this.novaMao(); return true; }
    s.fase = "fim";
    var ordem = s.assentos.map(function (id, l) { return l; }).filter(function (l) { return s.assentos[l]; });
    // quem quebrou na mesma mão fica na ordem das fichas que tinha posto
    ordem.sort(function (a, b) { var x = self.jog(a), y = self.jog(b); return (y.fichas - x.fichas) || (y.saiuEm - x.saiuEm) || (s.mao.total[b] - s.mao.total[a]); });
    s.ranking = ordem.map(function (l) { return { lugar: l, nome: self.nome(l), fichas: self.jog(l).fichas, personagem: self.jog(l).personagem, id: s.assentos[l] }; });
    this.sistema("🏆 " + s.ranking[0].nome + " terminou na frente!");
    this.evento({ tipo: "fimPartida", lugar: ordem[0] });
    return true;
  };

  /* ---------------- Limite de tempo ---------------- */
  P.atualizarPrazo = function () {
    var s = this.s, m = s.mao, l = m ? m.vez : -1, j = l >= 0 ? this.jog(l) : null;
    if (!s.config.tempo || s.fase !== "jogo" || !j || j.robo || !j.online) { this.prazo = null; return; }
    var ch = [m.num, m.rodada, l, m.atual, m.aumentos].join("-");
    if (this.prazo && this.prazo.chave === ch) return;
    this.prazo = { chave: ch, ate: this.agora() + s.config.tempo * 1000 + (m.rodada === 0 && m.nivel[l] < 0 ? 1800 : 0) };
  };
  P.conferirTempo = function () {
    this.atualizarPrazo(); if (!this.prazo || this.agora() < this.prazo.ate) return false;
    var l = this.s.mao.vez, op = this.opcoes(l); this.prazo = null;
    this.evento({ tipo: "tempo", lugar: l, jid: this.s.assentos[l] });
    this.jogada(l, op.pagar ? "desistir" : "mesa");
    return true;
  };

  /* ---------------- Robôs: só enxergam as próprias cartas e a mesa ---------------- */
  P.chance = function (minhas, mesa, rivais) {
    var self = this, vistas = minhas.concat(mesa), resto = baralho().filter(function (c) { return vistas.indexOf(c) < 0; });
    var RR = resto.map(rk), RN = resto.map(np), n = resto.length, falta = 5 - mesa.length, pega = falta + rivais * 2, pts = 0;
    var mR = mesa.map(rk), mN = mesa.map(np), eR = minhas.map(rk), eN = minhas.map(np);
    for (var k = 0; k < this.simulacoes; k++) {
      for (var i = 0; i < pega; i++) { var j = i + Math.floor(Math.random() * (n - i)), a = RR[i], b = RN[i]; RR[i] = RR[j]; RN[i] = RN[j]; RR[j] = a; RN[j] = b; }
      var bR = mR.concat(RR.slice(0, falta)), bN = mN.concat(RN.slice(0, falta)), meu = avaliar(eR.concat(bR), eN.concat(bN)), emp = 1, perdeu = false;
      for (var o = 0; o < rivais && !perdeu; o++) { var p = falta + o * 2, d = avaliar(bR.concat(RR[p], RR[p + 1]), bN.concat(RN[p], RN[p + 1])); if (d > meu) perdeu = true; else if (d === meu) emp++; }
      if (!perdeu) pts += 1 / emp;
    }
    void self;
    return pts / this.simulacoes;
  };
  P.planoRobo = function () {
    var s = this.s, m = s.mao; if (s.fase !== "jogo" || !m || m.fim || m.vez < 0) return null;
    var l = m.vez, j = this.jog(l), op = this.opcoes(l), r = this.rand;
    if (!j.robo) return j.online ? null : { lugar: l, jogada: op.pagar ? "desistir" : "mesa", ausente: true };
    var jeito = PERSONAGENS.filter(function (p) { return p.id === j.personagem; })[0].jeito;
    var rivais = m.dentro.filter(Boolean).length - 1, ch = this.chance(m.cartas[l], m.mesa, rivais), media = 1 / (rivais + 1), bb = m.blinds[1];
    function plano(jg, v) { return { lugar: l, jogada: jg, valor: v }; }
    function apostar(fr) { // fração do pote, arredondada, dentro do permitido
      var alvo = m.atual + (op.pote + op.pagar) * fr; alvo = Math.round(alvo / (bb / 2)) * (bb / 2);
      alvo = Math.max(op.min, Math.min(op.max, alvo)); if (alvo > op.max * 0.65) alvo = op.max;
      return plano("aumentar", alvo);
    }
    var forte = ch - media, solta = 0.45 + r() * 0.5;
    if (!op.pagar) {
      if (op.aumentar && forte > 0.17 - jeito.solto && r() < 0.35 + jeito.bravo * 0.6) return apostar(solta);
      if (op.aumentar && r() < jeito.blefe * (rivais === 1 ? 1 : 0.45)) return apostar(0.4 + r() * 0.35);
      return plano("mesa");
    }
    // aposta grande costuma ser mão boa: desconfia mais quanto maior ela é
    var peso = op.pagar / Math.max(bb, op.pote), custo = op.pagar / (op.pote + op.pagar), vale = ch - Math.min(0.16, peso * 0.14) - (m.aumentos > 1 ? 0.04 : 0) + jeito.solto;
    var comprometido = op.pagar / Math.max(1, j.fichas);
    if (op.aumentar && forte > 0.24 && m.aumentos < 4 && r() < 0.25 + jeito.bravo * 0.6 && (comprometido < 0.5 || ch > 0.62)) return apostar(solta + 0.2);
    if (op.aumentar && m.aumentos < 2 && comprometido < 0.12 && r() < jeito.blefe * 0.35) return apostar(0.7);
    if (vale > custo + (comprometido > 0.4 ? 0.07 : 0)) return plano("pagar");
    if (m.rodada === 0 && op.pagar <= bb && r() < 0.35 + jeito.solto * 4) return plano("pagar"); // paga barato para ver o flop
    return plano("desistir");
  };

  /* ---------------- O que cada jogador enxerga ---------------- */
  P.visao = function (jid) {
    var s = this.s, m = s.mao, self = this, eu = this.lugarDe(jid), b = this.blinds();
    var v = {
      jogo: "poker", codigo: s.codigo, fase: s.fase, meuId: jid, hostId: s.hostId, souHost: jid === s.hostId, meuLugar: eu, config: s.config, ranking: s.ranking,
      chat: s.chat.slice(-60), eventos: s.eventos.slice(-30), blinds: b, faltamMaos: s.config.sobe ? MAOS_POR_NIVEL - (Math.max(1, s.nMao) - 1) % MAOS_POR_NIVEL : 0,
      jogadores: Object.keys(s.jogadores).map(function (id) { var j = s.jogadores[id]; return { id: id, nome: j.nome, robo: !!j.robo, online: j.online, personagem: j.personagem, lugar: self.lugarDe(id) }; }),
      assentos: s.assentos.map(function (id) { if (!id) return null; var j = s.jogadores[id]; return { id: id, nome: j.nome, robo: !!j.robo, online: j.online, personagem: j.personagem, fichas: j.fichas }; })
    };
    if (m && s.fase !== "lobby") {
      var abertas = m.corrida || (m.fim && m.fim.tipo === "mostrar");
      v.mao = {
        num: m.num, mesa: m.mesa.slice(), rodada: m.rodada, apostas: m.apostas.slice(), pote: this.potePago(), dentro: m.dentro.slice(), allin: m.allin.slice(), feito: m.feito.slice(), vez: m.vez, botao: s.botao, corrida: m.corrida,
        tem: m.cartas.map(function (c, l) { return !!c && m.dentro[l]; }),
        cartas: m.cartas.map(function (c, l) { return c && (l === eu || (abertas && m.dentro[l])) ? c.slice() : null; }),
        fim: m.fim ? { tipo: m.fim.tipo, ganhos: m.fim.ganhos, potes: m.fim.potes, maos: m.fim.maos } : null,
        restam: this.prazo ? Math.max(0, this.prazo.ate - this.agora()) : null, opcoes: this.opcoes(eu)
      };
      if (eu >= 0 && m.cartas[eu]) { var x = melhorCinco(m.cartas[eu].concat(m.mesa)); v.mao.meuJogo = nomeDaNota(x.nota); }
    }
    return v;
  };
  P.potePago = function () { return this.pote(); };
  P.exportar = function () { return JSON.parse(JSON.stringify(this.s)); };

  global.Poker = Poker;
  if (typeof module !== "undefined") module.exports = Poker;
})(typeof window !== "undefined" ? window : globalThis);
