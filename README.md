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
