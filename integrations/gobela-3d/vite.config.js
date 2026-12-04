import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({base:'./',build:{target:'es2022',outDir:'dist',rollupOptions:{input:{index:fileURLToPath(new URL('./index.html',import.meta.url)),bela:fileURLToPath(new URL('./bela.html',import.meta.url))}}}});
