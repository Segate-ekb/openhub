// Вид полей и слова форм и окон из словаря хаба — в настройки печати кита: их берут узлы ФормаХаба, ОкноХаба,
// ПодтверждениеХаба, ФормаОтбора, СтраницыСписка и сам кит. Экранам этот желудь не нужен.

Перем Тексты; // ТекстыИнтерфейса (основа)

Процедура Задать(Знач КлючКита, Знач Слово)
	Кит.Настройки().Текст(КлючКита, Слово);
КонецПроцедуры

&Желудь
Процедура ПриСозданииОбъекта(&Пластилин(Значение = "ТекстыИнтерфейса") _Тексты) Экспорт

	Тексты = _Тексты;
	Кит.Настройки().ВидПолей("boxed"); // рамка, заливка и подпись внутри

	Задать("form.window.cancel", Тексты.Текст("form.window.cancel"));
	Задать("form.window.dismiss", Тексты.Текст("form.window.dismiss"));
	Задать("form.confirm.ok", Тексты.Текст("form.confirm.ok"));
	Задать("form.confirm.echo", Тексты.Текст("form.confirm.echo"));
	Задать("form.filter.submit", Тексты.Текст("form.filter.submit"));
	Задать("form.pages.of", Тексты.Текст("form.pages.of"));
	Задать("form.pages.status", Тексты.Текст("form.pages.status"));
	Задать("form.pages.number", Тексты.Текст("form.pages.number"));
	Задать("form.pages.prev", Тексты.Текст("form.pages.prev"));
	Задать("form.pages.next", Тексты.Текст("form.pages.next"));
	Задать("form.pages.label", Тексты.Текст("form.pages.label"));
	Задать("form.config.secret", Тексты.Текст("form.config.secret"));
	Задать("dialog.close", Тексты.Текст("form.window.close"));
	Задать("form.save", Тексты.Текст("form.toggle.save"));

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
