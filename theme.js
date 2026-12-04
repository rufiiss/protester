/* ProTestEr — theme.js
   Подключать в <head> БЕЗ defer, чтобы тема применялась до отрисовки страницы:
   <script src="theme.js"></script>
   Заменяет оба старых блока <script> с localStorage.getItem('theme'). */
(function () {
    var root = document.documentElement;
    var KEY = 'theme';
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function stored() {
        try { return localStorage.getItem(KEY); } catch (e) { return null; }
    }

    function isDark() {
        var s = stored();
        return s ? s === 'dark' : !!(mq && mq.matches);
    }

    function apply(dark) {
        root.classList.toggle('dark-theme', dark);
        var btn = document.getElementById('theme-toggle');
        if (btn) {
            btn.setAttribute('aria-checked', dark ? 'true' : 'false');
            btn.setAttribute('title', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
        }
    }

    // Применяем сразу, пока страница ещё не нарисована (нет «вспышки» белого)
    apply(isDark());

    document.addEventListener('DOMContentLoaded', function () {
        apply(root.classList.contains('dark-theme'));
    });

    // Обработчик клика стоит на document в фазе «перехвата» и гасит остальные
    // обработчики кнопки (старые скрипты на странице), чтобы они не переключали
    // тему второй раз и не отменяли друг друга.
    document.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('#theme-toggle') : null;
        if (!btn) return;
        e.stopImmediatePropagation();
        e.preventDefault();

        var dark = !root.classList.contains('dark-theme');
        root.classList.add('theme-switching');
        apply(dark);
        try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (err) {}
        setTimeout(function () { root.classList.remove('theme-switching'); }, 450);
    }, true);

    // Если пользователь ничего не выбирал вручную — следуем за системной темой
    if (mq && mq.addEventListener) {
        mq.addEventListener('change', function (e) {
            if (!stored()) apply(e.matches);
        });
    }
})();
