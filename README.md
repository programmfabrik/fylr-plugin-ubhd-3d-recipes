# fylr-plugin-ubhd-3d-recipes

Konvertierung und Vorschaubilder für OBJ, GLB, glTF, PLY, Nexus und RTI ab FYLR 6.35.
Die Darstellung übernimmt das separate [UBHD 3D Viewer Plugin](https://github.com/programmfabrik/fylr-plugin-ubhd-3d-viewer).

## Modellpfade

- OBJ/glTF -> GLB -> Draco; die Ausgabe bleibt auch ohne Größenvorteil komprimiert.
- Draco-GLB bleibt bytegleich; keine erneute Komprimierung. Eine kompatible
  `viewer`-Kopie kann entstehen, der Viewer bevorzugt das erkannte Draco-Original.
- PLY -> NXS -> Corto-NXZ; NXS -> Corto-NXZ.
- NXZ wird direkt angezeigt; nur das JPEG-Preview wird erzeugt.

## Einrichtung

- Modelle nutzen die native Klasse `3d`, RTI-ZIP nutzt `vector3d` (**RTI (ZIP)**).
- Für Linux x86-64 liegen `nxsbuild` und `nxscompress` unter
  `src/server/recipe/nexus/linux-x64`. Sie benötigen passende Systembibliotheken
  im Node-Execserver (u. a. Qt 5 und glibc >= 2.38). Bei anderen Plattformen
  oder fehlenden Dateien werden die Werkzeuge im `PATH` gesucht.
  `UBHD_NXSBUILD_PATH` / `UBHD_NXSCOMPRESS_PATH` überschreiben die Auswahl.
  Beide im Execserver mit `--help` prüfen; `nxscompress` muss `-Z corto` unterstützen.
- Die mitgelieferten Nexus-Werkzeuge stehen unter GPL; vor Weitergabe die
  Lizenzbedingungen und die Bereitstellung des zugehörigen Quellcodes prüfen.
- `UBHD_NEXUS_RAM_MB` (Standard 1024) ist ein weiches Builder-Limit.
  `UBHD_NEXUS_TIMEOUT_MS` (Standard 3600000) gilt je Werkzeug;
  bei Erhöhung auch das Rezept-Timeout (7500 Sekunden) anpassen.
  Große PLY-Dateien brauchen ausreichend temporären Speicher und begrenzte
  Execserver-Parallelität.
- Vor Aktivierung unter **Basis-Konfiguration → Datei Erzeugung → Renditions**
  `obj` und `glb` aus den nativen Versionen `small`, `preview` und
  `preview_watermark` entfernen; Upload-Endungen unverändert lassen.
- Für große PLY-Dateien zusätzlich native `splat`-/Vorschau-Erzeugung für `ply`
  abschalten, wenn nur der Nexus-Pfad benötigt wird.
- Beim Abschalten dort wieder aktivieren. Native GLB-Vorschauen sind versionsabhängig.
- Der Viewer-Switch ändert diese Rezeptkonfiguration nicht.
- Alte Einträge `viewer_rti` und `gltf` unter `vector3d` entfernen, falls vorhanden.
- Bestehende Assets nur gezielt neu verarbeiten: Resync kann erzeugte Versionen löschen.

## Build

Mit Node.js/npm und benachbartem Viewer-Checkout:

```bash
make -C ../fylr-plugin-ubhd-3d-viewer build
make build
make zip
```

Ohne Viewer-Checkout: `make build-prebuilt` bzw. `make zip-prebuilt` nutzt die eingecheckten Vorschau-Assets.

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
