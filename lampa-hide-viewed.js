
(function () {
    'use strict';

    if (window.hideViewedV5) return;
    window.hideViewedV5 = true;

    var TAG = '[HideViewed V5]';

    function viewedIds() {
        var ids = Object.create(null);
        var list = [];

        try {
            if (Lampa.Favorite &&
                typeof Lampa.Favorite.get === 'function') {
                ['viewed', 'wath', 'watched'].forEach(function (type) {
                    try {
                        var part = Lampa.Favorite.get({ type: type });
                        if (Array.isArray(part)) list = list.concat(part);
                    } catch (e) {}
                });
            }
        } catch (e) {}

        list.forEach(function (item) {
            if (!item || item.id == null) return;

            var source = item.source || 'tmdb';
            ids[source + ':' + String(item.id)] = true;
            ids['*:' + String(item.id)] = true;
        });

        return ids;
    }

    function isContent(item) {
        return !!(item && typeof item === 'object' &&
            item.id !== undefined &&
            (item.media_type === 'movie' ||
             item.media_type === 'tv' ||
             item.release_date ||
             item.first_air_date ||
             item.source === 'tmdb' ||
             item.source === 'cub'));
    }

    function isViewed(item, ids) {
        if (!isContent(item)) return false;

        var source = item.source || 'tmdb';
        if (ids[source + ':' + String(item.id)] ||
            ids['*:' + String(item.id)]) return true;

        try {
            var status = Lampa.Favorite.check(item);
            return !!(status &&
                (status.viewed || status.wath || status.watched));
        } catch (e) {}

        return false;
    }

    function filterArray(arr, ids) {
        if (!Array.isArray(arr) || !arr.length) return arr;

        var hasContent = arr.some(isContent);
        if (!hasContent) return arr;

        return arr.filter(function (item) {
            return !isViewed(item, ids);
        });
    }

    function walk(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 4) return;
        if (Array.isArray(data)) return;

        ['results', 'cast', 'crew', 'items',
         'movies', 'shows'].forEach(function (key) {
            if (Array.isArray(data[key])) {
                data[key] = filterArray(data[key], ids);
            }
        });

        ['data', 'response', 'credits',
         'combined_credits'].forEach(function (key) {
            if (data[key] && typeof data[key] === 'object') {
                if (Array.isArray(data[key])) {
                    data[key] = filterArray(data[key], ids);
                } else {
                    walk(data[key], ids, depth + 1);
                }
            }
        });
    }

    function start() {
        if (!window.Lampa || !Lampa.Listener ||
            !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data ||
                    typeof event.data !== 'object') return;

                var url = String(
                    event.params && event.params.url || ''
                );

                if (url.indexOf('/search/') !== -1 ||
                    url.indexOf('/search?') !== -1) return;

                walk(event.data, viewedIds(), 0);

            } catch (e) {
                console.warn(TAG, e);
            }
        });

        console.log(TAG, 'active');
    }

    if (window.appready) {
        start();
    } else if (window.Lampa && Lampa.Listener) {
        Lampa.Listener.follow('app', function (event) {
            if (event && event.type === 'ready') start();
        });
    }
})();
