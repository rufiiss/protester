// =========================================
// ЕДИНЫЙ НЕПРЕРЫВНЫЙ ПЛЕЕР (player.js)
// =========================================
let playlist = [
    { title: "ХАННА - Потеряла голову", src: "audio/track.mp3.m4a" },
    { title: "Каста — Вокруг шум", src: "audio/Каста - Вокруг шум.m4a" },
    { title: "Вера Брежнева — Близкие люди", src: "audio/Вера Брежнева - Близкие люди.m4a" },
    { title: "VILLIAN, madk1d — ДИНАСТИЯ", src: "audio/VILLIAN, madk1d - ДИНАСТИЯ.m4a" },
    { title: "PIZZA — Фары", src: "audio/PIZZA - Фары.mp3" },
    { title: "Любэ — Ты неси меня река", src: "audio/Любэ - Ты неси меня река Краса.m4a" },
    { title: "Вектор А — Не вернусь", src: "audio/Вектор А - Не вернусь.mp3" },
    { title: "Quest Pistols Show", src: "audio/Quest_Pistols_Show,_Палагин_Влад,_Захарин_Максим,.mp3" },
    { title: "если я pull up x sound of da ( darihanna blend)", src: "audio/если я pull up x sound of da ( darihanna blend).mp3" },
    { title: "Время и стекло — #кАроче", src: "audio/#кАроче.mp3" },
    { title: "Alisha - MAMA", src: "audio/Alisha - MAMA.m4a" },
    { title: "ANIKV,_Несатый_АА,_Онанова_АК_там,_где_хорошо", src: "audio/ANIKV,_Несатый_АА,_Онанова_АК_там,_где_хорошо.mp3" },
    { title: "Big Baby Tape - 4x4", src: "audio/Big Baby Tape - 4x4.m4a" },
    { title: "HOLLYFLAME,_Лапай_Владислав_Александрович_Тону", src: "audio/HOLLYFLAME,_Лапай_Владислав_Александрович_Тону.m4a" },
    { title: "I got love", src: "audio/I_Got_Love_feat_Рем_Дигга,_I_Got_Love_feat_Рем_Дигга.mp3" },
    { title: "ICEGERGERT - Sky priority", src: "audio/ICEGERGERT - Sky priority.m4a" },
    { title: "Icegergert - Евродэнсru", src: "audio/Icegergert - Евродэнсru.m4a" },
    { title: "Icegergert, Zivert - БАНК", src: "audio/Icegergert, Zivert - БАНК.m4a" },
    { title: "Jah Khalib - Davay Uletim Daleko", src: "audio/Jah Khalib - Davay Uletim Daleko.mp3" },
    { title: "Kai Angel - andy warhol", src: "audio/Kai Angel - andy warhol.m4a" },
    { title: "MALOLETNIAIA LIUBOV", src: "audio/MALOLETNIAIA LIUBOV, MALOLETNIAIA LIUBOV.mp3" },
    { title: "memobabii - LV SANDALS", src: "audio/memobabii, memobabii, memobabii - LV SANDALS.m4a" },
    { title: "Miyagi  Эндшпиль, NERAK - Именно та", src: "audio/Miyagi  Эндшпиль, NERAK - Именно та.mp3" },
    { title: "NEON", src: "audio/NEON (Новый Свет Ребёнок).m4a" },
    { title: "remember - Кожура", src: "audio/remember - Кожура.mp3" },
    { title: "SKY RAE - Big Business", src: "audio/SKY RAE - Big Business.m4a" },
    { title: "SKY RAE - Burnout", src: "audio/SKY RAE - Burnout.m4a" },
    { title: "tATu - Ya Soshla S Uma", src: "audio/tATu - Ya Soshla S Uma.mp3" },
    { title: "Three 6 Mafia  Topic - Half On a Sack", src: "audio/Three 6 Mafia  Topic - Half On a Sack.mp3" },
    { title: "TRITIA,_Мартюшов_Вячеслав_Матвеевич_Ливнями", src: "audio/TRITIA,_Мартюшов_Вячеслав_Матвеевич_Ливнями.m4a" },
    { title: "UncleFlexxx - SMS", src: "audio/UncleFlexxx - SMS.m4a" },
    { title: "Voskresenskii - Франсе", src: "audio/Voskresenskii - Франсе.m4a" },
    { title: "william, Britney Spears - Scream  Shout", src: "audio/william, Britney Spears - Scream  Shout.mp3" },
    { title: "YASMI - Думай и богатей", src: "audio/YASMI - Думай и богатей.m4a" },
    { title: "YASMI, Полка - Сокровище", src: "audio/YASMI, Полка - Сокровище.m4a" },
    { title: "Баста - Мама", src: "audio/Баста - Мама.m4a" },
    { title: "Бьянка, ST - На дух не переношу", src: "audio/Бьянка, ST - На дух не переношу.m4a" },
    { title: "В городе ветренно", src: "audio/В_городе_ветрено_feat_Скриптонит,_В_городе_ветрено_feat_Скриптонит.mp3" },
    { title: "Валерий Меладзе - Магдалина", src: "audio/Валерий Меладзе - Магдалина.m4a" },
    { title: "Вахтанг - Дай мне воздух", src: "audio/Вахтанг - Дай мне воздух.m4a" },
    { title: "День и ночь", src: "audio/День и ночь, День и ночь.mp3" },
    { title: "Ева Польна - Megapolis", src: "audio/Ева Польна - Megapolis.m4a" },
    { title: "Кухни", src: "audio/Кухни.m4a" },
    { title: "Полка, YASMI - Омут", src: "audio/Полка, YASMI - Омут.m4a" },
    { title: "БумБайБумДиги", src: "audio/Потап_и_Настя,_Олексй_Потапенко,_Олексй_Завгороднй.m4a" },
    { title: "I Was Made For Lovin", src: "audio/I Was Made For Lovin' You, I Was Made For Lovin' You.mp3" },
    { title: "Pump It, Pump It", src: "audio/Pump It, Pump It.mp3" },
    { title: "Pump It Up", src: "audio/Pump It Up (UK Radio Edit), Pump It Up (UK Radio Edit).mp3" },
    { title: "Санта Лючия", src: "audio/Санта Лючия, Санта Лючия.mp3" },
    { title: "Satisfaction", src: "audio/Satisfaction (Uk Radio Edit).mp3" },
    { title: "Голая, Голая", src: "audio/Голая, Голая.mp3" },
    { title: "Голая", src: "audio/Голая, Голая (1).mp3" },
    { title: "Пьяные города", src: "audio/Пьяные города.mp3" },
    { title: "Незабудка", src: "audio/Незабудка, Незабудка.mp3" },
    { title: "ASPHALT 8", src: "audio/ASPHALT 8, ASPHALT 8.mp3" },
    { title: "Ayy Macarena", src: "audio/Ayy Macarena, Ayy Macarena.mp3" },
    { title: "Это всё она", src: "audio/Это всё она, Это всё она.mp3" },
    { title: "На чиле", src: "audio/На_чиле_feat_Егор_Крид,_The_Limba,_blago_white,_OG_Buda,_Тимати.mp3" },
    { title: "Сердце", src: "audio/Сердце, Сердце.mp3" },
    { title: "Гучи", src: "audio/Гучи, Гучи.mp3" },
    { title: "Перо", src: "audio/Перо, Перо.mp3" },
    { title: "Dazhe ne polovina", src: "audio/Dazhe ne polovina, Dazhe ne polovina.mp3" },
    { title: "Ona gorit na tantspole", src: "audio/Ona gorit na tantspole, Ona gorit na tantspole.mp3" },
    { title: "Navai - Сгореть", src: "audio/Navai - Сгореть.m4a" },
    { title: "MATRANG - Заманчивая", src: "audio/MATRANG,_Алан_Хадзарагов,_Алан_Хадзарагов_Заманчивая.mp3" },
    { title: "Натали - Шахерезада", src: "audio/Натали, Натали - Шахерезада.m4a" },
    { title: "МОТ - Мама, я в Дубае", src: "audio/МОТ - Мама, я в Дубае.mp3" },
    { title: "ЦУЕФА - Я ТЕБЯ МОГНУ", src: "audio/ЦУЕФА - Я ТЕБЯ МОГНУ.m4a" },
    { title: "Kamazz - на колени поставлю", src: "audio/Kamazz,_Тихомиров_ВМ,_Розыскул_ДА,_Тихомиров_ВМ,_Тихомиров_Вм,_Zhara.mp3" },
    { title: "Pimp Schwab - Все Что Нас Не Убивает", src: "audio/Pimp_Schwab_Вс_Что_Нас_Не_Убивает_Extended_Club_Mix.mp3" },
    { title: "Катрин Штоль - Пьяный", src: "audio/Катрин Штоль - Пьяный.m4a" },
    { title: "MakSim - Знаешь ли ты", src: "audio/MakSim - Znaesh Li Ty.mp3" },
    { title: "AGENT-PROVOCATEUR", src: "audio/AGENT-PROVOCATEUR.m4a" },
    { title: "Гастролер (Ого)", src: "audio/Гастролер (Ого).m4a" },
    { title: "ПЕРВЫЙ РАЗ", src: "audio/ПЕРВЫЙ РАЗ.m4a" },
    { title: "БумБайБумДиги", src: "audio/Потап_и_Настя,_Олексй_Потапенко,_Олексй_Завгороднй.m4a" },
    { title: "I Was Made For Lovin", src: "audio/I Was Made For Lovin' You, I Was Made For Lovin' You.mp3" },
    { title: "Цезарь group", src: "audio/Цезарь group.m4a" }
];

document.addEventListener("DOMContentLoaded", async () => {
    const audio = document.getElementById("daily-track");
    const trackNameEl = document.getElementById("track-name");
    const dropdownBtn = document.getElementById("track-dropdown-btn");
    const dropdownMenu = document.getElementById("track-list-dropdown");
    const toggleBtn = document.getElementById("music-toggle-btn");
    const stopBtn = document.getElementById("music-stop-btn");
    const nextBtn = document.getElementById("music-next-btn");

    // 1. Логика открытия заблюренного фото в шапке
    const photoBox = document.getElementById("header-photo-box");
    if (photoBox) {
        photoBox.addEventListener("click", () => {
            photoBox.classList.toggle("unblurred");
        });
    }

    if (!audio) return;

    // Плейлист из базы (управляется из админки). Если не вышло — работает встроенный список выше.
    try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 4000);
        const r = await fetch("https://fpudfywdusuxptivtykg.supabase.co/rest/v1/tracks?select=title,src&is_active=eq.true&order=sort_order.asc,id.asc", {
            headers: { apikey: "sb_publishable_bXjpOWUI8haiuK4o21rMQw_-vTD4I0z" },
            signal: ctl.signal
        });
        clearTimeout(to);
        if (r.ok) { const rows = await r.json(); if (Array.isArray(rows) && rows.length) playlist = rows; }
    } catch (e) {}

    audio.volume = 0.3;

    // Восстанавливаем состояние из localStorage
    let currentTrackIndex = parseInt(localStorage.getItem("protester_track_index") || "0", 10);
    if (isNaN(currentTrackIndex) || currentTrackIndex >= playlist.length) currentTrackIndex = 0;

    let isPlaying = localStorage.getItem("protester_music_playing") === "true";
    let savedTime = parseFloat(localStorage.getItem("protester_track_time") || "0");

    if (isPlaying) {
    audio.play().catch(() => {
        // Если браузер заблокировал автоплей, песня заиграет при первом же клике пользователя по странице
        document.addEventListener("click", () => audio.play(), { once: true });
    });
}

    // Заполняем выпадающий список треков
    function renderTrackList() {
        if (!dropdownMenu) return;
        dropdownMenu.innerHTML = "";
        playlist.forEach((track, idx) => {
            const li = document.createElement("li");
            li.textContent = `${idx + 1}. ${track.title}`;
            if (idx === currentTrackIndex) li.classList.add("active-track");
            li.onclick = (e) => {
                e.stopPropagation();
                currentTrackIndex = idx;
                savedTime = 0;
                loadTrack(currentTrackIndex, true, 0);
                dropdownMenu.style.display = "none";
            };
            dropdownMenu.appendChild(li);
        });
    }

    function loadTrack(index, shouldPlay = false, startTime = 0) {
        const track = playlist[index];
        // кодируем каждый сегмент: иначе «#» в имени файла (#кАроче.mp3) обрезает адрес
        audio.src = track.src.startsWith("http")
    ? track.src
    : track.src.split("/").map(encodeURIComponent).join("/");

        if (trackNameEl) trackNameEl.textContent = track.title;
        localStorage.setItem("protester_track_index", index);
        renderTrackList();

        audio.addEventListener("loadedmetadata", () => {
            if (startTime > 0 && startTime < audio.duration) {
                audio.currentTime = startTime;
            }
        }, { once: true });

        if (shouldPlay) {
            audio.play().then(() => {
                isPlaying = true;
                localStorage.setItem("protester_music_playing", "true");
                if (toggleBtn) toggleBtn.textContent = "⏸ Пауза";
            }).catch(() => {
                // Если браузер заблокировал автоплей при переходе — запустится при первом клике в любом месте
                isPlaying = false;
                if (toggleBtn) toggleBtn.textContent = "▶ Включить";
                document.addEventListener("click", resumeOnInteraction, { once: true });
            });
        } else {
            if (toggleBtn) toggleBtn.textContent = "▶ Включить";
        }
    }

    function resumeOnInteraction() {
        if (localStorage.getItem("protester_music_playing") === "true" && audio.paused) {
            audio.play().then(() => {
                if (toggleBtn) toggleBtn.textContent = "⏸ Пауза";
            }).catch(() => {});
        }
    }

    // Сохраняем позицию трека каждую секунду и перед уходом со страницы
    setInterval(() => {
        if (!audio.paused) {
            localStorage.setItem("protester_track_time", audio.currentTime);
        }
    }, 800);

    // pagehide — на iOS/Android beforeunload часто не срабатывает
    window.addEventListener("pagehide", () => {
        localStorage.setItem("protester_track_time", audio.currentTime);
        localStorage.setItem("protester_music_playing", !audio.paused ? "true" : "false");
    });
    window.addEventListener("beforeunload", () => {
        localStorage.setItem("protester_track_time", audio.currentTime);
        localStorage.setItem("protester_music_playing", !audio.paused ? "true" : "false");
    });

    // Открытие / закрытие списка треков
    if (dropdownBtn && dropdownMenu) {
        dropdownBtn.onclick = (e) => {
            e.stopPropagation();
            const isOpen = dropdownMenu.style.display === "block";
            dropdownMenu.style.display = isOpen ? "none" : "block";
            if (!isOpen) {
                const act = dropdownMenu.querySelector(".active-track");
                if (act) dropdownMenu.scrollTop = Math.max(0, act.offsetTop - dropdownMenu.clientHeight / 2);
            }
        };
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") dropdownMenu.style.display = "none";
        });
        document.addEventListener("click", (e) => {
            if (!dropdownMenu.contains(e.target)) dropdownMenu.style.display = "none";
        });
    }

    // Кнопка Включить / Пауза
    if (toggleBtn) {
        toggleBtn.onclick = () => {
            if (audio.paused) {
                audio.play();
                localStorage.setItem("protester_music_playing", "true");
                toggleBtn.textContent = "⏸ Пауза";
            } else {
                audio.pause();
                localStorage.setItem("protester_music_playing", "false");
                toggleBtn.textContent = "▶ Включить";
            }
        };
    }

    // Кнопка СТОП (полностью останавливает и сбрасывает на 0:00)
    if (stopBtn) {
        stopBtn.onclick = () => {
            audio.pause();
            audio.currentTime = 0;
            localStorage.setItem("protester_music_playing", "false");
            localStorage.setItem("protester_track_time", "0");
            if (toggleBtn) toggleBtn.textContent = "▶ Включить";
        };
    }

    // Кнопка Следующий трек
    if (nextBtn) {
        nextBtn.onclick = () => {
            const wasPlaying = !audio.paused;
            currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
            loadTrack(currentTrackIndex, wasPlaying, 0);
        };
    }

    // Автопереход на следующий трек по окончании
    audio.onended = () => {
        currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
        loadTrack(currentTrackIndex, true, 0);
    };

    // Инициализация при загрузке страницы
    loadTrack(currentTrackIndex, isPlaying, savedTime);
});
