/* =========================================================
   TRUCO — Boi, toco, retoco e raiz: desenhos e animações.
   Tudo em SVG + CSS (css/cena-boi.css), sem vídeo nem imagem.
   "NÓS" fica sempre à esquerda e "ELES" à direita: o boi anda
   na direção de quem vai ficar com ele.
   ========================================================= */
(function (global) {
  "use strict";
  var DUR = 5200, el = null, tFim = null, aoFim = null;

  function perna(x, cls, cor) {
    return '<g class="perna ' + cls + '" style="transform-origin:' + x + 'px 138px"><path d="M' + (x - 12) + ' 132 L' + (x + 12) + " 132 L" + (x + 7) + " 172 L" + (x + 7) + " 200 L" + (x - 7) + " 200 L" + (x - 6) + ' 172Z" fill="' + cor + '"/><path d="M' + (x - 8) + " 198 h16 l3 10 h-20Z\" fill=\"#33261d\"/></g>";
  }
  function boi() { // nelore de perfil, olhando para a direita
    return '<svg class="boi" viewBox="0 0 320 220" aria-hidden="true"><ellipse cx="160" cy="210" rx="125" ry="8" fill="rgba(0,0,0,.35)"/>' +
      perna(92, "b", "#b9ab98") + perna(188, "a", "#b9ab98") +
      '<g class="corpo"><path class="rabo" d="M52 82 C34 92 32 124 38 146" fill="none" stroke="#cfc2af" stroke-width="7" stroke-linecap="round"/><path class="rabo" d="M38 142 C30 152 32 166 40 172 C46 164 46 152 42 142Z" fill="#33261d"/>' +
      '<path d="M46 92 C46 72 68 64 100 67 C135 70 154 69 168 62 C176 42 202 36 212 54 C218 64 230 66 242 70 L244 104 C234 128 224 148 204 152 C168 160 108 158 78 151 C54 146 46 120 46 92Z" fill="#ece3d4"/>' +
      '<path d="M50 118 C90 140 170 140 232 118 C224 140 216 150 204 152 C168 160 108 158 78 151 C62 147 54 134 50 118Z" fill="#cfc2af"/>' +
      '<path d="M170 61 C178 42 202 36 212 54 C204 50 188 50 170 61Z" fill="#a89a86"/>' +
      '<path d="M240 96 C244 122 234 156 212 164 C204 148 210 116 222 98Z" fill="#dccfbc"/>' +
      '<g class="cabeca"><path d="M250 62 C244 44 252 26 268 20 C262 34 264 48 266 62Z" fill="#6b5a48"/><path d="M226 72 C236 56 262 54 274 72 L296 106 C302 116 296 128 284 128 C270 128 262 122 254 112 C240 108 226 98 226 72Z" fill="#ece3d4"/>' +
      '<path d="M278 104 L296 106 C302 116 296 128 284 128 C276 128 270 125 266 121Z" fill="#5a4a40"/><circle cx="289" cy="113" r="2.6" fill="#1b120d"/>' +
      '<path d="M272 122 q8 4 15 0" stroke="#1b120d" stroke-width="2" fill="none"/><ellipse cx="263" cy="82" rx="4.4" ry="5" fill="#1b120d"/><circle cx="264.6" cy="80" r="1.4" fill="#fff"/>' +
      '<path d="M244 72 C228 74 220 90 226 104 C240 102 250 90 250 76Z" fill="#cfc2af"/><path d="M243 78 C234 82 229 90 230 98 C238 95 244 88 245 80Z" fill="#c99a8c"/></g>' +
      '<path d="M224 74 C216 92 214 110 220 128" fill="none" stroke="#d32f2f" stroke-width="6"/><path d="M212 126 h18 l4 18 h-26Z" fill="#fabc4d"/><circle cx="221" cy="147" r="4" fill="#8a5d10"/></g>' +
      perna(70, "a", "#ddd1be") + perna(206, "b", "#ddd1be") + "</svg>";
  }
  var RAIZES = ["M56 146 C26 146 14 172 -22 166 C-36 164 -40 176 -52 180", "M144 146 C174 146 186 172 218 166 C230 164 234 176 244 180", "M78 154 C66 180 40 178 24 200 C18 208 6 206 -4 214", "M122 154 C134 180 160 178 176 200 C182 208 194 206 202 214", "M100 156 C94 176 108 190 100 206 C96 214 100 220 98 228"];
  function toco(raizes) {
    var n = Math.min(raizes || 0, RAIZES.length), r = "";
    for (var i = 0; i < n; i++) r += '<path class="raiz" pathLength="1" style="--r:' + i + (i === n - 1 ? "" : ";--ja:1") + '" d="' + RAIZES[i] + '"/>';
    return '<svg class="toco" viewBox="-14 0 228 200" aria-hidden="true"><ellipse cx="100" cy="158" rx="70" ry="10" fill="rgba(0,0,0,.4)"/><g fill="none" stroke="#7d5129" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">' + r + "</g>" +
      '<path d="M54 46 C56 90 52 124 36 152 C58 160 76 150 84 160 C94 152 108 152 118 160 C128 150 146 160 166 152 C148 124 144 90 146 46Z" fill="#6e4726"/>' +
      '<path d="M66 60 C68 96 66 124 58 146 M88 66 C88 100 90 124 86 150 M112 66 C114 100 110 126 116 150 M132 60 C132 94 134 122 142 144" stroke="#4a2e17" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="100" cy="46" rx="46" ry="17" fill="#d9a765" stroke="#8a5a2e" stroke-width="4"/><ellipse cx="100" cy="46" rx="31" ry="11" fill="none" stroke="#b07c3f" stroke-width="2.5"/><ellipse cx="99" cy="46" rx="17" ry="6" fill="none" stroke="#b07c3f" stroke-width="2.5"/><ellipse cx="99" cy="46" rx="5" ry="2" fill="#b07c3f"/></svg>';
  }
  function poeira() { var h = '<div class="poeira">'; for (var i = 0; i < 9; i++) h += '<i style="--p:' + (i - 4) + '"></i>'; return h + "</div>"; }
  function fundo() {
    var est = ""; for (var i = 0; i < 26; i++) est += '<circle cx="' + ((i * 137) % 400) + '" cy="' + ((i * 71) % 190) + '" r="' + (0.7 + (i % 3) * 0.5) + '"/>';
    var cerca = ""; for (var x = 8; x < 400; x += 48) cerca += '<path d="M' + x + ' 246 h9 v54 h-9Z"/>';
    return '<svg class="paisagem" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="cbCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241736"/><stop offset=".5" stop-color="#8c3b2e"/><stop offset=".68" stop-color="#eda043"/></linearGradient></defs>' +
      '<rect width="400" height="420" fill="url(#cbCeu)"/><g fill="#ffe9c4" opacity=".7">' + est + '</g><circle cx="200" cy="232" r="46" fill="#ffd27a"/>' +
      '<path d="M0 238 C60 208 110 226 160 232 C220 214 290 204 400 236 V300 H0Z" fill="#4a241c"/><path d="M52 236 v-46 M52 206 h-14 v-14 M52 212 h13 v-18 M352 236 v-54 M352 204 h-14 v-16 M352 212 h13 v-22" stroke="#2c1712" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<path d="M0 270 H400 V420 H0Z" fill="#7a4524"/><path d="M0 300 C120 288 280 288 400 300 V420 H0Z" fill="#95582f"/><g fill="#2c1712">' + cerca + '<path d="M0 256 h400 v4 H0Z M0 274 h400 v4 H0Z"/></g></svg>';
  }

  /* o = { tipo: boi|toco|retoco|raiz, bois, raizes, paraNos (quem fica com a marca), desceu (bois devolvidos), foto, quem, sub } */
  function html(o) {
    var titulo = { boi: "TOMA O BOI!", toco: "PASSEI O TOCO!", retoco: "RETOCO!", raiz: "CRIOU RAIZ!" }[o.tipo];
    var bicho = "";
    if (o.tipo === "boi") bicho = '<div class="anda">' + boi() + poeira() + "</div>";
    else if (o.tipo === "raiz") bicho = '<div class="fincado">' + toco(o.raizes) + "</div>";
    else {
      if (o.tipo === "toco") bicho = '<div class="desce">' + boi() + "</div>";
      bicho += '<div class="cai">' + toco(0) + "</div><div class=\"baque\">" + poeira() + "</div>";
    }
    return fundo() + '<div class="placa esq">NÓS</div><div class="placa dir">ELES</div><div class="chao">' + bicho + "</div>" +
      '<div class="grito"><div class="retr">' + (o.foto || "") + '</div><div class="faixa"><b>' + titulo + "</b><small>" + (o.quem || "") + "</small></div></div>" +
      '<div class="sub">' + (o.sub || "") + '</div><div class="pular">toque para pular</div>';
  }
  function fechar() {
    clearTimeout(tFim);
    if (el) { el.remove(); el = null; }
    var f = aoFim; aoFim = null; if (f) f();
  }
  function tocar(o, fim) {
    fechar();
    aoFim = fim || null;
    el = document.createElement("div");
    el.className = "cena-boi t-" + o.tipo + (o.paraNos ? " para-nos" : " para-eles");
    el.innerHTML = html(o);
    el.addEventListener("click", function (e) { e.stopPropagation(); fechar(); });
    document.body.appendChild(el);
    tFim = setTimeout(fechar, DUR);
  }
  function pedra(cheia) { return '<svg class="pedra' + (cheia ? "" : " vazia") + '" viewBox="0 0 24 20" aria-hidden="true"><path d="M3 13 C2 7 7 2 13 3 C20 3 23 9 21 14 C19 18 6 19 3 13Z"/></svg>'; }
  global.CenaBoi = { tocar: tocar, fechar: fechar, boi: boi, toco: toco, pedra: pedra, DUR: DUR };
})(window);
