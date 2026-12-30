/* OpenHub — прогрессивные улучшения интерфейса.
 *
 * Ванильный JS без сборки, бюджет 32 КБ. ВСЁ ЗДЕСЬ — ТОЛЬКО УЛУЧШЕНИЕ: страницы
 * обязаны оставаться осмысленными и работоспособными без этого файла (каждый раздел
 * имеет свой URL, каждая мутация — обычную POST-форму). Ни один сценарий ниже не
 * является единственным способом что-либо сделать.
 *
 * Разметку ищем ТОЛЬКО по data-атрибутам, инлайновых обработчиков нет вовсе: обработка
 * делегирована на document, а имена полей форм приезжают из этих же атрибутов — сервер
 * остаётся единственным владельцем контракта формы, здесь его копии нет.
 *
 * Имя файла на диске — без версии; хеш содержимого добавляет в АДРЕС желудь
 * АктивыСтатики (шаг 6.A-0), поэтому правка этого файла сама меняет URL.
 */
(function () {
	'use strict';

	// Часть страницы без перезагрузки заменяет кит: после замены (kit:update) запуск повторяется
	// и трогает только новые узлы.
	var ожившие = new WeakSet();

	function впервые(узел) {
		if (ожившие.has(узел)) { return false; }
		ожившие.add(узел);
		return true;
	}

	function все(селектор, корень) {
		return Array.prototype.slice.call((корень || document).querySelectorAll(селектор));
	}

	/* --- копирование команды/ENV-сниппета (кнопки [data-copy]) --- */

	function скопировать(кнопка) {
		var текст = кнопка.getAttribute('data-copy') || '';
		var подпись = кнопка.querySelector('span') || кнопка;
		var прежний = подпись.textContent;

		function отчитаться(успех) {
			подпись.textContent = успех ? 'Скопировано' : 'Не вышло';
			setTimeout(function () { подпись.textContent = прежний; }, 1200);
		}

		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(текст).then(function () { отчитаться(true); },
				function () { отчитаться(false); });
			return;
		}

		// запасной путь для http-контекста без Clipboard API
		var поле = document.createElement('textarea');
		поле.value = текст;
		поле.setAttribute('readonly', '');
		поле.style.position = 'absolute';
		поле.style.left = '-9999px';
		document.body.appendChild(поле);
		поле.select();
		var получилось = false;
		try { получилось = document.execCommand('copy'); } catch (e) { получилось = false; }
		document.body.removeChild(поле);
		отчитаться(получилось);
	}

	/* --- тосты: закрытие --- */

	function закрытьТост(кнопка) {
		var тост = кнопка.closest('.toast');
		if (тост) { тост.remove(); }
	}

	/* --- подтверждение отправки ([data-confirm]) ---
	   Без скрипта первый POST только СПРАШИВАЕТ: страницу с вопросом рисует сервер, и
	   он же сверяет поле подтверждения. Здесь тот же вопрос задаётся диалогом, а поле
	   подтверждения добавляется только после согласия — серверная сверка не ослабляется. */

	function подтвердить(форма) {
		// диалог доступен не везде (песочница iframe): без него отправляем форму КАК ЕСТЬ,
		// то есть без подтверждения, — вопрос задаст серверный шаг
		if (typeof window.confirm !== 'function') { return true; }
		if (!window.confirm(форма.getAttribute('data-confirm'))) { return false; }

		var имя = форма.getAttribute('data-confirm-field');
		if (!имя) { return true; }

		var поле = форма.querySelector('input[type="hidden"][name="' + имя + '"]');
		if (!поле) {
			поле = document.createElement('input');
			поле.type = 'hidden';
			поле.name = имя;
			форма.appendChild(поле);
		}
		поле.value = форма.getAttribute('data-confirm-value') || '';
		return true;
	}

	/* --- отбор показанного списка ([data-filter]) ---
	   Сужает СТРОКИ, УЖЕ отданные сервером. Серверный отбор остаётся кнопкой «Найти»:
	   он один видит записи за пределами выдачи, и пока введена подстрока, оговорка об
	   этом показана — иначе усечённый список читался бы как полный. */

	function текстСтроки(строка) {
		var куски = [];
		все('td', строка).forEach(function (ячейка) {
			// ячейка действий — это форма; её кнопки к отбору отношения не имеют
			if (!ячейка.querySelector('form')) { куски.push(ячейка.textContent); }
		});
		return куски.join(' ').toLowerCase();
	}

	function отобрать(область) {
		var поле = область.querySelector('[name="' + область.getAttribute('data-filter') + '"]');
		var запрос = поле ? поле.value.trim().toLowerCase() : '';
		var видимых = 0;

		все('tbody tr', область).forEach(function (строка) {
			var подходит = !запрос || текстСтроки(строка).indexOf(запрос) >= 0;
			строка.hidden = !подходит;
			if (подходит) { видимых += 1; }
		});

		все('[data-filter-partial]', область).forEach(function (узел) {
			узел.hidden = !запрос;
		});
		все('[data-filter-empty]', область).forEach(function (узел) {
			узел.hidden = !запрос || видимых > 0;
		});
	}

	function оживитьОтборы() {
		все('[data-filter]').forEach(function (область) {
			var поле = область.querySelector('[name="' + область.getAttribute('data-filter') + '"]');
			if (!поле) { return; }
			if (впервые(поле)) { поле.addEventListener('input', function () { отобрать(область); }); }
			else { отобрать(область); }
		});
	}

	/* --- требования к паролю по мере набора ([data-pwreq]) ---
	   Список печатает сервер, спросив политику; что проверять, объявляет сама строка
	   ([data-pwrule]). Пароль отсюда никуда не уходит: судит его сервер. */

	// буква — символ, у которого регистры различаются (как на сервере)
	function классыПароля(текст) {
		var есть = { lower: 0, upper: 0, digit: 0, special: 0 };
		for (var и = 0; и < текст.length; и += 1) {
			var с = текст.charAt(и), н = с.toLowerCase();
			if (н !== с.toUpperCase()) {
				if (с === н) { есть.lower = 1; } else { есть.upper = 1; }
			} else if (с >= '0' && с <= '9') { есть.digit = 1; } else { есть.special = 1; }
		}
		return есть;
	}

	// null — правила с таким кодом здесь нет
	function выполнено(строка, текст, классы) {
		var код = строка.getAttribute('data-pwrule');
		if (код !== 'length') {
			return классы.hasOwnProperty(код) ? !!классы[код] : null;
		}
		var макс = +строка.getAttribute('data-pwmax') || 0;
		return текст.length >= (+строка.getAttribute('data-pwmin') || 0)
			&& (!макс || текст.length <= макс);
	}

	var подсказки = new WeakMap(); // список требований → как его перечитать

	function оживитьПодсказки() {
		все('[data-pwreq]').forEach(function (блок) {
			var форма = блок.closest('form');
			var поле = форма && форма.querySelector(
				'[name="' + блок.getAttribute('data-pwreq') + '"]');
			if (!поле) { return; }
			if (!впервые(блок)) { подсказки.get(блок)(); return; }
			// нейтральную отметку печатает сервер
			var пусто = (блок.querySelector('[data-pwmark]') || {}).textContent || '';
			var обновить = function () {
				var текст = поле.value || '';
				var классы = классыПароля(текст);
				все('[data-pwrule]', блок).forEach(function (строка) {
					var метка = строка.querySelector('[data-pwmark]');
					var итог = выполнено(строка, текст, классы);
					строка.classList.remove('pwreq__item--ok', 'pwreq__item--fail');
					// пустое поле — ещё не «не выполнено»
					if (итог === null || !текст) {
						if (метка) { метка.textContent = пусто; }
						return;
					}
					строка.classList.add(итог ? 'pwreq__item--ok' : 'pwreq__item--fail');
					if (метка) { метка.textContent = итог ? '✓' : '✗'; }
				});
			};
			подсказки.set(блок, обновить);
			поле.addEventListener('input', обновить);
			обновить();
		});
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

	/* --- общая делегированная обработка событий --- */

	document.addEventListener('click', function (событие) {
		var цель = событие.target;
		if (!цель || !цель.closest) { return; }

		var копия = цель.closest('[data-copy]');
		if (копия) { скопировать(копия); return; }

		var закрытие = цель.closest('[data-close]');
		if (закрытие) { закрытьТост(закрытие); return; }

		var проба = цель.closest('[data-sub-trial] button');
		if (проба) {
			if (пробовать(проба)) { событие.preventDefault(); }
		}
	});

	document.addEventListener('submit', function (событие) {
		var форма = событие.target;
		if (!форма || !форма.getAttribute || !форма.getAttribute('data-confirm')) { return; }
		// data-confirm, который называет окно подтверждения кита, спрашивает кит своим окном
		var окно = document.getElementById(форма.getAttribute('data-confirm'));
		if (окно && окно.tagName === 'DIALOG') { return; }
		if (!подтвердить(форма)) { событие.preventDefault(); }
	});

	function оживить() {
		оживитьОтборы();
		оживитьПодсказки();
	}

	function запустить() {
		оживить();
		оживитьМестаВидимые(document);
		document.addEventListener('kit:update', function () {
			оживить();
			// место, которое ещё не оживало, сервер печатает скрытым
			все('[data-sub-preview][hidden]').forEach(function (место) {
				var окно = место.closest('dialog');
				if (!окно || окно.open) { обновитьМесто(место); }
			});
		});
		следитьЗаОкнами();
		document.addEventListener('input', вводВФорму);
		document.addEventListener('change', вводВФорму);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', запустить);
	} else {
		запустить();
	}
})();

/* --- Формы и окна ----------------------------------------------------------------------
 * Слова отказов словаря хаба вместо слов браузера: их несёт data-form-errors формы (СтрокиФорм).
 * Окно с data-close-to (секрет показан один раз) закрывается уходом со страницы.
 * Удача ([data-notice], role=status), пришедшая без перезагрузки, — снекбаром: правят и внизу длинного
 * списка, где верха страницы не видно. Отказ и всё, что было на странице сразу, стоит на месте. */
(function () {
	'use strict';

	var ТИПЫ = { number: 'number', email: 'email', url: 'url', date: 'date' };

	function слова(форма) {
		var носитель = форма && форма.hasAttribute('data-form-errors') ? форма
			: document.querySelector('form[data-form-errors]');
		try { return носитель ? JSON.parse(носитель.getAttribute('data-form-errors')) : {}; } catch (сбой) { return {}; }
	}

	// Своё слово поля сильнее общего; «%1» — предел, который стоит на самом поле.
	function подставить(поле) {
		var отказы = слова(поле.form);
		var общие = { type: отказы[ТИПЫ[поле.type]] };
		['required', 'pattern', 'minlength', 'maxlength', 'min', 'max'].forEach(function (имя) {
			общие[имя] = отказы[имя] && отказы[имя].replace('%1', поле.getAttribute(имя) || '');
		});
		if (поле.tagName === 'SELECT') { общие.required = отказы.choice; }
		Object.keys(общие).forEach(function (имя) {
			var признак = 'data-field-error-' + имя;
			if (общие[имя] && !поле.hasAttribute(признак)) { поле.setAttribute(признак, общие[имя]); }
		});
	}

	// На window, раньше кита: он читает слова поля в том же событии на document.
	window.addEventListener('invalid', function (событие) {
		var поле = событие.target;
		if (поле.form && поле.form.hasAttribute('data-field-errors')) { подставить(поле); }
	}, true);

	window.addEventListener('close', function (событие) {
		var куда = событие.target.getAttribute && событие.target.getAttribute('data-close-to');
		if (куда) { location.assign(куда); }
	}, true);

	var прежние = new WeakSet();

	function удачи() {
		return Array.from(document.querySelectorAll('[data-notice][role="status"]'))
			.filter(function (узел) { return !прежние.has(узел); });
	}

	удачи().forEach(function (узел) { прежние.add(узел); });

	document.addEventListener('kit:update', function () {
		удачи().forEach(function (узел) {
			document.dispatchEvent(new CustomEvent('kit:snackbar', { detail: { text: узел.textContent.trim() } }));
			узел.remove();
		});
	});
})();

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

/* --- трек подписки: дерево галок окон «Получатели» и «Пакеты пула» ([data-checktree-set]) ---
   Без скрипта дерево — обычная форма: сервер сам сравнивает присланное с полем «показано», страницы
   веток и поиск открываются переходом. Со скриптом страницы и найденное приезжают на место, режим ветки
   сразу отмечает и запирает её пакеты, а форма отдаёт только правки: «правки=1», «включить», «снять»,
   «режим=<ключ>:<режим>», «основа=<ключ>:все|никакие» — с чего начаты «выбранные». Состояние дерева —
   это правки, а галки и сегменты каждый раз выставляются по ним: одна и та же галка стоит и в дереве, и
   в найденном. */
(function () {
	'use strict';

	var память = new WeakMap(); // дерево -> {режимы: Map(ветка -> {режим, основа}), галки: Map(ключ -> {вкл, ветка, подпись})}
	var метка = 0;              // добавка к id пришедших узлов: на странице такие уже есть

	function все(корень, селектор) { return Array.prototype.slice.call(корень.querySelectorAll(селектор)); }
	function ветка(узел) { return узел.getAttribute('data-checktree-branch') || ''; }
	function имя(узел) { return узел.getAttribute('data-checktree-label') || узел.value; }
	function заперта(галка) { return галка.hasAttribute('data-checktree-locked'); }
	function закрывает(режим) { return режим === 'все' || режим === 'никакие'; }

	function группа(дерево, ключ) {
		return все(дерево, '[data-checktree-modes]').filter(function (г) {
			return г.getAttribute('data-checktree-modes') === ключ;
		})[0];
	}

	function напечатанный(сегменты) {
		return (все(сегменты, 'input').filter(function (р) { return р.defaultChecked; })[0] || {}).value || '';
	}

	// null — сегментов ветки на странице нет (найденное, открытое по адресу): решает напечатанное
	function режим(дерево, ключ) {
		var правка = память.get(дерево).режимы.get(ключ);
		if (правка) { return правка.режим; }
		var сегменты = группа(дерево, ключ);
		return сегменты ? напечатанный(сегменты) : null;
	}

	function исход(дерево, узел) {
		var правка = память.get(дерево).режимы.get(ветка(узел));
		if (правка && правка.основа) { return правка.основа === 'все'; }
		return узел.hasAttribute('data-checktree-pick') ? узел.name === 'снять'
			: узел.getAttribute('data-checktree-state') === 'on';
	}

	function поставить(дерево, узел, вкл) {
		var галки = память.get(дерево).галки;
		if (вкл === исход(дерево, узел)) {
			галки.delete(узел.value);
		} else {
			галки.set(узел.value, { вкл: вкл, ветка: ветка(узел), подпись: имя(узел) });
		}
	}

	function забытьВетку(дерево, ключ) {
		var галки = память.get(дерево).галки;
		галки.forEach(function (правка, к) { if (правка.ветка === ключ) { галки.delete(к); } });
	}

	function сменитьРежим(дерево, сегменты, новый) {
		var ключ = сегменты.getAttribute('data-checktree-modes');
		var режимы = память.get(дерево).режимы;
		var прежний = режим(дерево, ключ);
		var основа = закрывает(новый) ? '' : закрывает(прежний) ? прежний : (режимы.get(ключ) || {}).основа || '';
		if (закрывает(новый) || закрывает(прежний)) { забытьВетку(дерево, ключ); }
		if (новый === напечатанный(сегменты) && !основа) {
			режимы.delete(ключ);
		} else {
			режимы.set(ключ, { режим: новый, основа: основа });
		}
	}

	function показать(дерево) {
		var правки = память.get(дерево);
		все(дерево, '[data-checktree-modes]').forEach(function (сегменты) {
			var нужен = режим(дерево, сегменты.getAttribute('data-checktree-modes'));
			все(сегменты, 'input').forEach(function (р) { р.checked = р.value === нужен; });
		});
		все(дерево, '[data-checktree-box]').forEach(function (галка) {
			if (галка.disabled && !заперта(галка)) { return; }
			var р = режим(дерево, ветка(галка));
			if (р === null) { return; }
			галка.disabled = закрывает(р);
			галка.toggleAttribute('data-checktree-locked', закрывает(р));
			var правка = правки.галки.get(галка.value);
			галка.checked = закрывает(р) ? р === 'все' : правка ? правка.вкл : исход(дерево, галка);
		});
		все(дерево, '[data-checktree-pick]').forEach(function (крестик) {
			var правка = правки.галки.get(крестик.value);
			крестик.checked = !!правка && правка.вкл !== (крестик.name === 'снять');
		});
		сводка(дерево);
	}

	/* ряд правок: плашка на каждую, крестик отменяет её */

	function сводка(дерево) {
		var ряд = дерево.querySelector(':scope > [data-checktree-changes]');
		var правки = память.get(дерево);
		var шаблон = ряд.querySelector('template');
		var список = ряд.querySelector('[role=list]');
		var итог = ряд.querySelector('[role=status]');
		var плюс = 0, минус = 0;
		список.textContent = '';
		function плашка(вид, подпись, слово, отмена) {
			var узел = document.importNode(шаблон.content, true).firstElementChild;
			var текст = шаблон.getAttribute('data-checktree-text-' + вид).replace('%2', слово || '').replace('%1', подпись);
			узел.firstElementChild.textContent = текст;
			var крестик = узел.querySelector('[data-checktree-undo]');
			['aria-label', 'title'].forEach(function (а) {
				if (крестик.hasAttribute(а)) { крестик.setAttribute(а, крестик.getAttribute(а).replace('%1', текст)); }
			});
			крестик.addEventListener('click', function () {
				var место = Array.prototype.indexOf.call(список.children, узел);
				отмена();
				показать(дерево);
				// нажатая кнопка ушла: фокус — на соседнюю плашку, а без них — в дерево
				var куда = список.children[Math.min(место, список.children.length - 1)];
				куда = куда ? куда.querySelector('button')
					: дерево.querySelector('[data-checktree-modes] :checked, [data-checktree-box]:enabled');
				if (куда) { куда.focus(); }
			});
			список.appendChild(узел);
		}
		правки.режимы.forEach(function (правка, ключ) {
			var сегменты = группа(дерево, ключ);
			var выбран = сегменты && сегменты.querySelector(':checked');
			плашка('mode', сегменты ? имя(сегменты) : ключ, выбран ? выбран.closest('label').innerText.trim() : правка.режим,
				function () { правки.режимы.delete(ключ); забытьВетку(дерево, ключ); });
		});
		правки.галки.forEach(function (правка, ключ) {
			if (правка.вкл) { плюс++; } else { минус++; }
			плашка(правка.вкл ? 'on' : 'off', правка.подпись, '', function () { правки.галки.delete(ключ); });
		});
		var сколько = правки.режимы.size + правки.галки.size;
		ряд.hidden = !сколько;
		итог.textContent = !сколько ? '' : итог.getAttribute('data-checktree-text-changes').replace('%1', сколько)
			+ (плюс || минус ? ' ' + итог.getAttribute('data-checktree-text-split').replace('%1', плюс).replace('%2', минус) : '');
	}

	/* страницы веток и поиск */

	function взять(адрес) {
		return fetch(адрес, { credentials: 'same-origin', headers: { Accept: 'text/html' } }).then(function (ответ) {
			if (!ответ.ok) { throw new Error(ответ.status); }
			return ответ.text();
		}).then(function (текст) { return new DOMParser().parseFromString(текст, 'text/html'); });
	}

	function принять(узел) {
		var свой = document.importNode(узел, true);
		метка++;
		все(свой, '[id]').forEach(function (у) { у.id += '-' + метка; });
		все(свой, '[aria-describedby]').forEach(function (у) {
			у.setAttribute('aria-describedby', у.getAttribute('aria-describedby') + '-' + метка);
		});
		return свой;
	}

	function дописать(дальше, поНажатию) {
		var ссылка = дальше.querySelector('a[href]');
		var ключ = дальше.getAttribute('data-checktree-more');
		var место = дальше.parentElement;
		var список = место.querySelector(':scope > [data-checktree-page]');
		if (дальше.hasAttribute('aria-busy')) { return; }
		дальше.setAttribute('aria-busy', 'true');
		взять(ссылка.href).then(function (страница) {
			var свои = function (признак) {
				return все(страница, '[' + признак + ']').filter(function (у) { return у.getAttribute(признак) === ключ; })[0];
			};
			var пришло = свои('data-checktree-page');
			if (!пришло) { throw new Error('в ответе нет ветки'); }
			var есть = все(список, '[data-checktree-box]').map(function (г) { return г.value; });
			var первый = null;
			все(пришло, ':scope > li').forEach(function (пункт) {
				if (есть.indexOf(пункт.querySelector('[data-checktree-box]').value) >= 0) { return; }
				var новый = список.appendChild(принять(пункт));
				первый = первый || новый.querySelector('input');
			});
			var был = document.activeElement === ссылка;
			var следующая = свои('data-checktree-more');
			if (следующая) { дальше.replaceWith(принять(следующая)); } else { дальше.remove(); }
			показать(список.closest('[data-checktree-set]'));
			if (был && первый) { первый.focus(); }
		}).catch(function () {
			дальше.removeAttribute('aria-busy');
			if (поНажатию) { location.assign(ссылка.href); }
		});
	}

	var таймер = 0, запрос = 0;

	function найти(дерево) {
		var поле = дерево.querySelector('[data-checktree-search] input');
		var ветки = дерево.querySelector(':scope > [data-checktree]');
		var номер = ++запрос;
		var строка = поле.value.trim();
		clearTimeout(таймер);
		function положить(найденное) {
			var прежнее = дерево.querySelector(':scope > [data-checktree-found]');
			if (прежнее) { прежнее.remove(); }
			if (найденное) { ветки.before(принять(найденное)); }
			ветки.hidden = !!найденное;
			показать(дерево);
		}
		if (!строка) { положить(null); return; }
		var адрес = new URL(дерево.querySelector('[data-checktree-search] button[formaction]').formAction);
		адрес.searchParams.set(поле.name, строка);
		взять(адрес.href).then(function (страница) {
			if (номер === запрос) { положить(страница.querySelector('[data-checktree-found]')); }
		}).catch(function () { /* следующий набор спросит снова; «Найти» без ответа остаётся на месте */ });
	}

	// дерева на странице может не быть: ответ поиска напечатал сервер — тогда ищет форма
	function ищетНаМесте(узел) {
		var поиск = узел && узел.closest && узел.closest('[data-checktree-search]');
		var дерево = поиск && поиск.closest('[data-checktree-set]');
		return дерево && дерево.querySelector(':scope > [data-checktree]') ? дерево : null;
	}

	document.addEventListener('input', function (событие) {
		var дерево = ищетНаМесте(событие.target);
		if (!дерево) { return; }
		clearTimeout(таймер);
		таймер = setTimeout(function () { найти(дерево); }, 300);
	});

	document.addEventListener('click', function (событие) {
		var цель = событие.target.closest && событие.target.closest('button, a[href]');
		if (!цель || событие.defaultPrevented || событие.ctrlKey || событие.metaKey || событие.shiftKey) { return; }
		var дерево = цель.closest('[data-checktree-set]');
		if (!дерево) { return; }
		if (цель.closest('[data-checktree-more]')) {
			событие.preventDefault();
			дописать(цель.closest('[data-checktree-more]'), true);
		} else if (цель.hasAttribute('formaction') && ищетНаМесте(цель)) {
			событие.preventDefault(); // сюда же приходит Enter в поле: кнопка поиска — первая в форме
			найти(дерево);
		} else if (цель.name === 'найденные') {
			событие.preventDefault();
			все(дерево, '[data-checktree-found] [data-checktree-box]:enabled').forEach(function (галка) {
				поставить(дерево, галка, цель.value === 'вкл');
			});
			показать(дерево);
		}
	});

	// ветка подписки хаба берёт первую страницу, раскрываясь
	document.addEventListener('toggle', function (событие) {
		var раскрыта = событие.target;
		if (!раскрыта.open || !раскрыта.closest('[data-checktree]')) { return; }
		var дальше = раскрыта.querySelector('[data-checktree-more]');
		if (дальше && !раскрыта.querySelector('[data-checktree-page] > li')) { дописать(дальше, false); }
	}, true);

	document.addEventListener('change', function (событие) {
		var поле = событие.target;
		var дерево = поле.closest && поле.closest('[data-checktree-set]');
		if (!дерево) { return; }
		var сегменты = поле.closest('[data-checktree-modes]');
		if (сегменты) {
			сменитьРежим(дерево, сегменты, поле.value);
		} else if (поле.hasAttribute('data-checktree-pick')) {
			поставить(дерево, поле, поле.checked !== (поле.name === 'снять'));
		} else if (поле.hasAttribute('data-checktree-box')) {
			поставить(дерево, поле, поле.checked);
		} else {
			return;
		}
		показать(дерево);
	});

	document.addEventListener('formdata', function (событие) {
		var дерево = событие.target.querySelector('[data-checktree-set]');
		if (!дерево || !память.has(дерево)) { return; }
		var поля = событие.formData;
		все(дерево, 'input:not([type=search])').forEach(function (поле) { поля.delete(поле.name); });
		поля.append('правки', '1');
		память.get(дерево).режимы.forEach(function (правка, ключ) {
			поля.append('режим', ключ + ':' + правка.режим);
			if (правка.основа) { поля.append('основа', ключ + ':' + правка.основа); }
		});
		память.get(дерево).галки.forEach(function (правка, ключ) { поля.append(правка.вкл ? 'включить' : 'снять', ключ); });
	});

	document.addEventListener('submit', function (событие) {
		var дерево = событие.target.querySelector('[data-checktree-set]');
		if (дерево && память.has(дерево)) { память.get(дерево).ушли = true; }
	});

	// Кит меняет страницу на месте, и дерево после ответа — тот же узел: сохранённые правки забываются,
	// а отклонённые сервером и прерванные чужой заменой остаются. Отмеченное, которое вернул браузер, — правки.
	function прочитать(событие) {
		все(document, '[data-checktree-set]').forEach(function (дерево) {
			var прежняя = память.get(дерево);
			var сохранено = прежняя && прежняя.ушли && !(событие.detail && событие.detail.refused);
			if (прежняя && !сохранено) { прежняя.ушли = false; показать(дерево); return; }
			память.set(дерево, { режимы: new Map(), галки: new Map() });
			все(дерево, '[data-checktree-modes]').forEach(function (сегменты) {
				var выбран = сегменты.querySelector('input:checked');
				if (выбран && !выбран.defaultChecked) { сменитьРежим(дерево, сегменты, выбран.value); }
			});
			все(дерево, '[data-checktree-box]:enabled').forEach(function (галка) {
				if (галка.checked !== галка.defaultChecked) { поставить(дерево, галка, галка.checked); }
			});
			показать(дерево);
		});
	}

	document.addEventListener('kit:update', прочитать);
	if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', прочитать); } else { прочитать({}); }
})();
