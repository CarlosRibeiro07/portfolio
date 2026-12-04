(function () {
"use strict";
var $ = function (i) { return document.getElementById(i); };
var me = null, cfg = {}, list = [], tel = "", cur = 0, tab = "perfil", armed = null, editId = null, tokenReset = "";

function el(t, p, k) {
  var e = document.createElement(t); p = p || {};
  for (var a in p) { var v = p[a]; if (v == null || v === false) continue;
    if (a === "text") e.textContent = v; else if (a === "value") e.value = v; else if (a === "checked") e.checked = true;
    else if (a.slice(0, 2) === "on") e.addEventListener(a.slice(2), v); else e.setAttribute(a, v); }
  (k || []).forEach(function (c) { if (c) e.append(c); }); return e;
}
function https(u) { return typeof u === "string" && u.indexOf("https://") === 0; }
async function api(url, method, body) {
  var r = await fetch(url, { method: method || "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  var d = {}; try { d = await r.json(); } catch (e) {}
  if (!r.ok) { var er = new Error(d.erro || "Erro " + r.status); er.status = r.status; throw er; }
  return d;
}
function msg(t, bad) { var m = $("adm-msg"); m.textContent = t; m.className = bad ? "msg err" : "msg"; if (t) m.scrollIntoView({ block: "nearest" }); }
function btn(t, f, c) { return el("button", { type: "button", class: "sm " + (c || ""), text: t, onclick: f }); }
function shrink(file, max, cb) {
  var r = new FileReader();
  r.onload = function () { var im = new Image();
    im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL("image/jpeg", 0.82)); };
    im.onerror = function () { msg("Não foi possível ler essa imagem.", 1); }; im.src = r.result; };
  r.readAsDataURL(file);
}

// ---------- campo de senha com mostrar/ocultar ----------
function eyeState(b, show) {
  var i = b.previousElementSibling; i.type = show ? "text" : "password";
  b.textContent = show ? "Ocultar" : "Mostrar"; b.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha"); b.setAttribute("aria-pressed", show ? "true" : "false");
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest ? ev.target.closest(".eye") : null;
  if (b) eyeState(b, b.previousElementSibling.type === "password");
});
function pwField(id, auto) {
  return el("div", { class: "pw" }, [el("input", { id: id, type: "password", autocomplete: auto }),
    el("button", { type: "button", class: "eye", "aria-label": "Mostrar senha", "aria-pressed": "false", text: "Mostrar" })]);
}

function renderPub() {
  var c = cfg; document.title = c.nome + " | Portfólio";
  $("brand").textContent = c.nome.split(" ").slice(0, 2).join(" ");
  $("h-nome").textContent = c.nome; $("h-cargo").textContent = c.cargo; $("h-intro").textContent = c.intro; $("h-local").textContent = c.local; $("f-nome").textContent = c.nome;
  var f = $("foto"); f.textContent = "";
  f.append(c.foto ? el("img", { src: c.foto, alt: "Foto de " + c.nome }) : el("span", { text: c.nome.split(" ").map(function (w) { return w[0]; }).slice(0, 2).join("") }));
  var L = $("h-links"); L.textContent = "";
  [["LinkedIn", c.linkedin], ["GitHub", c.github]].forEach(function (x) { if (https(x[1])) L.append(el("a", { href: x[1], target: "_blank", rel: "noopener", text: x[0] })); });
  var m = $("c-email"); m.textContent = c.email; m.setAttribute("href", "mailto:" + c.email); $("c-local").textContent = c.local;
  var cm = $("ct-mail"); cm.textContent = c.email; cm.setAttribute("href", "mailto:" + c.email);
}
function renderPanel() {
  var s = $("side"); s.textContent = "";
  s.append(el("p", { class: "hi", text: "Olá, " + (me ? me.nome : "") }), el("p", { class: "muted", text: "Dashboards em Power BI" }));
  if (cur >= list.length) cur = 0;
  list.forEach(function (d, i) { s.append(el("button", { type: "button", "aria-pressed": i === cur ? "true" : "false", text: d.titulo, onclick: function () { cur = i; renderPanel(); } })); });
  if (tel) s.append(el("p", { class: "muted", text: "Contato: " + tel }));
  s.append(el("button", { type: "button", text: "Sair", onclick: sair }));
  var p = $("det"); p.textContent = ""; var d = list[cur];
  if (!d) { p.append(el("p", { text: "Nenhum dashboard liberado para o seu acesso no momento. Se você acredita que deveria ver algum, fale com o administrador." })); return; }
  p.append(el("h2", { text: d.titulo }), el("p", { class: "sector", text: d.setor }));
  if (d.ficticio) p.append(el("p", { class: "nota" }, [el("strong", { text: "Dados fictícios: " }), document.createTextNode("este dashboard foi feito com dados fictícios, criados para fins de estudo e demonstração.")]));
  p.append(d.imagem ? el("img", { class: "shot", src: d.imagem, alt: "Captura do dashboard " + d.titulo }) : el("div", { class: "shot", text: "Sem imagem" }), el("p", { text: d.descricao }));
  if (https(d.link)) p.append(el("a", { class: "btn", href: d.link, target: "_blank", rel: "noopener", text: "Abrir no Power BI" }));
}
async function loadPanel() {
  try { var d = await api("/api/dashboards"); list = d.items; tel = d.tel || ""; renderPanel(); }
  catch (e) { if (e.status === 401) { me = null; route(); } }
}
var ANCORAS = { sobre: 1, experiencia: 1, projetos: 1, contato: 1 };
function route() {
  var raw = location.hash.slice(1) || "inicio";
  // O link do e-mail traz o código depois de "redefinir="; ele é guardado e removido da barra de endereço.
  if (raw.indexOf("redefinir=") === 0) { tokenReset = raw.slice(10); history.replaceState(null, "", "#redefinir"); raw = "redefinir"; }
  if (raw === "areas") raw = "projetos";
  var h = raw, alvo = null, adm = me && me.role === "admin";
  if (ANCORAS[h]) { alvo = h; h = "inicio"; }
  if (["inicio", "curriculo", "entrar", "esqueci", "redefinir", "painel", "admin"].indexOf(h) < 0) h = "inicio";
  if (h === "redefinir" && !tokenReset) h = "esqueci";
  if (h === "painel" && !me) h = "entrar"; if ((h === "entrar" || h === "esqueci") && me) h = "painel"; if (h === "admin" && !adm) h = "inicio";
  var hash = alvo && h === "inicio" ? alvo : h;
  if (location.hash !== "#" + hash) history.replaceState(null, "", "#" + hash);
  Array.prototype.forEach.call(document.querySelectorAll("[data-view]"), function (v) { v.classList.toggle("on", v.id === "v-" + h); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-nav]"), function (x) { if (x.dataset.nav === hash) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
  var n = $("navlogin"); n.textContent = me ? "Meu painel" : "Entrar"; n.setAttribute("href", me ? "#painel" : "#entrar"); $("navadm").hidden = !adm;
  if (h === "painel") loadPanel(); if (h === "admin") renderAdmin();
  var t = alvo && h === "inicio" && $(alvo); if (t) t.scrollIntoView(); else window.scrollTo(0, 0);
}
function temaUi() {
  var d = document.documentElement.getAttribute("data-theme") === "dark", b = $("tema");
  b.textContent = d ? "Claro" : "Escuro"; b.setAttribute("aria-label", d ? "Ativar modo claro" : "Ativar modo escuro"); b.setAttribute("aria-pressed", d ? "true" : "false");
}
function tema() {
  var t = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", t); try { localStorage.setItem("tema", t); } catch (e) {} temaUi();
}
async function contato(ev) {
  ev.preventDefault();
  var m = $("ct-st"), b = $("ct-btn"); m.className = ""; m.textContent = ""; b.disabled = true; b.textContent = "Enviando...";
  try {
    await api("/api/contato", "POST", { nome: $("ct-nome").value, email: $("ct-email").value, mensagem: $("ct-msg").value, site: $("ct-site").value });
    $("ct-nome").value = ""; $("ct-email").value = ""; $("ct-msg").value = "";
    m.className = "ok"; m.textContent = "Mensagem enviada! Obrigado pelo contato, responderei em breve.";
  } catch (e) { m.textContent = e.message; }
  b.disabled = false; b.textContent = "Enviar mensagem";
}
async function carregaDestaques() {
  try {
    var d = await api("/api/destaques"), box = $("spot-list"); box.textContent = "";
    d.items.forEach(function (x) {
      box.append(el("article", { class: "spotcard" }, [
        el("div", {}, [el("h3", { text: x.titulo }), x.setor ? el("p", { class: "sector", text: x.setor }) : null,
          x.ficticio ? el("p", { class: "nota" }, [el("strong", { text: "Dados fictícios: " }), document.createTextNode("criados para estudo e demonstração.")]) : null,
          el("p", { text: x.descricao }), https(x.link) ? el("a", { class: "btn", href: x.link, target: "_blank", rel: "noopener", text: "Abrir no Power BI" }) : null]),
        x.imagem ? el("img", { class: "shot", src: x.imagem, alt: "Captura do dashboard " + x.titulo }) : el("div", { class: "shot", text: "Sem imagem" })]));
    });
    $("destaque").hidden = !d.items.length;
  } catch (e) {}
}
async function entrar() {
  try { var d = await api("/api/login", "POST", { username: $("u").value, password: $("s").value }); me = d.user; $("s").value = ""; $("erro").textContent = ""; $("login-ok").textContent = ""; location.hash = "#painel"; route(); }
  catch (e) { $("erro").textContent = e.message; }
}
async function sair() { try { await api("/api/logout", "POST", {}); } catch (e) {} me = null; list = []; location.hash = "#inicio"; route(); }
async function esqueci() {
  var m = $("esq-msg"), b = $("esq-btn"); m.className = ""; m.textContent = ""; b.disabled = true;
  try { var d = await api("/api/esqueci", "POST", { email: $("fe").value }); m.className = "ok"; m.textContent = d.msg; }
  catch (e) { m.textContent = e.message; }
  b.disabled = false;
}
async function redefinir() {
  var m = $("red-msg"); m.textContent = "";
  if ($("n1").value !== $("n2").value) { m.textContent = "As senhas não são iguais."; return; }
  try {
    await api("/api/redefinir", "POST", { token: tokenReset, password: $("n1").value });
    tokenReset = ""; $("n1").value = ""; $("n2").value = ""; me = null;
    $("login-ok").textContent = "Senha alterada. Entre com a nova senha."; location.hash = "#entrar"; route();
  } catch (e) { m.textContent = e.message; }
}

// ---------- administração ----------
function field(w, label, key, o) {
  o = o || {}; var id = "a-" + key, i = o.ta ? el("textarea", { id: id, rows: o.rows || 3 }) : el("input", { id: id, type: o.type || "text", disabled: o.disabled });
  i.value = w[key] == null ? "" : w[key]; i.addEventListener("input", function () { w[key] = i.value; });
  return el("div", {}, [el("label", { for: id, text: label }), i]);
}
function checkbox(label, on, f) { var c = el("input", { type: "checkbox", checked: on, onchange: function () { f(c.checked); } }); return el("label", { class: "ck" }, [c, document.createTextNode(label)]); }
function checks(title, opts, sel, vazio) {
  var box = el("fieldset", { class: "chk" }, [el("legend", { text: title })]);
  if (!opts.length) box.append(el("p", { class: "muted none", text: vazio }));
  opts.forEach(function (o) { box.append(checkbox(o.nome, sel.indexOf(o.id) >= 0, function (on) { var k = sel.indexOf(o.id); if (on && k < 0) sel.push(o.id); if (!on && k >= 0) sel.splice(k, 1); })); });
  return box;
}
function fmtData(s) { return s ? s.split("-").reverse().join("/") : ""; }
function novaSenha() { var A = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return A[x % A.length]; }).join("") + "#7"; }
function apagar(chave, url, texto, volta) {
  var a = armed === chave;
  return btn(a ? "Confirmar exclusão" : "Excluir", async function () {
    if (!a) { armed = chave; renderAdmin(); return; }
    try { await api(url, "DELETE"); armed = null; await renderAdmin(); msg(texto); } catch (e) { msg(e.message, 1); } }, "danger");
}

function tabPerfil(b) {
  var d = Object.assign({}, cfg, { tel: tel });
  [["Nome", "nome"], ["Cargo", "cargo"], ["Cidade", "local"], ["Apresentação", "intro", 1], ["E-mail público", "email"], ["Telefone (só aparece depois do login)", "tel"], ["LinkedIn (https://...)", "linkedin"], ["GitHub (https://...)", "github"]].forEach(function (f) {
    b.append(field(d, f[0], f[1], { ta: f[2], rows: 4 }));
  });
  var fi = el("input", { id: "ph", type: "file", accept: "image/*", onchange: function () { if (fi.files[0]) shrink(fi.files[0], 700, function (u) { d.foto = u; pv.textContent = "Nova foto carregada. Clique em Salvar perfil."; }); } });
  var pv = el("p", { class: "muted small", text: d.foto ? "Foto atual mantida." : "Sem foto." });
  b.append(el("div", {}, [el("label", { for: "ph", text: "Foto profissional" }), fi, pv]));
  b.append(el("div", { class: "acts mt" }, [el("button", { type: "button", class: "btn", text: "Salvar perfil", onclick: async function () {
    try { cfg = await api("/api/admin/cfg", "PUT", d); tel = cfg.tel; delete cfg.tel; renderPub(); msg("Perfil salvo."); } catch (e) { msg(e.message, 1); } } }),
    d.foto ? btn("Remover foto", function () { d.foto = ""; pv.textContent = "Foto será removida ao salvar."; }, "danger") : null]));
}

async function tabUsers(b) {
  var r = await Promise.all([api("/api/admin/users"), api("/api/admin/grupos")]);
  var us = r[0].items, gs = r[1].items.filter(function (g) { return !g.sistema; }), gn = {};
  gs.forEach(function (g) { gn[g.id] = g.nome; });
  if (editId !== null) return formUser(b, us, gs);
  b.append(el("p", { class: "muted", text: "Quem pode entrar e o que cada um enxerga (pelos grupos de acesso). As senhas ficam protegidas no banco e não podem ser lidas por ninguém." }),
    el("div", { class: "acts" }, [el("button", { type: "button", class: "btn", text: "Novo usuário", onclick: function () { editId = 0; renderAdmin(); } })]), el("p"));
  us.forEach(function (u) {
    var eAdm = u.role === "admin", det = [u.username, u.email || "sem e-mail (não consegue recuperar a senha)"], st = [];
    if (u.empresa) det.push(u.empresa);
    if (eAdm) st.push("Administrador: grupo admin, todos os acessos");
    else st.push(u.grupos.length ? "Grupos: " + u.grupos.map(function (i) { return gn[i]; }).filter(Boolean).join(", ") : "Sem grupos (não vê nenhuma tela)");
    if (!u.ativo) st.push("INATIVO"); if (u.expira_em) st.push("válido até " + fmtData(u.expira_em));
    b.append(el("div", { class: "row" }, [el("span", { class: "info" }, [el("strong", { text: u.nome || u.username }), el("span", { class: "muted small", text: det.join(" · ") }), el("span", { class: "muted small", text: st.join(" · ") })]),
      el("span", { class: "acts" }, [btn("Editar", function () { editId = u.id; renderAdmin(); }), eAdm ? null : apagar("u" + u.id, "/api/admin/users/" + u.id, "Usuário excluído.")])]));
  });
}
function formUser(b, us, gs) {
  var u = us.find(function (x) { return x.id === editId; }), novo = !u, eAdm = !!u && u.role === "admin";
  var w = u ? { username: u.username, nome: u.nome, email: u.email || "", empresa: u.empresa, ativo: u.ativo, expira_em: u.expira_em || "", grupos: u.grupos.slice() }
            : { username: "", nome: "", email: "", empresa: "", ativo: true, expira_em: "", grupos: [] };
  var pbox = pwField("a-pw", "new-password"), pin = pbox.querySelector("input");
  b.append(el("div", { class: "form wide" }, [el("h3", { text: novo ? "Novo usuário" : "Editar usuário" }),
    el("div", { class: "grid2" }, [field(w, "Nome", "nome"), field(w, "Usuário (login)", "username", { disabled: !novo }), field(w, "E-mail (recebe o link para redefinir a senha)", "email", { type: "email" }), field(w, "Empresa", "empresa")]),
    el("label", { for: "a-pw", text: novo ? "Senha (8 a 72 caracteres)" : "Nova senha (deixe em branco para manter a atual)" }), pbox,
    el("div", { class: "acts mt" }, [btn("Gerar senha", function () { pin.value = novaSenha(); eyeState(pbox.querySelector(".eye"), true); })]),
    eAdm ? el("p", { class: "muted small mt", text: "Administrador: pertence ao grupo admin (todos os acessos), não tem validade e não pode ser desativado ou excluído." })
         : el("div", {}, [el("p"), checkbox("Usuário ativo (pode entrar)", w.ativo, function (on) { w.ativo = on; }), field(w, "Válido até (opcional; depois dessa data o acesso é bloqueado)", "expira_em", { type: "date" }),
             checks("Grupos de acesso", gs, w.grupos, "Nenhum grupo criado ainda. Crie na aba Grupos.")]),
    el("div", { class: "acts mt" }, [el("button", { type: "button", class: "btn", text: "Salvar usuário", onclick: async function () {
      var body = { nome: w.nome, username: w.username, email: w.email, empresa: w.empresa, password: pin.value, ativo: w.ativo, expira_em: w.expira_em, grupos: w.grupos };
      try { if (novo) await api("/api/admin/users", "POST", body); else await api("/api/admin/users/" + u.id, "PUT", body);
        var l = String(w.username).trim().toLowerCase(), senha = pin.value; editId = null; await renderAdmin();
        msg("Usuário salvo." + (senha ? " Login: " + l + " | senha: " + senha + ". Anote agora; depois disso a senha não pode ser consultada." : "")); }
      catch (e) { msg(e.message, 1); } } }),
      btn("Cancelar", function () { editId = null; renderAdmin(); })])]));
}

async function tabGrupos(b) {
  var r = await api("/api/admin/grupos"), gs = r.items;
  if (editId !== null) return formGrupo(b, gs, r.telas);
  b.append(el("p", { class: "muted", text: "O grupo define quais telas quem pertence a ele enxerga. Um usuário pode estar em vários grupos (por exemplo, um por área). Os grupos de cada usuário são escolhidos na aba Usuários. O grupo admin é fixo: só o usuário admin pertence a ele e vê tudo." }),
    el("div", { class: "acts" }, [el("button", { type: "button", class: "btn", text: "Novo grupo", onclick: function () { editId = 0; renderAdmin(); } })]), el("p"));
  gs.forEach(function (g) {
    b.append(el("div", { class: "row" }, [el("span", { class: "info" }, [el("strong", { text: g.nome + (g.sistema ? " (fixo)" : "") }), g.descricao ? el("span", { class: "muted small", text: g.descricao }) : null,
      el("span", { class: "muted small", text: g.sistema ? "Todas as telas · 1 usuário" : g.telas.length + " tela(s) · " + g.membros + " usuário(s)" })]),
      g.sistema ? null : el("span", { class: "acts" }, [btn("Editar", function () { editId = g.id; renderAdmin(); }), apagar("g" + g.id, "/api/admin/grupos/" + g.id, "Grupo excluído. Quem estava nele perdeu o acesso concedido por ele.")])]));
  });
}
function formGrupo(b, gs, ts) {
  var g = gs.find(function (x) { return x.id === editId; }), novo = !g;
  var w = g ? { nome: g.nome, descricao: g.descricao, telas: g.telas.slice() } : { nome: "", descricao: "", telas: [] };
  var dd = ts.filter(function (t) { return t.tipo === "dashboard"; }), pg = ts.filter(function (t) { return t.tipo !== "dashboard"; });
  b.append(el("div", { class: "form wide" }, [el("h3", { text: novo ? "Novo grupo" : "Editar grupo" }), field(w, "Nome do grupo (por exemplo: Vendas, RH, Financeiro)", "nome"), field(w, "Descrição (opcional)", "descricao"),
    checks("Dashboards que o grupo pode ver", dd, w.telas, "Nenhum dashboard cadastrado ainda."),
    pg.length ? checks("Outras telas do sistema", pg, w.telas, "") : null,
    el("div", { class: "acts mt" }, [el("button", { type: "button", class: "btn", text: "Salvar grupo", onclick: async function () {
      try { if (novo) await api("/api/admin/grupos", "POST", w); else await api("/api/admin/grupos/" + g.id, "PUT", w); editId = null; await renderAdmin(); msg("Grupo salvo."); } catch (e) { msg(e.message, 1); } } }),
      btn("Cancelar", function () { editId = null; renderAdmin(); })])]));
}

async function tabDash(b) {
  var r = await Promise.all([api("/api/admin/dashboards"), api("/api/admin/grupos")]);
  var ds = r[0].items, gs = r[1].items.filter(function (g) { return !g.sistema; }), gn = {};
  gs.forEach(function (g) { gn[g.id] = g.nome; });
  if (editId !== null) return formDash(b, ds, gs);
  var move = async function (id, dir) { try { await api("/api/admin/dashboards/" + id + "/move", "POST", { dir: dir }); renderAdmin(); } catch (e) { msg(e.message, 1); } };
  b.append(el("p", { class: "muted", text: "Cadastre, edite ou exclua os dashboards. Cada dashboard só aparece para os grupos marcados nele (o admin vê todos)." }),
    el("div", { class: "acts" }, [el("button", { type: "button", class: "btn", text: "Novo dashboard", onclick: function () { editId = 0; renderAdmin(); } })]), el("p"));
  if (!ds.length) b.append(el("p", { class: "muted", text: "Nenhum dashboard cadastrado ainda." }));
  ds.forEach(function (d) {
    var gx = d.grupos.map(function (i) { return gn[i]; }).filter(Boolean);
    b.append(el("div", { class: "row" }, [el("span", { class: "info" }, [el("strong", { text: d.titulo + (d.setor ? " · " + d.setor : "") }), el("span", { class: "muted small", text: (gx.length ? "Grupos: " + gx.join(", ") : "Nenhum grupo marcado: só o admin vê") + (d.publico ? " · ABERTO na página inicial" : "") })]),
      el("span", { class: "acts" }, [btn("Subir", function () { move(d.id, -1); }), btn("Descer", function () { move(d.id, 1); }), btn("Editar", function () { editId = d.id; renderAdmin(); }),
        apagar("d" + d.id, "/api/admin/dashboards/" + d.id, "Dashboard excluído.")])]));
  });
}
function formDash(b, ds, gs) {
  var d = ds.find(function (x) { return x.id === editId; }), novo = !d;
  var w = d ? { titulo: d.titulo, setor: d.setor, descricao: d.descricao, link: d.link, imagem: d.imagem, ficticio: d.ficticio, publico: !!d.publico, grupos: d.grupos.slice() }
            : { titulo: "", setor: "", descricao: "", link: "", imagem: "", ficticio: true, publico: false, grupos: [] };
  var pv = el("p", { class: "muted small", text: w.imagem ? "Imagem atual mantida." : "Sem imagem." });
  var fi = el("input", { id: "a-img", type: "file", accept: "image/*", onchange: function () { if (fi.files[0]) shrink(fi.files[0], 1280, function (u) { w.imagem = u; pv.textContent = "Nova imagem carregada."; }); } });
  b.append(el("div", { class: "form wide" }, [el("h3", { text: novo ? "Novo dashboard" : "Editar dashboard" }), field(w, "Título", "titulo"), field(w, "Setor da empresa", "setor"),
    field(w, "Descrição (problema, indicadores, o que a análise mostrou)", "descricao", { ta: 1, rows: 4 }), field(w, "Link do Power BI (https://)", "link"),
    el("label", { for: "a-img", text: "Captura de tela" }), fi, pv, el("p"), checkbox("Este dashboard usa dados fictícios (mostra o aviso ao visitante)", w.ficticio, function (on) { w.ficticio = on; }),
    checkbox("Mostrar na página inicial, aberto a todos (sem login)", w.publico, function (on) { w.publico = on; }), el("p", { class: "muted small", text: "Se marcado, qualquer visitante vê o título, a descrição, a imagem e o link deste dashboard." }),
    checks("Grupos com acesso a este dashboard", gs, w.grupos, "Nenhum grupo criado ainda. Crie na aba Grupos; sem grupos, só o admin vê este dashboard."),
    el("div", { class: "acts mt" }, [el("button", { type: "button", class: "btn", text: "Salvar dashboard", onclick: async function () {
      try { if (novo) await api("/api/admin/dashboards", "POST", w); else await api("/api/admin/dashboards/" + d.id, "PUT", w); editId = null; await renderAdmin(); msg("Dashboard salvo."); } catch (e) { msg(e.message, 1); } } }),
      btn("Cancelar", function () { editId = null; renderAdmin(); })])]));
}
async function tabMsgs(b) {
  var r = await api("/api/admin/mensagens");
  b.append(el("p", { class: "muted", text: "Mensagens enviadas pelo formulário de contato. Todas ficam salvas aqui, mesmo que o e-mail não tenha sido enviado." }));
  if (!r.items.length) b.append(el("p", { class: "muted", text: "Nenhuma mensagem ainda." }));
  r.items.forEach(function (m) {
    b.append(el("div", { class: "row" }, [el("span", { class: "info" }, [el("strong", { text: m.nome }),
      el("span", { class: "muted small", text: m.email + " · " + new Date(m.criado_em).toLocaleString("pt-BR") + " · " + (m.enviado ? "e-mail enviado" : "e-mail NÃO enviado") }), el("span", { class: "txt", text: m.texto })]),
      el("span", { class: "acts" }, [el("a", { class: "sm", href: "mailto:" + m.email, text: "Responder" }), apagar("m" + m.id, "/api/admin/mensagens/" + m.id, "Mensagem excluída.")])]));
  });
}
async function renderAdmin() {
  var b = $("adm"); b.textContent = ""; msg("");
  b.append(el("div", { class: "tabs" }, [["perfil", "Perfil"], ["users", "Usuários"], ["grupos", "Grupos"], ["dash", "Dashboards"], ["msgs", "Mensagens"]].map(function (x) {
    return el("button", { type: "button", "aria-pressed": tab === x[0] ? "true" : "false", text: x[1], onclick: function () { tab = x[0]; armed = null; editId = null; renderAdmin(); } }); })));
  var c = el("div"); b.append(c);
  try { if (tab === "perfil") { tel = tel || (await api("/api/dashboards")).tel || ""; tabPerfil(c); } else if (tab === "users") await tabUsers(c); else if (tab === "grupos") await tabGrupos(c); else if (tab === "msgs") await tabMsgs(c); else await tabDash(c); }
  catch (e) { if (e.status === 401) { me = null; route(); } else msg(e.message, 1); }
}

$("entrar").addEventListener("click", entrar);
$("s").addEventListener("keydown", function (ev) { if (ev.key === "Enter") entrar(); });
$("esq-btn").addEventListener("click", esqueci);
$("fe").addEventListener("keydown", function (ev) { if (ev.key === "Enter") esqueci(); });
$("red-btn").addEventListener("click", redefinir);
$("n2").addEventListener("keydown", function (ev) { if (ev.key === "Enter") redefinir(); });
$("tema").addEventListener("click", tema); temaUi();
$("ct-form").addEventListener("submit", contato);
window.addEventListener("hashchange", route);
(async function () {
  try { var r = await Promise.all([api("/api/public"), api("/api/me")]); cfg = r[0]; me = r[1].user; } catch (e) { cfg = { nome: "José Carlos Ribeiro dos Santos", cargo: "", local: "", intro: "", email: "" }; }
  renderPub(); route(); carregaDestaques();
})();
})();
