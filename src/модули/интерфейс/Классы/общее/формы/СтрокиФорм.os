// Слова форм и окон из словаря хаба — в настройки печати кита: их берут узлы ФормаХаба, ОкноХаба,
// ПодтверждениеХаба, ФормаОтбора, СтраницыСписка и сам кит. Экранам этот желудь не нужен.

Перем Тексты; // ТекстыИнтерфейса (основа)

Процедура Задать(Знач КлючКита, Знач КлючСловаря)
	Кит.Настройки().Текст(КлючКита, Тексты.Текст(КлючСловаря));
КонецПроцедуры

&Желудь
Процедура ПриСозданииОбъекта(&Пластилин(Значение = "ТекстыИнтерфейса") _Тексты) Экспорт

	Тексты = _Тексты;
	Задать("window.cancel", "window.cancel");
	Задать("window.dismiss", "window.dismiss");
	Задать("confirm.ok", "confirm.ok");
	Задать("confirm.echo", "confirm.echo");
	Задать("search.submit", "search.submit");
	Задать("pagination.of", "pagination.of");
	Задать("form.config.secret", "form.config.secret");
	Задать("dialog.close", "window.close");
	Задать("form.save", "toggle.save");

	// отказы проверки: их говорит под полем скрипт кита
	Задать("form.error.required", "form.error.required");
	Задать("form.error.number", "form.error.number");
	Задать("form.error.min", "form.error.min");
	Задать("form.error.max", "form.error.max");
	Задать("form.error.date", "form.error.date");
	Задать("form.error.minlength", "form.error.minlength");
	Задать("form.error.maxlength", "form.error.maxlength");
	Задать("form.error.pattern", "form.error.pattern");
	Задать("form.error.email", "form.error.email");
	Задать("form.error.url", "form.error.url");
	Задать("form.error.select", "form.error.choice");
	Задать("form.error.step", "form.error.number"); // дробное там, где ждут целое

КонецПроцедуры
