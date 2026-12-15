#
# Build and package the UBHD 3D conversion recipes.
# The standard build refreshes preview assets from the neighboring viewer
# plugin; `build-prebuilt` uses the asset bundles committed in this repository.
#

# Package paths. The plugin directory is assembled first; ZIP creation adds
# the release manifest in a separate temporary staging tree.
PLUGIN := fylr-plugin-ubhd-3d-recipes
BUILD := build
PACKAGE := $(BUILD)/$(PLUGIN)
PACKAGE_STAGE_ROOT := $(BUILD)/.package
PACKAGE_STAGE := $(PACKAGE_STAGE_ROOT)/$(PLUGIN)

# The recipes use the viewer's built Three.js bundle for model previews and
# the viewer's OpenLIME bundle for RTI previews.
VIEWER_PLUGIN := ../fylr-plugin-ubhd-3d-viewer
VIEWER_DIST := $(VIEWER_PLUGIN)/lib/ubhd-3d-viewer/dist
VIEWER_SRC_DIST := src/server/recipe/viewer-dist

RTI_DIST := $(VIEWER_PLUGIN)/src/webfrontend/openlime-dist
RTI_SRC_DIST := src/server/recipe/rti-dist

# These targets are actions rather than files with matching names.
.PHONY: all build build-prebuilt deps viewer-dist rti-dist stage zip zip-prebuilt package-zip clean

all: build

# Refresh both preview bundles from the neighboring viewer checkout, then
# assemble the installable package. `clean` removes only the prior package.
build: clean viewer-dist rti-dist
	$(MAKE) stage

# Assemble the package using the committed viewer and OpenLIME assets. This is
# useful when the neighboring viewer checkout or its build dependencies are
# unavailable, such as in a CI job that checks out only this plugin.
build-prebuilt: clean
	$(MAKE) stage

# Install the exact dependency versions recorded in package-lock.json.
# `stage` depends on this target so packaged recipes include their runtime deps.
deps:
	@test -f package.json || (echo "Missing package.json for recipe dependencies."; exit 1)
	npm ci

# Replace the checked-in model-preview bundle with the output from the viewer
# submodule. Draco decoder files are copied when that build provides them.
viewer-dist:
	@test -d $(VIEWER_DIST)/assets || (echo "Missing viewer dist at $(VIEWER_DIST). Run 'make -C $(VIEWER_PLUGIN) build' first." >&2; exit 1)
	rm -rf $(VIEWER_SRC_DIST)
	mkdir -p $(VIEWER_SRC_DIST)
	cp -r $(VIEWER_DIST)/assets $(VIEWER_SRC_DIST)/
	if [ -d $(VIEWER_DIST)/draco ]; then cp -r $(VIEWER_DIST)/draco $(VIEWER_SRC_DIST)/; fi

# Replace the RTI preview's OpenLIME bundle with the one staged by the viewer
# plugin. The RTI page shell itself remains in this repository.
rti-dist:
	@test -f $(RTI_DIST)/vendor/openlime.min.js || (echo "Missing OpenLIME bundle at $(RTI_DIST)/vendor. Run 'make -C $(VIEWER_PLUGIN) build' first." >&2; exit 1)
	rm -rf $(RTI_SRC_DIST)
	mkdir -p $(RTI_SRC_DIST)/vendor
	cp $(RTI_DIST)/vendor/openlime.min.js $(RTI_SRC_DIST)/vendor/

# Assemble the deployable plugin directory from source, configuration,
# localized strings, and runtime dependencies. The viewer bundles are copied
# from their source-tree locations, whether refreshed or prebuilt.
stage: deps
	mkdir -p $(PACKAGE)
	if [ -d src ]; then cp -r src $(PACKAGE)/; fi
	if [ -d l10n ]; then cp -r l10n $(PACKAGE)/; fi
	if [ -d fas_config ]; then cp -r fas_config $(PACKAGE)/; fi
	cp -r node_modules $(PACKAGE)/
	if [ -f package.json ]; then cp package.json $(PACKAGE)/; fi
	if [ -f package-lock.json ]; then cp package-lock.json $(PACKAGE)/; fi

# Select the matching build mode from the requested ZIP target, then package
# its staged output. For example, `zip-prebuilt` invokes `build-prebuilt`.
zip zip-prebuilt:
	$(MAKE) $(patsubst zip%,build%,$@)
	$(MAKE) package-zip

# Add the release manifest, archive the plugin directory, and remove the
# temporary ZIP staging tree. The staged build remains available in $(BUILD).
package-zip:
	mkdir -p $(PACKAGE_STAGE)
	cp manifest.master.yml $(PACKAGE_STAGE)/manifest.yml
	cp -r $(PACKAGE)/* $(PACKAGE_STAGE)/
	cd $(PACKAGE_STAGE_ROOT) && zip -r ../$(PLUGIN).zip $(PLUGIN)
	rm -rf $(PACKAGE_STAGE_ROOT)

# Remove generated package output only. Checked-in or synchronized preview
# bundles under `src/server/recipe` are intentionally preserved.
clean:
	rm -rf $(BUILD)
