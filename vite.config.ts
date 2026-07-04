import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Deploys as Vercel serverless functions. All video processing (optical
			// flow + YOLO/ONNX) runs client-side in the browser — this adapter only
			// serves pages and the lightweight Neon-backed API routes (auth, session
			// persistence, sharing). No video ever touches the server.
			adapter: adapter({
				runtime: 'nodejs22.x'
			})
		})
	],
	optimizeDeps: {
		exclude: ['onnxruntime-web']
	},
	worker: {
		format: 'es'
	}
});
