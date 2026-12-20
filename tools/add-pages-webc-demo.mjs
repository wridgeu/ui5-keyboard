// Only the self-hosted site serves the standalone web component demo.
// Add its URL tile and files together, leaving the development sandbox unchanged.
import { cpSync, readFileSync, writeFileSync } from "node:fs";

const demo = new URL("../packages/demo-app/", import.meta.url);
const config = JSON.parse(readFileSync(new URL("webapp/fioriSandboxAppConfig.json", demo), "utf8"));
const rawDemo = new URL("../packages/kiosk-keyboard-webc/demo-dist/", import.meta.url);
cpSync(rawDemo, new URL("dist/webc-demo/", demo), { recursive: true });

config.tiles.push({
  title: "Raw Web Components Demo",
  subtitle: "Framework-less kiosk-keyboard custom element",
  url: "./webc-demo/index.html",
});
writeFileSync(new URL("dist/fioriSandboxAppConfig.json", demo), JSON.stringify(config, null, 2) + "\n");
