
(function () {
    'use strict';

    if (window.hideViewedV8) return;
    window.hideViewedV8 = true;

    var TAG = '[HideViewed V8]';

    // Получаем список просмотренных
    function getViewedIds() {
        var ids = Object.create(null);

        try {
            var items = Lampa.Favorite.get({ type: 'viewed' }) || [];

            items.forEach(function (item) {
                if (item && item.id != null) {
                    ids[String(item.id)] = true;
                }
            });
        } catch (e) {
            console.warn(TAG, 'Favorite.get:', e);
        }

        return ids;
    }

    // Определяем фильм или сериал
    function isMedia(item) {
        return item &&
            typeof item === 'object' &&
            item.id != null &&
            (
                item.media_type === 'movie' ||
                item.media_type === 'tv' ||
                item.release_date ||
                item.first_air_date
            );
    }

    // Проверяем отметку просмотра
    function isViewed(item, ids) {
        if (!isMedia(item)) return false;

        if (ids[String(item.id)]) return true;

        try {
            var status = Lampa.Favorite.check(item);
            return !!(status && status.viewed);
        } catch (e) {
            return false;
        }
    }

    // Фильтрация списков
    function filterList(list, ids) {
        if (!Array.isArray(list)) return list;

        return list.filter(function (item) {
            return !isViewed(item, ids);
        });
    }

    // Обработка ответов API и вложенных списков
    function filterResponse(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 5) return;

        if (Array.isArray(data)) return;

        [
            'results',
            'items',
            'movies',
            'shows',
            'cast',
            'crew'
        ].forEach(function (key) {
            if (Array.isArray(data[key])) {
                data[key] = filterList(data[key], ids);
            }
        });

        [
            'data',
            'response',
            'credits',
            'combined_credits'
        ].forEach(function (key) {
            if (data[key] && typeof data[key] === 'object') {
                filterResponse(data[key], ids, depth + 1);
            }
        });
    }

    // Чёрно-белые постеры
    function installGrayscale() {
        if (document.getElementById('hide-viewed-v8-css')) return;

        var css = document.createElement('style');
        css.id = 'hide-viewed-v8-css';

        css.textContent = `
            .card:has(.card__marker--viewed) .card__view img,
            .card:has(.card__marker--viewed) .card__view,
            .card:has(.card__marker--viewed) .card__img,
            .card:has(.card__marker--viewed) .card__img img {
                filter: grayscale(100%) !important;
            }

            .card:has(.card__marker--viewed) .card__view {
                opacity: 0.75;
            }
        `;

        document.head.appendChild(css);
    }

    // Следим за появлением новых карточек
    function observeCards() {
        installGrayscale();

        if (!document.body) return;

        var observer = new MutationObserver(function () {
            installGrayscale();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Перехват ответов Lampa
    function hookRequests() {
        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = String(
                    event.params && event.params.url || ''
                );

                // Поиск не фильтруем
                if (/\/search(?:\/|\?|$)/i.test(url)) return;

                var ids = getViewedIds();

                filterResponse(event.data, ids, 0);

            } catch (e) {
                console.warn(TAG, e);
            }
        });
    }

    function start() {
        if (
            !window.Lampa ||
            !Lampa.Listener ||
            !Lampa.Favorite
        ) return;

        hookRequests();
        observeCards();

        console.log(TAG, 'Plugin active');
    }

    if (window.appready) {
        start();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') start();
        });
    }
})();
