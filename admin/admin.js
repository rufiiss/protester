// =====================================================================
// ProTestEr · админ-панель (с поддержкой загрузки файлов)
// =====================================================================
const SB_URL = "https://fpudfywdusuxptivtykg.supabase.co";
const SB_KEY = "sb_publishable_bXjpOWUI8haiuK4o21rMQw_-vTD4I0z";
const VIEW_ACTION = "Открыл страницу";

const TABLES = {
    event_logs:      { label: "Журнал событий",     cols: ["visitor_id", "user_name", "page", "action", "device", "country", "city"], title: "action",       lines: ["user_name", "page", "device", "city"],          search: ["user_name", "page", "action", "visitor_id"] },
    tests:           { label: "Результаты тестов",  cols: ["test_id", "test_title", "fio", "birth_date", "result_title"],            title: "result_title", lines: ["fio", "test_title", "birth_date"],              search: ["fio", "test_title", "result_title"] },
    scream_wall:     { label: "Стена крика",        cols: ["message", "author_name", "visitor_id", "hugs", "relatable", "file_url"],  title: "message",      lines: ["author_name", "hugs", "relatable"],             search: ["message", "author_name"], num: ["hugs", "relatable"] },
    scream_comments: { label: "Ответы со стены",    cols: ["post_id", "visitor_id", "message"],                                       title: "message",      lines: ["post_id", "visitor_id"],                        search: ["message"] },
    author_messages: { label: "Мысли автора",       cols: ["topic", "message", "contact", "visitor_id", "file_url"],                  title: "message",      lines: ["topic", "contact"],                             search: ["message", "topic", "contact"] },
    thought_comments:{ label: "Комментарии к мыслям", cols: ["thought_id", "user_name", "emoji", "message", "visitor_id", "file_url"],  title: "message",      lines: ["user_name", "emoji", "thought_id"],             search: ["message", "user_name", "emoji"] },
    dossiers:        { label: "Досье",              cols: ["visitor_id", "fio", "birth_date", "instagram", "telegram", "ai_summary"], title: "fio",          lines: ["birth_date", "instagram", "telegram"],          search: ["fio", "instagram", "telegram"] }
};
const READONLY = ["id", "created_at"];
const PAGE_SIZE = 25;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function plural(n, f) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return f[2];
    if (b > 1 && b < 5) return f[1];
    if (b === 1) return f[0];
    return f[2];
}
function fmtDT(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}
function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "только что";
    if (s < 3600) return Math.floor(s / 60) + " мин назад";
    if (s < 86400) return Math.floor(s / 3600) + " ч назад";
    if (s < 86400 * 30) return Math.floor(s / 86400) + " дн назад";
    return fmtDT(iso);
}
const shortId = id => (id ? String(id).replace(/^user_/, "").slice(0, 6) : "—");
const place = e => [e.city, e.country].filter(Boolean).join(", ");
const isMobileDev = d => /Телефон/i.test(d || "");

let toastTimer;
function toast(msg, bad = false) {
    const t = $("#toast");
    t.textContent = msg;
    t.className = "toast" + (bad ? " bad" : "");
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), bad ? 5000 : 2200);
}

// =====================================================================
// УНИВЕРСАЛЬНАЯ ЗАГРУЗКА ФАЙЛОВ В SUPABASE STORAGE
// =====================================================================
async function uploadFileToSupabase(fileObj) {
    if (!fileObj) return null;
    const ext = fileObj.name.split('.').pop();
    const fileName = `admin_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;
    const filePath = `uploads/${fileName}`;

    const token = (session && session.access_token) ? session.access_token : SB_KEY;

    const res = await fetch(`${SB_URL}/storage/v1/object/protester_uploads/${filePath}`, {
        method: "POST",
        headers: {
            "apikey": SB_KEY,
            "Authorization": "Bearer " + token,
            "Content-Type": fileObj.type || "application/octet-stream"
        },
        body: fileObj
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Ошибка загрузки файла (${res.status}): ${errText}`);
    }
    return `${SB_URL}/storage/v1/object/public/protester_uploads/${filePath}`;
}

// ---------------------------------------------------------------------
// Авторизация
// ---------------------------------------------------------------------
const SESSION_KEY = "pt_admin_session";
let session = null;

function loadSession() {
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { session = null; }
}
function saveSession(s) {
    session = s;
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
}
function packSession(j) {
    return {
        access_token: j.access_token,
        refresh_token: j.refresh_token,
        expires_at: Date.now() + (j.expires_in || 3600) * 1000,
        email: (j.user && j.user.email) || (session && session.email) || ""
    };
}
async function authRequest(grant, body) {
    const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=${grant}`, {
        method: "POST",
        headers: { apikey: SB_KEY, "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Ошибка входа");
    return j;
}
async function refreshSession() {
    if (!session || !session.refresh_token) throw new Error("Нужно войти заново");
    const j = await authRequest("refresh_token", { refresh_token: session.refresh_token });
    saveSession(packSession(j));
}
async function logout() {
    try {
        if (session) await fetch(`${SB_URL}/auth/v1/logout`, { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + session.access_token } });
    } catch (e) {}
    saveSession(null);
    showLogin();
}

async function api(path, { method = "GET", body, headers = {}, count = false, range } = {}, retried = false) {
    if (!session) throw new Error("Нужно войти");
    if (session.expires_at - Date.now() < 60000) { try { await refreshSession(); } catch (e) { logout(); throw e; } }

    const h = { apikey: SB_KEY, Authorization: "Bearer " + session.access_token, ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (count) h.Prefer = "count=exact";
    if (range) { h["Range-Unit"] = "items"; h.Range = `${range[0]}-${range[1]}`; }

    const r = await fetch(`${SB_URL}/rest/v1/${path}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });

    if (r.status === 401 && !retried) {
        try { await refreshSession(); } catch (e) { logout(); throw new Error("Сессия истекла"); }
        return api(path, { method, body, headers, count, range }, true);
    }
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok && r.status !== 206) {
        const msg = (data && (data.message || data.error_description || data.hint)) || `Ошибка ${r.status}`;
        const err = new Error(msg);
        err.status = r.status;
        err.code = data && data.code;
        throw err;
    }
    let total = null;
    const cr = r.headers.get("content-range");
    if (cr && cr.includes("/")) { const t = cr.split("/")[1]; if (t !== "*") total = Number(t); }
    return { data, total };
}

function openSheet(title, html) {
    $("#sheet-title").textContent = title;
    $("#sheet-body").innerHTML = html;
    $("#sheet").hidden = false;
    $("#sheet-backdrop").hidden = false;
    document.body.style.overflow = "hidden";
    $("#sheet-body").scrollTop = 0;
    return $("#sheet-body");
}
function closeSheet() {
    $("#sheet").hidden = true;
    $("#sheet-backdrop").hidden = true;
    document.body.style.overflow = "";
}

let currentView = "stats";
const state = { period: 7, events: null, eventsPeriod: null };

function showLogin() {
    $("#app").hidden = true;
    $("#login").hidden = false;
    closeSheet();
}
function showApp() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    const v = (location.hash || "").replace("#", "");
    go(["stats", "visitors", "music", "content", "data"].includes(v) ? v : "stats");
}
function go(view) {
    currentView = view;
    history.replaceState(null, "", "#" + view);
    $$("#nav button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    window.scrollTo(0, 0);
    ({ stats: renderStats, visitors: renderVisitors, music: renderMusic, content: renderContent, data: renderData })[view]();
}

$("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $("#login-btn"), err = $("#login-error");
    err.hidden = true;
    btn.disabled = true; btn.textContent = "Входим…";
    try {
        const j = await authRequest("password", { email: $("#login-email").value.trim(), password: $("#login-pass").value });
        saveSession(packSession(j));
        $("#login-pass").value = "";
        showApp();
    } catch (ex) {
        err.textContent = /invalid login/i.test(ex.message) ? "Неверный логин или пароль" : ex.message;
        err.hidden = false;
    }
    btn.disabled = false; btn.textContent = "Войти";
});
$("#btn-logout").addEventListener("click", logout);
$("#nav").addEventListener("click", e => { const b = e.target.closest("button[data-view]"); if (b) go(b.dataset.view); });
$("#btn-reload").addEventListener("click", () => { state.events = null; go(currentView); });
$("#sheet-close").addEventListener("click", closeSheet);
$("#sheet-backdrop").addEventListener("click", closeSheet);
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
// на телефоне прячем нижнее меню, пока открыта клавиатура
document.addEventListener("focusin", e => { if (innerWidth < 900 && e.target.matches("input:not([type=file]), textarea, select")) document.body.classList.add("typing"); });
document.addEventListener("focusout", () => document.body.classList.remove("typing"));

const main = $("#main");
const loadingHTML = '<div class="loading">Загрузка…</div>';
const errHTML = e => `<div class="err-box">${esc(e.message)}</div>`;

async function withSpin(fn) {
    const b = $("#btn-reload");
    b.classList.add("spin");
    try { return await fn(); } finally { b.classList.remove("spin"); }
}

async function loadEvents(days) {
    if (state.events && state.eventsPeriod === days) return state.events;
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));
    let all = [], offset = 0;
    const step = 1000, cap = 20000;
    while (offset < cap) {
        const { data } = await api(`event_logs?select=*&created_at=gte.${encodeURIComponent(since.toISOString())}&order=created_at.desc`, { range: [offset, offset + step - 1] });
        all = all.concat(data || []);
        if (!data || data.length < step) break;
        offset += step;
    }
    state.events = all;
    state.eventsPeriod = days;
    return all;
}

function periodChips(selected) {
    const opts = [[1, "Сегодня"], [7, "7 дней"], [30, "30 дней"], [90, "90 дней"]];
    return `<div class="chips">${opts.map(([v, l]) => `<button class="chip ${v === selected ? "active" : ""}" data-period="${v}">${l}</button>`).join("")}</div>`;
}

// ---------------------------------------------------------------------
// 📊 СТАТИСТИКА
// ---------------------------------------------------------------------
async function renderStats() {
    main.innerHTML = `<h1 class="page-title">Статистика</h1>${periodChips(state.period)}<div id="stats-body">${loadingHTML}</div>`;
    main.querySelector(".chips").onclick = e => {
        const b = e.target.closest("[data-period]");
        if (!b) return;
        state.period = Number(b.dataset.period);
        renderStats();
    };
    const body = $("#stats-body");
    try {
        const events = await withSpin(() => loadEvents(state.period));
        if (!events.length) { body.innerHTML = '<div class="empty">За этот период событий нет.</div>'; return; }
        body.innerHTML = statsHTML(events, state.period);
        bindChart(events, state.period);
    } catch (e) { body.innerHTML = errHTML(e); }
}

function buckets(events, days) {
    const views = events.filter(e => e.action === VIEW_ACTION);
    const list = [];
    const now = new Date();
    if (days === 1) {
        for (let h = 0; h < 24; h++) list.push({ key: String(h), label: pad(h) + ":00", views: 0, vis: new Set() });
        views.forEach(e => { const b = list[new Date(e.created_at).getHours()]; b.views++; b.vis.add(e.visitor_id); });
    } else {
        const map = {};
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(now); d.setDate(now.getDate() - i);
            const b = { key: dayKey(d), label: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`, views: 0, vis: new Set() };
            map[b.key] = b; list.push(b);
        }
        views.forEach(e => { const b = map[dayKey(new Date(e.created_at))]; if (b) { b.views++; b.vis.add(e.visitor_id); } });
    }
    return list;
}

function topList(items, n = 8) {
    const m = {};
    items.forEach(k => { if (k) m[k] = (m[k] || 0) + 1; });
    const arr = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
    const max = arr.length ? arr[0][1] : 1;
    if (!arr.length) return '<div class="muted small-text">Нет данных</div>';
    return `<ul class="rank">${arr.map(([k, v]) => `<li style="--w:${(v / max * 100).toFixed(0)}%"><span>${esc(k)}</span><b>${v}</b></li>`).join("")}</ul>`;
}

function statsHTML(events, days) {
    const views = events.filter(e => e.action === VIEW_ACTION);
    const visitors = new Set(events.map(e => e.visitor_id));
    const phoneVis = new Set(events.filter(e => isMobileDev(e.device)).map(e => e.visitor_id));
    const phoneShare = visitors.size ? Math.round(phoneVis.size / visitors.size * 100) : 0;
    const hasGeo = events.some(e => e.country || e.city);

    const geoBlock = hasGeo
        ? `<div class="card"><h3>🌍 Откуда заходят</h3>${topList(views.map(e => place(e)))}</div>`
        : `<div class="card"><h3>🌍 Откуда заходят</h3><div class="notice">Геолокация пока не собирается.</div></div>`;

    const feed = events.slice(0, 40).map(e => `
        <li>
            <span class="who">${esc(e.user_name || "Аноним")} <span class="muted">#${esc(shortId(e.visitor_id))}</span></span>
            <span>${esc(e.action)} — <b>${esc(e.page || "")}</b></span>
            <span class="meta">${esc(e.device || "")}${place(e) ? " · " + esc(place(e)) : ""} · ${esc(ago(e.created_at))}</span>
        </li>`).join("");

    return `
    <div class="kpis">
        <div class="kpi"><b>${views.length}</b><span>${plural(views.length, ["просмотр", "просмотра", "просмотров"])}</span></div>
        <div class="kpi"><b>${visitors.size}</b><span>${plural(visitors.size, ["посетитель", "посетителя", "посетителей"])}</span></div>
        <div class="kpi"><b>${events.length}</b><span>${plural(events.length, ["событие", "события", "событий"])}</span></div>
        <div class="kpi"><b>${phoneShare}%</b><span>заходят с телефона</span></div>
    </div>
    <div class="card">
        <h3>${days === 1 ? "Просмотры по часам" : "Просмотры по дням"}</h3>
        <div class="chart-wrap"><svg id="chart" class="chart" preserveAspectRatio="none"></svg></div>
        <div class="chart-axis" id="chart-axis"></div>
        <div class="chart-cap" id="chart-cap">Нажми на столбик — увидишь цифры.</div>
    </div>
    <div class="grid2">
        <div class="card"><h3>📄 Популярные страницы</h3>${topList(views.map(e => e.page))}</div>
        ${geoBlock}
        <div class="card"><h3>📱 Устройства</h3>${topList(views.map(e => e.device), 4)}</div>
        <div class="card"><h3>🖱️ Что делают</h3>${topList(events.filter(e => e.action !== VIEW_ACTION).map(e => e.action))}</div>
    </div>
    <div class="card"><h3>🕒 Последние события</h3><ul class="feed">${feed}</ul></div>`;
}

function bindChart(events, days) {
    const data = buckets(events, days);
    const svg = $("#chart");
    const n = data.length;
    const max = Math.max(1, ...data.map(b => b.views));
    const W = n * 10;
    let bars = "", pts = [], hits = "";
    data.forEach((b, i) => {
        const h = b.views / max * 88;
        bars += `<rect class="bar" data-i="${i}" x="${i * 10 + 1.5}" y="${96 - h}" width="7" height="${Math.max(h, b.views ? 1.5 : 0)}" rx="1.5"/>`;
        pts.push(`${i * 10 + 5},${96 - b.vis.size / max * 88}`);
        hits += `<rect class="hit" data-i="${i}" x="${i * 10}" y="0" width="10" height="100"/>`;
    });
    svg.setAttribute("viewBox", `0 0 ${W} 100`);
    svg.innerHTML = `${bars}<polyline class="line" points="${pts.join(" ")}"/>${hits}`;

    const mid = data[Math.floor(n / 2)];
    $("#chart-axis").innerHTML = `<span>${esc(data[0].label)}</span><span>${esc(mid.label)}</span><span>${esc(data[n - 1].label)}</span>`;

    const show = i => {
        const b = data[i];
        $$(".bar", svg).forEach(r => r.classList.toggle("sel", Number(r.dataset.i) === i));
        $("#chart-cap").innerHTML = `<b>${esc(b.label)}</b>: ${b.views} просмотров, ${b.vis.size} посетителей`;
    };
    svg.addEventListener("click", e => { const t = e.target.closest("[data-i]"); if (t) show(Number(t.dataset.i)); });
    show(n - 1);
}

// ---------------------------------------------------------------------
// 👥 ПОСЕТИТЕЛИ
// ---------------------------------------------------------------------
let visitorQuery = "", visitorDev = "", visitorGeo = "";
async function renderVisitors() {
    main.innerHTML = `<h1 class="page-title">Посетители</h1>${periodChips(state.period)}
        <div class="toolbar"><input type="search" id="v-search" placeholder="🔍 Поиск по имени, городу, ID" value="${esc(visitorQuery)}">
            <select id="v-dev"><option value="">Все устройства</option><option value="Телефон">📱 Телефон</option><option value="Компьютер">💻 Компьютер</option></select>
            <select id="v-geo"></select></div>
        <div id="v-body">${loadingHTML}</div>`;
    main.querySelector(".chips").onclick = e => {
        const b = e.target.closest("[data-period]");
        if (!b) return;
        state.period = Number(b.dataset.period);
        renderVisitors();
    };
    try {
        const events = await withSpin(() => loadEvents(state.period));
        const map = {};
        events.forEach(e => {
            const v = map[e.visitor_id] || (map[e.visitor_id] = { id: e.visitor_id, name: "", device: e.device, last: e.created_at, first: e.created_at, events: 0, views: 0, place: "", country: "" });
            if (!v.name && e.user_name && e.user_name !== "Аноним") v.name = e.user_name;
            if (!v.place && place(e)) v.place = place(e);
            if (!v.country && e.country) v.country = e.country;
            v.first = e.created_at;
            v.events++;
            if (e.action === VIEW_ACTION) v.views++;
        });
        const list = Object.values(map);

        const draw = () => {
            const q = visitorQuery.trim().toLowerCase();
            const f = list.filter(v => (!q || `${v.name} ${v.place} ${v.id}`.toLowerCase().includes(q)) && (!visitorDev || (v.device || "").includes(visitorDev)) && (!visitorGeo || v.country === visitorGeo));
            $("#v-body").innerHTML = f.length
                ? `<div class="muted small-text" style="margin-bottom:8px">${f.length} посетителей</div>
                   <div class="rows">${f.slice(0, 150).map(v => `
                    <button class="row-card" data-id="${esc(v.id)}">
                        <div class="row-title">${esc(v.name || "Гость")} <span class="muted">#${esc(shortId(v.id))}</span></div>
                        <div class="row-line">${esc(v.device || "")}${v.place ? " · " + esc(v.place) : ""}</div>
                        <div class="row-line"><b>${v.views}</b> просмотров · ${v.events} действий</div>
                        <div class="row-date">был(а): ${esc(ago(v.last))}</div>
                    </button>`).join("")}</div>`
                : '<div class="empty">Никого не найдено.</div>';
        };
        const countries = [...new Set(list.map(v => v.country).filter(Boolean))].sort();
        $("#v-geo").innerHTML = '<option value="">Все страны</option>' + countries.map(c => `<option ${c === visitorGeo ? "selected" : ""}>${esc(c)}</option>`).join("");
        $("#v-dev").value = visitorDev;
        $("#v-dev").onchange = e => { visitorDev = e.target.value; draw(); };
        $("#v-geo").onchange = e => { visitorGeo = e.target.value; draw(); };
        draw();
        $("#v-search").oninput = e => { visitorQuery = e.target.value; draw(); };
        $("#v-body").onclick = e => {
            const c = e.target.closest("[data-id]");
            if (!c) return;
            const v = map[c.dataset.id];
            const evs = events.filter(x => x.visitor_id === v.id).slice(0, 120);
            openSheet(v.name || "Гость", `
                <div class="ro">ID: ${esc(v.id)}<br>${esc(v.device || "")}</div>
                <ul class="timeline">${evs.map(x => `<li>${esc(x.action)} — <b>${esc(x.page || "")}</b><small>${esc(fmtDT(x.created_at))}</small></li>`).join("")}</ul>`);
        };
    } catch (e) { $("#v-body").innerHTML = errHTML(e); }
}

// ---------------------------------------------------------------------
// 🗄️ БАЗА ДАННЫХ
// ---------------------------------------------------------------------
let dataTable = "event_logs";
function renderData() {
    main.innerHTML = `<h1 class="page-title">База данных</h1>
        <div class="chips" id="t-chips">${Object.entries(TABLES).map(([k, t]) => `<button class="chip ${k === dataTable ? "active" : ""}" data-t="${k}">${esc(t.label)}</button>`).join("")}</div>
        <div id="t-root"></div>`;
    $("#t-chips").onclick = e => {
        const b = e.target.closest("[data-t]");
        if (!b) return;
        dataTable = b.dataset.t;
        $$("#t-chips .chip").forEach(c => c.classList.toggle("active", c === b));
        mountTable($("#t-root"), dataTable);
    };
    mountTable($("#t-root"), dataTable);
}

function mountTable(root, table) {
    const cfg = TABLES[table];
    const st = { page: 0, q: "", rows: [], total: 0, orderBy: "created_at" };
    root.innerHTML = `
        <div class="toolbar">
            <input type="search" class="t-search" placeholder="🔍 Поиск по таблице…" value="${esc(st.q)}">
            <button class="btn t-csv" title="Скачать CSV">⬇ CSV</button>
            <button class="btn primary t-add">+ Добавить</button>
        </div>
        <div class="t-list">${loadingHTML}</div>
        <div class="pager"></div>`;
    const list = $(".t-list", root), pager = $(".pager", root);

    const load = async () => {
        list.innerHTML = loadingHTML;
        let path = `${table}?select=*&order=${st.orderBy}.desc`;
        const q = st.q.replace(/[,()*%]/g, " ").trim();
        if (q) path += `&or=(${cfg.search.map(c => `${c}.ilike.*${encodeURIComponent(q)}*`).join(",")})`;
        try {
            let res = await withSpin(() => api(path, { count: true, range: [st.page * PAGE_SIZE, st.page * PAGE_SIZE + PAGE_SIZE - 1] }));
            st.rows = res.data || [];
            st.total = res.total ?? st.rows.length;
            draw();
        } catch (e) { list.innerHTML = errHTML(e); pager.innerHTML = ""; }
    };

    const draw = () => {
        if (!st.rows.length) {
            list.innerHTML = `<div class="empty">${st.q ? "Ничего не найдено." : "Таблица пуста."}</div>`;
        } else {
            list.innerHTML = `<div class="rows">${st.rows.map((r, i) => {
                const title = r[cfg.title];
                const lines = cfg.lines.filter(k => r[k] !== undefined && r[k] !== null && r[k] !== "")
                    .map(k => `<div class="row-line"><b>${esc(k)}:</b> ${esc(r[k])}</div>`).join("");
                const imgThumb = r.file_url ? `<div style="margin-top:6px;"><img src="${esc(r.file_url)}" style="max-height:80px; border-radius:4px;"></div>` : "";
                return `<button class="row-card" data-i="${i}">
                    <div class="row-title">${esc(title ?? "(пусто)")}</div>${lines}${imgThumb}
                    <div class="row-date">${esc(fmtDT(r.created_at))}${r.id !== undefined ? " · id " + esc(r.id) : ""}</div></button>`;
            }).join("")}</div>`;
        }
        const pages = Math.max(1, Math.ceil(st.total / PAGE_SIZE));
        pager.innerHTML = `<button class="btn small" data-p="-1" ${st.page === 0 ? "disabled" : ""}>← Назад</button>
            <span class="muted small-text">${st.page + 1} / ${pages} · всего ${st.total}</span>
            <button class="btn small" data-p="1" ${st.page + 1 >= pages ? "disabled" : ""}>Далее →</button>`;
    };

    pager.onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; st.page += Number(b.dataset.p); window.scrollTo(0, 0); load(); };
    let t;
    const searchInput = $(".t-search", root);
    searchInput.oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; st.page = 0; load(); }, 350); };
    list.onclick = e => { const c = e.target.closest("[data-i]"); if (c) openRowEditor(table, st.rows[Number(c.dataset.i)], load, st.rows); };
    $(".t-csv", root).onclick = () => exportCSV(table, st.q).catch(ex => toast(ex.message, true));
    $(".t-add", root).onclick = () => openRowEditor(table, null, load, st.rows);
    load();
}

async function exportCSV(table, q) {
    const cfg = TABLES[table];
    let path = `${table}?select=*&order=created_at.desc`;
    const qq = (q || "").replace(/[,()*%]/g, " ").trim();
    if (qq) path += `&or=(${cfg.search.map(c => `${c}.ilike.*${encodeURIComponent(qq)}*`).join(",")})`;
    let all = [], off = 0;
    while (off < 10000) {
        const { data } = await api(path, { range: [off, off + 999] });
        all = all.concat(data || []);
        if (!data || data.length < 1000) break;
        off += 1000;
    }
    if (!all.length) return toast("Нечего экспортировать", true);
    const keys = [...new Set(all.flatMap(r => Object.keys(r)))];
    const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "\ufeff" + [keys.map(cell).join(","), ...all.map(r => keys.map(k => cell(r[k])).join(","))].join("\n");
    const el = document.createElement("a");
    el.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    el.download = `${table}_${dayKey(new Date())}.csv`;
    el.click();
    toast(`Выгружено: ${all.length}`);
}

function openRowEditor(table, row, onDone, sample = []) {
    const cfg = TABLES[table];
    const isNew = !row;
    const rawKeys = sample.length
        ? [...new Set([...cfg.cols, ...Object.keys(sample[0]), ...(row ? Object.keys(row) : [])])]
        : cfg.cols;
    const keys = rawKeys.filter(k => !READONLY.includes(k));

    const fields = keys.map(k => {
        const v = row ? row[k] : "";
        if (k === "file_url") {
            return `<label class="field"><span>Прикрепить картинку / файл</span>
                <input type="file" id="editor-file-input" accept="image/*" style="margin-bottom:6px;">
                <input type="text" data-k="file_url" value="${esc(v ?? "")}" placeholder="Или прямая ссылка на файл">
                ${v ? `<div style="margin-top:6px;"><img src="${esc(v)}" style="max-height:100px; border-radius:4px;"></div>` : ""}
            </label>`;
        }
        const s = v !== null && typeof v === "object" ? JSON.stringify(v, null, 2) : (v ?? "");
        const rows = Math.min(10, Math.max(1, Math.ceil(String(s).length / 38)));
        return `<label class="field"><span>${esc(k)}</span><textarea data-k="${esc(k)}" rows="${rows}">${esc(s)}</textarea></label>`;
    }).join("");

    const body = openSheet(isNew ? `Новая запись · ${cfg.label}` : cfg.label, `
        ${isNew ? "" : `<div class="ro">id: ${esc(row.id)} · создано: ${esc(fmtDT(row.created_at))}</div>`}
        <form id="row-form">${fields}
            <p class="form-error" id="row-error" hidden></p>
            <div class="sheet-actions">
                ${isNew ? "" : '<button type="button" class="btn danger" id="row-del">Удалить</button>'}
                <button type="submit" class="btn primary" id="row-save">${isNew ? "Добавить" : "Сохранить"}</button>
            </div>
        </form>`);

    const err = $("#row-error", body);
    const fail = m => { err.textContent = m; err.hidden = false; };

    $("#row-form", body).onsubmit = async e => {
        e.preventDefault();
        err.hidden = true;
        const btn = $("#row-save", body);
        btn.disabled = true; btn.textContent = "Сохранение…";

        try {
            const payload = {};
            const fileInput = $("#editor-file-input", body);
            if (fileInput && fileInput.files && fileInput.files.length > 0) {
                const uploadedUrl = await uploadFileToSupabase(fileInput.files[0]);
                if (uploadedUrl) payload.file_url = uploadedUrl;
            }

            for (const el of $$("[data-k]", body)) {
                const k = el.dataset.k;
                if (k === "file_url" && payload.file_url) continue;
                const raw = el.value, orig = row ? row[k] : undefined;
                const isNum = (cfg.num || []).includes(k) || typeof orig === "number";
                if (isNew && raw === "") continue;
                if (!isNew && raw === String(orig ?? "")) continue;
                if (raw === "" && (orig === null || orig === undefined || isNum)) payload[k] = null;
                else if (isNum) { const n = Number(raw.replace(",", ".")); if (Number.isNaN(n)) return fail(`Поле ${k} должно быть числом`); payload[k] = n; }
                else payload[k] = raw;
            }

            if (!isNew && !Object.keys(payload).length) { closeSheet(); return; }

            if (isNew) {
                await api(table, { method: "POST", body: payload, headers: { Prefer: "return=minimal" } });
            } else {
                const r = await api(`${table}?id=eq.${encodeURIComponent(row.id)}`, { method: "PATCH", body: payload, headers: { Prefer: "return=representation" } });
                if (!r.data || !r.data.length) throw new Error("Ничего не изменилось.");
            }
            closeSheet();
            toast(isNew ? "Добавлено ✓" : "Сохранено ✓");
            onDone && onDone();
        } catch (ex) { 
            fail(ex.message); 
            btn.disabled = false; 
            btn.textContent = isNew ? "Добавить" : "Сохранить";
        }
    };

    const del = $("#row-del", body);
    if (del) del.onclick = async () => {
        if (!confirm("Удалить эту запись навсегда?")) return;
        del.disabled = true;
        try {
            await api(`${table}?id=eq.${encodeURIComponent(row.id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
            closeSheet();
            toast("Удалено ✓");
            onDone && onDone();
        } catch (ex) { fail(ex.message); del.disabled = false; }
    };
}

// ---------------------------------------------------------------------
// ✏️ КОНТЕНТ (Стена крика, Мысли автора, Комментарии, Досье)
// ---------------------------------------------------------------------
let contentTab = "wall";
function renderContent() {
    main.innerHTML = `<h1 class="page-title">Контент</h1>
        <div class="chips" id="c-chips">
            <button class="chip ${contentTab === "wall" ? "active" : ""}" data-c="wall">📢 Стена крика</button>
            <button class="chip ${contentTab === "author" ? "active" : ""}" data-c="author">💡 Мысли автора</button>
            <button class="chip ${contentTab === "t_comments" ? "active" : ""}" data-c="t_comments">💬 Комментарии к мыслям</button>
            <button class="chip ${contentTab === "dos" ? "active" : ""}" data-c="dos">🕵️ Досье</button>
        </div><div id="c-root"></div>`;
    $("#c-chips").onclick = e => {
        const b = e.target.closest("[data-c]");
        if (!b) return;
        contentTab = b.dataset.c;
        $$("#c-chips .chip").forEach(c => c.classList.toggle("active", c === b));
        mountContent();
    };
    mountContent();
}

function mountContent() {
    const root = $("#c-root");
    if (contentTab === "wall") mountWall(root);
    else if (contentTab === "author") mountAuthorThoughts(root);
    else if (contentTab === "t_comments") mountTable(root, "thought_comments");
    else mountTable(root, "dossiers");
}

function mountWall(root) {
    let posts = [], comments = {}, offset = 0, more = true, searchQ = "";
    const step = 20;
    root.innerHTML = `
        <div class="toolbar">
            <input type="search" id="w-search" placeholder="🔍 Поиск по стене крика…" value="${esc(searchQ)}">
            <button class="btn primary" id="w-add">+ Написать крик</button>
        </div>
        <div id="w-list" class="rows" style="grid-template-columns:1fr">${loadingHTML}</div>
        <div class="pager" style="justify-content:center"><button class="btn" id="w-more" hidden>Показать ещё</button></div>`;
    const listEl = $("#w-list", root), moreBtn = $("#w-more", root);

    const load = async (reset) => {
        if (reset) { posts = []; comments = {}; offset = 0; more = true; listEl.innerHTML = loadingHTML; }
        try {
            let path = "scream_wall?select=*&order=created_at.desc";
            if (searchQ) path += `&message=ilike.*${encodeURIComponent(searchQ)}*`;
            
            const { data } = await withSpin(() => api(path, { range: [offset, offset + step - 1] }));
            const batch = data || [];
            more = batch.length === step;
            offset += batch.length;
            posts = posts.concat(batch);
            if (batch.length) {
                const ids = batch.map(p => p.id).join(",");
                try {
                    const c = await api(`scream_comments?select=*&post_id=in.(${ids})&order=created_at.asc`);
                    (c.data || []).forEach(x => { (comments[x.post_id] = comments[x.post_id] || []).push(x); });
                } catch (e) {}
            }
            draw();
        } catch (e) { listEl.innerHTML = errHTML(e); }
    };

    const draw = () => {
        moreBtn.hidden = !more;
        if (!posts.length) { listEl.innerHTML = '<div class="empty">Ничего не найдено.</div>'; return; }
        listEl.innerHTML = posts.map((p, i) => {
            const cs = comments[p.id] || [];
            const imgHtml = p.file_url ? `<div style="margin-top:10px;"><img src="${esc(p.file_url)}" style="max-width:100%; max-height:250px; border-radius:8px;"></div>` : "";
            return `<article class="post" data-i="${i}">
                <p>${esc(p.message)}</p>${imgHtml}
                <div class="post-meta">${esc(p.author_name || "Аноним")} #${esc(shortId(p.visitor_id))} · ${esc(fmtDT(p.created_at))} · 🫂 ${p.hugs || 0}</div>
                <div class="post-actions">
                    <button class="btn small" data-act="edit">Изменить</button>
                    <button class="btn small" data-act="toggle">💬 Комментарии (${cs.length})</button>
                    <button class="btn small danger" data-act="del">Удалить</button>
                </div>
                <div class="comments" hidden>${cs.length ? cs.map(c => `
                    <div class="comment" data-cid="${esc(c.id)}">
                        <div><p>${esc(c.message)}</p><small>#${esc(shortId(c.visitor_id))} · ${esc(fmtDT(c.created_at))}</small></div>
                        <button class="icon-btn" data-act="cdel" aria-label="Удалить">🗑️</button>
                    </div>`).join("") : '<div class="muted small-text">Нет комментариев</div>'}
                </div>
            </article>`;
        }).join("");
    };

    let t;
    $("#w-search", root).oninput = e => {
        clearTimeout(t);
        t = setTimeout(() => { searchQ = e.target.value.trim(); load(true); }, 350);
    };

    listEl.onclick = async e => {
        const btn = e.target.closest("[data-act]");
        if (!btn) return;
        const card = btn.closest(".post");
        const post = posts[Number(card.dataset.i)];
        const act = btn.dataset.act;

        if (act === "toggle") { $(".comments", card).hidden = !$(".comments", card).hidden; return; }
        if (act === "edit") { openRowEditor("scream_wall", post, () => load(true), posts); return; }
        if (act === "del") {
            if (!confirm("Удалить этот крик навсегда?")) return;
            try {
                await api(`scream_comments?post_id=eq.${encodeURIComponent(post.id)}`, { method: "DELETE" }).catch(() => {});
                await api(`scream_wall?id=eq.${encodeURIComponent(post.id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
                toast("Удалено ✓"); load(true);
            } catch (ex) { toast(ex.message, true); }
        }
    };

    $("#w-add", root).onclick = () => {
        const body = openSheet("Новый крик", `<form id="w-form">
            <label class="field"><span>Текст крика</span><textarea id="w-text" rows="5" required></textarea></label>
            <label class="field"><span>Подпись автора</span><input type="text" id="w-name" value="Автор"></label>
            <label class="field"><span>Прикрепить картинку</span><input type="file" id="w-file" accept="image/*"></label>
            <div class="sheet-actions"><button class="btn primary" type="submit">Опубликовать</button></div></form>`);
        
        $("#w-form", body).onsubmit = async ev => {
            ev.preventDefault();
            const submitBtn = ev.target.querySelector("button[type=submit]");
            submitBtn.disabled = true; submitBtn.textContent = "Публикация…";
            try {
                let fileUrl = null;
                const fileInput = $("#w-file", body);
                if (fileInput && fileInput.files.length > 0) {
                    fileUrl = await uploadFileToSupabase(fileInput.files[0]);
                }

                await api("scream_wall", { 
                    method: "POST", 
                    body: { 
                        message: $("#w-text", body).value.trim(), 
                        visitor_id: "admin", 
                        author_name: $("#w-name", body).value.trim() || "Автор",
                        file_url: fileUrl
                    }, 
                    headers: { Prefer: "return=minimal" } 
                });
                closeSheet(); toast("Опубликовано ✓"); load(true);
            } catch (ex) { 
                toast(ex.message, true); 
                submitBtn.disabled = false; 
                submitBtn.textContent = "Опубликовать";
            }
        };
    };
    moreBtn.onclick = () => load(false);
    load(true);
}

function mountAuthorThoughts(root) {
    let posts = [], offset = 0, more = true, searchQ = "";
    const step = 20;
    root.innerHTML = `
        <div class="toolbar">
            <input type="search" id="at-search" placeholder="🔍 Поиск по мыслям автора…" value="${esc(searchQ)}">
            <button class="btn primary" id="at-add">+ Написать мысль</button>
        </div>
        <div id="at-list" class="rows" style="grid-template-columns:1fr">${loadingHTML}</div>
        <div class="pager" style="justify-content:center"><button class="btn" id="at-more" hidden>Показать ещё</button></div>`;
    const listEl = $("#at-list", root), moreBtn = $("#at-more", root);

    const load = async (reset) => {
        if (reset) { posts = []; offset = 0; more = true; listEl.innerHTML = loadingHTML; }
        try {
            let path = "author_messages?select=*&order=created_at.desc";
            if (searchQ) path += `&message=ilike.*${encodeURIComponent(searchQ)}*`;
            
            const { data } = await withSpin(() => api(path, { range: [offset, offset + step - 1] }));
            const batch = data || [];
            more = batch.length === step;
            offset += batch.length;
            posts = posts.concat(batch);
            draw();
        } catch (e) { listEl.innerHTML = errHTML(e); }
    };

    const draw = () => {
        moreBtn.hidden = !more;
        if (!posts.length) { listEl.innerHTML = '<div class="empty">Записей пока нет.</div>'; return; }
        listEl.innerHTML = posts.map((p, i) => {
            const imgHtml = p.file_url ? `<div style="margin-top:10px;"><img src="${esc(p.file_url)}" style="max-width:100%; max-height:250px; border-radius:8px;"></div>` : "";
            const topicTag = p.topic ? `<span style="background: rgb(243, 236, 222); padding: 2px 6px; font-size: 11px; margin-left: 6px; border: 1px solid #333;">#${esc(p.topic)}</span>` : "";
            return `<article class="post" data-i="${i}">
                <div style="font-weight:bold; margin-bottom:6px; color:rgb(123, 14, 138);">👑 Мысль автора ${topicTag}</div>
                <p>${esc(p.message)}</p>${imgHtml}
                <div class="post-meta">${esc(fmtDT(p.created_at))}</div>
                <div class="post-actions" style="margin-top:10px;">
                    <button class="btn small" data-act="edit">Изменить</button>
                    <button class="btn small danger" data-act="del">Удалить</button>
                </div>
            </article>`;
        }).join("");
    };

    let t;
    $("#at-search", root).oninput = e => {
        clearTimeout(t);
        t = setTimeout(() => { searchQ = e.target.value.trim(); load(true); }, 350);
    };

    listEl.onclick = async e => {
        const btn = e.target.closest("[data-act]");
        if (!btn) return;
        const card = btn.closest(".post");
        const post = posts[Number(card.dataset.i)];
        const act = btn.dataset.act;

        if (act === "edit") { openRowEditor("author_messages", post, () => load(true), posts); return; }
        if (act === "del") {
            if (!confirm("Удалить эту мысль навсегда?")) return;
            try {
                await api(`author_messages?id=eq.${encodeURIComponent(post.id)}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
                toast("Удалено ✓"); load(true);
            } catch (ex) { toast(ex.message, true); }
        }
    };

    $("#at-add", root).onclick = () => {
        const body = openSheet("Новая мысль автора", `<form id="at-form">
            <label class="field"><span>Тема / Хештег (опционально)</span><input type="text" id="at-topic" placeholder="Например: разработка, инсайд"></label>
            <label class="field"><span>Текст мысли</span><textarea id="at-text" rows="6" required placeholder="Напишите мысли автора..."></textarea></label>
            <label class="field"><span>Прикрепить картинку / файл</span><input type="file" id="at-file" accept="image/*"></label>
            <div class="sheet-actions"><button class="btn primary" type="submit">Опубликовать</button></div></form>`);
        
        $("#at-form", body).onsubmit = async ev => {
            ev.preventDefault();
            const submitBtn = ev.target.querySelector("button[type=submit]");
            submitBtn.disabled = true; submitBtn.textContent = "Публикация…";
            try {
                let fileUrl = null;
                const fileInput = $("#at-file", body);
                if (fileInput && fileInput.files.length > 0) {
                    fileUrl = await uploadFileToSupabase(fileInput.files[0]);
                }

                await api("author_messages", { 
                    method: "POST", 
                    body: { 
                        topic: $("#at-topic", body).value.trim() || null,
                        message: $("#at-text", body).value.trim(), 
                        visitor_id: "admin",
                        file_url: fileUrl
                    }, 
                    headers: { Prefer: "return=minimal" } 
                });
                closeSheet(); toast("Опубликовано ✓"); load(true);
            } catch (ex) { 
                toast(ex.message, true); 
                submitBtn.disabled = false; 
                submitBtn.textContent = "Опубликовать";
            }
        };
    };
    moreBtn.onclick = () => load(false);
    load(true);
}

// ---------------------------------------------------------------------
// 🎵 МУЗЫКА (добавление / удаление / порядок / скрытие)
// ---------------------------------------------------------------------
let musicQ = "";
const PUB_PREFIX = `${SB_URL}/storage/v1/object/public/protester_uploads/`;
async function renderMusic() {
    main.innerHTML = `<h1 class="page-title">Музыка</h1>
        <div class="toolbar"><input type="search" id="m-search" placeholder="🔍 Поиск по трекам" value="${esc(musicQ)}"><button class="btn primary" id="m-add">+ Добавить</button></div>
        <div class="chips" id="m-flt"><button class="chip active" data-f="all">Все</button><button class="chip" data-f="on">Включены</button><button class="chip" data-f="off">Скрыты</button></div>
        <div id="m-body">${loadingHTML}</div>`;
    let flt = "all", tracks = [];
    const body = $("#m-body");
    const load = async () => {
        try { tracks = (await withSpin(() => api("tracks?select=*&order=sort_order.asc,id.asc"))).data || []; draw(); }
        catch (e) { body.innerHTML = errHTML(e) + '<div class="notice">Если таблицы нет — выполни music_setup.sql в Supabase → SQL Editor.</div>'; }
    };
    const draw = () => {
        const q = musicQ.trim().toLowerCase();
        const f = tracks.filter(t => (flt === "all" || (flt === "on") === t.is_active) && (!q || t.title.toLowerCase().includes(q)));
        body.innerHTML = f.length ? `<div class="muted small-text" style="margin-bottom:8px">${f.length} из ${tracks.length}</div>
            <div class="rows" style="grid-template-columns:1fr">${f.map(t => `<article class="post" data-id="${t.id}">
                <div class="row-title">${esc(t.title)}${t.is_active ? "" : ' <span class="muted">· скрыт</span>'}</div>
                <audio controls preload="none" src="${esc(t.src)}" style="width:100%;margin:8px 0"></audio>
                <div class="post-actions">
                    <button class="btn small" data-a="up">↑</button><button class="btn small" data-a="down">↓</button>
                    <button class="btn small" data-a="edit">Название</button>
                    <button class="btn small" data-a="tog">${t.is_active ? "Скрыть" : "Показать"}</button>
                    <button class="btn small danger" data-a="del">Удалить</button>
                </div></article>`).join("")}</div>` : '<div class="empty">Треков нет.</div>';
    };
    $("#m-search").oninput = e => { musicQ = e.target.value; draw(); };
    $("#m-flt").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; flt = b.dataset.f; $$("#m-flt .chip").forEach(c => c.classList.toggle("active", c === b)); draw(); };
    body.onclick = async e => {
        const b = e.target.closest("[data-a]"); if (!b) return;
        const t = tracks.find(x => String(x.id) === b.closest(".post").dataset.id), i = tracks.indexOf(t);
        const patch = (id, o) => api(`tracks?id=eq.${id}`, { method: "PATCH", body: o, headers: { Prefer: "return=minimal" } });
        try {
            if (b.dataset.a === "up" || b.dataset.a === "down") {
                const j = i + (b.dataset.a === "up" ? -1 : 1), n = tracks[j]; if (!n) return;
                let sa = t.sort_order, sb = n.sort_order; if (sa === sb) { sa = i; sb = j; }
                await patch(t.id, { sort_order: sb }); await patch(n.id, { sort_order: sa });
            } else if (b.dataset.a === "edit") {
                const v = prompt("Название трека", t.title); if (!v || !v.trim()) return;
                await patch(t.id, { title: v.trim() });
            } else if (b.dataset.a === "tog") {
                await patch(t.id, { is_active: !t.is_active });
            } else if (b.dataset.a === "del") {
                if (!confirm(`Удалить «${t.title}» из плейлиста?`)) return;
                await api(`tracks?id=eq.${t.id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
                if (t.src.startsWith(PUB_PREFIX)) {
                    fetch(`${SB_URL}/storage/v1/object/protester_uploads/${t.src.slice(PUB_PREFIX.length)}`, { method: "DELETE", headers: { apikey: SB_KEY, Authorization: "Bearer " + session.access_token } }).catch(() => {});
                }
                toast("Удалено ✓");
            }
            load();
        } catch (ex) { toast(ex.message, true); }
    };
    $("#m-add").onclick = () => {
        const sb = openSheet("Добавить музыку", `<form id="m-form">
            <label class="field"><span>Аудиофайлы (mp3 / m4a), можно несколько</span><input type="file" id="m-file" accept="audio/*" multiple></label>
            <label class="field"><span>Название (для одного файла; иначе берётся из имени файла)</span><input type="text" id="m-title"></label>
            <label class="field"><span>Или прямая ссылка на аудио</span><input type="text" id="m-url" placeholder="https://…"></label>
            <p class="form-error" id="m-err" hidden></p>
            <div class="sheet-actions"><button class="btn primary" type="submit" id="m-save">Добавить</button></div></form>`);
        $("#m-form", sb).onsubmit = async ev => {
            ev.preventDefault();
            const btn = $("#m-save", sb), err = $("#m-err", sb); err.hidden = true;
            const files = [...$("#m-file", sb).files], url = $("#m-url", sb).value.trim(), title = $("#m-title", sb).value.trim();
            if (!files.length && !url) { err.textContent = "Выбери файл или вставь ссылку"; err.hidden = false; return; }
            btn.disabled = true;
            let order = tracks.reduce((m, x) => Math.max(m, x.sort_order), -1) + 1, ok = 0;
            try {
                const items = files.length ? files : [null];
                for (const f of items) {
                    btn.textContent = f ? `Загрузка ${ok + 1}/${items.length}…` : "Сохранение…";
                    const src = f ? await uploadFileToSupabase(f) : url;
                    const name = (items.length === 1 && title) || (f ? f.name.replace(/\.[^.]+$/, "") : url.split("/").pop());
                    await api("tracks", { method: "POST", body: { title: name, src, sort_order: order++ }, headers: { Prefer: "return=minimal" } });
                    ok++;
                }
                closeSheet(); toast(`Добавлено: ${ok} ✓`); load();
            } catch (ex) { err.textContent = ex.message; err.hidden = false; btn.disabled = false; btn.textContent = "Добавить"; if (ok) load(); }
        };
    };
    load();
}

loadSession();
if (session) showApp(); else showLogin();