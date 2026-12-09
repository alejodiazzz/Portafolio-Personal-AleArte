"""Prueba de gestos de la vista móvil (iPhone emulado, toques reales por CDP).

Usa datos inventados (no toca Supabase) y comprueba:
  - deslizar de lado cambia de obra, también sobre el título;
  - un gesto vertical hacia abajo no hace nada;
  - deslizar hacia arriba abre la ficha; hacia abajo (arrastrando) la cierra;
  - el pager y la pista de "desliza" funcionan.

Uso (con el servidor en marcha: `npm run dev -- --port 5199`):
    python tests/e2e/mobile_gestures.py http://localhost:5199

Requiere `pip install playwright` y `playwright install chromium`. Sale con código 1 si algo falla.
"""
import json
import sys

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173"


def art(i, title, status, price, desc):
    return {
        "id": f"a{i}", "slug": f"obra-{i}", "title": title, "description": desc, "price": price,
        "currency": "COP", "height": 30, "width": 20, "measurement_unit": "cm", "technique": "Acrilico",
        "category_id": "c1", "creation_date": None, "availability_status": status, "display_order": i,
        "created_at": "2026-01-01T00:00:00Z", "instagram_url": None, "location_name": None,
        "latitude": None, "longitude": None,
    }


ARTS = [
    art(1, "Obra uno", "commission", None, "Descripcion larga. " * 20),
    art(2, "Obra dos", "available", 120000, "Retrato en acrilico."),
    art(3, "Obra tres", "sold", None, "Obra vendida."),
]
CATS = [{"id": "c1", "name": "Murales", "display_order": 1, "slug": "murales", "created_at": "2026-01-01T00:00:00Z"}]

failures = []


def check(name, ok):
    print(("OK   " if ok else "FALLA"), name)
    if not ok:
        failures.append(name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-CO")

    def handle(route):
        url = route.request.url
        body = ARTS if "public_artworks" in url else CATS if "/categories" in url else []
        route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps(body))

    ctx.route("**/rest/v1/**", handle)
    page = ctx.new_page()
    page.goto(BASE + "/", wait_until="networkidle")
    page.wait_for_timeout(2000)
    cdp = ctx.new_cdp_session(page)

    def drag(x0, y0, x1, y1, release=True, steps=8):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
        for i in range(1, steps + 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + (x1 - x0) * i / steps, "y": y0 + (y1 - y0) * i / steps}]})
        if release:
            cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_timeout(1200)

    title = lambda: page.evaluate("document.querySelector('h1').textContent")
    dialogs = lambda: page.locator("[role=dialog]").count()

    check("la pista de deslizar se muestra al inicio", page.locator(".sc-hint").count() == 1)
    check("el pager muestra 01 / 03", "01 / 03" in page.evaluate("document.querySelector('.sc-mcount').textContent"))

    # Los botones del pager van primero: encadenar `tap()` después de toques manuales por CDP no genera `click`.
    page.get_by_role("button", name="Ir a la siguiente obra").tap()
    page.wait_for_timeout(1200)
    check("el botón siguiente del pager cambia de obra", title() == "Obra dos")
    check("la pista desaparece tras el primer cambio", page.locator(".sc-hint").count() == 0)
    page.get_by_role("button", name="Ir a la obra anterior").tap()
    page.wait_for_timeout(1200)
    check("el botón anterior del pager vuelve a la obra 1", title() == "Obra uno")

    drag(300, 100, 80, 100)
    check("deslizar a la izquierda sobre el título pasa a la obra 2", title() == "Obra dos")
    drag(300, 100, 290, 420)
    check("un gesto vertical hacia abajo no cambia de obra", title() == "Obra dos")
    drag(80, 560, 300, 560)
    check("deslizar a la derecha vuelve a la obra 1", title() == "Obra uno")

    drag(200, 600, 205, 380)
    check("deslizar hacia arriba abre la ficha", dialogs() == 1)
    drag(200, 500, 204, 540, release=False)
    follow = page.evaluate("document.querySelector('.sc-sheet').style.transform")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(600)
    check("la ficha sigue al dedo al arrastrar", "translateY" in follow)
    check("un arrastre corto la deja abierta", dialogs() == 1)
    drag(200, 500, 205, 700)
    check("un arrastre largo hacia abajo la cierra", dialogs() == 0)

    browser.close()

if failures:
    print(f"\n{len(failures)} comprobación(es) fallaron")
    sys.exit(1)
print("\nTodo correcto")
