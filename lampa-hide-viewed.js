
(function () {
    'use strict';

    if (window.hideViewedV4) return;
    window.hideViewedV4 = true;

    function start() {
        if (!window.Lampa || !Lampa.Listener ||
            !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                var data = event.data;
                if (!data || !Array.isArray(data.results)) return;

                var url = (event.params && event.params.url) || '';
                if (url.indexOf('/search/') !== -1) return;

                var viewed = Lampa.Favorite.get({
                    type: 'viewed'
                }) || [];

                var ids = {};

                viewed.forEach(function (item) {
                    if (item && item.id != null) {
                        ids[String(item.id)] = true;
                    }
                });

                data.results = data.results.filter(function (item) {
                    if (!item || item.id == null) return true;

                    var status = Lampa.Favorite.check(item);

                    return !ids[String(item.id)] &&
                        !(status && status.viewed);
                });

            } catch (e) {
                console.log('[HideViewed V4]', e);
            }
        });

        console.log('[HideViewed V4] Active');
    }

    if (window.appready) {
        start();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') start();
        });
    }
})();
