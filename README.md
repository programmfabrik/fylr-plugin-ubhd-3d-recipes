# fylr-plugin-ubhd-3d-recipes

## Build

Zuerst das benachbarte Viewer-Plugin bauen, dann die Recipes:

```bash
make -C ../fylr-plugin-ubhd-3d-viewer build
make build
```

Der Recipe-Build kopiert die 3D-Viewer-Assets aus
`../fylr-plugin-ubhd-3d-viewer/lib/ubhd-3d-viewer/dist` und das OpenLIME-Bundle
aus `../fylr-plugin-ubhd-3d-viewer/src/webfrontend/openlime-dist/vendor`.
Im Recipe-Paket bleibt das OpenLIME-Bundle unter
`src/server/recipe/rti-dist/vendor`, wo es die RTI-Vorschau erwartet.

Ohne benachbarten Viewer-Checkout verwenden `make build-prebuilt` und
`make zip-prebuilt` die bereits eingecheckten Vorschau-Assets.

## RTI und ZIP-Bundles

RTI wird als `.rti.zip` direkt vom Viewer geladen; die Version `small_rti`
erzeugt das Rezept `rti2preview` ebenfalls direkt aus dem Original-ZIP.
Die unvollstaendigen Entpack-Versionen `viewer_rti` und `gltf` werden nicht
konfiguriert, da ihnen kein Rezept zugeordnet ist. Falls sie noch in der
gespeicherten fylr-Konfiguration unter `vector3d` stehen, muessen diese beiden
Versionseintraege dort ebenfalls entfernt werden. `small_rti` bleibt erhalten.
Fuer glTF mit externen Dateien stattdessen vor dem Upload ein einzelnes GLB
erzeugen.

## 3D previews

`model2preview.js` renders GLB/GLTF and Nexus models using Chromium and the
bundled viewer. All files in `viewer-dist/assets/`, including dynamically
imported loader modules, must be included in the plugin package. Draco
decoders are served from `viewer-dist/draco/`. Browser console errors and
failed requests are written to the recipe's stderr for troubleshooting.

Run the request-routing regression tests with:

```sh
node --test test/model2preview.test.js
```

To check a model locally:

```sh
PUPPETEER_EXECUTABLE_PATH=/path/to/chromium \
  node src/server/recipe/model2preview.js '{}' '' /path/to/model.glb /tmp/preview.jpg
```
