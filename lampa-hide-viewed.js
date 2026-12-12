
(function () {
    'use strict';

    if (window.hideViewedV21) return;
    window.hideViewedV21 = true;

    var TAG = '[HideViewed V21]';
    var CARD_CLASS = 'hide-viewed-v21';
    var STYLE_ID = 'hide-viewed-v21-css';

    function getViewedIds() {
        var ids = Object.create(null);
        try {
            var items = Lampa.Favorite.get({ type: 'viewed' }) || [];
            items.forEach(function (item) {
                if (item && item.id != null) ids[String(item.id)] = true;
            });
        } catch (e) {
            console.warn(TAG, e);
        }
        return ids;
    }

    function isMedia(item) {
        return item && typeof item === 'object' && item.id != null &&
            (item.media_type === 'movie' || item.media_type === 'tv' ||
             item.release_date || item.first_air_date);
    }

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

    function filterList(list, ids) {
        if (!Array.isArray(list)) return list;
        return list.filter(function (item) {
            return !isViewed(item, ids);
        });
    }

    function filterResponse(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 5 || Array.isArray(data)) return;

        ['results', 'items', 'movies', 'shows', 'cast', 'crew'].forEach(function (key) {
            if (Array.isArray(data[key])) data[key] = filterList(data[key], ids);
        });

        ['data', 'response', 'credits', 'combined_credits'].forEach(function (key) {
            if (data[key] && typeof data[key] === 'object') {
                filterResponse(data[key], ids, depth + 1);
            }
        });
    }

    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;

        var oldStyle = document.getElementById('hide-viewed-v12-css');
        if (oldStyle) oldStyle.remove();

        var css = document.createElement('style');
        css.id = STYLE_ID;
        css.textContent = `
            .${CARD_CLASS} .card__marker--viewed {
                display: none !important;
            }

            .${CARD_CLASS} .card__view {
                position: relative !important;
                overflow: hidden !important;
                border-radius: 8px !important;
                isolation: isolate !important;
                box-shadow: none !important;
            }

            .${CARD_CLASS} .card__view::before {
                content: '';
                position: absolute;
                inset: 0;
                z-index: 4;
                display: block;
                background: rgba(0, 0, 0, .68);
                border-radius: 8px;
                pointer-events: none;
            }

            .${CARD_CLASS} .hv21-symbol {
                position: absolute;
                z-index: 7;
                left: 50%;
                top: 50%;
                transform: translate(-50%, -50%);
                width: 48px;
                height: 48px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                background: rgba(8, 35, 20, .58);
                color: #8BE5AC;
                font-family: Arial, sans-serif;
                font-size: 32px;
                font-weight: 900;
                line-height: 1;
                box-shadow: 0 2px 12px rgba(0, 0, 0, .25);
                pointer-events: none;
            }

            .${CARD_CLASS} .hv21-status {
                position: absolute;
                z-index: 8;
                left: 50%;
                right: auto;
                top: calc(50% + 32px);
                transform: translateX(-50%);
                max-width: calc(100% - 12px);
                box-sizing: border-box;
                display: block;
                padding: 7px 4px;
                overflow: hidden;
                white-space: nowrap;
                text-align: center;
                border-radius: 4px;
                background: rgba(5, 35, 19, .58);
                color: rgba(185, 255, 208, .78);
                font-family: Arial, sans-serif;
                font-size: 11px;
                font-weight: 700;
                letter-spacing: .55px;
                line-height: 1.2;
                pointer-events: none;
            }

            .hide-viewed-v11 .hv11-frame,
            .hide-viewed-v11 .hv11-symbol {
                display: none !important;
            }
        `;
        document.head.appendChild(css);
    }

    function createOverlay(card) {
        var view = card.querySelector('.card__view');
        if (!view || view.querySelector('.hv21-symbol')) return;

        var symbol = document.createElement('div');
        symbol.className = 'hv21-symbol';
        symbol.textContent = '✓';
        view.appendChild(symbol);

    }

    function updateCards() {
        if (!document.body) return;
        installStyle();

        document.querySelectorAll('.card').forEach(function (card) {
            var marker = card.querySelector('.card__marker--viewed');
            var view = card.querySelector('.card__view');

            if (marker && view) {
                card.classList.add(CARD_CLASS);
                card.classList.remove('hide-viewed-v12');
                createOverlay(card);
            } else {
                card.classList.remove(CARD_CLASS);
                if (view) {
                    var symbol = view.querySelector('.hv21-symbol');
                    if (symbol) symbol.remove();
                }
            }
        });
    }

    function observeCards() {
        updateCards();
        if (window.hideViewedV21Observer) return;

        window.hideViewedV21Observer = new MutationObserver(function () {
            updateCards();
        });

        window.hideViewedV21Observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Automatically mark movies as viewed after 90% progress is saved by Lampa.
    // External players report their final timecode through Timeline.update on return.
    var AUTO_MARK_KEY = 'hide_viewed_auto_marked_v1';
    var autoMarkTimer = null;

    function autoMarkMovies() {
        var done = Lampa.Storage.get(AUTO_MARK_KEY, []) || [];
        var changed = false;
        var viewed = Object.create(null);

        try {
            (Lampa.Favorite.get({ type: 'viewed' }) || []).forEach(function (item) {
                if (item && item.id != null) viewed[String(item.id)] = true;
            });

            (Lampa.Favorite.get({ type: 'history' }) || []).forEach(function (item) {
                if (!item || item.id == null || !item.original_title) return;
                if (item.media_type === 'tv' || item.original_name || item.first_air_date || item.number_of_seasons) return;

                var id = String(item.id);
                if (done.indexOf(id) !== -1) return;

                var hash = Lampa.Utils.hash(item.original_title);
                var progress = Lampa.Timeline.view(hash) || {};
                if (Number(progress.percent) < 90) return;

                if (!viewed[id]) Lampa.Favorite.add('viewed', item);
                done.push(id);
                changed = true;
            });
        } catch (e) {
            console.warn(TAG, 'Auto mark failed', e);
        }

        if (changed) Lampa.Storage.set(AUTO_MARK_KEY, done.slice(-2000));
    }

    function scheduleAutoMark() {
        if (autoMarkTimer) return;
        autoMarkTimer = setTimeout(function () {
            autoMarkTimer = null;
            autoMarkMovies();
        }, 3000);
    }

    function hookAutoViewed() {
        scheduleAutoMark();
        if (Lampa.Timeline && Lampa.Timeline.listener) {
            Lampa.Timeline.listener.follow('update', function (event) {
                var road = event && event.data && event.data.road;
                if (road && Number(road.percent) >= 90) scheduleAutoMark();
            });
        }
    }

    function hookRequests() {
        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;
                var url = String(event.params && event.params.url || '');
                if (/\/search(?:\/|\?|$)/i.test(url)) return;
                filterResponse(event.data, getViewedIds(), 0);
            } catch (e) {
                console.warn(TAG, e);
            }
        });
    }

    function start() {
        if (!window.Lampa || !Lampa.Listener || !Lampa.Favorite) return;
        hookRequests();
        hookAutoViewed();
        observeCards();
        console.log(TAG, 'Plugin active');
    }

    function waitForLampa() {
        if (window.Lampa && Lampa.Listener && Lampa.Favorite) {
            if (window.appready) {
                start();
            } else {
                Lampa.Listener.follow('app', function (event) {
                    if (event && event.type === 'ready') start();
                });
            }
        } else {
            setTimeout(waitForLampa, 300);
        }
    }

    waitForLampa();
})();
