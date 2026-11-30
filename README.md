# fylr-plugin-ubhd-3d-recipes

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
