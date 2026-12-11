// Pages are generated into pages/ by build/render.mjs (texts live in src/content/).
import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";

const inputs = JSON.parse(readFileSync(new URL("./pages/inputs.json", import.meta.url)));

export default defineConfig({
  root: "pages",
  // SITE_BASE: preview copies are served from /<repo name>/ (see .github/workflows)
  base: process.env.SITE_BASE ?? "/posmtrade-public-site/",
  publicDir: "../public",
  // the sitemap written by build/render.mjs goes out with the site (not for preview copies)
  plugins: [
    {
      name: "sitemap",
      generateBundle() {
        const file = new URL("./pages/sitemap.xml", import.meta.url);
        if (existsSync(file)) this.emitFile({ type: "asset", fileName: "sitemap.xml", source: readFileSync(file) });
      },
    },
  ],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: { input: inputs },
  },
  server: { fs: { allow: [".."] } },
});
