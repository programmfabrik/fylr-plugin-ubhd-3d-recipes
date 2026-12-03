#!/usr/bin/env node

const fs = require('fs/promises')
const path = require('path')
const { spawn } = require('child_process')
const { readExecutionInfo } = require('./readExecutionInfo')

async function readNexusHeader(file) {
    const handle = await fs.open(file, 'r')
    try {
        const header = Buffer.alloc(88)
        const { bytesRead } = await handle.read(header, 0, header.length, 0)
        const stat = await handle.stat()
        if (bytesRead !== header.length || header.readUInt32LE(0) !== 0x4e787320) {
            throw new Error(`Invalid Nexus header: ${file}`)
        }
        const flags = header.readUInt32LE(56)
        const nodes = header.readUInt32LE(60)
        const indexSize = 88 + nodes * 44 + header.readUInt32LE(64) * 12 + header.readUInt32LE(68) * 68
        if (nodes < 2 || indexSize > stat.size || flags & 8) {
            throw new Error(`Invalid or unsupported Nexus index: ${file}`)
        }
        if (flags & 2) {
            throw new Error(`Unsupported Meco compression; the viewer requires Corto: ${file}`)
        }
        return { compressed: !!(flags & 4) }
    } finally {
        await handle.close()
    }
}

function positiveInteger(name, fallback) {
    const value = Number(process.env[name] ?? fallback)
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw new Error(`${name} must be a positive integer`)
    }
    return value
}

async function resolveTool(name, override) {
    if (override) return override
    if (process.platform === 'linux' && process.arch === 'x64') {
        const bundled = path.join(__dirname, 'nexus', 'linux-x64', name)
        try {
            await fs.access(bundled)
            return bundled
        } catch (error) {
            if (error.code !== 'ENOENT') throw error
        }
    }
    return name
}

function runTool(command, args, cwd, timeout) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd, stdio: ['ignore', 'pipe', 'pipe']
        })
        let timedOut = false
        const timer = setTimeout(() => {
            timedOut = true
            child.kill('SIGKILL')
        }, timeout)
        child.stdout.on('data', (chunk) => process.stdout.write(chunk))
        child.stderr.on('data', (chunk) => process.stderr.write(chunk))
        child.on('error', (error) => {
            clearTimeout(timer)
            reject(new Error(`${command}: ${error.message}`, { cause: error }))
        })
        child.on('close', (code, signal) => {
            clearTimeout(timer)
            if (code === 0) resolve()
            else reject(new Error(timedOut
                ? `${command} exceeded timeout ${timeout} ms`
                : `${command} failed (${signal || `exit ${code}`})`))
        })
    })
}

async function buildNxs(input, output, cwd, timeout) {
    const ram = positiveInteger('UBHD_NEXUS_RAM_MB', 1024)
    await runTool(await resolveTool('nxsbuild', process.env.UBHD_NXSBUILD_PATH),
        [input, '-o', output, '-r', String(ram)], cwd, timeout)
    if ((await readNexusHeader(output)).compressed) {
        throw new Error('nxsbuild unexpectedly produced compressed data')
    }
}

async function compressNxs(input, output, cwd, timeout) {
    await runTool(await resolveTool('nxscompress', process.env.UBHD_NXSCOMPRESS_PATH),
        [input, '-o', output, '-Z', 'corto'], cwd, timeout)
    if (!(await readNexusHeader(output)).compressed) {
        throw new Error('nxscompress did not produce Corto-compressed Nexus data')
    }
}

async function main() {
    const [, , infoArg, sourceUrl, inputFile, outputFile] = process.argv
    if (!infoArg || !inputFile || !outputFile) {
        throw new Error('Usage: node model2nexus.js <info-json-or-path> <source-url> <input.ply-or-nxs> <output.nxz>')
    }
    readExecutionInfo(infoArg)
    const input = path.resolve(inputFile)
    const output = path.resolve(outputFile)
    const extension = path.extname(input).toLowerCase()
    if (!['.ply', '.nxs'].includes(extension)) {
        throw new Error(`Unsupported input extension for model2nexus: ${extension}`)
    }
    await fs.access(input)
    const timeout = positiveInteger('UBHD_NEXUS_TIMEOUT_MS', 3600000)
    await fs.mkdir(path.dirname(output), { recursive: true })
    const temporary = await fs.mkdtemp(path.join(path.dirname(output), 'model2nexus-'))
    try {
        let nxs = input
        if (extension === '.ply') {
            nxs = path.join(temporary, 'model.nxs')
            await buildNxs(input, nxs, temporary, timeout)
        }
        const nxz = path.join(temporary, 'model.nxz')
        if ((await readNexusHeader(nxs)).compressed) {
            await fs.copyFile(nxs, nxz)
            console.error('[model2nexus] Preserved already Corto-compressed Nexus data')
        } else {
            await compressNxs(nxs, nxz, temporary, timeout)
        }
        await fs.rename(nxz, output)
        console.error(`[model2nexus] Prepared NXZ ${sourceUrl || input} -> ${output}`)
    } finally {
        await fs.rm(temporary, { recursive: true, force: true })
    }
}

module.exports = { readNexusHeader, resolveTool }

if (require.main === module) {
    main().catch((error) => {
        console.error(`[model2nexus] ${error.stack || error.message}`)
        process.exitCode = 1
    })
}
