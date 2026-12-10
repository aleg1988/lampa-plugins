
(function () {
    'use strict';

    if (window.hideViewedV6) return;
    window.hideViewedV6 = true;

    var TAG = '[HideViewed V6]';

    function getViewedIds() {
        var ids = Object.create(null);
        var list = [];

        try {
            ['viewed', 'wath', 'watched'].forEach(function (type) {
                var items = Lampa.Favorite.get({ type: type });
                if (Array.isArray(items)) list = list.concat(items);
            });
        } catch (e) {}

        list.forEach(function (item) {
            if (!item || item.id == null) return;
            ids[String(item.id)] = true;
        });

        return ids;
    }

    function isMovie(item) {
        if (!item || typeof item !== 'object') return false;

        return item.id != null &&
            (item.media_type === 'movie' ||
             item.media_type === 'tv' ||
             item.release_date ||
             item.first_air_date ||
             item.title ||
             item.name);
    }

    function isViewed(item, ids) {
        if (!isMovie(item)) return false;

        if (ids[String(item.id)]) return true;

        try {
            var status = Lampa.Favorite.check(item);

            return !!(status &&
                (status.viewed || status.wath || status.watched));
        } catch (e) {}

        return false;
    }

    function filterArray(arr, ids) {
        if (!Array.isArray(arr)) return arr;

        return arr.filter(function (item) {
            if (!isMovie(item)) return true;
            return !isViewed(item, ids);
        });
    }

    function walk(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 5) return;

        if (Array.isArray(data)) {
            data.forEach(function (item) {
                walk(item, ids, depth + 1);
            });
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

    function addStyles() {
        if (document.getElementById('hide-viewed-v6-style')) return;

        var style = document.createElement('style');
        style.id = 'hide-viewed-v6-style';

        style.textContent = `
            .card.hide-viewed-gray .card__view,
            .card.hide-viewed-gray .card__img,
            .card.hide-viewed-gray .card__img img,
            .card.hide-viewed-gray img {
                filter: grayscale(100%) !important;
            }

            .card.hide-viewed-gray {
                opacity: 0.75;
            }
        `;

        document.head.appendChild(style);
    }

    function updateCardColors() {
        var ids = getViewedIds();

        document.querySelectorAll('.card').forEach(function (card) {
            var item = card.data ||
                       card._data ||
                       card.__data;

            if (!item && card.getAttribute('data-id')) {
                item = {
                    id: card.getAttribute('data-id'),
                    media_type: card.getAttribute('data-type')
                };
            }

            if (!item) return;

            if (isViewed(item, ids)) {
                card.classList.add('hide-viewed-gray');
            } else {
                card.classList.remove('hide-viewed-gray');
            }
        });
    }

    function start() {
        if (!window.Lampa ||
            !Lampa.Listener ||
            !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = String(
                    event.params && event.params.url || ''
                );

                if (url.indexOf('/search/') !== -1 ||
                    url.indexOf('/search?') !== -1) return;

                walk(event.data, getViewedIds(), 0);

                setTimeout(updateCardColors, 100);
            } catch (e) {
                console.warn(TAG, e);
            }
        });

        addStyles();

        if (document.body) {
            var observer = new MutationObserver(function () {
                updateCardColors();
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        }

        updateCardColors();

        console.log(TAG, 'Active');
    }

    if (window.appready) {
        start();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') start();
        });
    }
})();
