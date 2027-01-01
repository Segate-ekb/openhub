#!/usr/bin/env bash
# Патчи чужих библиотек поверх выпусков из хаба пакетов. Что за патчи и когда их снимать — README.md рядом.
#
#   tools/патчи-библиотек/наложить.sh              # наложить на oscript_modules; наложенный пропускается
#   tools/патчи-библиотек/наложить.sh --проверить  # ничего не менять; код 1, если хоть один не наложен
#
# Запускают после каждого `opm install -l`: установка возвращает библиотеке текст выпуска.
#
# Патч лежит в <библиотека>/<версия>/<имя>.diff и ложится только на эту версию библиотеки. Подняли
# библиотеку в packagedef — патч переснимают под новую версию либо снимают, если исправление вышло выпуском.
# Не лёг хоть один — код 1, и ни один файл его библиотеки не тронут.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
modules="$(cd "$here/../.." && pwd)/oscript_modules"

check_only=0
case "${1:-}" in
	"") ;;
	--проверить) check_only=1 ;;
	*)
		echo "Неизвестный ключ: $1. Без ключа патчи накладываются, с --проверить — только сверяются." >&2
		exit 2
		;;
esac

installed_version() {
	sed -n 's/.*<version>\([^<]*\)<\/version>.*/\1/p' "$modules/$1/opm-metadata.xml" 2>/dev/null | head -n1 || true
}

# Прогон patch по библиотеке: без подгонки контекста, без вопросов и без копий *.orig рядом с исходниками —
# они уехали бы в пакет. Лишние аргументы — режим: --dry-run, -R.
run_patch() {
	local lib="$1" diff="$2"
	shift 2
	patch -p1 -f -s --fuzz=0 --posix -d "$modules/$lib" -i "$diff" "$@" >/dev/null 2>&1
}

failed=0
for diff in "$here"/*/*/*.diff; do
	[ -e "$diff" ] || continue

	rel="${diff#"$here"/}"
	lib="${rel%%/*}"
	rest="${rel#*/}"
	version="${rest%%/*}"
	name="$(basename "$diff" .diff)"
	title="$lib $version, $name"

	installed="$(installed_version "$lib")"
	if [ -z "$installed" ]; then
		echo "!! $title: библиотеки нет в oscript_modules" >&2
		failed=1
	elif [ "$installed" != "$version" ]; then
		echo "!! $title: в oscript_modules стоит $lib $installed — патч переснять под неё либо снять" >&2
		failed=1
	elif run_patch "$lib" "$diff" --dry-run -R; then
		echo "== $title: уже наложен"
	elif [ "$check_only" = "1" ]; then
		echo "!! $title: не наложен" >&2
		failed=1
	elif ! run_patch "$lib" "$diff" --dry-run; then
		echo "!! $title: не ложится — исходники библиотеки не те, с которых снят патч" >&2
		failed=1
	else
		run_patch "$lib" "$diff"
		echo "== $title: наложен"
	fi
done

if [ "$failed" = "1" ]; then
	if [ "$check_only" = "1" ]; then
		echo "Наложить: tools/патчи-библиотек/наложить.sh (после opm install -l в корне репозитория)." >&2
	else
		echo "Вернуть библиотекам текст выпуска — opm install -l в корне репозитория; о патчах — tools/патчи-библиотек/README.md." >&2
	fi
	exit 1
fi
