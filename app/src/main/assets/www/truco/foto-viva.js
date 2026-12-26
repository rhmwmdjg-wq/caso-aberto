/* =========================================================
   TRUCO — Foto viva: o malandro sai do fundo e ganha profundidade.
   Cada foto tem 3 camadas em truco/img/viva/: NOME-f.webp (a pessoa
   recortada), NOME-b.jpg (o fundo sem ela) e NOME-d.jpg (o quanto cada
   parte está perto). Um WebGL só desenha todas; sem WebGL, ou em celular
   que não aguenta, fica a foto normal que está por baixo.
   ========================================================= */
(function (global) {
  "use strict";
  var VERT = "attribute vec2 p;varying vec2 q;void main(){q=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
  var FRAG = [
    "precision mediump float;varying vec2 q;uniform sampler2D F,B,D;uniform vec4 fit;uniform vec2 inc;uniform float t,g,amp;",
    "void main(){",
    " vec2 u=fit.xy+q*fit.zw; u=.5+(u-.5)*.95;",
    " float resp=sin(t*1.7),torso=smoothstep(.38,1.,u.y);",
    // fundo: anda para o lado contrário, e a luz do bar treme de leve
    " vec2 ub=.5+(u-.5)*(1.-.05*g)+inc*.028;",
    " vec3 fundo=texture2D(B,ub).rgb;",
    " float brilho=max(fundo.r,max(fundo.g,fundo.b));",
    " fundo*=1.+smoothstep(.45,.9,brilho)*(.16*sin(t*2.3)+.1*sin(t*7.1)*sin(t*1.3));",
    // pessoa: balança, respira, e avança quando grita
    " vec2 c=vec2(.5,.62),p=c+(u-c)/(1.+.13*g);",
    " p-=inc*.012; p.x-=sin(t*.8)*.0035*amp*(1.-torso*.6);",
    " p.x=.5+(p.x-.5)*(1.-.011*resp*torso*amp); p.y+=.0075*resp*torso*amp+.0025*resp*amp;",
    " float d=texture2D(D,p).r; vec2 z=p-inc*(d-.45)*.075; d=texture2D(D,z).r; z=p-inc*(d-.45)*.075;",
    " vec4 f=texture2D(F,z);",
    // luz passando pelo relevo do rosto e um fio de luz na borda
    " float e=.02; vec2 n=vec2(texture2D(D,z-vec2(e,0.)).r-texture2D(D,z+vec2(e,0.)).r,texture2D(D,z-vec2(0.,e)).r-texture2D(D,z+vec2(0.,e)).r);",
    " vec2 L=normalize(vec2(sin(t*.6)+inc.x*1.6,-.75+inc.y*.6));",
    " f.rgb*=1.+clamp(dot(n,-L)*1.5,-.13,.2)*amp;",
    " float borda=clamp(f.a-texture2D(F,z+L*.022).a,0.,1.);",
    " f.rgb+=vec3(1.,.62,.25)*borda*f.a*(.22+.12*sin(t*2.3)+.5*g);",
    // sombra da pessoa no fundo
    " vec2 s=z+vec2(.012,-.018)-inc*.02;",
    " float so=(texture2D(F,s+vec2(.012,0.)).a+texture2D(F,s-vec2(.012,0.)).a+texture2D(F,s+vec2(0.,.014)).a+texture2D(F,s-vec2(0.,.014)).a)*.25;",
    " fundo*=1.-.38*so; fundo=mix(fundo,fundo*vec3(1.35,.45,.35),g*.75);",
    " gl_FragColor=vec4(f.rgb+fundo*(1.-f.a),1.);",
    "}"].join("\n");

  var ligada = true, falhou = false, tela = null, gl = null, un = {}, tex = {}, vivas = [], sujo = true;
  var alvo = [0, 0], inc = [0, 0], base = null, sensorEm = 0, dedoEm = 0, ult = 0, passo = 33, lentos = 0, dprMax = 2;

  function iniciar() {
    if (gl || falhou) return !!gl;
    try {
      tela = document.createElement("canvas"); tela.width = tela.height = 64;
      gl = tela.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
      if (!gl) throw new Error("sem WebGL");
      var pr = gl.createProgram();
      [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (x) {
        var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(pr, s);
      });
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      ["F", "B", "D", "fit", "inc", "t", "g", "amp"].forEach(function (k) { un[k] = gl.getUniformLocation(pr, k); });
      gl.uniform1i(un.F, 0); gl.uniform1i(un.B, 1); gl.uniform1i(un.D, 2);
      tela.addEventListener("webglcontextlost", function (e) { e.preventDefault(); desistir(); });
      return true;
    } catch (e) { desistir(); return false; }
  }
  function desistir() { falhou = true; gl = null; tirarTelas(); }
  function tirarTelas() { vivas.forEach(function (v) { if (v.cv) v.cv.remove(); v.el._viva = null; }); vivas = []; }

  function camadas(nome) {
    if (tex[nome]) return tex[nome];
    var r = tex[nome] = { ok: false, t: [], w: 1, h: 1 }, faltam = 3;
    ["-f.webp", "-b.jpg", "-d.jpg"].forEach(function (suf, i) {
      var im = new Image();
      im.onload = function () {
        if (!gl) return;
        var tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        r.t[i] = tx; if (!i) { r.w = im.naturalWidth; r.h = im.naturalHeight; }
        if (!--faltam) { r.ok = true; sujo = true; }
      };
      im.src = "truco/img/viva/" + nome + suf;
    });
    return r;
  }
  function procurar() {
    sujo = false;
    vivas = vivas.filter(function (v) { return v.el.isConnected; });
    Array.prototype.forEach.call(document.querySelectorAll(".viva"), function (el) {
      if (el._viva) return;
      var c = camadas(el.dataset.v); if (!c.ok) return;
      var w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
      var dpr = Math.min(global.devicePixelRatio || 1, dprMax), cv = document.createElement("canvas");
      cv.width = Math.min(760, Math.round(w * dpr)); cv.height = Math.round(cv.width * h / w);
      // mesmo enquadramento do object-fit: cover da foto
      var rc = w / h, ri = c.w / c.h, fw = 1, fh = 1; if (ri > rc) fw = rc / ri; else fh = ri / rc;
      var v = { el: el, cv: cv, cx: cv.getContext("2d"), c: c, fit: [(1 - fw) * 0.5, (1 - fh) * (el.dataset.p === "c" ? 0.5 : 0.1), fw, fh], nasceu: relogio() + (el.dataset.modo === "cena" ? 2.2 : 0), grito: !!el.dataset.modo, amp: el.dataset.p === "c" ? 1.5 : 1 };
      el._viva = v; vivas.push(v); desenhar(v, relogio()); el.appendChild(cv);
    });
  }
  var relogio = function () { return performance.now() / 1000; };
  function desenhar(v, t) {
    var w = v.cv.width, h = v.cv.height;
    if (tela.width < w) tela.width = w; if (tela.height < h) tela.height = h;
    var g = 0;
    if (v.grito) { var s = Math.max(0, t - v.nasceu); g = s < 0.3 ? 0 : s < 0.5 ? (s - 0.3) / 0.2 : Math.max(0.45, 1 - (s - 0.5) * 0.35); if (s > 0.3) g += Math.sin(s * 46) * 0.12 * Math.max(0, 1 - (s - 0.3) * 1.4); }
    gl.viewport(0, 0, w, h);
    for (var i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, v.c.t[i]); }
    gl.uniform4f(un.fit, v.fit[0], v.fit[1], v.fit[2], v.fit[3]);
    gl.uniform2f(un.inc, inc[0], inc[1]); gl.uniform1f(un.t, t % 3600); gl.uniform1f(un.g, g); gl.uniform1f(un.amp, v.amp);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    v.cx.drawImage(tela, 0, tela.height - h, w, h, 0, 0, w, h);
  }
  function inclinar(t) {
    // sem sensor nem dedo há um tempinho: balança sozinho
    var agora = performance.now(), x = alvo[0], y = alvo[1];
    if (agora - sensorEm > 1500 && agora - dedoEm > 1200) { x = Math.sin(t * 0.75) * 0.55; y = Math.sin(t * 0.52 + 1) * 0.3; }
    inc[0] += (x - inc[0]) * 0.12; inc[1] += (y - inc[1]) * 0.12;
  }
  function laco(ms) {
    requestAnimationFrame(laco);
    if (!ligada || falhou || document.hidden || ms - ult < passo - 2) return;
    ult = ms;
    if (sujo) { if (!document.querySelector(".viva")) { sujo = false; vivas = []; return; } if (!iniciar()) return; procurar(); }
    if (!vivas.length) return;
    var t0 = performance.now(), t = relogio(); inclinar(t);
    for (var i = 0; i < vivas.length; i++) if (vivas[i].el.isConnected) desenhar(vivas[i], t);
    // celular apertado: baixa o ritmo, depois a nitidez, e por fim volta para a foto parada
    lentos = performance.now() - t0 > passo * 0.6 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 40 && !global.VIVA_TESTE) { lentos = 0; if (passo < 60) passo = 66; else if (dprMax > 1) { dprMax = 1; tirarTelas(); sujo = true; } else desistir(); }
  }
  function corta(v) { return Math.max(-1, Math.min(1, v)); }
  global.addEventListener("deviceorientation", function (e) {
    if (e.gamma == null || e.beta == null) return;
    if (!base) base = [e.gamma, e.beta];
    base[0] += (e.gamma - base[0]) * 0.015; base[1] += (e.beta - base[1]) * 0.015; // acostuma com o jeito que a pessoa segura
    var x = corta((e.gamma - base[0]) / 16), y = corta((e.beta - base[1]) / 16);
    if (Math.abs(x) > 0.08 || Math.abs(y) > 0.08) { sensorEm = performance.now(); alvo = [x, y]; }
  });
  document.addEventListener("pointermove", function (e) {
    var h = e.target.closest && e.target.closest(".tr-heroi"); if (!h) return;
    var r = h.getBoundingClientRect(); dedoEm = performance.now();
    alvo = [corta((e.clientX - r.left) / r.width * 2 - 1), corta((e.clientY - r.top) / r.height * 2 - 1)];
  }, { passive: true });

  function comecar() {
    new MutationObserver(function () { sujo = true; if (ligada && gl && !falhou) procurar(); }).observe(document.body, { childList: true, subtree: true });
    requestAnimationFrame(laco);
  }
  if (document.body) comecar(); else document.addEventListener("DOMContentLoaded", comecar);

  global.FotoViva = {
    html: function (nome, img, pos, modo) { return '<span class="viva" data-v="' + nome + '" data-p="' + (pos || "t") + '"' + (modo ? ' data-modo="' + modo + '"' : "") + ">" + img + "</span>"; },
    ligar: function (s) { ligada = !!s; if (!ligada) tirarTelas(); sujo = true; },
    preparar: function (nomes) { if (ligada && iniciar()) nomes.forEach(camadas); }, // carrega antes, para o grito já sair vivo
    funciona: function () { return !falhou; },
    // só para teste e filmagem: congela o relógio e desenha um instante exato
    instante: function (t, x, y) { relogio = function () { return t; }; inc = [x, y]; ligada = false; if (iniciar()) { procurar(); vivas.forEach(function (v) { desenhar(v, t); }); } return vivas.length; }
  };
})(window);
