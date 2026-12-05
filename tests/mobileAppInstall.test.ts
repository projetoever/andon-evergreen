import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import test from "node:test";

const read = (path: string) => readFile(new URL(`../${path}`, import.meta.url));

test("MOB 2: manifest opens the real Hub and installs the official local icon", async () => {
  const manifest = JSON.parse((await read("public/manifest.webmanifest")).toString());
  assert.equal(manifest.id, "/hub");
  assert.equal(manifest.start_url, "/hub");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.short_name, "ANDON");
  for (const size of [192, 512]) {
    assert.ok(manifest.icons.some((icon: {src: string; sizes: string; type: string}) =>
      icon.src === `/andon-app-${size}.png` && icon.sizes === `${size}x${size}` && icon.type === "image/png"));
  }
  const root = (await read("src/routes/__root.tsx")).toString();
  assert.match(root, /rel: "manifest", href: "\/manifest\.webmanifest"/);
  assert.match(root, /rel: "apple-touch-icon", href: "\/andon-app-180\.png"/);
  assert.match(root, /<AppInstallProvider><RootContent \/><\/AppInstallProvider>/);
});

test("MOB 2: all PNG icons decode at their declared physical dimensions", async () => {
  for (const size of [180, 192, 512]) {
    const image = await read(`public/andon-app-${size}.png`);
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(image.readUInt32BE(16), size);
    assert.equal(image.readUInt32BE(20), size);
    const idat: Buffer[] = [];
    for (let p = 8; p + 12 <= image.length;) {
      const length = image.readUInt32BE(p);
      const type = image.toString("ascii", p + 4, p + 8);
      assert.ok(p + length + 12 <= image.length);
      if (type === "IDAT") idat.push(image.subarray(p + 8, p + 8 + length));
      p += length + 12;
    }
    const raw = inflateSync(Buffer.concat(idat));
    assert.equal(raw.length, size * (1 + size / 2));
  }
});

test("MOB 2: prompt respects device, secure context, user gesture and native install lifecycle", async () => {
  const app = (await read("src/components/layout/AppInstall.tsx")).toString();
  const hub = (await read("src/pages/HubPage.tsx")).toString();
  assert.match(app, /if \(!mobile \|\| installed\) return null/);
  assert.match(app, /if \(!isMobile\(\) \|\| !window.isSecureContext\) return/);
  assert.match(app, /addEventListener\("beforeinstallprompt", capture\)/);
  assert.match(app, /addEventListener\("appinstalled", installed\)/);
  assert.match(app, /await prompt\.prompt\(\)/);
  assert.match(app, /consumePrompt\(\)/);
  assert.match(app, /nav\.standalone === true/);
  assert.match(app, /if \(!secure \|\| !prompt \|\| variant === "inline"\)/);
  assert.match(app, /Adicionar à Tela de Início/);
  assert.match(app, /Conexão sem contexto seguro/);
  assert.match(app, /max-width: 767px/);
  assert.match(app, /h-11 w-11 shrink-0 p-0 lg:hidden/);
  assert.doesNotMatch(app, /serviceWorker\.register|localStorage|sessionStorage|accessRequest\(|fetch\(/);
  assert.match(hub, /!centralIdentityRequired && <AppInstallButton \/>/);
  assert.match(hub, /<HubIdentityPanel access=\{access\} onChanged=\{refresh\} \/>\s*<AppInstallButton variant="inline" \/>/);
  const dashboard = (await read("src/pages/DashboardPage.tsx")).toString();
  assert.match(dashboard, /<LanguageSelector mobileCompact \/>\s*<AppInstallButton variant="toolbar" \/>/);
});
