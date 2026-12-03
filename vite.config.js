import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'
import manifest from './src/manifest.json' with { type: 'json' }

export default defineConfig({
	plugins: [crx({ manifest })],
	css: {
		postcss: {
			plugins: [tailwindcss, autoprefixer],
		},
	},
	build: {
		// Emit every asset as a file: content scripts resolve icons via chrome.runtime.getURL,
		// which breaks on inlined data: URIs.
		assetsInlineLimit: 0,
	},
})
