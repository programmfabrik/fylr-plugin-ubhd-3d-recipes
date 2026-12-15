const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const { handleRequest, resolveViewerAssets } = require('../../src/server/recipe/model2preview')

test('serves the bundled viewer and its dynamically imported modules', async (t) => {
	const viewerAssets = resolveViewerAssets()
	const context = { viewerAssets }

	for (const name of [viewerAssets.bundleName, 'GLTFLoader.js', 'DRACOLoader.js', 'meshopt_decoder.module.js', 'corto.worker.js', viewerAssets.stylesheetName]) {
		await t.test(name, async () => {
			let response
			await handleRequest({
				url: () => `https://ubhd-preview.local/viewer/${name}?v=1`,
				method: () => 'GET',
				headers: () => ({}),
				respond: async (value) => { response = value },
				abort: async () => { assert.fail(`Blocked viewer asset: ${name}`) }
			}, context)

			assert.equal(response.status, 200)
			assert.equal(response.headers['Content-Type'], name.endsWith('.css')
				? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8')
			assert.deepEqual(response.body, await fs.readFile(path.join(viewerAssets.assetDirectory, name)))
		})
	}
})

test('keeps viewer file requests inside the asset directory', async (t) => {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ubhd-preview-test-'))
	t.after(() => fs.rm(root, { recursive: true, force: true }))
	const assetDirectory = path.join(root, 'assets')
	await fs.mkdir(assetDirectory)
	await fs.writeFile(path.join(root, 'outside.js'), 'must not be served')
	const context = { viewerAssets: { assetDirectory } }

	for (const suffix of ['missing.js', '..%2foutside.js', '%2e%2e%2foutside.js']) {
		let aborted = false
		await handleRequest({
			url: () => `https://ubhd-preview.local/viewer/${suffix}`,
			method: () => 'GET',
			respond: async () => { assert.fail(`Served invalid viewer path: ${suffix}`) },
			abort: async () => { aborted = true }
		}, context)
		assert.equal(aborted, true)
	}
})

test('serves HEAD requests without a body', async () => {
	const viewerAssets = resolveViewerAssets()
	let response
	await handleRequest({
		url: () => 'https://ubhd-preview.local/viewer/GLTFLoader.js',
		method: () => 'HEAD',
		headers: () => ({}),
		respond: async (value) => { response = value },
		abort: async () => { assert.fail('Blocked HEAD request') }
	}, { viewerAssets })

	assert.equal(response.status, 200)
	assert.equal(response.body, undefined)
	assert.ok(Number(response.headers['Content-Length']) > 0)
})
test('serves Nexus streaming ranges as partial content', async (t) => {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ubhd-range-test-'))
	t.after(() => fs.rm(root, { recursive: true, force: true }))
	await fs.writeFile(path.join(root, 'model.nxz'), Buffer.from([0, 1, 2, 3, 4]))
	let response
	await handleRequest({
		url: () => 'https://ubhd-preview.local/asset/model.nxz',
		method: () => 'GET',
		headers: () => ({ range: 'bytes=1-3' }),
		respond: async value => { response = value },
		abort: async () => { assert.fail('Blocked Nexus range request') }
	}, { assetRootDir: root, viewerAssets: {} })
	assert.equal(response.status, 206)
	assert.equal(response.headers['Content-Range'], 'bytes 1-3/5')
	assert.deepEqual(response.body, Buffer.from([1, 2, 3]))
})
