/* OpenHub — скрипт окон с деревом галок: подключает раздел подписок узлом СкриптЭкрана, бюджет файла 32 КБ. */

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
