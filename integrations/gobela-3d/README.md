# GoBela 3D integration

Built from GoBela-Complete-Codex-Handoff.zip, preview version673313a. Standalone Vite/Three.js source retained here. No runtime API/backend added.

Rebuild: `cd integrations/gobela-3d && npm install && npm run build`, then copy the complete dist contents into `../../public/gobela/`. Relative Vite base and models/images/fonts must be preserved.

Homepage integration: app/page.tsx places scene-only /gobela/bela.html beside the existing HeroSection copy; scoped app/gobela-embed.css stacks it on mobile. Full experience remains /gobela/index.html. The two Vite entries share the same scene/model implementation. Existing homepage working changes were preserved in baseline commit0abdbf9 in an isolated checkout; do not replace shared app/page.tsx wholesale or deploy this older baseline over current production. Apply the small iframe/import change to the current desired branch.

Local review: `npm run dev -- --hostname 127.0.0.1 --port 56340` from repository root; http://127.0.0.1:56340/ and /gobela/index.html.

Validation: export npm install/build passed;39 built files including GLB and fonts fetched HTTP200 and hash-matched; TypeScript passed. Real Chrome: model rendered, Front/Side/Back, pause, keyboard/drag rotation, activity filter/result count, mobile menu/Escape worked. DevTools console had no JavaScript error during observed journey. Read-only local responsive fixture measured no outer/embedded horizontal overflow at375/768/1024/1440; heights760/850 as specified. Models ready in375/768/1024 frames; fourth lazy frame was outside the visible loading range, while desktop model was separately observed rendered. Reduced-motion emulation and exhaustive browser network capture not reverified. All39 static paths passed separate HTTP checks; this does not assert zero unrelated external failures. No public deployment performed.

Latest hero-only validation: Vite multi-entry build and TypeScript passed. Compact scene rendered, Front/Side/pause/play observed; all four host widths375/768/1024/1440 had ready models and no horizontal host/scene overflow. Measured compact frame heights458/558/658/658 respectively (CSS includes2px border). No production deployment. Earlier below-hero measurements are historical.
