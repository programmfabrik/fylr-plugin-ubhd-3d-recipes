# Runtime requirements

The recipes run in the FYLR Node exec server. Model and RTI previews require
Chromium; set `PUPPETEER_EXECUTABLE_PATH` or `CHROME_BIN` if it is not at a
supported default path.

## Nexus tools

On Linux x86-64, the bundled `nxsbuild` and `nxscompress` executables are in
`src/server/recipe/nexus/linux-x64`. They require compatible system libraries
in the Node exec server, including Qt 5 and glibc 2.38 or later. On other
platforms, or if the bundled executables are missing, the recipes search the
`PATH`.

Set `UBHD_NXSBUILD_PATH` and `UBHD_NXSCOMPRESS_PATH` to override executable
selection. Verify both tools in the exec server with `--help`;
`nxscompress` must support `-Z corto`.

The bundled Nexus tools are GPL-licensed. Before redistribution, review the
license terms and ensure the corresponding source code is available.

## Resource limits

- `UBHD_NEXUS_RAM_MB` sets a soft memory limit for the builder (default:
  `1024`).
- `UBHD_NEXUS_TIMEOUT_MS` sets a timeout per tool (default: `3600000` ms).
  If you increase it, also adjust the recipe timeout (7500 seconds).
- `UBHD_PREVIEW_TIMEOUT_MS` controls the browser's viewer-readiness timeout
  (default: `30000` ms).
- Large PLY files need sufficient temporary storage and appropriately limited
  exec-server concurrency.
