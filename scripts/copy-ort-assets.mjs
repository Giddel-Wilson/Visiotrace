#!/usr/bin/env node
// Copies the plain-WASM (non-JSEP/WebGPU) ONNX Runtime Web build into
// static/ort/ so it's served as a same-origin static asset rather than
// bundled by Vite (which would otherwise pull in unused multi-megabyte
// WebGPU/threaded variants). Runs automatically via npm's postinstall hook.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const src = join(root, 'node_modules', 'onnxruntime-web', 'dist');
const dest = join(root, 'static', 'ort');

const files = [
	'ort.min.mjs',
	'ort-wasm-simd-threaded.mjs',
	'ort-wasm-simd-threaded.wasm',
	'ort-wasm-simd-threaded.jsep.mjs',
	'ort-wasm-simd-threaded.jsep.wasm'
];

if (!existsSync(src)) {
	console.warn('[ort-assets] onnxruntime-web not found in node_modules — skipping copy.');
	process.exit(0);
}

mkdirSync(dest, { recursive: true });

for (const file of files) {
	const from = join(src, file);
	const to = join(dest, file);
	if (!existsSync(from)) {
		console.warn(`[ort-assets] expected file missing: ${file} — onnxruntime-web version may have changed its dist layout.`);
		continue;
	}
	copyFileSync(from, to);
}

console.log('[ort-assets] Copied ONNX Runtime Web WASM assets to static/ort/');
