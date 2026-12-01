PORT ?= 8123

.PHONY: serve test smoke check
serve:
	python3 -c 'import http.server, sys; B = http.server.SimpleHTTPRequestHandler; H = type("H", (B,), {"end_headers": lambda s: (s.send_header("Cache-Control", "no-store"), B.end_headers(s))}); http.server.test(HandlerClass=H, port=int(sys.argv[1]))' $(PORT)

test:
	node --test tests/logic.test.mjs

smoke:
	node tests/browser-smoke.mjs

check: test smoke
