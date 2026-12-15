# Development and previews

## Build and package

With Node.js, npm, and a neighboring checkout of the viewer plugin:

```bash
make -C ../fylr-plugin-ubhd-3d-viewer build
make build
make zip
```

`make build` refreshes preview assets and stages the plugin; `make zip` runs
the build and packages it. The recipe build copies viewer assets from
`../fylr-plugin-ubhd-3d-viewer/lib/ubhd-3d-viewer/dist` and the OpenLIME bundle
from `../fylr-plugin-ubhd-3d-viewer/src/webfrontend/openlime-dist/vendor`.
The OpenLIME bundle is placed in `src/server/recipe/rti-dist/vendor`, where the
RTI preview expects it.

Without a neighboring viewer checkout, use the checked-in preview assets:

```bash
make build-prebuilt
make zip-prebuilt
```

Both build modes install the locked npm dependencies. See the
[Makefile](../Makefile) for individual staging and cleanup targets.

## Tests and local preview

Run the recipe and configuration regression tests from the plugin directory:

```bash
node --test test/recipes/*.test.js
ruby test/fas_config_test.rb
```

`model2preview.js` renders GLB, glTF, and Nexus models with Chromium and the
bundled viewer. Include every file in `viewer-dist/assets/` in the plugin
package, including dynamically imported loader modules. Draco decoders are
served from `viewer-dist/draco/`. Browser console errors and failed requests
are written to the recipe's stderr.

To preview a model locally:

```bash
PUPPETEER_EXECUTABLE_PATH=/path/to/chromium \
  node src/server/recipe/model2preview.js '{}' '' /path/to/model.glb /tmp/preview.jpg
```
