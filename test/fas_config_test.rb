require 'minitest/autorun'
require 'yaml'

class FasConfigTest < Minitest::Test
  def setup
    root = File.expand_path('..', __dir__)
    @produce = YAML.load_file(File.join(root, 'fas_config/custom_produce.yml'))
    @recipes = YAML.load_file(File.join(root, 'fas_config/cookbook_3d.yml')).fetch('recipes')
  end

  def test_native_3d_and_rti_have_disjoint_upload_classes
    classes = @produce.fetch('classes')
    refute classes.fetch('3d').key?('uploadenabledextensions')
    assert_equal ['zip'], classes.fetch('vector3d').fetch('uploadenabledextensions')
    assert_equal ['zip'], @recipes.fetch('rti2preview').fetch('extensions')
    assert_equal 'vector3d', @recipes.fetch('rti2preview').fetch('class')
  end

  def test_plugin_versions_reference_recipes_and_sources_in_their_class
    @produce.fetch('classes').each do |class_name, config|
      versions = config.fetch('versions')
      versions.each do |version|
        source = version['sourceversion']
        unless source.nil? || source.empty?
          source_version = versions.find { |item| item['name'] == source }
          refute_nil source_version, "#{version['name']} references a missing source"
          assert_empty version.fetch('extensions') - source_version.fetch('extensions')
        end

        prefix = 'fylr-plugin-ubhd-3d-recipes:cookbook_ubhd_3d:'
        next unless version.fetch('recipename').start_with?(prefix)

        recipe = @recipes.fetch(version.fetch('recipename').delete_prefix(prefix))
        assert_equal class_name, recipe.fetch('class')
        next unless source.nil? || source.empty?

        assert_empty version.fetch('extensions') - recipe.fetch('extensions')
      end
    end
  end

  def test_model_conversion_recipes_produce_native_3d
    %w[model2viewer model2viewer_nexus obj2glb gltf2glb glb2draco].each do |name|
      recipe = @recipes.fetch(name)
      assert_equal '3d', recipe.fetch('class')
      assert_equal '3d', recipe.fetch('produceclass')
    end
  end

  def test_ubhd_preview_does_not_conflict_with_native_small
    versions = @produce.fetch('classes').fetch('3d').fetch('versions')
    refute versions.any? { |version| version.fetch('name') == 'small' }
    preview = versions.find { |version| version.fetch('name') == 'ubhd_small' }
    watermark = versions.find { |version| version.fetch('name') == 'ubhd_preview_watermark' }
    assert preview.fetch('rightsmanagement')
    assert watermark.fetch('rightsmanagement')
    assert watermark.fetch('watermark')
    assert_equal preview.fetch('name'), watermark.fetch('sourceversion')
  end

  def test_nexus_pipeline_compresses_ply_and_nxs_but_uses_nxz_originals
    versions = @produce.fetch('classes').fetch('3d').fetch('versions')
    viewer = versions.find { |version| version.fetch('name') == 'viewer_nexus' }
    assert_equal %w[ply nxs], viewer.fetch('extensions')
    recipe = @recipes.fetch('model2viewer_nexus')
    assert_equal %w[ply nxs], recipe.fetch('extensions')
    assert recipe.fetch('execs').first.fetch('commands').first.fetch('args').any? { |arg| arg.is_a?(String) && arg.end_with?('/model2nexus.js') }
    nxz_preview = versions.find { |version| version.fetch('name') == 'small_nxz' }
    assert_equal ['nxz'], nxz_preview.fetch('extensions')
    assert_equal '', nxz_preview.fetch('sourceversion')
    refute versions.any? { |version| version.fetch('group') == 'derived' && version.fetch('extensions').include?('nxz') }
  end
end
