# fylr-plugin-ubhd-3d-recipes

Server-side conversion and preview recipes for OBJ, GLB, glTF, PLY, Nexus, and
RTI files in FYLR 6.35 and later. The separate
[UBHD 3D Viewer plugin](https://github.com/programmfabrik/fylr-plugin-ubhd-3d-viewer)
displays the results.

## Formats and setup

OBJ and embedded glTF are converted to Draco GLB; existing Draco GLB is
preserved. PLY and NXS are converted to Corto NXZ, while NXZ is used directly.
RTI previews are generated from `.rti.zip` files. External glTF assets should
be packaged as a single GLB before upload.

Before enabling the recipes, follow the [FYLR configuration guide](docs/configuration.md):
remove `obj` and `glb` from the native `small`, `preview`, and
`preview_watermark` renditions, but keep upload extensions unchanged.
Reprocess existing assets selectively; a resync can delete generated renditions.

The bundled Linux x86-64 Nexus tools require compatible system libraries.
Chromium is needed for previews; see [runtime requirements](docs/runtime.md).
The Nexus tools are GPL-licensed: before redistribution, review the license
terms and ensure the corresponding source code is available.

## Build and tests

With Node.js, npm, and a neighboring viewer checkout:

```bash
make -C ../fylr-plugin-ubhd-3d-viewer build
make zip
node --test test/recipes/*.test.js
ruby test/fas_config_test.rb
```

Without a neighboring viewer checkout, `make zip-prebuilt` packages the
checked-in preview assets. The ZIP is written to
`build/fylr-plugin-ubhd-3d-recipes.zip`.

## Documentation

- [FYLR configuration and renditions](docs/configuration.md)
- [Runtime requirements and resource limits](docs/runtime.md)
- [Development, build modes, and preview tests](docs/development.md)
- [Plugin versions and compatibility](https://github.com/programmfabrik/fylr-plugin-ubhd-3d-viewer/blob/stable/docs/compatibility.md)
