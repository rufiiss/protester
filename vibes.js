// ==========================================
// СИСТЕМА ДИНАМИЧЕСКИХ ВАЙБОВ (ИСПРАВЛЕННАЯ)
// ==========================================

const VIBE_TYPES = {
    none: { name: "✨ Выбрать вайб", particle: "", count: 0 },
    newyear: { name: "🎄 Новогодний", particle: "❄️", count: 35 },
    glamour: { name: "✨ Гламурный", particle: "💎", count: 25 },
    depressive: { name: "🌧️ Депрессивный", particle: "💧", count: 30 },
    fun: { name: "🎉 Веселый", particle: "⭐", count: 30 },
    holiday: { name: "🎈 Праздничный", particle: "🎈", count: 20 }
};

// Страница прохождения теста — без вайбов вообще
function vibeIsTestPage() {
    return document.body && (document.body.classList.contains("test-body") || /(^|\/)test\.html$/.test(location.pathname));
}

// Ищем место для селектора вайба в шапке (у разных страниц шапка разная)
function vibeFindHost() {
    let host = document.querySelector(".header-right");
    if (host) return host;

    const row = document.querySelector(".header-top-row") || document.querySelector(".header-top");
    if (!row) return document.querySelector("header");

    // Создаём .header-right рядом с плеером, чтобы раскладка шапки не поехала
    host = document.createElement("div");
    host.className = "header-right";
    const player = row.querySelector(".track-player");
    row.appendChild(host);
    if (player) host.appendChild(player);
    return host;
}

function vibeSafeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function vibeSafeSet(key, val) {
    try { localStorage.setItem(key, val); } catch (e) {}
}
function vibeSafeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) {}
}

function initVibes() {
    // На странице теста вайбы не используются
    if (vibeIsTestPage()) return;

    const headerRight = vibeFindHost();
    if (!headerRight) return;

    if (!document.getElementById("vibe-widget-box")) {
        const widget = document.createElement("div");
        widget.id = "vibe-widget-box";
        widget.className = "vibes-widget";
        widget.innerHTML = `
            <select id="vibe-selector" class="vibes-select" title="Выбрать атмосферу сайта">
                <option value="none">✨ Выбрать вайб</option>
                <option value="newyear">🎄 Новогодний</option>
                <option value="glamour">✨ Гламурный</option>
                <option value="depressive">🌧️ Депрессивный</option>
                <option value="fun">🎉 Веселый</option>
                <option value="holiday">🎈 Праздничный</option>
            </select>
        `;
        headerRight.appendChild(widget);
    }

    // 2. Создаем контейнер для частиц, если его нет
    if (!document.getElementById("vibe-particles-container")) {
        const pContainer = document.createElement("div");
        pContainer.id = "vibe-particles-container";
        document.body.appendChild(pContainer);
    }

    // 3. Восстанавливаем сохраненный вайб (по умолчанию "none")
    let savedVibe = vibeSafeGet("protester_current_vibe") || "none";
    if (!VIBE_TYPES[savedVibe]) savedVibe = "none";
    const selectEl = document.getElementById("vibe-selector");
    
    if (selectEl) {
        selectEl.value = savedVibe;
        applyVibe(savedVibe);

        // Слушаем изменение селекта
        selectEl.addEventListener("change", (e) => {
            const vibe = e.target.value;
            
            if (vibe === "none") {
                // Если выбрали сброс — удаляем из памяти и отключаем
                vibeSafeRemove("protester_current_vibe");
            } else {
                // Иначе сохраняем выбор
                vibeSafeSet("protester_current_vibe", vibe);
            }
            
            applyVibe(vibe);
        });
    }
}

function applyVibe(vibeKey) {
    if (vibeIsTestPage()) return;
    // 1. Очищаем все классы вайбов с тела страницы
    document.body.classList.remove("vibe-newyear", "vibe-glamour", "vibe-depressive", "vibe-fun", "vibe-holiday");
    
    // 2. Очищаем контейнер с падающими частицами
    const container = document.getElementById("vibe-particles-container");
    if (container) {
        container.innerHTML = "";
    }

    // 3. Если вайб не выбран (значение "none"), выходим — сайт возвращается к обычным стилям
    if (!vibeKey || vibeKey === "none") {
        return;
    }

    // 4. Иначе применяем выбранный вайб
    document.body.classList.add(`vibe-${vibeKey}`);

    if (!container) return;

    const vibe = VIBE_TYPES[vibeKey];
    if (!vibe || vibe.count === 0) return;

    for (let i = 0; i < vibe.count; i++) {
        const p = document.createElement("div");
        p.className = "vibe-particle";
        p.textContent = vibe.particle;
        
        const left = Math.random() * 100;
        const duration = 4 + Math.random() * 6;
        const delay = Math.random() * 5;
        const size = 12 + Math.random() * 18;

        p.style.left = `${left}vw`;
        p.style.fontSize = `${size}px`;
        p.style.animationDuration = `${duration}s`;
        p.style.animationDelay = `${delay}s`;

        container.appendChild(p);
    }
}

// Запускаем при загрузке страницы
document.addEventListener("DOMContentLoaded", initVibes);
