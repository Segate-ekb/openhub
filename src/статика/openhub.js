/* OpenHub — прогрессивные улучшения интерфейса, скрипт каждой страницы.
 *
 * Ванильный JS без сборки, бюджет файла 32 КБ. ВСЁ ЗДЕСЬ — ТОЛЬКО УЛУЧШЕНИЕ: страницы обязаны
 * оставаться работоспособными без скрипта (каждый раздел имеет свой URL, каждая мутация — обычную
 * POST-форму).
 *
 * Нужное не всем лежит рядом: settings.js — дома настроек, checktree.js — дерево галок в подписках.
 * Их подключает экран узлом СкриптЭкрана.
 *
 * Разметку ищем по data-атрибутам, инлайновых обработчиков нет; имена полей форм приезжают из этих же
 * атрибутов — владелец контракта формы один, сервер. Обработчики — на document: кит меняет часть
 * страницы без перезагрузки и после замены шлёт kit:update.
 *
 * Имя файла на диске — без версии; хеш содержимого добавляет в адрес АктивыСтатики.
 */

/* --- Требования к паролю --------------------------------------------------------------- */
(function () {
	'use strict';

	function все(селектор, корень) {
		return Array.prototype.slice.call((корень || document).querySelectorAll(селектор));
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
			if (подсказки.has(блок)) { подсказки.get(блок)(); return; }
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

	document.addEventListener('kit:update', оживитьПодсказки);
	оживитьПодсказки();
})();

/* --- Формы и окна ----------------------------------------------------------------------
 * Подтверждение с вводом имени: кнопка [data-echo-ok] выключена, пока поле [data-echo] той же формы не
 * совпало с образцом (его судит pattern поля). Закрытое окно введённое забывает.
 * Фокус открытого окна — на первом поле, у окна без полей — на нём самом.
 * Удача ([data-notice], role=status), пришедшая без перезагрузки, — снекбаром: правят и внизу длинного
 * списка, где верха страницы не видно. Отказ и всё, что было на странице сразу, стоит на месте. */
(function () {
	'use strict';

	function запереть(эхо) {
		var кнопка = эхо.form && эхо.form.querySelector('[data-echo-ok]');
		if (кнопка) { кнопка.disabled = !эхо.validity.valid; }
	}

	function запереться() { document.querySelectorAll('[data-echo]').forEach(запереть); }

	document.addEventListener('input', function (событие) {
		if (событие.target.matches('[data-echo]')) { запереть(событие.target); }
	});
	document.addEventListener('close', function (событие) {
		var эхо = событие.target.querySelector && событие.target.querySelector('[data-echo]');
		if (эхо) { эхо.value = ''; запереть(эхо); }
	}, true);
	document.addEventListener('kit:update', запереться);
	window.addEventListener('pageshow', запереться); // «Назад» возвращает введённое
	запереться();

	// Куда встаёт фокус окна: поле с отказом, иначе первое поле, которое видно; полей нет — само окно, и
	// Enter сразу после открытия ничего не нажмёт.
	function кудаВстать(окно) {
		var поля = Array.from(окно.querySelectorAll('.dialog__body :is(input:not([type="hidden"]), select, textarea)'))
			.filter(function (поле) {
				return !поле.disabled && !поле.closest('[hidden], details:not([open])')
					&& (поле.type !== 'radio' || поле.checked);
			});
		return поля.find(function (поле) { return поле.getAttribute('aria-invalid') === 'true'; }) || поля[0] || окно;
	}

	// выбор свой браузер узнаёт по autofocus; окно, которое страница принесла открытым, он уже открыл
	document.addEventListener('beforetoggle', function (событие) {
		var окно = событие.target;
		if (событие.newState === 'open' && окно.matches('.hub-window')) {
			[окно].concat(Array.from(окно.querySelectorAll('[autofocus]')))
				.forEach(function (узел) { узел.removeAttribute('autofocus'); });
			кудаВстать(окно).setAttribute('autofocus', '');
		}
	}, true);
	document.querySelectorAll('.hub-window:modal').forEach(function (окно) { кудаВстать(окно).focus(); });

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
