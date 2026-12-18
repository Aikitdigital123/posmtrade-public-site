// The site for an ordinary Apache hosting (Forpsi) under its own domain, beside the GitHub Pages version:
//   npm run hosting -- https://www.example.com
// → dist-hosting/ (upload its CONTENT, with the hidden .htaccess, into the web folder) and dist-hosting.zip.
// Links, QR codes, share previews and the sitemap carry the given address.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";

const url = new URL(process.argv[2] ?? "missing:");
if (url.protocol !== "https:" || url.pathname !== "/") throw new Error("usage: npm run hosting -- https://www.example.com");
const root = new URL("..", import.meta.url).pathname;
const out = `${root}dist-hosting`;
const env = { ...process.env, SITE_URL: url.href, SITE_BASE: "/", SITE_OUT: "dist-hosting" };
execFileSync("npm", ["run", "check"], { cwd: root, env, stdio: "inherit" });
rmSync(`${out}/.nojekyll`, { force: true }); // GitHub only

const host = url.hostname;
const other = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
const rx = (h) => h.replaceAll(".", "\\.");
writeFileSync(`${out}/.htaccess`, `# made by build/hosting.mjs – change it there
ErrorDocument 404 /404.html
AddDefaultCharset utf-8

# phones open the camera only when the 3D files come with the right type
AddType model/vnd.usdz+zip .usdz
AddType model/gltf-binary .glb
AddType image/webp .webp
AddType font/woff2 .woff2
AddType text/javascript .js

<IfModule mod_rewrite.c>
  RewriteEngine On
  # a folder without the slash at the end (/cs): one step straight to https
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteCond %{REQUEST_URI} !/$
  RewriteRule ^ https://${host}%{REQUEST_URI}/ [R=301,L]
  # one address: https and ${host}
  RewriteCond %{HTTP_HOST} ^${rx(other)}$ [NC]
  RewriteRule ^ https://${host}%{REQUEST_URI} [R=301,L]
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !=https
  RewriteCond %{HTTP_HOST} ^${rx(host)}$ [NC]
  RewriteRule ^ https://${host}%{REQUEST_URI} [R=301,L]
</IfModule>

<IfModule mod_headers.c>
  Header set X-Content-Type-Options "nosniff"
  Header set X-Frame-Options "SAMEORIGIN"
  Header set Content-Security-Policy "frame-ancestors 'self'"
  Header set Referrer-Policy "strict-origin-when-cross-origin"
  Header set Permissions-Policy "camera=(), microphone=(), geolocation=()"
  # pages are asked for again every time; files in assets/ have a new name after every change
  Header set Cache-Control "no-cache"
  <FilesMatch "\\.(glb|usdz|jpg|png|webp|svg)$">
    Header set Cache-Control "public, max-age=86400"
  </FilesMatch>
  <FilesMatch "-[A-Za-z0-9_-]{8}\\.(js|css|woff2)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css text/javascript application/javascript application/xml image/svg+xml model/gltf-binary
</IfModule>
`);
writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${url.href}sitemap.xml\n`);

// a wrong address: short, in three languages, in the look of the site
const css = readFileSync(`${out}/index.html`, "utf8").match(/<link[^>]+rel="stylesheet"[^>]*>/g).join("");
const lines = [["uk", "/", "Такої сторінки немає", "На головну"], ["cs", "/cs/", "Taková stránka neexistuje", "Na úvod"], ["en", "/en/", "This page does not exist", "Go to the home page"]];
writeFileSync(`${out}/404.html`, `<!doctype html>
<html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>404 — POSMTRADE</title><link rel="icon" type="image/png" href="/logo.png">${css}</head>
<body><main id="content" style="margin:auto;padding:48px 24px;text-align:center"><a href="/"><img src="/brand/logo-blue.svg" alt="POSM TRADE" width="168" height="37" style="display:block;margin:0 auto 24px"></a><h1 style="font-size:2rem">404</h1>
${lines.map(([l, href, text, link]) => `<p lang="${l}">${text}. <a href="${href}">${link}</a></p>`).join("\n")}
</main></body></html>
`);
rmSync(`${out}.zip`, { force: true });
execFileSync("zip", ["-qrX", `${out}.zip`, "."], { cwd: out });
console.log(`hosting: dist-hosting/ and dist-hosting.zip for ${url.href}`);
