import {
  cpSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative, sep } from "node:path";
import { zipSync } from "fflate";
import { build } from "vite";

const outDir = "dist-extension";
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
await build({
  mode: "extension",
  build: {
    outDir,
    rolldownOptions: { input: ["newtab.html", "index.html"] },
  },
  plugins: [
    {
      name: "omit-pwa-manifest",
      transformIndexHtml(html) {
        return html.replace(/<link rel="manifest"[^>]*>/, "");
      },
    },
  ],
});
rmSync(join(outDir, "manifest.webmanifest"), { force: true });
cpSync("extension/icons", join(outDir, "icons"), { recursive: true });
const manifest = {
  manifest_version: 3,
  name: "Open Window",
  description:
    "A quiet new tab with a focus timer, four interactive scenes and ambient sound.",
  version,
  icons: {
    16: "icons/16.png",
    32: "icons/32.png",
    48: "icons/48.png",
    128: "icons/128.png",
  },
  chrome_url_overrides: { newtab: "newtab.html" },
  content_security_policy: {
    extension_pages: [
      "script-src 'self'",
      "object-src 'none'",
      "frame-src 'self' https://open.spotify.com",
      "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com",
    ].join("; "),
  },
};
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));

const files = {};
for (const entry of readdirSync(outDir, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  const key = relative(outDir, file).split(sep).join("/");
  files[key] = readFileSync(file);
}
writeFileSync("open-window-extension.zip", zipSync(files));
console.log(
  "Chrome extension ready in dist-extension/ and open-window-extension.zip",
);
