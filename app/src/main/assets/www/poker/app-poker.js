/* =========================================================
   POKER DOS MALANDROS — Interface, sala online e robôs
   (sala e conexão no mesmo modelo do Truco: js/rede.js)
   ========================================================= */
(function () {
  "use strict";
  var $app = document.getElementById("app"), $modal = document.getElementById("modal"), $toasts = document.getElementById("toasts");
  var A = window.ArteTruco, S = window.SomTruco, I = window.ic;
  A.definirMarca("POKER");

  /* ---------------- Utilidades ---------------- */
  var PERFIL = (/[?&]perfil=(\w+)/.exec(location.search) || [])[1] || "";
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(PERFIL + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(PERFIL + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(PERFIL + k); } catch (e) {} }
  };
  function sufixo() { var p = []; if (PERFIL) p.push("perfil=" + PERFIL); if (Rede.local) p.push("local=1"); return p.join("&"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function gerarCodigo() { var l = "ABCDEFGHJKLMNPQRSTUVWXYZ", c = ""; for (var i = 0; i < 4; i++) c += l[Math.floor(Math.random() * l.length)]; return c; }
  function vibrar(ms) { try { if (window.Android && Android.vibrar) Android.vibrar(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function toast(txt, erro) {
    var d = document.createElement("div"); d.className = "toast" + (erro ? " erro" : ""); d.textContent = txt; $toasts.appendChild(d);
    setTimeout(function () { d.style.opacity = "0"; }, 2600); setTimeout(function () { d.remove(); }, 3000);
  }
  function abrirModal(html, cls) { $modal.innerHTML = '<div class="folha ' + (cls || "") + '"><div class="alca"></div>' + html + "</div>"; $modal.hidden = false; }
  function fecharModal() { $modal.hidden = true; $modal.innerHTML = ""; ui.modal = null; }
  $modal.addEventListener("click", function (e) { if (e.target === $modal) fecharModal(); });
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, "."); }
  var PERS = {}; Poker.PERSONAGENS.forEach(function (p) { PERS[p.id] = p; });
  function primeiro(n) { return String(n || "").split(" ")[0]; }
  function curto(a) { var p = String(a.nome || "").split(" "); return a.robo ? (a.personagem === "morena" || a.personagem === "gordinho" || a.personagem === "chapeu" ? p[0] : a.personagem === "mestre" ? p[1] : p[0]) : p[0]; }

  /* ---------------- Estado ---------------- */
  var token = LS.get("ca_token", null); if (!token) { token = "t" + Math.random().toString(36).slice(2) + Date.now().toString(36); LS.set("ca_token", token); }
  var meuNome = LS.get("ca_nome", ""), V = null, modo = null, conectado = true, H = null, C = null;
  var ui = { carregando: "", ultimoEvento: -1, chatVisto: "", falas: {}, modal: null, tela: null, novaMesa: 0, novas: 0, distribuiu: 0, subir: null };
  A.definirTema(LS.get("tr_tema", "classico"));
  function vivaLigada() { var parado = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; return LS.get("tr_viva", !parado); }
  FotoViva.ligar(vivaLigada());

  /* ================= ANFITRIÃO ================= */
  function iniciarHost(codigo, salvo, solo, tentativa) {
    tentativa = tentativa || 0; modo = "host";
    ui.carregando = solo ? "" : salvo ? "Reabrindo a mesa " + codigo + "…" : "Arrumando a mesa…"; render();
    var motor = new Poker({ codigo: codigo, estado: salvo || null }); motor.s.codigo = codigo;
    var meu = motor.entrar(token, meuNome || "Anfitrião", true); motor.s.hostId = meu.id;
    if (salvo) Object.keys(motor.s.jogadores).forEach(function (id) { var j = motor.s.jogadores[id]; if (id !== meu.id && !j.robo) j.online = false; });
    H = { motor: motor, meuId: meu.id, conns: {}, visto: {}, codigo: codigo, salvarEm: 0, solo: !!solo };
    LS.set("jogo_atual", "poker");
    if (solo) { H.rede = { enviar: function () {}, derrubar: function () {}, fechar: function () {} }; conectado = true; difundir(); return; }
    H.rede = Rede.criarHost("PK" + codigo, {
      pronto: function () { conectado = true; LS.set("pk_host", { codigo: codigo, ts: Date.now() }); LS.del("pk_cliente"); difundir(); },
      conexao: function (cid) { H.visto[cid] = Date.now(); },
      mensagem: function (cid, m) { H.visto[cid] = Date.now(); hostMensagem(cid, m); },
      sinal: function (ok) { if (!H) return; if (conectado !== ok) { conectado = ok; if (ok && V) toast("Mesa no ar de novo!"); render(); } },
      fechou: hostFechou,
      erro: function (tipo) {
        if (tipo === "ocupado") {
          H.rede.fechar();
          if (salvo && tentativa < 12) setTimeout(function () { iniciarHost(codigo, salvo, false, tentativa + 1); }, 3000);
          else if (!salvo) iniciarHost(gerarCodigo(), null, false, 0);
          else sairParaInicio("Não deu para recuperar a mesa. Crie uma nova.");
        } else if (tipo === "rede") { if (!V) sairParaInicio("Sem conexão com a internet. Verifique e tente de novo."); else { conectado = false; render(); } }
        else if (tipo === "incompativel") sairParaInicio("Este celular não suporta o jogo online.");
      }
    });
  }
  function hostMensagem(cid, m) {
    if (!m || !m.t || !H || m.t === "pong") return;
    if (m.t === "entrar") {
      var r = H.motor.entrar(m.token, m.nome, false);
      if (!r.ok) { H.rede.enviar(cid, { t: "recusado", erro: r.erro }); setTimeout(function () { if (H) H.rede.derrubar(cid); }, 400); return; }
      for (var c in H.conns) if (H.conns[c] === r.id && c !== cid) { delete H.conns[c]; H.rede.derrubar(c); }
      H.conns[cid] = r.id; H.motor.s.jogadores[r.id].online = true; difundir(); return;
    }
    var jid = H.conns[cid]; if (!jid || m.t !== "acao") return;
    var res = processar(jid, m.a); if (m.rid) H.rede.enviar(cid, { t: "res", rid: m.rid, r: res });
  }
  function hostFechou(cid) {
    if (!H) return; var jid = H.conns[cid]; delete H.conns[cid]; delete H.visto[cid]; if (!jid) return;
    for (var c in H.conns) if (H.conns[c] === jid) return;
    H.motor.desconectar(jid); difundir();
  }
  function processar(jid, a) { var r = H.motor.acao(jid, a); if (r && r.ok) { if (H.tRobo) { clearTimeout(H.tRobo); H.tRobo = null; } difundir(); } return r; }
  function difundir() {
    if (!H) return;
    H.motor.atualizarPrazo();
    for (var cid in H.conns) H.rede.enviar(cid, { t: "estado", v: H.motor.visao(H.conns[cid]) });
    receber(H.motor.visao(H.meuId));
    if (!H) return;
    if (!H.solo || H.motor.s.fase !== "lobby") { var ag = Date.now(); if (ag - H.salvarEm > 800) { H.salvarEm = ag; LS.set(H.solo ? "pk_solo" : "pk_host", { codigo: H.codigo, ts: ag, estado: H.motor.exportar() }); } }
    agendar();
  }
  // Robôs pensam no ritmo de gente; quem caiu da internet passa ou desiste
  function agendar() {
    if (!H || H.tRobo) return;
    var m = H.motor, s = m.s, ma = s.mao; if (s.fase !== "jogo" || !ma) return;
    function em(ms, f) { H.tRobo = setTimeout(function () { if (!H) return; H.tRobo = null; f(); difundir(); }, ms); }
    if (ma.fim) { em(ma.fim.tipo === "mostrar" ? 6500 : 3000, function () { m.proximaMao(); }); return; }
    if (ma.corrida) { em(ma.rodada === 3 ? 1800 : 1900, function () { m.seguir(); }); return; }
    var j = m.jog(ma.vez); if (!j || (!j.robo && j.online)) return;
    var comeco = ma.rodada === 0 && ma.feito.filter(Boolean).length <= 2 ? 1700 : 0;
    em(j.robo ? 900 + Math.random() * 1500 + comeco : 5000, function () { var p = m.planoRobo(); if (p) { var r = m.jogada(p.lugar, p.jogada, p.valor); if (!r.ok) m.jogada(p.lugar, m.opcoes(p.lugar).pagar ? "desistir" : "mesa"); } });
  }

  /* ================= CONVIDADO ================= */
  function conectarCliente(codigo, recon, retomando) {
    modo = "cliente";
    if (!C || C.codigo !== codigo) C = { codigo: codigo, rede: null, tentativas: 0, ultimo: Date.now(), pend: {}, rid: 1, entrou: false, retomando: !!retomando };
    if (!recon) { ui.carregando = "Procurando a mesa " + codigo + "…"; render(); }
    if (C.rede) C.rede.fechar();
    var esta = C; LS.set("jogo_atual", "poker");
    C.rede = Rede.conectar("PK" + codigo, {
      aberto: function () { if (C !== esta) return; C.ultimo = Date.now(); C.rede.enviar({ t: "entrar", token: token, nome: meuNome }); },
      mensagem: function (m) {
        if (C !== esta) return; C.ultimo = Date.now();
        if (m.t === "ping") { C.rede.enviar({ t: "pong" }); return; }
        if (m.t === "estado") { C.entrou = true; C.tentativas = 0; C.perdeuEm = 0; C.retomando = false; if (!conectado) toast("Conectado de novo!"); conectado = true; LS.set("pk_cliente", { codigo: codigo, ts: Date.now() }); LS.del("pk_host"); receber(m.v); }
        else if (m.t === "res") { var cb = C.pend[m.rid]; delete C.pend[m.rid]; if (cb) cb(m.r); }
        else if (m.t === "recusado") { LS.del("pk_cliente"); sairParaInicio(m.erro || "Não foi possível entrar."); }
        else if (m.t === "fim") { LS.del("pk_cliente"); sairParaInicio("O anfitrião fechou a mesa."); }
      },
      fechou: function () { if (C === esta) perdeu(); },
      erro: function (tipo) {
        if (C !== esta) return;
        if (!C.entrou && !C.retomando) sairParaInicio(tipo === "sala" ? "Mesa " + codigo + " não encontrada. Confira o código (o anfitrião precisa estar com o jogo aberto)." : "Não deu para conectar à mesa " + codigo + ". Confira a internet.");
        else perdeu();
      }
    });
  }
  function perdeu() {
    if (!C) return; conectado = false; render(); C.tentativas++; if (!C.perdeuEm) C.perdeuEm = Date.now();
    if (Date.now() - C.perdeuEm > 30 * 60e3) { sairParaInicio("Não deu para voltar à mesa."); return; }
    clearTimeout(C.tRecon); var cod = C.codigo;
    C.tRecon = setTimeout(function () { if (C && C.codigo === cod) conectarCliente(cod, true); }, Math.min(10000, 2000 + C.tentativas * 1000));
  }
  function agir(a, cb) {
    if (modo === "host" && H) { var r = processar(H.meuId, a); if (r && !r.ok && r.erro) toast(r.erro, true); if (cb) cb(r); }
    else if (C && C.rede) {
      if (!conectado) { toast("Sem conexão. Tentando reconectar…", true); return; }
      var rid = C.rid++; C.pend[rid] = function (r) { if (r && !r.ok && r.erro) toast(r.erro, true); if (cb) cb(r); };
      C.rede.enviar({ t: "acao", a: a, rid: rid });
    }
  }
  function sairParaInicio(msg) {
    if (H) { try { Object.keys(H.conns).forEach(function (c) { H.rede.enviar(c, { t: "fim" }); }); H.rede.fechar(); } catch (e) {} clearTimeout(H.tRobo); }
    if (C) { clearTimeout(C.tRecon); try { C.rede.fechar(); } catch (e) {} }
    H = null; C = null; V = null; modo = null; conectado = true; ui.carregando = ""; ui.shell = null; ui.tela = null; ui.subir = null; ui.ultimoEvento = -1; fecharModal(); render();
    if (msg) setTimeout(function () { toast(msg, true); }, 50);
  }
  function sairDaMesa() { if (modo === "host") LS.del(H && H.solo ? "pk_solo" : "pk_host"); else LS.del("pk_cliente"); LS.del("jogo_atual"); sairParaInicio(); }

  /* ================= Recebendo o estado ================= */
  function nEv(id) { return parseInt(String(id).replace(/\D/g, ""), 10) || 0; }
  function receber(v) {
    var antes = V; V = v; ui.carregando = "";
    var eu = v.assentos[v.meuLugar]; if (eu && eu.personagem) LS.set("tr_ultimo_personagem", eu.personagem);
    if (v.mao && antes && antes.mao && antes.mao.num === v.mao.num && v.mao.mesa.length > antes.mao.mesa.length) { ui.novas = v.mao.mesa.length - antes.mao.mesa.length; ui.novaMesa = Date.now(); setTimeout(render, 1100); }
    function abertas(x) { return !!(x && x.mao && (x.mao.corrida || (x.mao.fim && x.mao.fim.maos))); }
    if (abertas(v) && !(abertas(antes) && antes.mao.num === v.mao.num)) { ui.abriu = Date.now(); setTimeout(render, 550); }
    ui.prazoAte = v.mao && v.mao.restam != null ? Date.now() + v.mao.restam : 0;
    if (v.mao && (!antes || !antes.mao || antes.mao.vez !== v.mao.vez || antes.mao.num !== v.mao.num || antes.mao.rodada !== v.mao.rodada)) ui.vezDesde = Date.now();
    var evs = v.eventos || [];
    if (ui.ultimoEvento < 0) ui.ultimoEvento = evs.length ? nEv(evs[evs.length - 1].id) : 0;
    else evs.forEach(function (e) { var n = nEv(e.id); if (n > ui.ultimoEvento) { ui.ultimoEvento = n; tratar(e, v); } });
    if (antes && antes.fase !== v.fase) { fecharModal(); if (v.fase === "jogo") S.iniciarMusica(); if (v.fase === "lobby") ui.tela = null; }
    var op = v.mao && v.mao.opcoes, tinha = antes && antes.mao && antes.mao.opcoes && antes.mao.num === v.mao.num && antes.mao.rodada === v.mao.rodada && antes.mao.pote === v.mao.pote;
    if (op && !tinha) { S.fx("vez"); vibrar(40); ui.subir = null; }
    if (!op) ui.subir = null;
    render();
  }
  function tratar(e, v) {
    var a = e.lugar != null ? v.assentos[e.lugar] : null, agora = Date.now();
    switch (e.tipo) {
      case "distribuir": S.fx("distribuir", e.n * 2); ui.distribuiu = agora; ui.pago = null; setTimeout(render, 1900); break;
      case "blinds": toast("⬆️ Blinds subiram: " + num(e.sb) + "/" + num(e.bb)); break;
      case "jogada":
        if (e.jogada === "desistir") S.fx("carta"); else if (e.jogada === "mesa") S.fx("toque"); else S.fx(e.allin ? "fichas" : "ficha");
        if (e.allin && a) { ui.grito = { lugar: e.lugar, t: agora }; S.fx("murro"); vibrar(180); setTimeout(render, 2300); }
        break;
      case "recolher": S.fx("fichas"); break;
      case "rua": S.fx("jogar"); break;
      case "corrida": S.fx("estalo"); break;
      case "tempo": toast(e.jid === v.meuId ? "⏰ Acabou o seu tempo!" : "⏰ Acabou o tempo de " + (a ? a.nome : "?")); break;
      case "fala":
        ui.falas[e.lugar] = { texto: e.texto, t: agora }; setTimeout(render, 3900);
        if (e.jid !== v.meuId) S.fx("chat");
        break;
      case "fimMao":
        ui.pago = agora; setTimeout(function () { S.fx("fichas"); }, 700); setTimeout(render, 1900);
        if (v.meuLugar >= 0 && e.ganhos[v.meuLugar] > 0) { setTimeout(function () { S.fx("brinde"); }, 900); vibrar(90); }
        break;
      case "quebrou": if (a) toast("💸 " + a.nome + " ficou sem fichas."); break;
      case "fimPartida": S.fx(e.lugar === v.meuLugar ? "vitoria" : "derrota"); break;
    }
  }

  /* ================= Desenhos do poker ================= */
  var SIMB = { P: "♣", C: "♥", E: "♠", O: "♦" };
  // carta de índice grande: lê bem mesmo pequena
  function cartinha(c, cls) {
    var r = c.slice(0, -1), n = c.slice(-1), verm = n === "C" || n === "O";
    return '<div class="ct' + (verm ? " verm" : "") + (cls ? " " + cls : "") + '"><b' + (r === "10" ? ' class="dez"' : "") + ">" + r + "</b><i>" + SIMB[n] + "</i><em>" + SIMB[n] + "</em></div>";
  }
  function fichas(v) { // pilha: a cor muda com o tamanho da aposta
    var cor = v >= 1000 ? "#1d1a18" : v >= 500 ? "#6a3fa0" : v >= 100 ? "#1e4e9c" : v >= 50 ? "#2e7d4f" : "#c8161d", n = v >= 500 ? 4 : v >= 100 ? 3 : v >= 40 ? 2 : 1, s = "";
    for (var i = 0; i < n; i++) s += '<g transform="translate(0 ' + (-i * 4) + ')"><ellipse cx="14" cy="22" rx="12" ry="6.5" fill="#0006"/><ellipse cx="14" cy="20.5" rx="12" ry="6.5" fill="' + cor + '" stroke="#0007" stroke-width=".8"/><path d="M4 17.5 l5 2 M24 17.5 l-5 2 M14 14 v4 M4 23 l5 -1.5 M24 23 l-5 -1.5 M14 27 v-4" stroke="#fff" stroke-width="2.6"/><ellipse cx="14" cy="20.2" rx="6.5" ry="3.3" fill="' + cor + '" stroke="#fff9" stroke-width="1"/></g>';
    return '<svg class="fic" viewBox="0 0 28 30" aria-hidden="true">' + s + "</svg>";
  }

  /* ================= Renderização ================= */
  function shell(nome, html) { if (ui.shell !== nome) { $app.innerHTML = html; ui.shell = nome; var r = $app.querySelector(".rolagem"); if (r) r.scrollTop = 0; return true; } return false; }
  function pinta(id, html) {
    var el = document.getElementById(id); if (!el || el._h === html) return;
    var a = document.activeElement; if (a && el.contains(a) && /INPUT|TEXTAREA/.test(a.tagName) && a.type !== "range") return;
    el.innerHTML = html; el._h = html;
  }
  function faixa() { return conectado ? "" : '<div class="tr-faixa">📡 ' + (modo === "host" ? "Sem internet: reconectando a mesa…" : "Conexão perdida: voltando para a mesa…") + "</div>"; }
  function meuPers() { if (!V) return null; var a = V.assentos[V.meuLugar]; return a && PERS[a.personagem] ? a.personagem : null; }
  function render() {
    if (!V) {
      if (ui.carregando) { shell("carregando", '<div class="tela tr-carregando"><div class="girando"></div><div id="msgc"></div><button class="link" data-a="cancelar">Cancelar</button></div>'); pinta("msgc", esc(ui.carregando)); }
      else inicio();
      return;
    }
    if (V.fase === "lobby") { if (ui.tela === "personagens") personagens(); else lobby(); }
    else mesa();
  }

  /* ---------------- Início ---------------- */
  function inicio() {
    var host = LS.get("pk_host", null), cli = LS.get("pk_cliente", null), solo = LS.get("pk_solo", null), ag = Date.now(), lim = 6 * 3600e3, ret = "";
    function cartao(t, b1, a1, a2) { return '<div class="tr-cartao tr-retomar"><div>' + t + '</div><div class="tr-linha"><button class="tr-btn ouro" data-a="' + a1 + '">' + b1 + '</button><button class="tr-btn fantasma" data-a="' + a2 + '">Descartar</button></div></div>'; }
    if (host && host.estado && ag - host.ts < lim) ret = cartao("Você tinha uma mesa aberta (<b>" + esc(host.codigo) + "</b>).", "Reabrir", "retomarHost", "esquecer");
    else if (solo && solo.estado && ag - solo.ts < lim && solo.estado.fase === "jogo") ret = cartao("Continuar a partida com os robôs?", "Continuar", "retomarSolo", "esquecerSolo");
    else if (cli && ag - cli.ts < lim) ret = cartao("Voltar para a mesa <b>" + esc(cli.codigo) + "</b>?", "Voltar", "retomarCliente", "esquecer");
    var novo = shell("inicio", '<div class="tela tr-tela"><div class="tr-cena">' + A.fundo("boteco") + '<div class="tr-escurece forte"></div></div><div class="rolagem"><div class="tr-conteudo">' +
      '<button class="tr-voltar" data-a="jogos">' + I("arrow_back") + " Jogos</button>" +
      '<div class="tr-logo"><div class="cartas-logo">' + A.carta("KE") + A.carta("AC") + A.carta("AE") + '</div><h1>POKER</h1><div class="sub">dos Malandros · Texas Hold\'em</div></div><div id="retomar"></div>' +
      '<label class="tr-campo"><span>SEU NOME</span><input id="nome" class="tr-entrada" maxlength="18" autocomplete="off" placeholder="Ex.: Ruan"></label>' +
      '<button class="tr-btn vermelho grande" data-a="criar">' + I("groups") + ' CRIAR MESA</button><button class="tr-btn fantasma grande" data-a="solo">' + I("smart_toy") + " JOGAR COM ROBÔS</button>" +
      '<div class="tr-ou">ou entre com o código</div><div class="tr-linha"><input id="codigo" class="tr-entrada codigo" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="····"><button class="tr-btn ouro" data-a="entrar">ENTRAR</button></div>' +
      '<div class="tr-links"><button data-a="regras">' + I("casino") + ' Como jogar</button><button data-a="som">' + I("volume_up") + ' Som</button></div><p class="pk-aviso">Fichas de brincadeira: não valem dinheiro e não se compram.</p></div></div></div>');
    if (novo) {
      var n = document.getElementById("nome"); n.value = meuNome; n.addEventListener("input", function () { meuNome = n.value.trim(); LS.set("ca_nome", meuNome); });
      var c = document.getElementById("codigo"); c.addEventListener("input", function () { c.value = c.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4); });
      c.addEventListener("keydown", function (e) { if (e.key === "Enter") acoes.entrar(); }); if (ui.convite) c.value = ui.convite;
    }
    pinta("retomar", ret);
  }
  function precisaNome() {
    var n = document.getElementById("nome"); meuNome = (n ? n.value : meuNome).trim();
    if (!meuNome) { toast("Digite seu nome primeiro.", true); if (n) n.focus(); return true; } LS.set("ca_nome", meuNome); return false;
  }

  /* ---------------- Sala ---------------- */
  function vaga(l) {
    var a = V.assentos[l];
    if (!a) return '<div class="tr-vaga livre"><div class="ic-grande">' + I("person_add") + "</div><b>VAGA</b>" + (V.souHost ? '<button class="tr-mini ouro" data-a="robo">' + I("smart_toy") + " Pôr robô</button>" : "") + "</div>";
    var eu = a.id === V.meuId;
    return '<div class="tr-vaga' + (eu ? " eu" : "") + '">' + (a.id === V.hostId ? '<span class="tag-host">HOST</span>' : a.robo ? '<span class="tag-bot">ROBÔ</span>' : "") + (a.robo && V.souHost ? '<button class="tr-x" data-a="tirarRobo" data-l="' + l + '">' + I("close") + "</button>" : "") +
      '<div class="foto">' + (a.personagem ? A.avatarVivo(a.personagem) : '<div class="sem-foto">?</div>') + "</div><b>" + esc(a.robo ? a.nome : primeiro(a.nome)) + (eu ? " (você)" : "") + "</b>" +
      (a.robo ? "" : '<span class="estado' + (a.personagem ? " ok" : "") + '">' + (a.personagem ? "● " + esc(PERS[a.personagem].nome) : "○ escolhendo…") + "</span>") +
      (eu ? '<button class="tr-mini ouro" data-a="abrirPers">Trocar personagem</button>' : "") + "</div>";
  }
  function chaves(op, atual, acao, rot, dis) { return '<div class="alterna">' + op.map(function (o) { return '<button data-a="' + acao + '" data-v="' + o + '" class="' + (atual === o ? "sel" : "") + '"' + dis + ">" + rot(o) + "</button>"; }).join("") + "</div>"; }
  function regra(ic, t, d, dir, quebra) { return '<div class="regra' + (quebra ? " quebra" : "") + '"><div class="ic-r">' + I(ic) + '</div><div class="txt"><b>' + t + "</b><span>" + d + "</span></div>" + dir + "</div>"; }
  function lobby() {
    shell("lobby", '<div class="tela tr-tela"><div class="tr-cena" id="cen"></div><div id="faixa"></div><div class="rolagem" id="corpo"></div><div class="tr-base" id="base"></div></div>');
    pinta("faixa", faixa()); pinta("cen", A.fundo(V.config.cenario) + '<div class="tr-escurece forte"></div>');
    var cfg = V.config, oc = V.assentos.filter(Boolean), solo = H && H.solo, dis = V.souHost ? "" : " disabled", host = V.jogadores.filter(function (j) { return j.id === V.hostId; })[0] || {};
    var h = '<div class="tr-conteudo"><div class="tr-sobretitulo"><span class="ponto"></span>' + (solo ? "MESA COM ROBÔS" : "MESA PRIVADA #" + esc(V.codigo)) + '<span class="dir">' + I("groups") + " " + oc.length + "/5</span></div>" +
      '<div class="tr-cartao tr-mesa-info"><h2>POKER DO ' + esc(primeiro(host.nome).toUpperCase()) + "</h2><div class=\"sub\">Texas Hold'em, sem limite, regras tradicionais</div></div>";
    if (!solo) h += '<div class="tr-cartao tr-codigo"><div class="caixa-cod" style="margin-top:0"><div><small>CÓDIGO DA MESA</small><div class="cod">' + esc(V.codigo) + '</div></div><button class="tr-btn ouro" data-a="copiar">' + I("content_copy") + ' COPIAR</button></div><div class="tr-linha"><button class="tr-btn verde" data-a="zap">' + I("chat") + ' MANDAR NO ZAP</button><button class="tr-btn escuro" data-a="convidar">' + I("share") + " OUTROS</button></div></div>";
    h += '<div class="tr-secao"><h3>' + I("groups") + ' QUEM ESTÁ NA MESA</h3><span class="dir">2 A 5</span></div><div class="tr-feltro-lobby pk-vagas">' + [0, 1, 2, 3, 4].map(vaga).join("") + "</div>";
    h += '<div class="tr-secao"><h3>' + I("settings") + ' A PARTIDA</h3><span class="dir">' + (V.souHost ? "Você manda aqui" : "O host escolhe") + '</span></div><div class="tr-cartao tr-regras">' +
      regra("casino", "Fichas de cada um", "Blinds começam em 10/20", chaves(Poker.FICHAS, cfg.fichas, "cfgFichas", num, dis), true) +
      regra("bolt", "Blinds sobem", "A cada " + Poker.MAOS_POR_NIVEL + " mãos, para a partida andar", '<button class="chave' + (cfg.sobe ? " on" : "") + '" data-a="cfgSobe"' + dis + "></button>") +
      regra("hourglass_top", "Tempo por jogada", "Acabou: passa a vez ou desiste", chaves([15, 30, 45, 0], cfg.tempo, "cfgTempo", function (t) { return t ? t + "s" : "SEM"; }, dis), true) +
      regra("stars", "Foto viva", "Personagens em profundidade (só no seu celular)", '<button class="chave' + (vivaLigada() ? " on" : "") + '" data-a="viva"></button>') +
      '<div class="cenarios">' + Object.keys(A.CENARIOS).map(function (k) { return '<button class="' + (cfg.cenario === k ? "sel" : "") + '" data-a="cenario" data-v="' + k + '"' + dis + ">" + A.CENARIOS[k].icone + " " + esc(k === "rancho" ? "Rancho" : A.CENARIOS[k].nome) + "</button>"; }).join("") + "</div></div>";
    h += '<div class="tr-links"><button data-a="regras">' + I("casino") + ' Como jogar</button><button data-a="som">' + I("volume_up") + " Som</button>" + (solo ? "" : '<button data-a="chat">' + I("chat") + " Conversa</button>") + "</div></div>";
    pinta("corpo", h);
    var semP = oc.filter(function (a) { return !a.personagem; }).length, pode = oc.length >= 2 && !semP;
    pinta("base", '<button class="tr-base-btn" data-a="sair">' + I("logout") + "<span>SAIR</span></button>" + (V.souHost ? '<button class="tr-base-btn" data-a="encher"' + (oc.length < 5 ? "" : " disabled") + ">" + I("smart_toy") + '<span>ENCHER</span></button><button class="tr-btn vermelho comecar" data-a="iniciar"' + (pode ? "" : " disabled") + ">" + I("play_arrow") + "<span><b>COMEÇAR</b><small>" + (pode ? oc.length + " na mesa" : oc.length < 2 ? "Falta gente ou robô" : "Falta escolher personagem") + "</small></span></button>" : '<div class="tr-espera">' + I("hourglass_top") + " Esperando o host começar…</div>"));
  }
  function personagens() {
    shell("personagens", '<div class="tela tr-tela"><div class="tr-cena" id="cen"></div><div class="tr-cab" id="cab"></div><div class="rolagem" id="corpo"></div><div class="tr-base" id="base"></div></div>');
    pinta("cen", A.fundo(V.config.cenario) + '<div class="tr-escurece forte"></div>');
    var meu = meuPers(), foco = ui.foco || meu || Poker.PERSONAGENS[0].id, P = PERS[foco], dono = V.assentos.filter(function (a) { return a && a.personagem === foco && a.id !== V.meuId; })[0], preso = dono && !dono.robo;
    pinta("cab", '<button class="tr-ic" data-a="voltarLobbyTela">' + I("arrow_back") + '</button><div class="t"><small>MESA · POKER</small><b>ESCOLHA O PERSONAGEM</b></div>');
    pinta("corpo", '<div class="tr-conteudo"><div class="tr-heroi"><div class="foto">' + A.retrato(foco) + '</div><div class="vel"></div><div class="txt"><small>' + esc(P.titulo.toUpperCase()) + "</small><h2>" + esc(P.nome.toUpperCase()) + "</h2><p>" + esc(P.desc) + '</p></div></div><div class="tr-carrossel" style="margin-top:12px">' +
      Poker.PERSONAGENS.map(function (p) { var d = V.assentos.filter(function (a) { return a && a.personagem === p.id; })[0]; return '<button class="mini-pers' + (p.id === foco ? " foco" : "") + (p.id === meu ? " meu" : "") + '" data-a="focoPers" data-id="' + p.id + '">' + A.avatar(p.id) + "<b>" + esc(primeiro(p.nome)) + "</b><small>" + (p.id === meu ? "Você" : d ? (d.robo ? "robô" : esc(primeiro(d.nome))) : "Livre") + "</small></button>"; }).join("") +
      '</div><p class="mudo pequeno">No poker ninguém tem poder: o personagem é só o seu rosto na mesa.</p></div>');
    pinta("base", '<button class="tr-btn vermelho largo" data-a="equipar" data-id="' + foco + '"' + (preso ? " disabled" : "") + ">" + I("check_circle") + " " + (preso ? "COM " + esc(primeiro(dono.nome).toUpperCase()) : foco === meu ? "CONTINUAR COM ESTE" : "JOGAR COM ESTE") + "</button>");
  }

  /* ---------------- Mesa ---------------- */
  var NOME_RUA = ["PRÉ-FLOP", "FLOP", "TURN", "RIVER"];
  function rel(l) { return V.meuLugar < 0 ? l : (l - V.meuLugar + 5) % 5; }
  function lugarRel(r) { return V.meuLugar < 0 ? r : (V.meuLugar + r) % 5; }
  function fala(l) { var f = ui.falas[l]; if (!f) return ""; if (Date.now() - f.t > 3800) { delete ui.falas[l]; return ""; } return '<div class="tr-bolha">' + esc(f.texto) + "</div>"; }
  function destaque() { // cartas da mão vencedora
    var f = V.mao.fim; if (!f || f.tipo !== "mostrar") return null; var r = []; f.potes[0].ganhadores.forEach(function (w) { r = r.concat(f.maos[w].cinco); }); return r;
  }
  function assento(l) {
    var a = V.assentos[l], m = V.mao, r = rel(l); if (!a) return "";
    var ganhou = m.fim && m.fim.ganhos[l] > 0, fora = !m.dentro[l], c = m.cartas[l], d = destaque(), quebrado = a.fichas <= 0 && (!m.tem[l] || m.fim) && !ganhou;
    var h = '<div class="pk-jog r' + r + (m.vez === l ? " vez" : "") + (fora ? " fora" : "") + (ganhou ? " ganhou" : "") + '">' + fala(l) + '<div class="foto">' + A.avatarVivo(a.personagem) + (a.online ? "" : '<span class="off">📵</span>') + "</div>";
    if (c && m.dentro[l] && r !== 0) h += '<div class="abertas' + (Date.now() - (ui.abriu || 0) < 500 ? " entra" : "") + '">' + c.map(function (x) { return cartinha(x, "mini" + (d && d.indexOf(x) >= 0 ? " boa" : d ? " apaga" : "")); }).join("") + "</div>";
    else if (m.tem[l] && r !== 0) h += '<div class="versos">' + A.verso() + A.verso() + "</div>";
    if (m.botao === l) h += '<span class="botao-d" title="Botão">D</span>';
    h += '<div class="placa"><b>' + esc(curto(a)) + "</b><span>" + (quebrado ? "FORA" : num(a.fichas)) + "</span></div>";
    var fz = ganhou ? "+" + num(m.fim.ganhos[l]) : m.fim && m.fim.maos && m.fim.maos[l] ? "" : m.feito[l];
    if (fz && !quebrado) h += '<div class="feito' + (ganhou ? " mais" : /All-in/.test(fz) ? " tudo" : fz === "Desistiu" ? " saiu" : "") + '">' + esc(fz) + "</div>";
    if (m.fim && m.fim.maos && m.fim.maos[l] && r !== 0) h += '<div class="nomemao">' + esc(m.fim.maos[l].nome) + "</div>";
    return h + "</div>" + (m.apostas[l] && !m.fim ? '<div class="aposta r' + r + '">' + fichas(m.apostas[l]) + "<b>" + num(m.apostas[l]) + "</b></div>" : "");
  }
  function segs() { return ui.prazoAte ? Math.max(0, Math.ceil((ui.prazoAte - Date.now()) / 1000)) : null; }
  function status() {
    var m = V.mao; if (!m || V.fase !== "jogo") return "";
    if (m.fim) {
      var w = m.fim.potes[0].ganhadores, n = w.map(function (l) { return l === V.meuLugar ? "Você" : curto(V.assentos[l]); }).join(" e ");
      return '<span class="st ouro">' + I("trophy") + " " + esc(n) + (w.length > 1 ? " dividiram" : " levou") + (m.fim.maos ? ": " + esc(m.fim.maos[w[0]].nome) : ": todos desistiram") + "</span>";
    }
    if (m.corrida) return '<span class="st vermelho">' + I("local_fire_department") + " ALL-IN! Cartas abertas</span>";
    var a = V.assentos[m.vez], s = segs(); if (!a) return "";
    if (m.vez === V.meuLugar) return '<span class="st ' + (s !== null && s <= 5 ? "vermelho pulsa" : "ouro") + '">' + I("hourglass_top") + " Sua vez" + (s !== null ? " · faltam " + s + "s" : "") + "</span>";
    return '<span class="st">' + I("hourglass_top") + " " + esc(curto(a)) + " pensando…" + (s !== null ? " <b>" + s + "s</b>" : "") + "</span>";
  }
  function mesa() {
    var m = V.mao, eu = V.assentos[V.meuLugar], agora = Date.now();
    var novo = shell("mesa", '<div class="tela tr-mesa" id="mesaTela"><div class="tr-cena" id="cen"></div><div id="faixa"></div><header class="tr-topo" id="topo"></header><div class="tr-status" id="status"></div><div class="pk-arena" id="arena"></div><div class="pk-mao" id="mao"></div><div class="tr-acoes" id="acoesBar"></div><div class="tr-sobre" id="sobre"></div></div>');
    pinta("cen", A.fundo(V.config.cenario) + '<div class="tr-escurece"></div>'); pinta("faixa", faixa());
    if (!m) return;
    var ult = V.chat.filter(function (c) { return !c.sistema && c.autorId !== V.meuId; }), nl = ult.filter(function (c) { return nEv(c.id) > nEv(ui.chatVisto); }).length, c = S.cfg(), mudo = !(c.musica || c.efeitos);
    pinta("topo", '<button class="tr-ic" data-a="menu">' + I("menu") + '</button><div class="pk-blinds"><b>BLINDS ' + num(V.blinds[0]) + "/" + num(V.blinds[1]) + "</b><small>MÃO " + m.num + (V.config.sobe ? " · SOBE EM " + V.faltamMaos : "") + " · " + (m.fim && m.fim.maos ? "MOSTRA" : NOME_RUA[m.rodada]) + '</small></div><button class="tr-ic" data-a="chat">' + I("chat") + (nl ? '<span class="selo">' + nl + "</span>" : "") + '</button><button class="tr-ic" data-a="mudo">' + I(mudo ? "volume_off" : "volume_up") + "</button>");
    pinta("status", status());
    // mesa
    var d = destaque(), novas = agora - ui.novaMesa < 1000 ? ui.novas : 0, h = '<div class="pk-feltro"><span>POKER</span></div>';
    h += '<div class="pk-pote">' + (m.pote ? fichas(m.pote) + "<b>" + num(m.pote) + "</b>" : "") + "</div>" + (m.fim && m.fim.potes.length > 1 ? '<div class="pk-potes">' + m.fim.potes.map(function (p, i) { return (i ? "Paralelo " : "Principal ") + num(p.valor) + ": " + p.ganhadores.map(function (l) { return esc(curto(V.assentos[l])); }).join(" e "); }).join(" · ") + "</div>" : "");
    h += '<div class="pk-comuns">' + [0, 1, 2, 3, 4].map(function (i) { var x = m.mesa[i]; if (!x) return '<div class="ct vaga"></div>'; var nv = i >= m.mesa.length - novas; return '<div class="porta' + (nv ? " nova" : "") + '" style="--i:' + (nv ? i - (m.mesa.length - novas) : 0) + '">' + cartinha(x, d ? (d.indexOf(x) >= 0 ? "boa" : "apaga") : "") + "</div>"; }).join("") + "</div>";
    for (var r = V.meuLugar < 0 ? 0 : 1; r < 5; r++) h += assento(lugarRel(r));
    if (V.meuLugar >= 0 && m.apostas[V.meuLugar] && !m.fim) h += '<div class="aposta r0">' + fichas(m.apostas[V.meuLugar]) + "<b>" + num(m.apostas[V.meuLugar]) + "</b></div>";
    if (agora - ui.distribuiu < 1800) { var vs = m.tem.map(function (t, l) { return t ? l : -1; }).filter(function (l) { return l >= 0; }); h += '<div class="pk-dando">'; for (var k = 0; k < vs.length * 2; k++) h += '<div class="v r' + rel(vs[k % vs.length]) + '" style="--k:' + k + '">' + A.verso() + "</div>"; h += "</div>"; }
    if (m.fim && agora - (ui.pago || 0) < 1800) { h += '<div class="pk-paga">'; m.fim.ganhos.forEach(function (g, l) { if (g > 0) for (var q = 0; q < 6; q++) h += '<div class="v r' + rel(l) + '" style="--k:' + q + '">' + fichas(100) + "</div>"; }); h += "</div>"; }
    pinta("arena", h);
    // minha parte
    var mm = "";
    if (eu) {
      var minhas = m.cartas[V.meuLugar], fora = !m.dentro[V.meuLugar], g = m.fim ? m.fim.ganhos[V.meuLugar] : 0;
      mm = fala(V.meuLugar) + '<div class="lado"><div class="foto' + (m.vez === V.meuLugar ? " vez" : "") + '">' + A.avatarVivo(eu.personagem) + (m.botao === V.meuLugar ? '<span class="botao-d">D</span>' : "") + "</div><b>" + esc(primeiro(eu.nome)) + '</b><span class="saldo">' + num(eu.fichas) + "</span></div>" +
        '<div class="duas-cartas' + (fora ? " fora" : "") + (agora - ui.distribuiu < 1800 ? " dando" : "") + '">' + (minhas ? minhas.map(function (x, i) { return '<div class="grande' + (d ? (d.indexOf(x) >= 0 && g ? " boa" : " apaga") : "") + '" style="--i:' + i + '">' + A.carta(x) + "</div>"; }).join("") : '<div class="semcarta">' + (eu.fichas > 0 ? "" : "Você está assistindo") + "</div>") + "</div>" +
        '<div class="lado dir"><small>' + (minhas ? (fora ? "DESISTIU" : "SEU JOGO") : "") + "</small><b>" + (minhas && !fora ? esc(m.meuJogo) : "") + "</b>" + (g ? '<span class="mais">+' + num(g) + "</span>" : m.feito[V.meuLugar] && !fora ? '<span class="fz">' + esc(m.feito[V.meuLugar]) + "</span>" : "") + "</div>";
    }
    pinta("mao", mm);
    barra();
    // por cima
    var sob = "";
    if (ui.grito && agora - ui.grito.t < 2200 && V.assentos[ui.grito.lugar]) { var gr = V.assentos[ui.grito.lugar]; sob += '<div class="tr-gritao"><div class="foto">' + A.retratoJogo(gr.personagem, "grito") + '</div><div class="carimbo">ALL-IN!</div><div class="quem">' + esc(gr.robo ? gr.nome : primeiro(gr.nome)) + "</div></div>"; }
    if (V.fase === "fim" && V.ranking) {
      var pos = V.ranking.map(function (x) { return x.lugar; }).indexOf(V.meuLugar);
      sob = '<div class="tr-fim"><div class="trofeu">' + I(pos === 0 ? "trophy" : "sports_bar") + "</div><h2>" + (pos === 0 ? "VOCÊ LEVOU A MESA!" : pos > 0 ? "VOCÊ FICOU EM " + (pos + 1) + "º" : "FIM DE JOGO") + '</h2><div class="pk-rank">' + V.ranking.map(function (x, i) { return '<div class="' + (x.lugar === V.meuLugar ? "eu" : "") + '"><i>' + (i + 1) + 'º</i><span class="av">' + A.avatar(x.personagem) + "</span><b>" + esc(x.nome) + "</b><span>" + (x.fichas ? num(x.fichas) : "–") + "</span></div>"; }).join("") + "</div>" +
        (V.souHost ? '<button class="tr-btn vermelho grande" data-a="novaPartida">' + I("refresh") + ' JOGAR OUTRA</button><button class="tr-btn fantasma grande" data-a="voltarLobby">MUDAR A MESA</button>' : '<p class="mudo">Esperando o host começar outra…</p>') + "</div>";
    }
    pinta("sobre", sob);
    if (novo) { S.iniciarMusica(); FotoViva.preparar(V.assentos.filter(Boolean).map(function (a) { return a.personagem === "gordinho" ? "gordinho-jogo" : a.personagem + "-corpo"; })); }
  }
  // Botões: desistir, mesa/pagar, apostar/aumentar
  var FRASES = ["Boa mão!", "Tá blefando!", "Pago pra ver!", "Essa é minha!", "Que sorte, hein!", "Eita!", "Vou dormir hoje não!"];
  function barra() {
    var m = V.mao, op = m.opcoes, h = "", dis = op ? "" : " disabled";
    if (ui.subir != null && op && op.aumentar) {
      var v = ui.subir, bb = V.blinds[1], alvos = [["MÍNIMO", op.min], ["½ POTE", meio(op, 0.5)], ["POTE", meio(op, 1)], ["ALL-IN", op.max]];
      h = '<div class="pk-subir"><div class="cab"><button class="tr-ic" data-a="fecharSubir">' + I("close") + '</button><b id="valSubir">' + num(v) + "</b><small>" + (op.max === v ? "TODAS AS SUAS FICHAS" : "TOTAL NESTA RODADA") + '</small></div><input type="range" id="regua" min="' + op.min + '" max="' + op.max + '" step="1" value="' + v + '" aria-label="Valor da aposta"><div class="atalhos">' + alvos.map(function (a) { return '<button data-a="atalho" data-v="' + a[1] + '" class="' + (a[1] === v ? "sel" : "") + '">' + a[0] + "</button>"; }).join("") + '</div><button class="tr-acao truco largo" data-a="confirmarSubir"><b id="btSubir">' + rotuloSubir(v, op) + "</b></button></div>";
      void bb;
    } else {
      h = '<div class="linha1"><button class="tr-acao correr" data-a="jogada" data-j="desistir"' + dis + "><b>DESISTIR</b></button>" +
        '<button class="tr-acao aceitar" data-a="jogada" data-j="' + (op && op.pagar ? "pagar" : "mesa") + '"' + dis + "><b>" + (op && op.pagar ? "PAGAR " + num(op.pagar) : "MESA") + "</b><small>" + (op && op.pagar ? (op.pagar >= V.assentos[V.meuLugar].fichas ? "ALL-IN" : "PARA CONTINUAR") : "PASSAR A VEZ") + "</small></button>" +
        '<button class="tr-acao truco" data-a="abrirSubir"' + (op && op.aumentar ? "" : " disabled") + "><b>" + (op && !op.pagar && !m.apostas.some(Boolean) ? "APOSTAR" : "AUMENTAR") + "</b></button></div>" +
        '<div class="linha2"><div class="bordoes">' + FRASES.map(function (f) { return '<button data-a="frase" data-t="' + esc(f) + '">' + esc(f) + "</button>"; }).join("") + "</div></div>";
    }
    pinta("acoesBar", h);
    var rg = document.getElementById("regua");
    if (rg && !rg._ok) { rg._ok = true; rg.addEventListener("input", function () { ui.subir = ajusta(+rg.value, V.mao.opcoes || op); rotulos(); }); rg.addEventListener("change", function () { document.getElementById("acoesBar")._h = null; render(); }); }
  }
  function ajusta(v, op) { var p = Math.max(5, V.blinds[1] / 2); if (v >= op.max - p / 2) return op.max; if (v <= op.min + p / 2) return op.min; return Math.max(op.min, Math.min(op.max, Math.round(v / p) * p)); }
  function meio(op, f) { return ajusta(V.mao.apostas[V.meuLugar] + op.pagar + Math.round((op.pote + op.pagar) * f), op); }
  function rotuloSubir(v, op) { return v === op.max ? "ALL-IN " + num(v) : (V.mao.apostas.some(Boolean) ? "AUMENTAR PARA " : "APOSTAR ") + num(v); }
  function rotulos() { var o = V.mao.opcoes; if (!o) return; document.getElementById("valSubir").textContent = num(ui.subir); document.getElementById("btSubir").textContent = rotuloSubir(ui.subir, o); }

  /* ---------------- Conversa, som e regras ---------------- */
  function abrirChat() {
    ui.modal = "chat"; ui.chatVisto = V.chat.length ? V.chat[V.chat.length - 1].id : "";
    abrirModal('<h2 class="tr-titulo">' + I("chat") + ' CONVERSA DA MESA</h2><div class="chat-lista" id="chatLista">' + V.chat.map(function (c) { return c.sistema ? '<div class="msg sis">' + esc(c.texto) + "</div>" : '<div class="msg' + (c.autorId === V.meuId ? " minha" : "") + '">' + (c.autorId === V.meuId ? "" : '<div class="autor">' + esc(c.autor) + "</div>") + esc(c.texto) + "</div>"; }).join("") + '</div><div class="tr-linha"><input id="chatin" class="tr-entrada" maxlength="200" placeholder="Escreva para a mesa…" autocomplete="off"><button class="tr-btn ouro icone" data-a="enviarChat">' + I("send") + "</button></div>", "folha-chat");
    var l = document.getElementById("chatLista"); l.scrollTop = l.scrollHeight;
    document.getElementById("chatin").addEventListener("keydown", function (e) { if (e.key === "Enter") acoes.enviarChat(); }); render();
  }
  function telaSom() {
    var c = S.cfg(); ui.modal = "som";
    abrirModal('<h2 class="tr-titulo">' + I("volume_up") + " SOM</h2>" + [["musica", "Música de fundo"], ["efeitos", "Barulho das cartas e das fichas"]].map(function (k) { return '<label class="linha-chave"><span>' + k[1] + '</span><button class="chave' + (c[k[0]] ? " on" : "") + '" data-a="alternar" data-k="' + k[0] + '"></button></label>'; }).join("") + '<label class="tr-campo"><span>VOLUME</span><input type="range" id="volume" min="0" max="1" step="0.05" value="' + c.volume + '"></label><p class="mudo pequeno">Para trocar as músicas pelas suas, abra o Som dentro do Truco.</p><button class="tr-btn fantasma grande" data-a="fechar">PRONTO</button>');
    var v = document.getElementById("volume"); v.addEventListener("input", function () { S.definir("volume", parseFloat(v.value)); });
  }
  var RANKING = [["Royal flush", "10 ao ás, mesmo naipe", "10E JE QE KE AE"], ["Straight flush", "Sequência do mesmo naipe", "5C 6C 7C 8C 9C"], ["Quadra", "Quatro iguais", "KO KE KC KP 4O"], ["Full house", "Trinca e um par", "8O 8E 8C QP QO"], ["Flush", "Cinco do mesmo naipe", "2O 6O 9O JO KO"], ["Sequência", "Cinco seguidas", "4C 5P 6O 7E 8C"], ["Trinca", "Três iguais", "JO JE JC 3P 9O"], ["Dois pares", "Dois pares diferentes", "AO AE 7C 7P 2O"], ["Par", "Duas iguais", "10O 10E 4C 8P KO"], ["Carta alta", "Vale a maior carta", "AO JE 8C 5P 2O"]];
  function telaRegras() {
    abrirModal('<h2 class="tr-titulo">' + I("casino") + ' COMO JOGAR POKER</h2><div class="regras"><p><b>Objetivo:</b> fazer a melhor mão de cinco cartas juntando as suas duas com as cinco da mesa, ou fazer todo mundo desistir.</p>' +
      "<p><b>Blinds:</b> quem está à esquerda do botão (D) põe o small blind, e o seguinte põe o big blind. O botão anda uma casa a cada mão.</p>" +
      "<p><b>As rodadas:</b> você recebe duas cartas e a mesa aposta. Depois abrem três cartas (flop), mais uma (turn) e a última (river), com aposta em cada rodada.</p>" +
      "<p><b>Na sua vez:</b> MESA passa a vez sem apostar, PAGAR iguala a aposta, AUMENTAR sobe e DESISTIR larga a mão. O aumento mínimo é do tamanho do último aumento.</p>" +
      "<p><b>All-in:</b> dá para apostar todas as fichas. Quem tem menos fichas só disputa a parte que cobriu, e o resto vira pote paralelo.</p><p><b>Empate:</b> desempata nas outras cartas da mão. Se as cinco forem iguais, divide o pote. Naipe não desempata.</p><p><b>Quem ganha:</b> o último com fichas.</p></div>" +
      '<h3 class="pk-sub">DA MÃO MAIS FORTE PARA A MAIS FRACA</h3>' + RANKING.map(function (r, i) { return '<div class="pk-mr"><i>' + (i + 1) + '</i><div class="tx"><b>' + r[0] + "</b><small>" + r[1] + '</small></div><div class="cs">' + r[2].split(" ").map(function (c) { return cartinha(c, "micro"); }).join("") + "</div></div>"; }).join("") + '<button class="tr-btn vermelho grande" data-a="fechar">BORA JOGAR</button>');
  }

  /* ---------------- Ações ---------------- */
  function compartilhar(t) { try { if (window.Android && Android.compartilhar) { Android.compartilhar(t); return; } if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; } navigator.clipboard.writeText(t).then(function () { toast("Convite copiado!"); }); } catch (e) {} }
  function convite() { return "♠️ Bora jogar POKER comigo? Toque no link para sentar na mesa:\nhttps://rhmwmdjg-wq.github.io/caso-aberto/entrar.html?c=" + V.codigo + "&j=poker\n\n(Ou abra o jogo, toque em Poker e digite o código " + V.codigo + ")"; }
  var acoes = {
    fechar: fecharModal,
    jogos: function () { location.href = "index.html?hub=1" + (sufixo() ? "&" + sufixo() : ""); },
    criar: function () { if (!precisaNome()) iniciarHost(gerarCodigo(), null, false); },
    solo: function () {
      if (precisaNome()) return; iniciarHost("SOLO", null, true);
      var p = LS.get("tr_ultimo_personagem", null), m = H.motor; if (p && PERS[p]) m.acao(H.meuId, { tipo: "personagem", id: p });
      if (m.s.jogadores[H.meuId].personagem) { m.acao(H.meuId, { tipo: "robo", todos: true }); difundir(); }
      else { ui.encher = true; difundir(); acoes.abrirPers(); }
    },
    entrar: function () { if (precisaNome()) return; var c = (document.getElementById("codigo").value || "").toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { toast("O código tem 4 letras.", true); return; } conectarCliente(c); },
    retomarHost: function () { var h = LS.get("pk_host", null); if (h) iniciarHost(h.codigo, h.estado, false); },
    retomarSolo: function () { var h = LS.get("pk_solo", null); if (h) iniciarHost("SOLO", h.estado, true); },
    retomarCliente: function () { var c = LS.get("pk_cliente", null); if (c && !precisaNome()) conectarCliente(c.codigo, false, true); },
    esquecer: function () { LS.del("pk_host"); LS.del("pk_cliente"); ui.shell = null; render(); },
    esquecerSolo: function () { LS.del("pk_solo"); ui.shell = null; render(); },
    cancelar: function () { if (modo === "cliente") LS.del("pk_cliente"); sairParaInicio(); },
    convidar: function () { compartilhar(convite()); },
    zap: function () { var u = "https://wa.me/?text=" + encodeURIComponent(convite()); if (window.Android && Android.abrirLink) Android.abrirLink(u); else window.open(u, "_blank"); },
    copiar: function () { try { navigator.clipboard.writeText(V.codigo).then(function () { toast("Código " + V.codigo + " copiado!"); }, function () { toast("Código: " + V.codigo); }); } catch (e) { toast("Código: " + V.codigo); } },
    robo: function () { agir({ tipo: "robo" }); }, encher: function () { agir({ tipo: "robo", todos: true }); },
    tirarRobo: function (el) { agir({ tipo: "tirarRobo", lugar: +el.dataset.l }); },
    abrirPers: function () { ui.tela = "personagens"; ui.foco = meuPers(); render(); },
    voltarLobbyTela: function () { ui.tela = null; render(); },
    focoPers: function (el) { ui.foco = el.dataset.id; render(); },
    equipar: function (el) { agir({ tipo: "personagem", id: el.dataset.id }, function (r) { if (!r || !r.ok) return; ui.tela = null; if (ui.encher) { ui.encher = false; agir({ tipo: "robo", todos: true }); } render(); }); },
    cfgFichas: function (el) { agir({ tipo: "config", fichas: +el.dataset.v }); }, cfgTempo: function (el) { agir({ tipo: "config", tempo: +el.dataset.v }); }, cfgSobe: function () { agir({ tipo: "config", sobe: !V.config.sobe }); },
    cenario: function (el) { agir({ tipo: "cenario", cenario: el.dataset.v }); },
    viva: function () { LS.set("tr_viva", !vivaLigada()); FotoViva.ligar(vivaLigada()); render(); },
    iniciar: function () { agir({ tipo: "iniciar" }); }, novaPartida: function () { agir({ tipo: "novaPartida" }); }, voltarLobby: function () { agir({ tipo: "voltarLobby" }); },
    jogada: function (el) { agir({ tipo: "jogada", jogada: el.dataset.j }); },
    abrirSubir: function () { var o = V.mao.opcoes; if (!o) return; ui.subir = o.min; render(); },
    fecharSubir: function () { ui.subir = null; render(); },
    atalho: function (el) { ui.subir = +el.dataset.v; S.fx("ficha"); render(); },
    confirmarSubir: function () { var v = ui.subir; ui.subir = null; agir({ tipo: "jogada", jogada: "aumentar", valor: v }); },
    chat: abrirChat, frase: function (el) { agir({ tipo: "chat", texto: el.dataset.t }); },
    enviarChat: function () { var i = document.getElementById("chatin"); if (!i || !i.value.trim()) return; var t = i.value; i.value = ""; agir({ tipo: "chat", texto: t }, function () { if (ui.modal === "chat") abrirChat(); }); },
    mudo: function () { var c = S.cfg(), on = c.musica || c.efeitos; S.silenciarTudo(on); toast(on ? "Tudo no silêncio" : "Som ligado"); render(); },
    som: telaSom, alternar: function (el) { S.definir(el.dataset.k, !S.cfg()[el.dataset.k]); telaSom(); if (V) render(); },
    menu: function () {
      ui.modal = "menu";
      abrirModal('<div class="tr-menu">' + (V.souHost ? '<small class="rot">TROCAR O CENÁRIO</small><div class="cenarios">' + Object.keys(A.CENARIOS).map(function (k) { return '<button class="' + (V.config.cenario === k ? "sel" : "") + '" data-a="cenario" data-v="' + k + '">' + A.CENARIOS[k].icone + " " + esc(k === "rancho" ? "Rancho" : A.CENARIOS[k].nome) + "</button>"; }).join("") + "</div>" : "") +
        '<button class="tr-btn escuro grande" data-a="regras">' + I("casino") + ' COMO JOGAR</button><button class="tr-btn escuro grande" data-a="som">' + I("volume_up") + " SOM E MÚSICA</button>" + (H && H.solo ? "" : '<button class="tr-btn verde grande" data-a="zap">' + I("chat") + " CHAMAR NO ZAP (" + esc(V.codigo) + ")</button>") + '<button class="tr-btn fantasma grande" data-a="sair">' + I("logout") + ' SAIR DA MESA</button><button class="tr-btn fantasma grande" data-a="fechar">VOLTAR</button></div>');
    },
    sair: function () { abrirModal('<h2 class="tr-titulo">SAIR DA MESA?</h2><p>' + (modo === "host" && !(H && H.solo) ? "Você é o host. Se sair, <b>a mesa fecha para todos</b>." : H && H.solo ? "A partida com os robôs vai ser descartada." : "Você pode voltar depois pelo código.") + '</p><div class="tr-linha"><button class="tr-btn fantasma" data-a="fechar">FICAR</button><button class="tr-btn vermelho" data-a="sairOk">SAIR</button></div>'); },
    sairOk: sairDaMesa, regras: telaRegras
  };
  document.addEventListener("click", function (e) { var el = e.target.closest("[data-a]"); if (!el || el.disabled) return; var f = acoes[el.dataset.a]; if (f) { e.preventDefault(); e.stopPropagation(); f(el); } });
  window.voltarAndroid = function () { if (!$modal.hidden) { fecharModal(); return true; } if (ui.subir != null) { ui.subir = null; render(); return true; } if (V && ui.tela) { ui.tela = null; render(); return true; } return false; };

  /* ---------------- Relógios ---------------- */
  setInterval(function () {
    var ag = Date.now();
    if (modo === "host" && H && !H.solo) { for (var cid in H.conns) { H.rede.enviar(cid, { t: "ping" }); if (H.visto[cid] && ag - H.visto[cid] > 20000) { H.rede.derrubar(cid); hostFechou(cid); } } }
    else if (modo === "cliente" && C && C.entrou && conectado && ag - C.ultimo > 15000) perdeu();
  }, 5000);
  var ultT = Date.now();
  setInterval(function () {
    var ag = Date.now(), pulo = ag - ultT; ultT = ag;
    if (modo === "host" && H) { if (pulo > 4000 && H.motor.prazo) { H.motor.prazo.ate += pulo; difundir(); } else if (H.motor.conferirTempo()) difundir(); }
    if (V && V.fase === "jogo" && ui.shell === "mesa") { pinta("status", status()); var s = segs(); if (V.mao && V.mao.opcoes && s !== null && s > 0 && s <= 5) { S.fx("vez"); vibrar(60); } }
  }, 1000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (modo === "cliente" && C && C.entrou && Date.now() - C.ultimo > 6000) perdeu();
    if (modo === "host" && H) setTimeout(difundir, 500);
  });
  var trava = null;
  setInterval(function () {
    if (window.Android || !navigator.wakeLock || document.visibilityState !== "visible") return;
    if (!V) { if (trava) { try { trava.release(); } catch (e) {} trava = null; } return; }
    if (!trava) navigator.wakeLock.request("screen").then(function (t) { trava = t; t.addEventListener("release", function () { trava = null; }); }).catch(function () {});
  }, 5000);

  /* ---------------- Convites ---------------- */
  window.abrirConvite = function (cod) {
    try { if (window.Android && Android.convite) Android.convite(); } catch (e) {}
    cod = String(cod || ""); var sx = sufixo() ? "&" + sufixo() : "", letras = cod.replace(/^\w+:/, "").toUpperCase().replace(/[^A-Z]/g, "");
    if (cod.indexOf("poker:") !== 0) { location.href = (/^truco:/.test(cod) ? "truco.html" : "index.html") + "?sala=" + letras + sx; return; }
    if (letras.length !== 4) return;
    if (V && V.codigo === letras) { toast("Você já está nessa mesa."); return; }
    if (V) sairDaMesa(); porConvite(letras);
  };
  function porConvite(cod) { if (!meuNome) { ui.convite = cod; ui.shell = null; render(); toast("Convite para a mesa " + cod + ": digite seu nome e toque em Entrar."); return; } conectarCliente(cod); }
  (function abrir() {
    var conv = ""; try { conv = window.Android && Android.convite ? Android.convite() : ""; } catch (e) {}
    if (conv) { window.abrirConvite(conv); return; }
    var sala = (/[?&]sala=([A-Za-z]{4})/.exec(location.search) || [])[1];
    if (sala) { try { history.replaceState(null, "", location.pathname + location.search.replace(/([?&])sala=[A-Za-z]{4}&?/, "$1").replace(/[?&]$/, "")); } catch (e) {} porConvite(sala.toUpperCase()); return; }
    var ag = Date.now(), lim = 3 * 3600e3, host = LS.get("pk_host", null), cli = LS.get("pk_cliente", null), solo = LS.get("pk_solo", null);
    if (host && host.estado && ag - host.ts < lim) { iniciarHost(host.codigo, host.estado, false); return; }
    if (cli && cli.codigo && meuNome && ag - cli.ts < lim) { conectarCliente(cli.codigo, false, true); return; }
    if (solo && solo.estado && solo.estado.fase === "jogo" && ag - solo.ts < lim) { iniciarHost("SOLO", solo.estado, true); return; }
    render();
  })();
})();
