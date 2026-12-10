(function () {
    'use strict';

    if (window.lampa_hide_viewed_plugin) return;
    window.lampa_hide_viewed_plugin = true;

    function start() {
        if (!window.Lampa || !Lampa.Listener || !Lampa.Favorite) return;

        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.params || !event.data) return;

                var url = event.params.url || '';
                if (url.indexOf('/search') !== -1) return;
                if (!Array.isArray(event.data.results)) return;

                event.data.results = event.data.results.filter(function (item) {
                    if (!item || item.id == null) return true;

                    var status = Lampa.Favorite.check(item);
                    return !(status && status.viewed);
                });
            } catch (e) {
                console.log('[HideViewed]', e);
            }
        });

        console.log('[HideViewed] Plugin loaded');
    }

    if (window.appready) {
        start();
    } else {
        Lampa.Listener.follow('app', function (event) {
            if (event.type === 'ready') start();
        });
    }
})();