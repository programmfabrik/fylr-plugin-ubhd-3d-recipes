const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { test } = require('node:test')
const { readGlbJson, hasDracoCompression } = require('../../src/server/recipe/glb2draco')
const { readNexusHeader, resolveTool } = require('../../src/server/recipe/model2nexus')

const execute = promisify(execFile)
const recipes = path.resolve(__dirname, '../../src/server/recipe')

async function temporary(t) {
	const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ubhd-pipeline-test-'))
	t.after(() => fs.rm(root, { recursive: true, force: true }))
	return root
}

function runRecipe(name, input, output, env = {}) {
	return execute(process.execPath, [path.join(recipes, name), '{}', '', input, output], {
		env: { ...process.env, ...env }, timeout: 30000
	})
}

function triangleGltf() {
	const data = Buffer.alloc(42)
	new Float32Array(data.buffer, data.byteOffset, 9).set([0, 0, 0, 1, 0, 0, 0, 1, 0])
	data.writeUInt16LE(0, 36)
	data.writeUInt16LE(1, 38)
	data.writeUInt16LE(2, 40)
	return {
		asset: { version: '2.0' },
		buffers: [{ byteLength: data.length, uri: `data:application/octet-stream;base64,${data.toString('base64')}` }],
		bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }],
		accessors: [
			{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
			{ bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }
		],
		meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
		nodes: [{ mesh: 0 }], scenes: [{ nodes: [0] }], scene: 0
	}
}

function nexusFixture(flags = 0) {
	const data = Buffer.alloc(176)
	data.writeUInt32LE(0x4e787320, 0)
	data.writeUInt32LE(1, 4)
	data.writeUInt32LE(flags, 56)
	data.writeUInt32LE(2, 60)
	data.writeFloatLE(1, 84)
	return data
}

async function fakeTool(root, name, flags, fail = false) {
	const command = path.join(root, name)
	await fs.writeFile(command, `#!/usr/bin/env node
const fs = require('node:fs')
const args = process.argv.slice(2)
fs.appendFileSync(${JSON.stringify(path.join(root, 'calls.jsonl'))}, JSON.stringify({name: ${JSON.stringify(name)}, args}) + '\\n')
fs.writeFileSync(args[args.indexOf('-o') + 1], Buffer.from(${JSON.stringify(nexusFixture(flags).toString('base64'))}, 'base64'))
${fail ? "console.error('intentional tool failure'); process.exit(7)" : ''}
`)
	await fs.chmod(command, 0o755)
	return command
}

test('OBJ and embedded glTF always produce Draco GLB, even for tiny meshes', async (t) => {
	const root = await temporary(t)
	for (const extension of ['obj', 'gltf']) {
		const input = path.join(root, `model.${extension}`)
		const output = path.join(root, `${extension}.glb`)
		await fs.writeFile(input, extension === 'obj'
			? 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n'
			: JSON.stringify(triangleGltf()))
		await runRecipe('model2viewer.js', input, output)
		assert.ok(hasDracoCompression(await readGlbJson(output)), extension)
	}
})

test('Draco input is byte-preserved without running the compressor through either entrypoint', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.gltf')
	const compressed = path.join(root, 'compressed.glb')
	await fs.writeFile(input, JSON.stringify(triangleGltf()))
	await runRecipe('model2viewer.js', input, compressed)
	for (const recipe of ['model2viewer.js', 'glb2draco.js']) {
		const output = path.join(root, recipe + '.glb')
		const result = await runRecipe(recipe, compressed, output)
		assert.equal(result.stdout, '')
		assert.deepEqual(await fs.readFile(output), await fs.readFile(compressed))
		assert.match(result.stderr, /without recompression/)
	}
})

test('Draco detection requires geometry, not merely an extension declaration', () => {
	assert.equal(hasDracoCompression({ extensionsUsed: ['KHR_draco_mesh_compression'] }), false)
	assert.equal(hasDracoCompression({
		meshes: [{ primitives: [{ extensions: { KHR_draco_mesh_compression: { bufferView: 0 } } }] }]
	}), true)
})

test('invalid GLB chunk lengths fail before allocation or output publication', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'invalid.glb')
	const header = Buffer.alloc(20)
	header.writeUInt32LE(0x46546c67, 0)
	header.writeUInt32LE(2, 4)
	header.writeUInt32LE(20, 8)
	header.writeUInt32LE(0xfffffffc, 12)
	header.writeUInt32LE(0x4e4f534a, 16)
	await fs.writeFile(input, header)
	await assert.rejects(readGlbJson(input), /Invalid GLB length/)
	const output = path.join(root, 'output.glb')
	await assert.rejects(runRecipe('glb2draco.js', input, output), /Invalid GLB length/)
	await assert.rejects(fs.access(output), { code: 'ENOENT' })
})

test('metadata shares content-based Draco detection and rejects corrupt inputs', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.gltf')
	const output = path.join(root, 'metadata.json')
	await fs.writeFile(input, JSON.stringify(triangleGltf()))
	await execute(process.execPath, [path.join(recipes, 'extractMetadata.js'), input, output])
	assert.equal(JSON.parse(await fs.readFile(output, 'utf8'))._technical_metadata.UBHD_3D_GLB_COMPRESSED.draco_compressed, 0)
	await fs.writeFile(input, '{')
	await assert.rejects(execute(process.execPath, [path.join(recipes, 'extractMetadata.js'), input, output]))
})

test('PLY pipeline builds NXS first, then explicitly compresses with Corto', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.ply')
	const output = path.join(root, 'viewer.nxz')
	await fs.writeFile(input, 'ply\nformat ascii 1.0\nend_header\n')
	await runRecipe('model2nexus.js', input, output, {
		UBHD_NXSBUILD_PATH: await fakeTool(root, 'nxsbuild', 0),
		UBHD_NXSCOMPRESS_PATH: await fakeTool(root, 'nxscompress', 4),
		UBHD_NEXUS_RAM_MB: '512'
	})
	const calls = (await fs.readFile(path.join(root, 'calls.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse)
	assert.deepEqual(calls.map(call => call.name), ['nxsbuild', 'nxscompress'])
	assert.deepEqual(calls[0].args.slice(-2), ['-r', '512'])
	assert.deepEqual(calls[1].args.slice(-2), ['-Z', 'corto'])
	assert.equal(calls[1].args[0], calls[0].args[2])
	assert.equal((await readNexusHeader(output)).compressed, true)
	assert.deepEqual((await fs.readdir(root)).filter(name => name.startsWith('model2nexus-')), [])
})

test('NXS input runs only compression and already compressed NXS is preserved', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.nxs')
	const output = path.join(root, 'viewer.nxz')
	const compressor = await fakeTool(root, 'nxscompress', 4)
	await fs.writeFile(input, nexusFixture())
	await runRecipe('model2nexus.js', input, output, {
		UBHD_NXSBUILD_PATH: '/missing/nxsbuild', UBHD_NXSCOMPRESS_PATH: compressor
	})
	const calls = (await fs.readFile(path.join(root, 'calls.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse)
	assert.equal(calls.length, 1)
	assert.equal(calls[0].name, 'nxscompress')
	await fs.writeFile(input, nexusFixture(4))
	const result = await runRecipe('model2nexus.js', input, output, { UBHD_NXSCOMPRESS_PATH: '/missing/nxscompress' })
	assert.match(result.stderr, /Preserved already Corto/)
	assert.deepEqual(await fs.readFile(output), await fs.readFile(input))
})

test('Nexus failures never publish partial or uncompressed NXZ output', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.nxs')
	const output = path.join(root, 'viewer.nxz')
	await fs.writeFile(input, nexusFixture())
	await fs.writeFile(output, 'previous valid output')
	for (const [name, flags, fail] of [['failed', 4, true], ['uncompressed', 0, false]]) {
		await assert.rejects(runRecipe('model2nexus.js', input, output, {
			UBHD_NXSCOMPRESS_PATH: await fakeTool(root, name, flags, fail)
		}))
		assert.equal(await fs.readFile(output, 'utf8'), 'previous valid output')
	}
	await fs.writeFile(input, nexusFixture(2))
	await assert.rejects(runRecipe('model2nexus.js', input, output), /Unsupported Meco/)
	await fs.writeFile(input, 'invalid nexus')
	await assert.rejects(runRecipe('model2nexus.js', input, output), /Invalid Nexus header/)
})

test('missing Nexus tools report explicit errors promptly and leave no output', { timeout: 3000 }, async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.ply')
	const output = path.join(root, 'viewer.nxz')
	await fs.writeFile(input, 'ply\n')
	await assert.rejects(runRecipe('model2nexus.js', input, output, {
		UBHD_NXSBUILD_PATH: '/missing/nxsbuild'
	}), /ENOENT/)
	await assert.rejects(fs.access(output), { code: 'ENOENT' })
})

test('Nexus tool override takes precedence over bundled executables', async () => {
	assert.equal(await resolveTool('nxsbuild', '/custom/nxsbuild'), '/custom/nxsbuild')
	if (process.platform === 'linux' && process.arch === 'x64') {
		assert.equal(await resolveTool('nxsbuild'), path.join(recipes, 'nexus/linux-x64/nxsbuild'))
		assert.equal(await resolveTool('nxscompress'), path.join(recipes, 'nexus/linux-x64/nxscompress'))
	}
})

test('Nexus tool timeout terminates the process without publishing output', async (t) => {
	const root = await temporary(t)
	const input = path.join(root, 'model.nxs')
	const output = path.join(root, 'viewer.nxz')
	const command = path.join(root, 'slow-compressor')
	await fs.writeFile(input, nexusFixture())
	await fs.writeFile(command, '#!/usr/bin/env node\nsetInterval(() => {}, 1000)\n')
	await fs.chmod(command, 0o755)
	await assert.rejects(runRecipe('model2nexus.js', input, output, {
		UBHD_NXSCOMPRESS_PATH: command, UBHD_NEXUS_TIMEOUT_MS: '150'
	}), /exceeded timeout 150 ms/)
	await assert.rejects(fs.access(output), { code: 'ENOENT' })
})
