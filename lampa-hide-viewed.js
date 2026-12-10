
(function () {
    'use strict';

    if (window.hideViewedV3) return;
    window.hideViewedV3 = true;

    function start() {
        if (!window.Lampa || !Lampa.Listener || !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = event.params && event.params.url || '';

                if (url.indexOf('/search/') !== -1) return;

                var results = event.data.results;
                if (!Array.isArray(results)) return;

                var viewed = Lampa.Favorite.get({
                    type: 'viewed'
                }) || [];

                var ids = {};

                viewed.forEach(function (item) {
                    if (item && item.id != null) {
                        ids[String(item.id)] = true;
                    }
                });

                event.data.results = results.filter(function (item) {
                    if (!item || item.id == null) return true;
                    return !ids[String(item.id)];
                });

            } catch (e) {
                console.log('[HideViewed]', e);
            }
        });

        console.log('[HideViewed] V3 active');
    }

    if (window.appready) {
        start();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') start();
        });
    }
})();
