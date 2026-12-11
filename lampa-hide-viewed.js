
(function () {
    'use strict';

    if (window.hideViewedV11) return;
    window.hideViewedV11 = true;

    var TAG = '[HideViewed V11]';
    var CARD_CLASS = 'hide-viewed-v11';
    var STYLE_ID = 'hide-viewed-v11-css';

    // Получаем список просмотренных фильмов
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
            console.warn(TAG, 'Favorite.get:', e);
        }

        return ids;
    }

    // Определяем фильм или сериал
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

    // Проверяем отметку просмотра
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

    // Обработка ответов API и вложенных списков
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

    // Стили отметки просмотренного
    function installStyle() {
        if (document.getElementById(STYLE_ID)) return;

        var css = document.createElement('style');
        css.id = STYLE_ID;

        css.textContent = `
            .${CARD_CLASS} .card__view {
                position: relative !important;
                overflow: hidden !important;
                isolation: isolate;
            }

            .${CARD_CLASS} .card__marker--viewed {
                display: none !important;
            }

            .${CARD_CLASS} .card__view img,
            .${CARD_CLASS} .card__img,
            .${CARD_CLASS} .card__img img {
                filter: none !important;
            }

            .${CARD_CLASS} .hv11-frame {
                position: absolute;
                inset: 4px;
                z-index: 15;
                box-sizing: border-box;
                border: 3px solid rgba(105, 218, 158, .92);
                border-radius: 9px;
                pointer-events: none;
                box-shadow:
                    0 0 3px rgba(105, 218, 158, .24),
                    inset 0 0 3px rgba(105, 218, 158, .16);
            }

            .${CARD_CLASS} .hv11-symbol {
                position: absolute;
                z-index: 16;
                left: 50%;
                top: 50%;
                width: 64px;
                height: 64px;
                transform: translate(-50%, -50%);
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 15px;
                background: rgba(12, 24, 20, .78);
                border: 1px solid rgba(139, 224, 177, .65);
                box-shadow: 0 2px 12px rgba(0, 0, 0, .35);
                pointer-events: none;
            }

            .${CARD_CLASS} .hv11-symbol svg {
                width: 43px;
                height: 43px;
                display: block;
            }

            @media (max-width: 600px) {
                .${CARD_CLASS} .hv11-symbol {
                    width: 48px;
                    height: 48px;
                    border-radius: 12px;
                }

                .${CARD_CLASS} .hv11-symbol svg {
                    width: 33px;
                    height: 33px;
                }
            }
        `;

        document.head.appendChild(css);
    }

    // Разметка значка хлопушки
    function createOverlay(card) {
        var view = card.querySelector('.card__view');
        if (!view) return;

        if (view.querySelector('.hv11-frame')) return;

        var frame = document.createElement('div');
        frame.className = 'hv11-frame';

        var symbol = document.createElement('div');
        symbol.className = 'hv11-symbol';

        symbol.innerHTML = `
            <svg viewBox="0 0 64 64"
                 xmlns="http://www.w3.org/2000/svg"
                 fill="none"
                 stroke="#A8EBC4"
                 stroke-width="3.5"
                 stroke-linecap="round"
                 stroke-linejoin="round">

                <path d="M13 25 L13 52 Q13 56 17 56 H51 Q55 56 55 52 V25 Z"/>

                <path d="M13 25 L17 11 L55 19 L55 25 Z"/>

                <path d="M22 12 L30 27"/>
                <path d="M36 15 L44 28"/>

                <path d="M23 41 L29 47 L43 33"
                      stroke="#FFFFFF"
                      stroke-width="4.5"/>
            </svg>
        `;

        view.appendChild(frame);
        view.appendChild(symbol);
    }

    // Обновляем карточки
    function updateCards() {
        if (!document.body) return;

        installStyle();

        var cards = document.querySelectorAll('.card');

        cards.forEach(function (card) {
            var marker = card.querySelector('.card__marker--viewed');

            if (marker) {
                card.classList.add(CARD_CLASS);
                createOverlay(card);
            } else {
                card.classList.remove(CARD_CLASS);

                var view = card.querySelector('.card__view');

                if (view) {
                    var frame = view.querySelector('.hv11-frame');
                    var symbol = view.querySelector('.hv11-symbol');

                    if (frame) frame.remove();
                    if (symbol) symbol.remove();
                }
            }
        });
    }

    // Наблюдение за новыми карточками
    function observeCards() {
        updateCards();

        if (window.hideViewedV11Observer) return;

        window.hideViewedV11Observer = new MutationObserver(function () {
            updateCards();
        });

        window.hideViewedV11Observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Перехват ответов Lampa
    function hookRequests() {
        Lampa.Listener.follow('request_secuses', function (event) {
            try {
                if (!event || !event.data) return;

                var url = String(
                    event.params && event.params.url || ''
                );

                // Поиск не фильтруем
                if (/\/search(?:\/|\?|$)/i.test(url)) return;

                var ids = getViewedIds();
                filterResponse(event.data, ids, 0);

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

    // Ожидание запуска Lampa
    function waitForLampa() {
        if (window.Lampa && Lampa.Listener && Lampa.Favorite) {
            if (window.appready) {
                start();
            } else {
                Lampa.Listener.follow('app', function (event) {
                    if (event && event.type === 'ready') {
                        start();
                    }
                });
            }
        } else {
            setTimeout(waitForLampa, 300);
        }
    }

    waitForLampa();

})();
