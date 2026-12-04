// ==========================================
// ТРЕКЕР СОБЫТИЙ И ИДЕНТИФИКАЦИИ ПОСЕТИТЕЛЕЙ
// ==========================================
const TRACKER_PROJECT_ID = "fpudfywdusuxptivtykg";
const TRACKER_URL = "https://" + TRACKER_PROJECT_ID + ".supabase.co";
const TRACKER_KEY = "sb_publishable_bXjpOWUI8haiuK4o21rMQw_-vTD4I0z";

// 1. Уникальный идентификатор посетителя устройства
function getVisitorId() {
    let vid = localStorage.getItem("protester_visitor_id");
    if (!vid) {
        vid = "vis_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
        localStorage.setItem("protester_visitor_id", vid);
    }
    return vid;
}

// 2. Строгое имя посетителя (авто-гость или то, что ввел пользователь)
function getVisitorName() {
    const savedName = localStorage.getItem("protester_user_name");
    if (savedName && savedName.trim()) {
        return savedName.trim();
    }
    const shortCode = getVisitorId().replace("vis_", "").substring(0, 4).toUpperCase();
    return `Гость #${shortCode}`;
}

// 3. Сохранение имени, когда пользователь вводит его на сайте
function setVisitorName(newName) {
    if (newName && newName.trim()) {
        localStorage.setItem("protester_user_name", newName.trim().substring(0, 40));
    }
}
function rememberVisitorName(fio) {
    setVisitorName(fio);
}

// 4. Определение устройства (Телефон или ПК)
function getDeviceType() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? "📱 Телефон" : "💻 Компьютер";
}

// 5. Умное получение гео с кешированием (защита от ошибки 429)
async function getCachedGeo() {
    const cached = localStorage.getItem("protester_geo_cache");
    if (cached) {
        try {
            return JSON.parse(cached);
        } catch (e) {}
    }

    try {
        // Используем ipapi.co с таймаутом
        const res = await fetch("https://ipapi.co/json/");
        if (res.ok) {
            const data = await res.json();
            // Проверяем, что нет ошибки лимита в ответе
            if (!data.error) {
                const geo = {
                    country: data.country_name || null,
                    city: data.city || null
                };
                // Сохраняем в кеш навсегда для этого браузера
                localStorage.setItem("protester_geo_cache", JSON.stringify(geo));
                return geo;
            }
        }
    } catch (e) {
        // Тихо пропускаем, если заблокировано рекламорезкой или нет сети
    }

    // Если не удалось определить, возвращаем пустые поля, чтобы не ломать трекер
    const emptyGeo = { country: null, city: null };
    localStorage.setItem("protester_geo_cache", JSON.stringify(emptyGeo));
    return emptyGeo;
}

// 6. Главная функция отправки события в Журнал Supabase (с гео)
async function logUserEvent(actionText, pageTitle = document.title) {
    // Получаем гео из локального кеша (запрос к сети идет только в самый первый раз!)
    const geo = await getCachedGeo();

    const record = {
        visitor_id: getVisitorId(),
        user_name: getVisitorName(),
        page: pageTitle || window.location.pathname,
        action: actionText || "Открыл страницу",
        device: getDeviceType(),
        country: geo.country,
        city: geo.city
    };

    try {
        await fetch(TRACKER_URL + "/rest/v1/event_logs", {
            method: "POST",
            headers: {
                "apikey": TRACKER_KEY,
                "Authorization": "Bearer " + TRACKER_KEY,
                "Content-Type": "application/json",
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(record)
        });
    } catch (e) {
        // Тихо игнорируем сетевые ошибки
    }
}

// Автоматически записываем вход на любую страницу при загрузке
window.addEventListener("DOMContentLoaded", () => {
    logUserEvent("Открыл страницу");
});

// ==========================================
// УНИВЕРСАЛЬНАЯ ЗАГРУЗКА ФАЙЛОВ В SUPABASE STORAGE
// ==========================================
async function uploadFileToSupabase(fileObj) {
    if (!fileObj) return null;

    const PROJECT_ID = "fpudfywdusuxptivtykg";
    const DB_URL = "https://" + PROJECT_ID + ".supabase.co";
    const DB_KEY = "sb_publishable_bXjpOWUI8haiuK4o21rMQw_-vTD4I0z";

    // Уникальное имя файла
    const fileExt = fileObj.name.split('.').pop();
    const fileName = `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
    const filePath = `uploads/${fileName}`;

    try {
        const res = await fetch(`${DB_URL}/storage/v1/object/protester_uploads/${filePath}`, {
            method: "POST",
            headers: {
                "apikey": DB_KEY,
                "Authorization": "Bearer " + DB_KEY,
                "Content-Type": fileObj.type || "application/octet-stream"
            },
            body: fileObj
        });

        if (!res.ok) throw new Error("Ошибка загрузки файла");

        // Возвращаем публичную ссылку на файл
        return `${DB_URL}/storage/v1/object/public/protester_uploads/${filePath}`;
    } catch (e) {
        console.error(e);
        alert("Не удалось загрузить файл в хранилище.");
        return null;
    }
}

// ==========================================
// ПОТАЙНОЙ ВХОД В АДМИНКУ
// 5 быстрых нажатий (за 4 сек) на заголовок в подвале любой страницы
// ==========================================
document.addEventListener("click", function (e) {
    const t = e.target.closest && e.target.closest("footer .footer-about h3, footer h3");
    if (!t) return;
    const now = Date.now();
    window.__adminTaps = (window.__adminTaps || []).filter(x => now - x < 4000);
    window.__adminTaps.push(now);
    if (window.__adminTaps.length >= 5) {
        window.__adminTaps = [];
        location.href = "/admin/";
    }
});
