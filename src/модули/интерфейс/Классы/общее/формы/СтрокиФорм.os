// Слова форм и окон из словаря хаба — в настройки печати кита: их берут узлы ФормаХаба, ОкноХаба,
// ПодтверждениеХаба, ФормаОтбора, СтраницыСписка и сам кит. Экранам этот желудь не нужен.

Перем Тексты; // ТекстыИнтерфейса (основа)

Процедура Задать(Знач КлючКита, Знач Слово)
	Кит.Настройки().Текст(КлючКита, Слово);
КонецПроцедуры

&Желудь
Процедура ПриСозданииОбъекта(&Пластилин(Значение = "ТекстыИнтерфейса") _Тексты) Экспорт

	Тексты = _Тексты;
	Задать("window.cancel", Тексты.Текст("window.cancel"));
	Задать("window.dismiss", Тексты.Текст("window.dismiss"));
	Задать("confirm.ok", Тексты.Текст("confirm.ok"));
	Задать("confirm.echo", Тексты.Текст("confirm.echo"));
	Задать("search.submit", Тексты.Текст("search.submit"));
	Задать("pagination.of", Тексты.Текст("pagination.of"));
	Задать("form.config.secret", Тексты.Текст("form.config.secret"));
	Задать("dialog.close", Тексты.Текст("window.close"));
	Задать("form.save", Тексты.Текст("toggle.save"));

	Задать("form.unsaved", Тексты.Текст("form.actions.unsaved"));

	// отказы проверки: их говорит под полем скрипт кита
	Задать("form.error.required", Тексты.Текст("form.error.required"));
	Задать("form.error.number", Тексты.Текст("form.error.number"));
	Задать("form.error.min", Тексты.Текст("form.error.min"));
	Задать("form.error.max", Тексты.Текст("form.error.max"));
	Задать("form.error.date", Тексты.Текст("form.error.date"));
	Задать("form.error.minlength", Тексты.Текст("form.error.minlength"));
	Задать("form.error.maxlength", Тексты.Текст("form.error.maxlength"));
	Задать("form.error.pattern", Тексты.Текст("form.error.pattern"));
	Задать("form.error.email", Тексты.Текст("form.error.email"));
	Задать("form.error.url", Тексты.Текст("form.error.url"));
	Задать("form.error.select", Тексты.Текст("form.error.choice"));
	Задать("form.error.step", Тексты.Текст("form.error.number")); // дробное там, где ждут целое

КонецПроцедуры
