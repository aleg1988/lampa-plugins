
(function () {
    'use strict';

    if (window.hideViewedV7) return;
    window.hideViewedV7 = true;

    var TAG = '[HideViewed V7]';

    // Получаем ID просмотренных фильмов
    function getViewedIds() {
        var ids = Object.create(null);
        var list = [];

        try {
            ['viewed', 'wath', 'watched'].forEach(function (type) {
                var items = Lampa.Favorite.get({ type: type });

                if (Array.isArray(items)) {
                    list = list.concat(items);
                }
            });
        } catch (e) {
            console.warn(TAG, e);
        }

        list.forEach(function (item) {
            if (item && item.id != null) {
                ids[String(item.id)] = true;
            }
        });

        return ids;
    }

    // Проверяем, является ли объект фильмом или сериалом
    function isMovie(item) {
        if (!item || typeof item !== 'object') return false;

        return item.id != null &&
            (
                item.media_type === 'movie' ||
                item.media_type === 'tv' ||
                !!item.release_date ||
                !!item.first_air_date
            );
    }

    // Проверяем статус просмотра
    function isViewed(item, ids) {
        if (!isMovie(item)) return false;

        if (ids[String(item.id)]) return true;

        try {
            var status = Lampa.Favorite.check(item);

            return !!(
                status &&
                (status.viewed || status.wath || status.watched)
            );
        } catch (e) {
            return false;
        }
    }

    // Фильтруем массив фильмов
    function filterArray(arr, ids) {
        if (!Array.isArray(arr)) return arr;

        return arr.filter(function (item) {
            return !isViewed(item, ids);
        });
    }

    // Обрабатываем вложенные ответы API
    function walk(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 5) return;

        if (Array.isArray(data)) {
            return;
        }

        [
            'results',
            'cast',
            'crew',
            'items',
            'movies',
            'shows'
        ].forEach(function (key) {
            if (Array.isArray(data[key])) {
                data[key] = filterArray(data[key], ids);
            }
        });

        [
            'data',
            'response',
            'credits',
            'combined_credits'
        ].forEach(function (key) {
            if (data[key] && typeof data[key] === 'object') {
                walk(data[key], ids, depth + 1);
            }
        });
    }

    // Чёрно-белые просмотренные карточки
    function addStyles() {
        if (document.getElementById('hide-viewed-v7-style')) return;

        var style = document.createElement('style');

        style.id = 'hide-viewed-v7-style';

        style.textContent = `
            .card:has(.card__marker--viewed) .card__view,
            .card:has(.card__marker--viewed) .card__view img,
            .card:has(.card__marker--viewed) .card__img,
            .card:has(.card__marker--viewed) .card__img img,
            .card:has(.card__marker--viewed) img {
                filter: grayscale(100%) !important;
            }

            .card:has(.card__marker--viewed) {
                opacity: 0.8;
            }
        `;

        document.head.appendChild(style);
    }

    // Запуск наблюдения за новыми карточками
    function observeCards() {
        addStyles();

        if (!document.body) return;

        var observer = new MutationObserver(function () {
            addStyles();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Основной запуск
    function start() {
        if (
            !window.Lampa ||
            !Lampa.Listener ||
            !Lampa.Favorite
        ) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = String(
                    event.params && event.params.url || ''
                );

                // Поиск оставляем без изменений
                if (
                    url.indexOf('/search/') !== -1 ||
                    url.indexOf('/search?') !== -1
                ) return;

                walk(event.data, getViewedIds(), 0);

            } catch (e) {
                console.warn(TAG, e);
            }
        });

        observeCards();

        console.log(TAG, 'Plugin loaded');
    }

    if (window.appready) {
        start();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') {
                start();
            }
        });
    }
})();
