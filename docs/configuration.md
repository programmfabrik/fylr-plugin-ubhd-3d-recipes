# FYLR configuration

Models use the native `3d` class. RTI ZIP files use `vector3d`, labelled
**RTI (ZIP)**. In this configuration, rendition extensions identify applicable
input formats; they do not necessarily describe the generated file's
extension. Upload extensions determine which originals can be uploaded.

## Renditions

Before enabling these recipes, open **Base Configuration → File Generation →
Renditions** and remove `obj` and `glb` from the native `small`, `preview`, and
`preview_watermark` renditions. Keep the upload file extensions unchanged.

For large PLY files, disable native `splat` and preview generation for `ply` if
the Nexus pipeline should handle them exclusively. If you disable this plugin,
re-enable the native renditions there. Native GLB previews depend on the FYLR
version. Switching the viewer does not change this recipe configuration.

Remove obsolete `viewer_rti` and `gltf` entries from `vector3d` if they are
present in the saved FYLR configuration. Reprocess existing assets selectively:
a resync can delete generated renditions.

The configured version and recipe names are defined in
[`custom_produce.yml`](../fas_config/custom_produce.yml) and
[`cookbook_3d.yml`](../fas_config/cookbook_3d.yml). For example, `viewer`
creates a GLB from an OBJ, glTF, or GLB original, and `ubhd_small` uses that
viewer version to generate a JPEG preview. `viewer_nexus` creates NXZ from PLY
or NXS; `small_nexus` previews that derivative, whereas `small_nxz` previews an
NXZ original directly.

## RTI and external glTF

The viewer loads `.rti.zip` files directly. The `small_rti` rendition runs
`rti2preview` directly on the original ZIP. Do not configure the incomplete
extraction renditions `viewer_rti` or `gltf`; no recipe is assigned to them.
Keep `small_rti`.

For glTF files that reference external assets, create a single GLB before
uploading.
