// =====================================================================
// ProTestEr · «Пробей себя» v2 — отчёт по открытым источникам
// Принципы:
//  • Все факты в отчёте — только то, что реально найдено. Ничего не выдумывается.
//  • Совпадение по имени ≠ тот самый человек: каждому упоминанию ставится оценка
//    достоверности (имя + город + год + ник), нерелевантное скрывается.
//  • ИИ используется только для комментария к уже найденным данным.
// =====================================================================
(function () {
    const FN_URL = "/.netlify/functions/osint";
    const DB_URL = "https://fpudfywdusuxptivtykg.supabase.co";
    const DB_KEY = "sb_publishable_bXjpOWUI8haiuK4o21rMQw_-vTD4I0z";
    const $ = id => document.getElementById(id);
    const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const safeUrl = u => /^https?:\/\//i.test(u) ? u : "#";
    const log = (t) => { try { if (typeof logUserEvent === "function") logUserEvent(t); } catch (e) {} };

    // ------------------------- имена -------------------------
    const norm = s => String(s || "").toLowerCase().replace(/ё/g, "е");
    const MAP = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
    const translit = s => norm(s).split("").map(c => MAP[c] !== undefined ? MAP[c] : c).join("").replace(/[^a-z]/g, "");
    const MAP2 = { ...MAP, я: "ia", ю: "iu", й: "i", ы: "y", х: "h", ц: "c", э: "e" };
    const translit2 = s => norm(s).split("").map(c => MAP2[c] !== undefined ? MAP2[c] : c).join("").replace(/[^a-z]/g, "");
    const stem = w => { w = norm(w); return w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w; };
    const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    function parseName(fio) {
        const parts = fio.replace(/[^A-Za-zА-Яа-яЁё\s\-]/g, " ").split(/\s+/).filter(Boolean);
        // порядок «Фамилия Имя Отчество» (как в форме)
        const surname = parts[0] || "", given = parts[1] || "", patron = parts[2] || "";
        return { surname, given, patron, parts };
    }

    function nameMatcher(nm) {
        const S = [], G = [];
        [nm.surname, translit(nm.surname), translit2(nm.surname)].forEach(w => w && S.push(stem(w)));
        [nm.given, translit(nm.given), translit2(nm.given)].forEach(w => w && G.push(stem(w)));
        const L = "[а-яеa-z]";
        const mk = (a, b) => new RegExp(`(?:^|[^а-яеa-z])${rx(a)}${L}*[^а-яеa-z]+(?:${L}+\\.?[^а-яеa-z]+)?${rx(b)}${L}*`, "i");
        const list = [];
        S.forEach(s => G.forEach(g => { if (s && g) { list.push(mk(s, g)); list.push(mk(g, s)); } }));
        return t => { t = norm(t); return list.some(r => r.test(t)); };
    }

    // ------------------------- ники -------------------------
    function cleanHandle(v) {
        return String(v || "").trim()
            .replace(/^https?:\/\/(www\.)?(t\.me|instagram\.com|vk\.com|github\.com|tiktok\.com\/@?|twitter\.com|x\.com)\//i, "")
            .replace(/^@/, "").replace(/[\/?#].*$/, "").replace(/[^\w.\-]/g, "");
    }
    function guessHandles(nm, year) {
        const s = translit(nm.surname), g = translit(nm.given);
        if (!s || !g) return [];
        const yy = year ? String(year).slice(2) : "";
        const base = [s + g, g + s, `${g}.${s}`, `${g}_${s}`, g[0] + s, s];
        const out = [...base];
        if (yy) out.push(s + g + yy, g + s + yy);
        return [...new Set(out)].filter(x => x.length >= 4).slice(0, 4);
    }

    // ------------------------- запросы -------------------------
    function buildQueries(nm, city, nicks) {
        const rus = `"${nm.surname} ${nm.given}"`, rus2 = `"${nm.given} ${nm.surname}"`;
        const lat = `"${translit(nm.given)} ${translit(nm.surname)}"`;
        const q = [];
        q.push(city ? `${rus} ${city}` : rus);
        q.push(`${rus2} vk.com OR ok.ru OR instagram.com`);
        q.push(`${lat} linkedin OR github OR instagram`);
        if (nm.patron) q.push(`"${nm.surname} ${nm.given} ${nm.patron}"`);
        else q.push(`${rus2} ${city || ""}`.trim());
        if (nicks[0]) q.push(`"${nicks[0]}"`);
        return [...new Set(q)].slice(0, 5);
    }

    // ------------------------- оценка достоверности -------------------------
    function scoreHit(h, ctx) {
        const text = `${h.title} ${h.snippet}`;
        let score = 0; const why = [];
        const inTitle = ctx.match(h.title), inAny = ctx.match(text);
        if (inTitle) { score += 3; why.push("имя в заголовке"); }
        else if (inAny) { score += 2; why.push("имя в тексте"); }
        else return { score: 0, why: [] };
        if (ctx.city) {
            const cs = ctx.city.split(/[\s,]+/).filter(w => w.length >= 4).map(stem);
            if (cs.some(c => norm(text).includes(c))) { score += 2; why.push("совпал город/организация"); }
        }
        if (ctx.year && new RegExp(`(^|\\D)${ctx.year}(\\D|$)`).test(text)) { score += 1; why.push("совпал год рождения"); }
        const lu = norm(h.url);
        if (ctx.nicks.some(n => n && lu.includes(norm(n)))) { score += 3; why.push("ваш ник в адресе"); }
        if (ctx.patron && norm(text).includes(stem(ctx.patron))) { score += 1; why.push("совпало отчество"); }
        return { score, why };
    }
    const DOMAINS = { "vk.com": "ВКонтакте", "ok.ru": "Одноклассники", "instagram.com": "Instagram", "facebook.com": "Facebook", "linkedin.com": "LinkedIn", "t.me": "Telegram", "github.com": "GitHub", "youtube.com": "YouTube", "tiktok.com": "TikTok", "twitter.com": "X", "x.com": "X", "habr.com": "Хабр", "wikipedia.org": "Википедия", "hh.ru": "hh.ru", "avito.ru": "Авито" };
    function domainLabel(u) {
        try { const h = new URL(u).hostname.replace(/^www\./, ""); const k = Object.keys(DOMAINS).find(d => h === d || h.endsWith("." + d)); return k ? DOMAINS[k] : h; } catch (e) { return ""; }
    }

    // ------------------------- движки -------------------------
    async function callServer(payload) {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
        try {
            const r = await fetch(FN_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: ctl.signal });
            if (!r.ok) return null;
            const j = await r.json();
            return j && j.ok ? j : null;
        } catch (e) { return null; } finally { clearTimeout(to); }
    }
    // Запасной режим: прямо из браузера (только то, что разрешает CORS)
    async function browserFallback(payload) {
        const out = { ok: true, engine: "браузер (запасной режим)", hits: [], profiles: [], wiki: [], searchFailed: false, searchErrors: [], fallback: true };
        const tasks = [];
        tasks.push((async () => {
            for (const ph of payload.wiki || []) {
                try {
                    const r = await fetch(`https://ru.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent('"' + ph + '"')}&srlimit=3&format=json&origin=*`);
                    const j = await r.json();
                    ((j.query && j.query.search) || []).forEach(x => { if (!out.wiki.some(w => w.title === x.title)) out.wiki.push({ title: x.title, snippet: x.snippet.replace(/<[^>]*>/g, ""), url: "https://ru.wikipedia.org/wiki/" + encodeURIComponent(x.title.replace(/ /g, "_")) }); });
                } catch (e) {}
            }
        })());
        (payload.nicks || []).filter(n => /^[\w-]+$/.test(n)).forEach(n => tasks.push((async () => {
            try {
                const r = await fetch(`https://api.github.com/users/${encodeURIComponent(n)}`);
                if (r.status === 404) out.profiles.push({ platform: "GitHub", nick: n, url: "https://github.com/" + n, status: "missing", source: "given" });
                else if (r.ok) { const j = await r.json(); out.profiles.push({ platform: "GitHub", nick: n, url: j.html_url, status: "found", note: [j.name, j.bio, j.location].filter(Boolean).join(" · ") || `репозиториев: ${j.public_repos}`, source: "given" }); }
            } catch (e) {}
        })()));
        tasks.push((async () => {   // поисковик через публичный прокси (может не сработать)
            let okAny = false;
            for (const q of (payload.queries || []).slice(0, 3)) {
                try {
                    const target = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(q) + "&kl=ru-ru";
                    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 9000);
                    const r = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(target), { signal: ctl.signal });
                    if (!r.ok) continue;
                    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
                    doc.querySelectorAll(".result").forEach(el => {
                        const a = el.querySelector(".result__a"); if (!a) return;
                        let u = a.getAttribute("href") || ""; const m = u.match(/uddg=([^&]+)/); if (m) u = decodeURIComponent(m[1]);
                        if (u.startsWith("//")) u = "https:" + u;
                        if (!/^https?:/.test(u) || out.hits.some(h => h.url === u)) return;
                        out.hits.push({ title: a.textContent.trim(), url: u, snippet: (el.querySelector(".result__snippet") || {}).textContent || "", query: q });
                        okAny = true;
                    });
                } catch (e) {}
            }
            if (!okAny) { out.searchFailed = true; }
        })());
        await Promise.all(tasks);
        return out;
    }

    // ------------------------- ссылки для ручной проверки -------------------------
    function manualLinks(nm, city, nicks) {
        const full = `${nm.given} ${nm.surname}`, q = enc => encodeURIComponent(enc);
        const withCity = city ? ` ${city}` : "";
        const L = [
            ["Google: точная фраза", `https://www.google.com/search?q=${q('"' + full + '"' + withCity)}`],
            ["Яндекс: точная фраза", `https://yandex.ru/search/?text=${q('"' + full + '"' + withCity)}`],
            ["Google Картинки", `https://www.google.com/search?tbm=isch&q=${q('"' + full + '"')}`],
            ["ВКонтакте — люди", `https://vk.com/search?c%5Bsection%5D=people&c%5Bq%5D=${q(full)}`],
            ["Одноклассники", `https://ok.ru/search?st.query=${q(full)}&st.mode=Users`],
            ["Facebook — люди", `https://www.facebook.com/search/people/?q=${q(full)}`],
            ["LinkedIn — люди", `https://www.linkedin.com/search/results/people/?keywords=${q(full)}`],
            ["Instagram (через Google)", `https://www.google.com/search?q=${q('site:instagram.com "' + full + '"')}`],
            ["TikTok (через Google)", `https://www.google.com/search?q=${q('site:tiktok.com "' + full + '"')}`],
            ["X / Twitter (через Google)", `https://www.google.com/search?q=${q('site:x.com "' + full + '"')}`],
            ["YouTube", `https://www.youtube.com/results?search_query=${q(full)}`],
            ["hh.ru — резюме (через Google)", `https://www.google.com/search?q=${q('site:hh.ru "' + full + '"')}`]
        ];
        if (nicks[0]) {
            L.push([`Ник «${nicks[0]}» в Google`, `https://www.google.com/search?q=${q('"' + nicks[0] + '"')}`]);
            L.push([`Instagram @${nicks[0]}`, `https://www.instagram.com/${nicks[0]}/`]);
            L.push([`TikTok @${nicks[0]}`, `https://www.tiktok.com/@${nicks[0]}`]);
            L.push([`VK /${nicks[0]}`, `https://vk.com/${nicks[0]}`]);
            L.push([`X @${nicks[0]}`, `https://x.com/${nicks[0]}`]);
        }
        return L;
    }

    // ------------------------- ИИ-комментарий (только к найденному) -------------------------
    async function aiComment(facts) {
        const prompt = `Ты — аккуратный аналитик. Ниже ФАКТЫ, собранные из открытых источников по запросу пользователя. Напиши связный комментарий на русском, 4–6 предложений, без списков и markdown.
СТРОГИЕ ПРАВИЛА: используй только факты ниже; ничего не добавляй от себя; не делай выводов о личных качествах, здоровье, финансах, политике; не утверждай, что найденные страницы принадлежат именно этому человеку, если достоверность не «высокая»; если данных мало — так и скажи и посоветуй, что добавить в форму. Про нумерологию говори как о развлекательной интерпретации.
ФАКТЫ:
${facts}`;
        try {
            const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
            const r = await fetch("https://text.pollinations.ai/", {
                method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
                body: JSON.stringify({ messages: [{ role: "system", content: "Ты пишешь только по предоставленным фактам и не выдумываешь." }, { role: "user", content: prompt }], model: "openai", seed: 7 })
            });
            clearTimeout(to);
            if (!r.ok) return null;
            const t = (await r.text()).trim().replace(/[*#`]/g, "");
            return t.length > 60 && t.length < 2500 ? t : null;
        } catch (e) { return null; }
    }

    // ------------------------- основной запуск -------------------------
    let lastReportText = "";
    const step = (pct, text) => { $("scanner-fill").style.width = pct + "%"; $("scanner-percent").textContent = pct + "%"; const l = document.createElement("div"); l.textContent = "[OK] " + text; $("scanner-log").appendChild(l); $("scanner-log").scrollTop = 1e6; };

    async function run() {
        const fio = $("p-fio").value.trim(), dob = $("p-dob").value, city = $("p-city").value.trim();
        const tg = cleanHandle($("p-tg").value), inst = cleanHandle($("p-inst").value), vk = cleanHandle($("p-vk").value);
        const other = $("p-nick").value.split(/[,\s]+/).map(cleanHandle).filter(Boolean);
        if (fio.split(/\s+/).length < 2) return alert("Введите минимум фамилию и имя (например: Иванова Мария).");
        if (!dob) return alert("Укажите дату рождения — по ней строится матричный разбор.");
        if (!$("p-consent").checked) return alert("Подтвердите, что ищете законно и только в открытых источниках.");

        log("Досье: запрос");
        $("probe-form-box").style.display = "none";
        $("scanner-box").style.display = "block"; $("scanner-log").innerHTML = "";
        step(8, "Разбор ФИО и подготовка поисковых запросов");

        const nm = parseName(fio);
        const year = dob.split("-")[0];
        const nicks = [...new Set([tg, inst, vk, ...other].filter(n => n.length >= 3))];
        const guess = guessHandles(nm, year);
        const queries = buildQueries(nm, city, nicks);
        const wikiQ = [`${nm.surname} ${nm.given}`, `${nm.given} ${nm.surname}`];
        const payload = { queries, nicks, guess, wiki: wikiQ };

        step(18, "Расчёт матричного разбора (Квадрат Пифагора + Матрица судьбы)");
        const [yy, mm, dd] = dob.split("-").map(Number);
        const pyth = MatrixLib.pythagoras(dob), dest = MatrixLib.destiny(dob);
        const today = new Date(), bd = new Date(dob);
        let age = today.getFullYear() - bd.getFullYear();
        if (today.getMonth() < bd.getMonth() || (today.getMonth() === bd.getMonth() && today.getDate() < bd.getDate())) age--;

        step(30, "Поиск упоминаний и проверка профилей в открытых источниках…");
        let data = await callServer(payload);
        let mode = "server";
        if (!data) { step(45, "Серверный поиск недоступен — запасной режим из браузера…"); data = await browserFallback(payload); mode = "browser"; }
        step(75, "Оценка достоверности найденного");

        // --- оценка ---
        const ctx = { match: nameMatcher(nm), city, year, nicks, patron: nm.patron };
        const scored = [];
        const wikiHits = (data.wiki || []).map(w => ({ title: w.title, snippet: w.snippet, url: w.url, query: "wikipedia" }));
        [...(data.hits || []), ...wikiHits].forEach(h => {
            const s = scoreHit(h, ctx);
            if (s.score >= 3) scored.push({ ...h, ...s, site: domainLabel(h.url) });
        });
        scored.sort((a, b) => b.score - a.score);
        const strong = scored.filter(x => x.score >= 5), weak = scored.filter(x => x.score < 5);
        const hiddenCount = (data.hits || []).length + wikiHits.length - scored.length;

        const profiles = (data.profiles || []);
        const foundGiven = profiles.filter(p => p.status === "found" && p.source === "given");
        const foundGuess = profiles.filter(p => p.status === "found" && p.source === "guess");

        step(88, "Формирование итогов");
        const R = { fio, dob, age, city, nm, year, nicks, guess, mode, data, strong, weak, hiddenCount, profiles, foundGiven, foundGuess, pyth, dest, queries,
            zodiac: MatrixLib.zodiac(dd, mm), eastern: MatrixLib.eastern(yy), manual: manualLinks(nm, city, nicks) };
        R.facts = factsText(R);
        R.ai = await aiComment(R.facts);
        step(100, "Отчёт готов");
        saveDossier(R);
        setTimeout(() => { $("scanner-box").style.display = "none"; render(R); }, 350);
    }

    function footprintLevel(R) {
        const n = R.strong.length + R.foundGiven.length * 2;
        if (n === 0) return ["Не выявлен", "По переданным данным достоверных публичных упоминаний не найдено."];
        if (n <= 2) return ["Небольшой", "Найдены единичные публичные упоминания."];
        if (n <= 6) return ["Умеренный", "Есть несколько публичных упоминаний и/или профилей."];
        return ["Заметный", "Много публичных упоминаний — человек хорошо находится через поиск."];
    }

    function factsText(R) {
        const L = [];
        L.push(`Субъект: ${R.fio}, ${R.age} лет, знак ${R.zodiac}, по восточному календарю ${R.eastern}. Город/организация: ${R.city || "не указаны"}.`);
        L.push(`Источник поиска: ${R.data.engine}${R.data.searchFailed ? " (поисковик не ответил, веб-упоминания не проверены)" : ""}.`);
        L.push(`Достоверных упоминаний (высокая достоверность): ${R.strong.length}. Совпадений только по имени: ${R.weak.length}. Скрыто как нерелевантное: ${R.hiddenCount}.`);
        R.strong.slice(0, 5).forEach(h => L.push(`- ${h.site}: «${h.title}» (${h.why.join(", ")})`));
        const f = R.profiles.filter(p => p.status === "found");
        L.push(f.length ? "Найденные профили: " + f.map(p => `${p.platform} @${p.nick}${p.source === "guess" ? " (подобран по имени, личность не подтверждена)" : ""}`).join("; ") : "Профили по указанным никам не найдены или ники не указаны.");
        L.push(`Число судьбы (по сумме цифр даты): ${R.pyth.life}. Сильные ячейки Квадрата Пифагора: ${Object.values(R.pyth.cells).filter(c => c.count >= 3).map(c => c.title).join(", ") || "нет ярко выраженных"}. Слабые (0 цифр): ${Object.values(R.pyth.cells).filter(c => c.count === 0).map(c => c.title).join(", ") || "нет"}.`);
        L.push(`Матрица судьбы: характер — «${R.dest.points[0].name}», центр — «${R.dest.points[4].name}», личное предназначение — «${R.dest.purposes[2].name}».`);
        return L.join("\n");
    }

    // ------------------------- вывод -------------------------
    function hitHtml(h) {
        return `<div class="pr-hit">
            <div class="pr-hit-top"><span class="pr-site">${esc(h.site)}</span><span class="pr-score ${h.score >= 5 ? "hi" : "mid"}">${h.score >= 5 ? "высокая" : "по имени"} достоверность</span></div>
            <a href="${esc(safeUrl(h.url))}" target="_blank" rel="noopener noreferrer">${esc(h.title || h.url)}</a>
            ${h.snippet ? `<p>${esc(h.snippet.slice(0, 220))}${h.snippet.length > 220 ? "…" : ""}</p>` : ""}
            <small>Почему показано: ${esc(h.why.join(" · "))}</small></div>`;
    }
    function profileHtml(p) {
        const cls = p.status === "found" ? "ok" : p.status === "missing" ? "no" : "unk";
        const lbl = p.status === "found" ? "НАЙДЕН" : p.status === "missing" ? "нет" : "не проверено";
        return `<a class="pr-prof ${cls}" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">
            <b>${esc(p.platform)}</b><span>@${esc(p.nick)}${p.source === "guess" ? " · подбор" : ""}</span><em>${lbl}</em>${p.note ? `<small>${esc(p.note.slice(0, 90))}</small>` : ""}</a>`;
    }

    function render(R) {
        const [lvl, lvlText] = footprintLevel(R);
        $("dossier-name").textContent = "ОТЧЁТ: " + R.fio.toUpperCase();
        $("dossier-tags").innerHTML = [`Возраст: ${R.age}`, `Знак: ${R.zodiac}`, `Год: ${R.eastern}`, `Число судьбы: ${R.pyth.life}`, R.city ? `Город: ${R.city}` : ""].filter(Boolean)
            .map(t => `<span class="d-tag">${esc(t)}</span>`).join("");

        // 1. Сводка
        const warn = [];
        if (R.data.searchFailed) warn.push("Поисковик не ответил — упоминания в вебе <b>не проверены</b>. Ниже есть кнопки ручного поиска.");
        if (R.mode === "browser") warn.push("Работает запасной режим (без серверной функции): проверены Википедия и указанные ники на GitHub, поиск по вебу ограничен. Полный режим — см. инструкцию к сайту.");
        if (!R.strong.length && R.weak.length) warn.push("Есть совпадения только по имени. Для распространённых ФИО это <b>не доказывает</b>, что речь о нужном человеке — добавьте город или ник.");
        $("sec-summary").innerHTML = `
            <div class="pr-kpis">
                <div class="pr-kpi"><b>${esc(lvl)}</b><span>цифровой след</span></div>
                <div class="pr-kpi"><b>${R.strong.length}</b><span>достоверных упоминаний</span></div>
                <div class="pr-kpi"><b>${R.foundGiven.length}</b><span>профилей по вашим никам</span></div>
                <div class="pr-kpi"><b>${R.weak.length}</b><span>совпадений по имени</span></div>
            </div>
            <p class="pr-note">${esc(lvlText)} Источник: <b>${esc(R.data.engine)}</b>. Скрыто как нерелевантное: ${R.hiddenCount}.</p>
            ${warn.map(w => `<p class="pr-warn">⚠️ ${w}</p>`).join("")}`;

        // 2. Профили
        const f = R.profiles.filter(p => p.status === "found"), rest = R.profiles.filter(p => p.status !== "found" && p.source === "given");
        $("sec-profiles").innerHTML = (f.length || rest.length)
            ? `<div class="pr-prof-grid">${[...f, ...rest].map(profileHtml).join("")}</div>
               ${R.foundGuess.length ? `<p class="pr-note">Профили с пометкой «подбор» найдены по ником, угаданным из имени. Это лишь <b>кандидаты</b> — убедитесь по фото и описанию.</p>` : ""}`
            : `<p class="pr-note">Ники не указаны, поэтому профили проверялись только по подбору из имени (GitHub, Telegram, Хабр, YouTube) — совпадений нет. Чтобы проверка была точнее, укажите ники в форме.</p>`;

        // 3. Упоминания
        let web = "";
        if (R.strong.length) web += `<h4 class="pr-h4">Высокая достоверность</h4>` + R.strong.slice(0, 10).map(hitHtml).join("");
        if (R.weak.length) web += `<details class="pr-more"><summary>Совпадения только по имени (${R.weak.length})</summary>${R.weak.slice(0, 12).map(hitHtml).join("")}</details>`;
        if (!web) web = `<p class="pr-note">${R.data.searchFailed ? "Поиск по вебу не выполнился." : "Подходящих упоминаний не найдено."} Это не значит, что человека нет в сети: часть соцсетей закрыта от поисковиков.</p>`;
        $("sec-web").innerHTML = web;

        // 4. Ручной поиск
        $("sec-manual").innerHTML = `<div class="pr-manual">${R.manual.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`).join("")}</div>
            <p class="pr-note">Соцсети (VK, Instagram, Facebook, TikTok) не отдают данные автоматическим запросам, поэтому для них — готовые поисковые ссылки: открывайте и проверяйте глазами.</p>`;

        // 5. Квадрат Пифагора
        const order = [1, 4, 7, 2, 5, 8, 3, 6, 9];
        const grid = order.map(i => { const c = R.pyth.cells[i]; return `<div class="pq-cell lv-${Math.min(c.count, 4)}"><i>${i}</i><b>${c.count ? String(i).repeat(c.count) : "—"}</b><span>${esc(c.title)}</span></div>`; }).join("");
        $("sec-pyth").innerHTML = `
            <div class="pq-wrap"><div class="pq-grid">${grid}</div>
                <div class="pq-side">
                    <p><b>Дополнительные числа:</b> ${R.pyth.extra.join(" · ")}</p>
                    <p><b>Число судьбы:</b> ${R.pyth.life}</p>
                    <p class="pr-note">Цифры: ${R.pyth.digits.join(" ")}</p></div></div>
            <h4 class="pr-h4">Расшифровка по ячейкам</h4>
            <div class="pq-list">${order.map(i => { const c = R.pyth.cells[i]; return `<div class="pq-row"><b>${esc(c.title)} — ${esc(c.level)}</b><p>${esc(c.text)}</p></div>`; }).join("")}</div>
            <h4 class="pr-h4">Линии квадрата</h4>
            <div class="pq-lines">${R.pyth.lines.map(l => `<div><b>${esc(l.name)}</b><span>${esc(l.level)} (${l.sum})</span></div>`).join("")}</div>`;

        // 6. Матрица судьбы
        const card = p => `<div class="dm-card"><div class="dm-num">${p.n}</div><div><b>${esc(p.label)}: ${esc(p.name)}</b><small>${esc(p.hint)}</small><p>${esc(p.text)}</p></div></div>`;
        $("sec-dest").innerHTML = `<h4 class="pr-h4">Ключевые точки</h4><div class="dm-grid">${R.dest.points.map(card).join("")}</div>
            <h4 class="pr-h4">Предназначение</h4><div class="dm-grid">${R.dest.purposes.map(card).join("")}</div>
            <p class="pr-note">Нумерология — развлекательная интерпретация, а не научный метод. Используйте как повод для размышления, не для решений о здоровье, деньгах и отношениях.</p>`;

        // 7. Заключение
        const key = [];
        key.push(`Цифровой след: ${lvl.toLowerCase()} — ${lvlText.toLowerCase()}`);
        if (R.foundGiven.length) key.push(`Подтверждены профили по указанным никам: ${R.foundGiven.map(p => p.platform).join(", ")}.`);
        const bright = Object.values(R.pyth.cells).filter(c => c.count >= 3).map(c => c.title.toLowerCase());
        const dark = Object.values(R.pyth.cells).filter(c => c.count === 0).map(c => c.title.toLowerCase());
        if (bright.length) key.push(`В квадрате Пифагора выражено: ${bright.join(", ")}.`);
        if (dark.length) key.push(`Зоны роста (нет цифр): ${dark.join(", ")}.`);
        key.push(`Матрица судьбы: характер — «${R.dest.points[0].name}», центр — «${R.dest.points[4].name}», предназначение — «${R.dest.purposes[2].name}».`);
        $("sec-final").innerHTML = `<ul class="pr-key">${key.map(k => `<li>${esc(k)}</li>`).join("")}</ul>
            ${R.ai ? `<div class="pr-ai"><b>🤖 Комментарий ИИ</b> <small>(написан только по данным выше)</small><p>${esc(R.ai)}</p></div>` : `<p class="pr-note">ИИ-комментарий сейчас недоступен — все выводы выше построены по фактам.</p>`}
            <p class="pr-note">Отчёт построен только по открытым данным и может содержать ошибки и тёзок. Не используйте его для травли, преследования или решений, затрагивающих права человека.</p>`;

        lastReportText = plainText(R, lvl, key);
        $("dossier-result").style.display = "block";
        $("dossier-result").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function plainText(R, lvl, key) {
        const L = [`ОТЧЁТ: ${R.fio} (${R.age} лет, ${R.zodiac})`, "", "ЦИФРОВОЙ СЛЕД: " + lvl, `Источник поиска: ${R.data.engine}`, ""];
        const f = R.profiles.filter(p => p.status === "found");
        if (f.length) { L.push("ПРОФИЛИ:"); f.forEach(p => L.push(`- ${p.platform}: ${p.url}${p.source === "guess" ? " (подбор, не подтверждено)" : ""}`)); L.push(""); }
        if (R.strong.length) { L.push("УПОМИНАНИЯ (высокая достоверность):"); R.strong.forEach(h => L.push(`- ${h.title} — ${h.url}`)); L.push(""); }
        L.push("КВАДРАТ ПИФАГОРА:"); Object.values(R.pyth.cells).forEach(c => L.push(`- ${c.title}: ${c.count ? String(c.n).repeat(c.count) : "—"} — ${c.text}`)); L.push("");
        L.push("МАТРИЦА СУДЬБЫ:"); [...R.dest.points, ...R.dest.purposes].forEach(p => L.push(`- ${p.label}: ${p.n} «${p.name}»`)); L.push("");
        L.push("ВЫВОДЫ:"); key.forEach(k => L.push("- " + k));
        if (R.ai) { L.push(""); L.push("Комментарий ИИ: " + R.ai); }
        return L.join("\n");
    }

    async function saveDossier(R) {
        const f = R.profiles.filter(p => p.status === "found").map(p => p.platform + (p.source === "guess" ? "?" : "")).join(",");
        const summary = `[v2 · ${R.data.engine}] достоверных: ${R.strong.length}, по имени: ${R.weak.length}, профили: ${f || "—"}. ` + (R.ai || key0(R));
        try {
            await fetch(DB_URL + "/rest/v1/dossiers", {
                method: "POST",
                headers: { apikey: DB_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
                body: JSON.stringify({ visitor_id: typeof getVisitorId === "function" ? getVisitorId() : "guest", fio: R.fio, birth_date: R.dob, instagram: R.nicks[0] || "Не указан", telegram: $("p-tg").value.trim() || "Не указан", ai_summary: summary.slice(0, 1800) })
            });
        } catch (e) {}
    }
    const key0 = R => `Число судьбы ${R.pyth.life}, матрица: «${R.dest.points[0].name}» / «${R.dest.purposes[2].name}».`;

    // ------------------------- кнопки -------------------------
    window.runAiProbe = run;
    window.resetProbe = function () {
        $("dossier-result").style.display = "none";
        $("scanner-fill").style.width = "0%";
        $("probe-form-box").style.display = "block";
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    window.copyReport = async function () {
        try { await navigator.clipboard.writeText(lastReportText); $("copy-btn").textContent = "✓ Скопировано"; }
        catch (e) { const t = document.createElement("textarea"); t.value = lastReportText; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); $("copy-btn").textContent = "✓ Скопировано"; }
        setTimeout(() => $("copy-btn").textContent = "📋 Скопировать отчёт", 2000);
    };
    window.printReport = () => window.print();
})();
