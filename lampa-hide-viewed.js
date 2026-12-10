(function () {
    'use strict';

    if (window.hide_viewed_v2) return;
    window.hide_viewed_v2 = true;

    function start() {
        if (!window.Lampa || !Lampa.Listener || !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = event.params && event.params.url || '';

                // Не фильтруем поиск
                if (url.indexOf('/search') !== -1) return;

                var results = event.data.results;

                if (!Array.isArray(results)) return;

                event.data.results = results.filter(function (item) {
                    if (!item || item.id == null) return true;

                    var status = Lampa.Favorite.check(item);

                    return !(status && status.viewed);
                });

            } catch (e) {
                console.log('[HideViewed]', e);
            }
        });

        console.log('[HideViewed] Global filter active');
    }

    if (window.appready) {
        start();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') start();
        });
    }
})();