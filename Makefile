PORT ?= 8123

.PHONY: serve test smoke check
serve:
	python3 -m http.server $(PORT)

test:
	node --test tests/logic.test.mjs

smoke:
	node tests/browser-smoke.mjs

check: test smoke
