// Run with node scripts/render-carriage.mjs and Playwright Chromium installed.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { writeFile, mkdir } from "node:fs/promises";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5187 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
  executablePath: process.env.CHROME_PATH,
});
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.route("**/props.html", (route) =>
    route.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await page.goto(server.resolvedUrls.local[0] + "props.html");
  const images = await page.evaluate(async () =>
    (await import("/scripts/carriage-models.js")).render(),
  );
  await mkdir("public/train", { recursive: true });
  for (const [name, data] of Object.entries(images)) {
    await writeFile(
      "public/train/" + name + ".webp",
      Buffer.from(data.split(",")[1], "base64"),
    );
    console.log(name, data.length);
  }
} finally {
  await browser.close();
  await server.close();
}
