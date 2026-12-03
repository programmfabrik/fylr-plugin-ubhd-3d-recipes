const fs = require('fs/promises')
const path = require('path')
const { readGlbJson, hasDracoCompression } = require('./glb2draco')

async function main() {
  const [, , inputFile, outputFile] = process.argv
  if (!inputFile || !outputFile) {
    throw new Error('Usage: node extractMetadata.js <input.glb-or-gltf> <output.json>')
  }
  const extension = path.extname(inputFile).toLowerCase()
  if (extension !== '.glb' && extension !== '.gltf') {
    throw new Error(`Unsupported input extension for Draco metadata: ${extension}`)
  }
  const json = extension === '.glb'
    ? await readGlbJson(inputFile)
    : JSON.parse(await fs.readFile(inputFile, 'utf8'))
  await fs.writeFile(outputFile, JSON.stringify({
    _technical_metadata: {
      UBHD_3D_GLB_COMPRESSED: { draco_compressed: hasDracoCompression(json) ? 1 : 0 }
    }
  }))
}

main().catch((error) => {
  console.error(`[extractMetadata] ${error.stack || error.message}`)
  process.exitCode = 1
})