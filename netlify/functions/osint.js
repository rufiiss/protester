// =====================================================================
// ProTestEr · серверный поиск для страницы «Пробей себя»
// Netlify Function: /.netlify/functions/osint
//
// Что делает (только открытые источники):
//   1. Ищет упоминания в интернете (Brave / Serper / DuckDuckGo — что доступно)
//   2. Проверяет, существуют ли аккаунты с такими никами на площадках
//   3. Ищет точное совпадение в Википедии
// Ключи (необязательно, но тогда поиск намного надёжнее) задаются в
// Netlify → Site configuration → Environment variables:
//   BRAVE_API_KEY   — https://brave.com/search/api/  (есть бесплатный тариф)
//   SERPER_API_KEY  — https://serper.dev  (есть бесплатный тариф)
// Без ключей используется DuckDuckGo (может иногда отвечать капчей).
// =====================================================================

const UA = "Mozilla/5.0 (compatible; ProTestErBot/2.0; +https://netlify.app)";
const HEADERS = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store"
};
const reply = (code, obj) => ({ statusCode: code, headers: HEADERS, body: JSON.stringify(obj) });

const strip = s => String(s || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

async function get(url, opts = {}, ms = 5500) {
    return fetch(url, { redirect: "follow", ...opts, headers: { "User-Agent": UA, "Accept-Language": "ru,en;q=0.8", ...(opts.headers || {}) }, signal: AbortSignal.timeout(ms) });
}

// ------------------------------ поиск -------------------------------
async function searchBrave(q) {
    const r = await get(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=10&country=ru&search_lang=ru`,
        { headers: { "X-Subscription-Token": process.env.BRAVE_API_KEY, Accept: "application/json" } });
    if (!r.ok) throw new Error("Brave " + r.status);
    const j = await r.json();
    return ((j.web && j.web.results) || []).map(x => ({ title: strip(x.title), url: x.url, snippet: strip(x.description) }));
}
async function searchSerper(q) {
    const r = await get("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ q, gl: "ru", hl: "ru", num: 10 })
    });
    if (!r.ok) throw new Error("Serper " + r.status);
    const j = await r.json();
    return (j.organic || []).map(x => ({ title: strip(x.title), url: x.link, snippet: strip(x.snippet) }));
}
async function searchDDG(q) {
    const r = await get("https://html.duckduckgo.com/html/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: "q=" + encodeURIComponent(q) + "&kl=ru-ru"
    });
    const html = await r.text();
    if (/anomaly|captcha/i.test(html) && !/result__a/.test(html)) throw new Error("DuckDuckGo просит капчу");
    const out = [];
    const re = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=<a[^>]*class="result__a"|$)/g;
    let m;
    while ((m = re.exec(html)) && out.length < 10) {
        let url = m[1];
        const u = url.match(/uddg=([^&]+)/);
        if (u) url = decodeURIComponent(u[1]);
        if (url.startsWith("//")) url = "https:" + url;
        const sn = m[3].match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
        out.push({ title: strip(m[2]), url, snippet: strip(sn ? sn[1] : "") });
    }
    return out;
}
function pickEngine() {
    if (process.env.BRAVE_API_KEY) return { name: "Brave Search", fn: searchBrave };
    if (process.env.SERPER_API_KEY) return { name: "Google (Serper)", fn: searchSerper };
    return { name: "DuckDuckGo", fn: searchDDG };
}

// ------------------------------ профили -----------------------------
const status = async (url, ms) => { const r = await get(url, {}, ms); return r.status; };
const PLATFORMS = [
    { id: "github", name: "GitHub", url: n => `https://github.com/${n}`,
      check: async n => { const r = await get(`https://api.github.com/users/${encodeURIComponent(n)}`, { headers: { Accept: "application/vnd.github+json" } });
          if (r.status === 404) return { s: "missing" };
          if (r.ok) { const j = await r.json(); return { s: "found", note: [j.name, j.bio, j.location].filter(Boolean).join(" · ") || `репозиториев: ${j.public_repos}` }; }
          return { s: "unknown" }; } },
    { id: "telegram", name: "Telegram", url: n => `https://t.me/${n}`,
      check: async n => { const r = await get(`https://t.me/${encodeURIComponent(n)}`);
          if (!r.ok) return { s: "unknown" };
          const h = await r.text();
          const t = (h.match(/property="og:title" content="([^"]*)"/) || [])[1] || "";
          if (!t || /^Telegram: (Contact|Launch) @/i.test(t)) return { s: "missing" };
          return { s: "found", note: strip(t) }; } },
    { id: "gitlab", name: "GitLab", url: n => `https://gitlab.com/${n}`,
      check: async n => { const r = await get(`https://gitlab.com/api/v4/users?username=${encodeURIComponent(n)}`);
          if (!r.ok) return { s: "unknown" };
          const j = await r.json(); return j.length ? { s: "found", note: j[0].name } : { s: "missing" }; } },
    { id: "habr", name: "Хабр", url: n => `https://habr.com/ru/users/${n}/`,
      check: async n => { const c = await status(`https://habr.com/ru/users/${encodeURIComponent(n)}/`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } },
    { id: "youtube", name: "YouTube", url: n => `https://www.youtube.com/@${n}`,
      check: async n => { const c = await status(`https://www.youtube.com/@${encodeURIComponent(n)}`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } },
    { id: "steam", name: "Steam", url: n => `https://steamcommunity.com/id/${n}`,
      check: async n => { const r = await get(`https://steamcommunity.com/id/${encodeURIComponent(n)}`);
          if (!r.ok) return { s: "unknown" };
          const h = await r.text(); return /could not be found/i.test(h) ? { s: "missing" } : { s: "found" }; } },
    { id: "lichess", name: "Lichess", url: n => `https://lichess.org/@/${n}`,
      check: async n => { const c = await status(`https://lichess.org/api/user/${encodeURIComponent(n)}`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } },
    { id: "chesscom", name: "Chess.com", url: n => `https://www.chess.com/member/${n}`,
      check: async n => { const c = await status(`https://api.chess.com/pub/player/${encodeURIComponent(n.toLowerCase())}`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } },
    { id: "devto", name: "DEV", url: n => `https://dev.to/${n}`,
      check: async n => { const c = await status(`https://dev.to/${encodeURIComponent(n)}`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } },
    { id: "medium", name: "Medium", url: n => `https://medium.com/@${n}`,
      check: async n => { const c = await status(`https://medium.com/@${encodeURIComponent(n)}`); return c === 404 ? { s: "missing" } : c === 200 ? { s: "found" } : { s: "unknown" }; } }
];
const GUESS_PLATFORMS = ["github", "telegram", "habr", "youtube"];

async function checkProfiles(given, guessed) {
    const jobs = [];
    const run = (nick, p, src) => jobs.push((async () => {
        let res;
        try { res = await p.check(nick); } catch (e) { res = { s: "unknown" }; }
        return { platform: p.name, id: p.id, nick, url: p.url(nick), status: res.s, note: res.note || "", source: src };
    })());
    given.forEach(n => PLATFORMS.forEach(p => run(n, p, "given")));
    guessed.forEach(n => PLATFORMS.filter(p => GUESS_PLATFORMS.includes(p.id)).forEach(p => run(n, p, "guess")));
    return Promise.all(jobs);
}

// ------------------------------ Википедия ---------------------------
async function wiki(phrases) {
    const out = [], seen = new Set();
    for (const ph of phrases) {
        try {
            const r = await get(`https://ru.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent('"' + ph + '"')}&srlimit=3&format=json`);
            const j = await r.json();
            ((j.query && j.query.search) || []).forEach(x => {
                if (seen.has(x.title)) return;
                seen.add(x.title);
                out.push({ title: x.title, snippet: strip(x.snippet), url: "https://ru.wikipedia.org/wiki/" + encodeURIComponent(x.title.replace(/ /g, "_")) });
            });
        } catch (e) {}
    }
    return out;
}

// ------------------------------ handler -----------------------------
exports.handler = async (event) => {
    if (event.httpMethod === "OPTIONS") return reply(204, {});
    const eng = pickEngine();
    if (event.httpMethod === "GET") {
        return reply(200, { ok: true, search: eng.name, brave: !!process.env.BRAVE_API_KEY, serper: !!process.env.SERPER_API_KEY, platforms: PLATFORMS.length });
    }
    let p;
    try { p = JSON.parse(event.body || "{}"); } catch (e) { return reply(400, { error: "bad json" }); }

    const queries = (Array.isArray(p.queries) ? p.queries : []).filter(q => typeof q === "string" && q.length < 200).slice(0, 6);
    const given = (Array.isArray(p.nicks) ? p.nicks : []).map(s => String(s).replace(/[^\w.\-]/g, "")).filter(s => s.length >= 3 && s.length <= 32).slice(0, 4);
    const guessed = (Array.isArray(p.guess) ? p.guess : []).map(s => String(s).replace(/[^\w.\-]/g, "")).filter(s => s.length >= 4 && s.length <= 32 && !given.includes(s)).slice(0, 4);
    const wikiPhrases = (Array.isArray(p.wiki) ? p.wiki : []).filter(q => typeof q === "string" && q.length < 100).slice(0, 2);

    const searchErrors = [];
    const searchJob = Promise.all(queries.map(async q => {
        try { return (await eng.fn(q)).map(x => ({ ...x, query: q })); }
        catch (e) { searchErrors.push(String(e.message || e)); return []; }
    }));

    const [searchRes, profiles, wikiRes] = await Promise.all([searchJob, checkProfiles(given, guessed), wiki(wikiPhrases)]);

    const seen = new Set(), hits = [];
    searchRes.flat().forEach(h => {
        if (!/^https?:\/\//i.test(h.url || "")) return;
        const key = h.url.replace(/[#?].*$/, "").replace(/\/$/, "");
        if (seen.has(key)) return;
        seen.add(key);
        hits.push(h);
    });

    return reply(200, {
        ok: true,
        engine: eng.name,
        searchFailed: queries.length > 0 && searchErrors.length === queries.length,
        searchErrors: [...new Set(searchErrors)].slice(0, 3),
        hits, profiles, wiki: wikiRes
    });
};
