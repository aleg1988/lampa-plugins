
(function () {
    'use strict';

    if (window.hideViewedV12) return;
    window.hideViewedV12 = true;

    var TAG = '[HideViewed V12]';
    var CARD_CLASS = 'hide-viewed-v12';
    var STYLE_ID = 'hide-viewed-v12-css';

    // Получаем просмотренные фильмы
    function getViewedIds() {
        var ids = Object.create(null);

        try {
            var items = Lampa.Favorite.get({ type: 'viewed' }) || [];

            items.forEach(function (item) {
                if (item && item.id != null) {
                    ids[String(item.id)] = true;
                }
            });
        } catch (e) {
            console.warn(TAG, e);
        }

        return ids;
    }

    function isMedia(item) {
        return item &&
            typeof item === 'object' &&
            item.id != null &&
            (
                item.media_type === 'movie' ||
                item.media_type === 'tv' ||
                item.release_date ||
                item.first_air_date
            );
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

    // Фильтрация списков
    function filterList(list, ids) {
        if (!Array.isArray(list)) return list;

        return list.filter(function (item) {
            return !isViewed(item, ids);
        });
    }

    function filterResponse(data, ids, depth) {
        if (!data || typeof data !== 'object' || depth > 5) return;
        if (Array.isArray(data)) return;

        [
            'results',
            'items',
            'movies',
            'shows',
            'cast',
            'crew'
        ].forEach(function (key) {
            if (Array.isArray(data[key])) {
                data[key] = filterList(data[key], ids);
            }
        });

        [
            'data',
            'response',
            'credits',
            'combined_credits'
        ].forEach(function (key) {
            if (data[key] && typeof data[key] === 'object') {
                filterResponse(data[key], ids, depth + 1);
            }
        });
    }

    // Оформление просмотренной карточки
    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;

        var css = document.createElement('style');
        css.id = STYLE_ID;

        css.textContent = `
            .${CARD_CLASS} .card__view {
                position: relative !important;
                overflow: hidden !important;
                border-radius: inherit !important;
                isolation: isolate;
                box-shadow:
                    inset 0 0 0 2px rgba(111, 220, 157, .9),
                    0 0 5px rgba(111, 220, 157, .16) !important;
            }

            /* Убираем стандартную отметку Lampa */
            .${CARD_CLASS} .card__marker--viewed {
                display: none !important;
            }

            /* Лёгкое затемнение постера */
            .${CARD_CLASS} .card__view::before {
                content: '';
                position: absolute;
                inset: 0;
                z-index: 4;
                background: rgba(0, 0, 0, .24);
                border-radius: inherit;
                pointer-events: none;
            }

            /* Рамка точно внутри области постера */
            .${CARD_CLASS} .card__view::after {
                content: '';
                position: absolute;
                inset: 2px;
                z-index: 5;
                border: 2px solid rgba(111, 220, 157, .9);
                border-radius: inherit;
                box-sizing: border-box;
                pointer-events: none;
            }

            /* Нижняя статусная плашка */
            .${CARD_CLASS} .hv12-status {
                position: absolute;
                z-index: 10;
                left: 50%;
                bottom: 9px;
                transform: translateX(-50%);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                padding: 6px 10px;
                max-width: calc(100% - 14px);
                box-sizing: border-box;
                white-space: nowrap;
                border-radius: 7px;
                background: rgba(12, 30, 22, .91);
                border: 1px solid rgba(132, 225, 169, .75);
                color: #C4F5D5;
                font-family: Arial, sans-serif;
                font-size: 10px;
                font-weight: 700;
                letter-spacing: .45px;
                line-height: 1;
                box-shadow: 0 2px 7px rgba(0, 0, 0, .35);
                pointer-events: none;
            }

            .${CARD_CLASS} .hv12-status-check {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 15px;
                height: 15px;
                flex: 0 0 15px;
                border-radius: 50%;
                background: #73D99D;
                color: #10271A;
                font-size: 11px;
                font-weight: 900;
            }

            /* Старые элементы V11 */
            .hide-viewed-v11 .hv11-frame,
            .hide-viewed-v11 .hv11-symbol {
                display: none !important;
            }
        `;

        document.head.appendChild(css);
    }

    // Добавляем статус
    function createOverlay(card) {
        var view = card.querySelector('.card__view');
        if (!view) return;

        if (view.querySelector('.hv12-status')) return;

        var status = document.createElement('div');
        status.className = 'hv12-status';

        var check = document.createElement('span');
        check.className = 'hv12-status-check';
        check.textContent = '✓';

        var label = document.createElement('span');
        label.textContent = 'ПРОСМОТРЕНО';

        status.appendChild(check);
        status.appendChild(label);
        view.appendChild(status);
    }

    // Обновляем карточки
    function updateCards() {
        if (!document.body) return;

        installStyle();

        var cards = document.querySelectorAll('.card');

        cards.forEach(function (card) {
            var marker = card.querySelector('.card__marker--viewed');
            var view = card.querySelector('.card__view');

            if (marker && view) {
                card.classList.add(CARD_CLASS);
                createOverlay(card);
            } else {
                card.classList.remove(CARD_CLASS);

                if (view) {
                    var status = view.querySelector('.hv12-status');
                    if (status) status.remove();
                }
            }
        });
    }

    // Наблюдение за карточками
    function observeCards() {
        updateCards();

        if (window.hideViewedV12Observer) return;

        window.hideViewedV12Observer = new MutationObserver(function () {
            updateCards();
        });

        window.hideViewedV12Observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Фильтрация ответов
    function hookRequests() {
        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = String(
                    event.params && event.params.url || ''
                );

                if (/\/search(?:\/|\?|$)/i.test(url)) return;

                filterResponse(event.data, getViewedIds(), 0);
            } catch (e) {
                console.warn(TAG, e);
            }
        });
    }

    function start() {
        if (
            !window.Lampa ||
            !Lampa.Listener ||
            !Lampa.Favorite
        ) return;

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
