
(function () {
    'use strict';

    if (window.hideViewedV10) return;
    window.hideViewedV10 = true;

    var TAG = '[HideViewed V10]';

    // Получаем список просмотренных фильмов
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

    // Зелёная галочка на просмотренных постерах
    function installStyle() {
        if (document.getElementById('hide-viewed-v10-css')) return;

        var css = document.createElement('style');
        css.id = 'hide-viewed-v10-css';

        css.textContent = `
            .card:has(.card__marker--viewed) .card__view {
                position: relative !important;
                overflow: hidden !important;
                opacity: 1 !important;
            }

            .card:has(.card__marker--viewed) .card__view img,
            .card:has(.card__marker--viewed) .card__img,
            .card:has(.card__marker--viewed) .card__img img {
                filter: none !important;
            }

            .card:has(.card__marker--viewed) .card__marker--viewed {
                display: none !important;
            }

            .card:has(.card__marker--viewed) .card__view::after {
                content: '✓';
                position: absolute;
                inset: 0;
                z-index: 20;
                display: flex;
                align-items: center;
                justify-content: center;
                box-sizing: border-box;
                color: #fff;
                font-family: Arial, sans-serif;
                font-size: clamp(56px, 13vw, 112px);
                font-weight: 900;
                line-height: 1;
                text-shadow:
                    0 2px 12px rgba(0, 0, 0, .55),
                    0 0 24px rgba(0, 255, 70, .9);
                background: rgba(0, 190, 55, .34);
                border-radius: inherit;
                pointer-events: none;
            }
        `;

        document.head.appendChild(css);
    }

    // Следим за появлением новых карточек
    function observeCards() {
        installStyle();

        if (!document.body || window.hideViewedV10Observer) return;

        window.hideViewedV10Observer = new MutationObserver(function () {
            installStyle();
        });

        window.hideViewedV10Observer.observe(document.body, {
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

    if (window.appready && window.Lampa) {
        start();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') start();
        });
    }
})();
