/* OpenHub — скрипт домов настроек: хаб, пул, пакет, аккаунт (узел СкриптЭкрана в ДомНастроек).
 * Правила те же, что у openhub.js: только улучшение, обработчики на document, бюджет файла 32 КБ. */

/* --- трек хаб-дом: несохранённое в форме, образец оформления, кружки акцента -------------
 * Всё делегировано на document: страница меняется без перезагрузки, узлы после замены новые. */
(function () {
	'use strict';

	var ЦВЕТ = /^#[0-9a-f]{6}$/i;

	function каждый(селектор, дело, корень) {
		Array.prototype.forEach.call((корень || document).querySelectorAll(селектор), дело);
	}

	/* --- образец: [data-mirror="имя"] повторяет поле [data-mirrors="имя"]; пустое поле — пример, то есть
	   значение по умолчанию; [data-mirror-color] берёт поле цветом своего акцента --- */

	function повторить(поле) {
		var значение = поле.value.trim();
		каждый('[data-mirror="' + поле.getAttribute('data-mirrors') + '"]', function (узел) {
			if (!узел.hasAttribute('data-mirror-color')) {
				узел.textContent = значение || поле.placeholder;
			} else if (ЦВЕТ.test(значение)) {
				узел.style.setProperty('--mirror-accent', значение);
			} else {
				узел.style.removeProperty('--mirror-accent');
			}
		});
	}

	/* --- кружки: выбранный пишет код в поле, набранный код отмечает свой кружок --- */

	function записатьКод(группа, код) {
		var поле = группа.querySelector('[data-mirrors]');
		поле.value = код;
		поле.dispatchEvent(new Event('input', { bubbles: true }));
	}

	function отметитьКружок(группа, код) {
		var имя = группа.getAttribute('data-swatches-own');
		var готовый = false;
		код = код.trim().toLowerCase();
		каждый('input[type="radio"]', function (кружок) {
			кружок.checked = кружок.value === (код || 'none');
			if (кружок.checked) { готовый = true; имя = кружок.getAttribute('aria-label'); }
		}, группа);
		var свой = группа.querySelector('.swatches__dot');
		if (!готовый && ЦВЕТ.test(код)) {
			свой.style.setProperty('--swatch', код);
			группа.querySelector('input[type="color"]').value = код;
		} else {
			свой.removeAttribute('style');
		}
		группа.querySelector('.swatches__name').textContent = имя;
	}

	document.addEventListener('input', function (событие) {
		var поле = событие.target;
		var форма = поле.form;
		if (форма && форма.querySelector('.form__actions--sticky')) { форма.classList.add('form--dirty'); }

		var группа = поле.closest('[data-swatches]');
		if (поле.hasAttribute('data-mirrors')) {
			повторить(поле);
			if (группа) { отметитьКружок(группа, поле.value); }
		} else if (группа) {
			записатьКод(группа, поле.value === 'none' ? '' : поле.value);
		}
	});

	document.addEventListener('submit', function (событие) {
		if (!событие.defaultPrevented) { событие.target.classList.remove('form--dirty'); }
	});

	/* --- тема рамки образца: выбранная переживает замену страницы --- */

	var тема = '';

	function поставитьТему() {
		if (!тема) { return; }
		каждый('[data-brand-frame]', function (рамка) { рамка.setAttribute('data-theme', тема); });
		каждый('[data-brand-theme]', function (кнопка) {
			кнопка.setAttribute('aria-pressed', String(кнопка.getAttribute('data-brand-theme') === тема));
		});
	}

	document.addEventListener('click', function (событие) {
		var кнопка = событие.target.closest && событие.target.closest('[data-brand-theme]');
		if (!кнопка) { return; }
		тема = кнопка.getAttribute('data-brand-theme');
		поставитьТему();
	});
	document.addEventListener('kit:update', поставитьТему);
})();

/* --- трек аккаунт: образцы цвета и поиск пула в окне выпуска токена ---------------------
 * Выбор в поле цвета отмечает кружок «свой» рядом. Enter в поле с data-enter-button нажимает
 * названную кнопку: в мастере он иначе ведёт на следующий шаг. */
(function () {
	'use strict';

	document.addEventListener('input', function (событие) {
		if (!событие.target.matches('.swatch__color')) { return; }
		var свой = событие.target.parentNode.querySelector('.swatch--own');
		if (свой) { свой.checked = true; }
	});

	window.addEventListener('keydown', function (событие) {
		var имя = событие.key === 'Enter' && событие.target.getAttribute && событие.target.getAttribute('data-enter-button');
		var кнопка = имя && document.getElementById(имя);
		if (!кнопка) { return; }
		событие.preventDefault();
		событие.stopPropagation();
		кнопка.click();
	}, true);
})();

/* --- трек кабинет: окно тега -------------------------------------------------------------
 * Поиск по сетке значков и образец плашки: имя и значок из полей той же формы. Обработчики —
 * на document: окно может прийти по адресу и смениться вместе со страницей. */
(function () {
	'use strict';

	function найти(поле) {
		var сетка = поле.closest('[data-icongrid]');
		var искомое = поле.value.trim().toLowerCase();
		var счёт = 0;
		сетка.querySelectorAll('.icongrid__group').forEach(function (раздел) {
			var видно = 0;
			раздел.querySelectorAll('[data-icongrid-name]').forEach(function (ячейка) {
				ячейка.hidden = искомое !== '' && ячейка.getAttribute('data-icongrid-name').indexOf(искомое) < 0;
				if (!ячейка.hidden) { видно++; }
			});
			раздел.hidden = видно === 0;
			счёт += видно;
		});
		сетка.querySelector('[data-icongrid-found]').textContent = искомое === '' ? ''
			: сетка.getAttribute('data-icongrid').replace('%1', счёт);
	}

	function показать(форма) {
		var образец = форма && форма.querySelector('[data-tag-sample]');
		var плашка = образец && образец.querySelector('.tag');
		if (!плашка) { return; }
		var имя = форма.elements['имя'];
		var выбран = форма.querySelector('.icongrid__radio:checked');
		var значок = выбран && выбран.parentNode.querySelector('svg');
		плашка.textContent = (имя && имя.value.trim()) || образец.getAttribute('data-tag-sample');
		if (значок) {
			значок = значок.cloneNode(true);
			значок.classList.add('tag__icon');
			плашка.prepend(значок);
		}
	}

	['input', 'change'].forEach(function (событие) {
		document.addEventListener(событие, function (е) {
			if (е.target.closest('.icongrid__search')) { найти(е.target); } else { показать(е.target.form); }
		});
	});
})();

/* --- трек подписки: предпросмотр и проба в окне подписки --------------------------------- */
(function () {
	'use strict';

	function все(селектор, корень) {
		return Array.prototype.slice.call((корень || document).querySelectorAll(селектор));
	}

	/* --- живая форма подписки: предпросмотр на лету ([data-sub-preview]) и проба без
	   перезагрузки ([data-sub-trial]) ---
	   Сообщение собирает только сервер — той же дверью, что боевая доставка; здесь его ответ
	   лишь вставляется на место. Адрес, который отвечает кусочком, и имена секретных полей,
	   которые в предпросмотр не уходят, печатает сервер. Место живёт в окне подписки: окно новой
	   подписки стоит на странице закрытым, окно правки кит приносит запросом, — поэтому место
	   оживает, когда его окно открылось или в его форме набирают. Без скрипта место скрыто,
	   а обе кнопки шлют форму окна, и сервер возвращает окно открытым с итогом. */

	// ответ — разметка с узлом [data-sub-result]; страница отказа гейта его не несёт
	function вставитьОтвет(цель, текст, запасной) {
		var узел = new DOMParser().parseFromString(текст, 'text/html').querySelector('[data-sub-result]');
		цель.textContent = '';
		if (узел) {
			цель.appendChild(document.importNode(узел, true));
		} else {
			цель.textContent = запасной;
		}
	}

	function отправитьКусочек(адрес, поля, сигнал) {
		return fetch(адрес, { method: 'POST', body: поля, credentials: 'same-origin', signal: сигнал })
			.then(function (ответ) { return ответ.text(); });
	}

	function поляФормы(форма, пропустить) {
		var поля = new URLSearchParams();
		new FormData(форма).forEach(function (значение, имя) {
			if (пропустить.indexOf(имя) < 0 && typeof значение === 'string') { поля.append(имя, значение); }
		});
		return поля;
	}

	// предпросмотр, который сейчас в пути, и таймер ввода — у каждого места свои
	var запросыМест = new WeakMap();
	var таймерыМест = new WeakMap();

	function обновитьМесто(место) {
		var форма = место.closest('form');
		var цель = место.querySelector('[data-sub-preview-target]');
		if (!форма || !цель || typeof fetch !== 'function') { return; }

		все('[data-sub-preview-button]', форма).forEach(function (кнопка) { кнопка.hidden = true; });
		место.hidden = false;

		var прежний = запросыМест.get(место);
		if (прежний) { прежний.abort(); }
		var текущий = new AbortController();
		запросыМест.set(место, текущий);
		var секреты = (место.getAttribute('data-sub-omit') || '').split(' ').filter(Boolean);
		отправитьКусочек(место.getAttribute('data-sub-preview'), поляФормы(форма, секреты), текущий.signal)
			.then(function (текст) { вставитьОтвет(цель, текст, место.getAttribute('data-sub-failed')); },
				function (ошибка) {
					if (ошибка.name !== 'AbortError') { цель.textContent = место.getAttribute('data-sub-failed'); }
				});
	}

	function отложитьМеста(форма) {
		все('[data-sub-preview]', форма).forEach(function (место) {
			clearTimeout(таймерыМест.get(место));
			таймерыМест.set(место, setTimeout(function () { обновитьМесто(место); }, 300));
		});
	}

	// место в закрытом окне ждёт, пока окно откроют: страница не спрашивает сервер зря
	function оживитьМестаВидимые(корень) {
		все('[data-sub-preview]', корень).forEach(function (место) {
			var окно = место.closest('dialog');
			if (!окно || окно.open) { обновитьМесто(место); }
		});
	}

	function следитьЗаОкнами() {
		if (typeof MutationObserver !== 'function') { return; }
		new MutationObserver(function (записи) {
			записи.forEach(function (запись) {
				var узел = запись.target;
				if (запись.type === 'attributes' && узел.tagName === 'DIALOG' && узел.open) {
					оживитьМестаВидимые(узел);
				}
			});
		}).observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
	}

	function вводВФорму(событие) {
		var форма = событие.target && событие.target.form;
		if (форма && форма.querySelector('[data-sub-preview]')) { отложитьМеста(форма); }
	}

	function пробовать(кнопка) {
		var проба = кнопка.closest('[data-sub-trial]');
		var форма = кнопка.form;
		var итог = проба.querySelector('[data-sub-trial-result]');
		if (!форма || !итог || typeof fetch !== 'function') { return false; }

		кнопка.disabled = true;
		итог.textContent = проба.getAttribute('data-sub-busy');
		отправитьКусочек(проба.getAttribute('data-sub-trial'), поляФормы(форма, []))
			.then(function (текст) { вставитьОтвет(итог, текст, проба.getAttribute('data-sub-failed')); },
				function () { итог.textContent = проба.getAttribute('data-sub-failed'); })
			.then(function () { кнопка.disabled = false; });
		return true;
	}

	document.addEventListener('click', function (событие) {
		var проба = событие.target.closest && событие.target.closest('[data-sub-trial] button');
		if (проба && пробовать(проба)) { событие.preventDefault(); }
	});
	document.addEventListener('kit:update', function () {
		// место, которое ещё не оживало, сервер печатает скрытым
		все('[data-sub-preview][hidden]').forEach(function (место) {
			var окно = место.closest('dialog');
			if (!окно || окно.open) { обновитьМесто(место); }
		});
	});
	document.addEventListener('input', вводВФорму);
	document.addEventListener('change', вводВФорму);
	оживитьМестаВидимые(document);
	следитьЗаОкнами();
})();
