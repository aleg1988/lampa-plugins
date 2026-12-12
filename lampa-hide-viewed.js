
(function () {
    'use strict';

    if (window.hideViewedV18) return;
    window.hideViewedV18 = true;

    var TAG = '[HideViewed V18]';
    var CARD_CLASS = 'hide-viewed-v18';
    var STYLE_ID = 'hide-viewed-v18-css';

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
                background: rgba(0, 0, 0, .58);
                border-radius: 8px;
                pointer-events: none;
            }

            .${CARD_CLASS} .hv18-symbol {
                position: absolute;
                z-index: 7;
                left: 50%;
                top: calc(50% - 20px);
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

            .${CARD_CLASS} .hv18-status {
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
        if (!view || view.querySelector('.hv18-status')) return;

        var symbol = document.createElement('div');
        symbol.className = 'hv18-symbol';
        symbol.textContent = '✓';
        view.appendChild(symbol);

        var status = document.createElement('div');
        status.className = 'hv18-status';
        status.textContent = 'ПРОСМОТРЕНО';
        view.appendChild(status);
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
                    var status = view.querySelector('.hv18-status');
                    if (status) status.remove();
                }
            }
        });
    }

    function observeCards() {
        updateCards();
        if (window.hideViewedV18Observer) return;

        window.hideViewedV18Observer = new MutationObserver(function () {
            updateCards();
        });

        window.hideViewedV18Observer.observe(document.body, {
            childList: true,
            subtree: true
        });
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
