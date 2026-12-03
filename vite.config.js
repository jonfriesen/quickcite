import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import manifest from './src/manifest.json' with { type: 'json' }

export default defineConfig({
	plugins: [tailwindcss(), crx({ manifest })],
	build: {
		// Emit every asset as a file: content scripts resolve icons via chrome.runtime.getURL,
		// which breaks on inlined data: URIs.
		assetsInlineLimit: 0,
	},
})
