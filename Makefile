PORT ?= 8123

.PHONY: serve
serve:
	python3 -m http.server $(PORT)
