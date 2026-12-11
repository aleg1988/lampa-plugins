
(function () {
    'use strict';

    if (window.hideViewedV13) return;
    window.hideViewedV13 = true;

    var TAG = '[HideViewed V13]';
    var CARD_CLASS = 'hide-viewed-v13';
    var STYLE_ID = 'hide-viewed-v13-css';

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
                background: rgba(0, 0, 0, .42);
                border-radius: 8px;
                pointer-events: none;
            }

            .${CARD_CLASS} .card__view::after {
                content: '';
                position: absolute;
                inset: 3px;
                z-index: 6;
                display: block;
                box-sizing: border-box;
                border: 2px solid rgba(111, 220, 157, .92);
                border-radius: 6px;
                pointer-events: none;
            }

            .${CARD_CLASS} .hv13-status {
                position: absolute;
                z-index: 7;
                left: 7px;
                right: 7px;
                bottom: 8px;
                width: auto;
                max-width: none;
                min-width: 0;
                box-sizing: border-box;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                padding: 5px 4px;
                overflow: hidden;
                white-space: nowrap;
                border-radius: 6px;
                background: rgba(10, 27, 19, .96);
                border: 1px solid rgba(132, 225, 169, .78);
                color: #D0F5DE;
                font-family: Arial, sans-serif;
                font-size: 9px;
                font-weight: 700;
                letter-spacing: .2px;
                line-height: 1.15;
                box-shadow: none;
                pointer-events: none;
            }

            .${CARD_CLASS} .hv13-status-check {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 13px;
                height: 13px;
                flex: 0 0 13px;
                border-radius: 50%;
                background: #73D99D;
                color: #10271A;
                font-size: 10px;
                font-weight: 900;
                line-height: 13px;
            }

            .${CARD_CLASS} .hv13-status-label {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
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
        if (!view || view.querySelector('.hv13-status')) return;

        var status = document.createElement('div');
        status.className = 'hv13-status';

        var check = document.createElement('span');
        check.className = 'hv13-status-check';
        check.textContent = '✓';

        var label = document.createElement('span');
        label.className = 'hv13-status-label';
        label.textContent = 'ПРОСМОТРЕНО';

        status.appendChild(check);
        status.appendChild(label);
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
                    var status = view.querySelector('.hv13-status');
                    if (status) status.remove();
                }
            }
        });
    }

    function observeCards() {
        updateCards();
        if (window.hideViewedV13Observer) return;

        window.hideViewedV13Observer = new MutationObserver(function () {
            updateCards();
        });

        window.hideViewedV13Observer.observe(document.body, {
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
