import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { request } from "node:http";

const { chromium } = await import(process.env.ANDON_PLAYWRIGHT_MODULE || "playwright");
const output = "docs/validation/hub-admin-navigation-20261027";
await mkdir(output, { recursive: true });

const proxy = createServer(
  {
    key: await readFile(process.env.ANDON_TEST_TLS_KEY),
    cert: await readFile(process.env.ANDON_TEST_TLS_CERT),
  },
  (req, res) => {
    const upstream = request(
      `http://127.0.0.1:4187${req.url}`,
      { method: req.method, headers: req.headers },
      (reply) => {
        res.writeHead(reply.statusCode, reply.headers);
        reply.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  },
);
await new Promise((resolve) => proxy.listen(4188, "127.0.0.1", resolve));

const browser = await chromium.launch({
  executablePath: process.env.ANDON_CHROMIUM_PATH,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-software-rasterizer"],
});
const results = [];
const workstationId = "ws_00000000-0000-4000-8000-000000000001";

try {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: viewport.width < 640, ignoreHTTPSErrors: true });
    await context.addInitScript(({ id }) => {
      localStorage.setItem("andon.workstationId", id);
      if (localStorage.getItem("andon.test.skipAdminAutoLogin") === "1") return;
      sessionStorage.setItem(
        "andonAdminSession",
        JSON.stringify({
          token: "visual-admin-token",
          username: "admin",
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        }),
      );
    }, { id: workstationId });
    const page = await context.newPage();
    // MOB 1: the same authorized items live in a drawer on narrow phones.
    // Exercise the actual tappable menu, not offscreen/hidden DOM controls.
    const openAdminNav = async (navLabel) => {
      if (viewport.width < 640) {
        await page.getByRole("button", { name: navLabel, exact: true }).click();
        return page.getByRole("dialog").getByRole("navigation", { name: navLabel });
      }
      return page.getByRole("navigation", { name: navLabel });
    };
    const closeAdminNav = async () => {
      if (viewport.width < 640) {
        await page.keyboard.press("Escape");
        // Radix Sheet uses an exit animation. An asserted absence must wait
        // for the drawer to unmount, not just for its Escape handler.
        await page.getByRole("dialog").waitFor({ state: "hidden" });
      }
    };
    const countAdminNavItems = async (navLabel) => {
      const nav = await openAdminNav(navLabel);
      const count = await nav.getByRole("link").count();
      await closeAdminNav();
      return count;
    };
    const openAdminItem = async (navLabel, role, label) =>
      (await openAdminNav(navLabel)).getByRole(role, { name: label, exact: true });
    const clickAdminItem = async (navLabel, role, label) => {
      const item = await openAdminItem(navLabel, role, label);
      await item.click();
    };
    const assertActiveAdminItem = async (navLabel, role, label) => {
      const item = await openAdminItem(navLabel, role, label);
      assert.equal(await item.getAttribute("aria-current"), "page");
      await closeAdminNav();
    };
    const errors = [];
    let delayModules = false;
    let centralMode = false;
    let primaryAdmin = true;
    let managerPermissions = [];
    let managerScope = "all";
    let centralInitialized = true;
    let centralHasPrincipal = true;
    let logoutShouldFail = false;
    let centralWorkstationActive = true;
    let pinnedMachineId = null;
    let customerIdentity = { clientName: "Evergreen", clientUnit: "" };
    let paletteWriteEnabled = false;
    let operationalSettingsWriteEnabled = false;
    let keyboardSetting = true;
    let machineOrderSetting = "default";
    let paletteRevision = 0;
    let globalPalette = {
      version: 1, cardBorder: "slate", selectedCardBorder: "evergreen",
      sectorSelection: "evergreen", operationAccent: "evergreen", focusAccent: "evergreen",
    };
    page.on("pageerror", (error) => errors.push(error.message));
    const mockApi = async (route) => {
      const req = route.request();
      const requestedWorkstationId = req.headers()["x-andon-workstation-id"] || workstationId;
      const path = new URL(req.url()).pathname;
      const send = (body, status = 200) =>
        route.fulfill({
          status,
          contentType: "application/json",
          headers: {
            "Access-Control-Allow-Origin": "https://127.0.0.1:4188",
            "Access-Control-Allow-Credentials": "true",
            "Cache-Control": "no-store",
          },
          body: JSON.stringify(body),
        });
      if (req.method() === "OPTIONS")
        return route.fulfill({
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": "https://127.0.0.1:4188",
            "Access-Control-Allow-Credentials": "true",
            "Access-Control-Allow-Headers": "content-type,x-andon-workstation-id,x-andon-csrf",
            "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH",
          },
        });
      if (path === "/api/admin-auth/status")
        return send({ username: "admin", passwordConfigured: true,
          recoveryConfigured: false, recoveryCodeIssuedAt: null });
      if (path === "/api/workstations/register")
        return send({
          id: requestedWorkstationId,
          name: "Notebook de validação",
          active: centralWorkstationActive,
          pendingApproval: false,
          allowOperational: true,
          allowBi: true,
          allowPriorities: true,
          lockedMachineId: null,
        });
      if (path === "/api/system-settings") {
        if (req.method() === "PATCH") {
          const change = req.postDataJSON();
          if (centralMode) {
            if (!operationalSettingsWriteEnabled)
              return send({ error: "central_action_not_supported" }, 403);
            if (req.headers()["x-andon-csrf"] !== "a".repeat(64))
              return send({ error: "csrf_denied" }, 403);
            if (!primaryAdmin) {
              if (!managerPermissions.includes("hub.settings.presentation.write") ||
                  Object.keys(change).some(key => !["virtualKeyboardEnabled", "dashboardMachineOrderMode"].includes(key)))
                return send({ error: "permission_denied" }, 403);
            }
          }
          customerIdentity = { ...customerIdentity, ...change };
          if (typeof change.virtualKeyboardEnabled === "boolean") keyboardSetting = change.virtualKeyboardEnabled;
          if (["default", "priority"].includes(change.dashboardMachineOrderMode)) machineOrderSetting = change.dashboardMachineOrderMode;
        }
        return send({
          ...customerIdentity,
          virtualKeyboardEnabled: keyboardSetting,
          dashboardMachineOrderMode: machineOrderSetting,
          centralOperationalSettingsWriteEnabled: operationalSettingsWriteEnabled,
          andonVisualPalette: globalPalette,
          andonVisualPaletteRevision: paletteRevision,
          andonVisualPaletteWriteEnabled: paletteWriteEnabled,
        });
      }
      if (path === "/api/andon-visual-palette") {
        if (req.method() !== "PATCH" || !paletteWriteEnabled)
          return send({ error: "central_action_not_supported" }, 403);
        if (req.headers()["x-andon-csrf"] !== "a".repeat(64))
          return send({ error: "csrf_denied" }, 403);
        const { palette, expectedRevision } = req.postDataJSON();
        if (expectedRevision !== paletteRevision)
          return send({ error: "palette_revision_conflict" }, 409);
        if (palette?.version !== 1 || !(["slate","evergreen","ocean","indigo","violet"].includes(palette.cardBorder) || /^#[0-9a-fA-F]{6}$/.test(palette.cardBorder)))
          return send({ error: "invalid_input" }, 400);
        if (JSON.stringify(globalPalette) === JSON.stringify(palette))
          return send({ palette: globalPalette, revision: paletteRevision, changed: false });
        globalPalette = palette;
        paletteRevision += 1;
        return send({ palette: globalPalette, revision: paletteRevision, changed: true });
      }
      if (path === "/api/modules/settings") return send({ hubEnabled: true });
      if (path === "/api/workstations" && req.method() === "GET") {
        const now = new Date();
        return send([
          {id:requestedWorkstationId,name:"Notebook de validação",active:true,pendingApproval:false,
            lastSeenAt:now.toISOString(),allowOperational:true,allowBi:true,allowPriorities:true},
          {id:"ws_00000000-0000-4000-8000-000000000002",name:null,active:false,pendingApproval:true,
            lastSeenAt:now.toISOString(),allowOperational:false,allowBi:false,allowPriorities:false},
          {id:"ws_00000000-0000-4000-8000-000000000003",name:"Kiosk bloqueado",active:false,pendingApproval:false,
            lastSeenAt:new Date(now.getTime()-86400000).toISOString(),
            allowOperational:false,allowBi:false,allowPriorities:false},
        ]);
      }
      if (path === "/api/modules/access") {
        if (delayModules) await new Promise((resolve) => setTimeout(resolve, 650));
        return send({
          hubEnabled: true,
          centralAccessEnabled: centralMode,
          workstation: {
            id: requestedWorkstationId,
            name: "Estação de validação",
            active: centralWorkstationActive,
            allowOperational: true,
            allowBi: true,
            allowPriorities: true,
            lockedMachineId: pinnedMachineId,
          },
          // Central grants belong to the authenticated user; the approved
          // workstation no longer controls each module individually.
          principal: centralMode && centralInitialized && centralHasPrincipal ? {
            userId: "admin", login: "admin.central", displayName: "Admin Central",
            roleLabel: primaryAdmin ? "Admin" : "Gestor/Gerente", purpose: "normal",
            machineScope: managerScope, machineIds: [], isPrimaryAdmin: primaryAdmin,
          } : null,
          modules: centralMode && centralInitialized && centralHasPrincipal && centralWorkstationActive ? [
            { id: "operational", name: "ANDON operacional", description: "Operação",
              route: "/andon", icon: "factory", available: true, enabled: true,
              allowed: primaryAdmin || managerPermissions.includes("andon.read"),
              authenticated: true, passwordRequired: false },
            { id: "bi", name: "ANDON BI", description: "Indicadores",
              route: "/bi", icon: "chart", available: true, enabled: true,
              allowed: primaryAdmin || managerPermissions.includes("bi.read"),
              authenticated: true, passwordRequired: false },
            { id: "priorities", name: "Prioridades", description: "Prioridades",
              route: "/machine-priorities", icon: "priority", available: true, enabled: true,
              allowed: primaryAdmin || managerPermissions.includes("priorities.read"),
              authenticated: true, passwordRequired: false },
          ] : [],
        });
      }
      if (path === "/api/admin-auth/login") {
        const { username, password } = req.postDataJSON();
        if (username !== "admin" || password !== "valid-fixture-password")
          return send({ error: "invalid_credentials" }, 401);
        return send({
          token: "validated-admin-token",
          username: "admin",
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        });
      }
      if (path === "/api/access/initialize" && req.method() === "POST") {
        if (centralInitialized || !centralWorkstationActive)
          return send({ error: "workstation_denied" }, 403);
        const body = req.postDataJSON();
        if (req.headers()["x-andon-csrf"] !== "a".repeat(64) ||
            body.login !== "admin.central" ||
            body.currentPassword !== "fixture-legacy-secret" ||
            body.newPassword !== "fixture-central-secret")
          return send({ error: "invalid_credentials" }, 401);
        centralInitialized = true;
        primaryAdmin = true;
        return send({ csrf: "a".repeat(64), purpose: "normal" });
      }
      if (path === "/api/access/session")
        return send({
          initialized: centralInitialized,
          csrf: "a".repeat(64),
          principal: centralInitialized && centralHasPrincipal ? {
            userId: "admin",
            login: "admin.central",
            displayName: "Admin Central",
            isPrimaryAdmin: primaryAdmin,
            permissions: managerPermissions,
            machineScope: managerScope,
            purpose: "normal",
          } : null,
        });
      if (path === "/api/access/logout" && req.method() === "POST") {
        if (logoutShouldFail) return send({ error: "access_unavailable" }, 503);
        centralHasPrincipal = false;
        return send({ ok: true });
      }
      if (path === "/api/access/catalog")
        return send({ permissions: [], roles: [], machines: [] });
      if (path === "/api/access/users") return send({ users: [], total: 0 });
      if (path === "/api/access/workstations")
        return send([
          { id: requestedWorkstationId, name: "Notebook de validação",
            active: true, pendingApproval: false, allowOperational: true,
            allowBi: true, allowPriorities: true, lastIpAddress: "127.0.0.1",
            lastSeenAt: new Date().toISOString(),
            authenticatedAccount: { id: "manager", login: "vini", displayName: "Vini", roleLabel: "Gestor/Gerente" } },
          { id: "ws_00000000-0000-4000-8000-000000000003", name: "Kiosk bloqueado",
            active: false, pendingApproval: false, allowOperational: false,
            allowBi: false, allowPriorities: false, lastIpAddress: null,
            lastSeenAt: new Date(Date.now()-86400000).toISOString(),
            authenticatedAccount: null },
        ]);
      if (path === "/api/modules/credentials") return send([]);
      if (path === "/api/dashboard-priority/access-status")
        return send({ passwordRequired: false, configured: false });
      return send({ error: `Unexpected fixture route: ${path}` }, 500);
    };
    await page.route("**/api/**", mockApi);

    const noOverflow = async () =>
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.getByRole("heading", { name: "Resumo administrativo", exact: true }).waitFor();

    // UX-11: a real browser restores the light theme after reload without
    // changing the factory-dark default or any global system settings.
    const themeButton = page.getByRole("button", { name: "Ativar tema claro" });
    assert.equal(await themeButton.getAttribute("aria-pressed"), "false");
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), true);
    await themeButton.click();
    await page.waitForFunction(() => document.documentElement.classList.contains("light"));
    assert.equal(await page.evaluate(() => localStorage.getItem("andon.theme.v1")), "light");
    await noOverflow();
    await page.screenshot({ path: `${output}/${viewport.width}-theme-light.png`, fullPage: true });
    await page.reload();
    await page.getByRole("heading", { name: "Resumo administrativo", exact: true }).waitFor();
    await page.waitForFunction(() => document.documentElement.classList.contains("light"));
    assert.equal(await page.getByRole("button", { name: "Ativar tema escuro" }).getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: "Ativar tema escuro" }).click();
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    assert.equal(await page.evaluate(() => localStorage.getItem("andon.theme.v1")), "dark");

    const customer = page.getByRole("region", { name: "Identificação da empresa e unidade" });
    await customer.getByLabel("Nome da empresa").waitFor();
    assert.equal(await customer.getByLabel("Nome da empresa").inputValue(), "Evergreen");
    await customer.getByLabel("Unidade / planta").fill("Piloto M37");
    await customer.getByRole("button", { name: "Salvar identificação" }).click();
    await customer.getByText("Identificação do cliente salva.").waitFor();
    assert.equal(customerIdentity.clientUnit, "Piloto M37");

    const buildVersion = page.getByRole("region", { name: "Identificação da versão instalada" });
    await buildVersion.waitFor();
    await buildVersion.getByText("Versão do produto", { exact: true }).waitFor();
    await buildVersion.getByText("Commit do frontend compilado", { exact: true }).waitFor();
    const displayedCommit = (await buildVersion.locator("code").innerText()).trim();
    if (/^[a-f0-9]{40}$/.test(displayedCommit)) {
      assert.equal(await buildVersion.getByRole("link", { name: "Ver commit no GitHub" }).getAttribute("href"),
        `https://github.com/projetoever/andon-evergreen/commit/${displayedCommit}`);
      assert.equal(await buildVersion.getByRole("link", { name: "Comparar com a main" }).getAttribute("href"),
        `https://github.com/projetoever/andon-evergreen/compare/${displayedCommit}...main`);
    } else {
      assert.equal(displayedCommit, "Não identificado");
    }
    await page.getByRole("group", {name:"Registradas"}).getByText("3", {exact:true}).waitFor();
    await page.getByRole("group", {name:"Aguardando aprovação"}).getByText("1", {exact:true}).waitFor();
    await page.getByRole("group", {name:"Bloqueadas"}).getByText("1", {exact:true}).waitFor();
    await page.getByRole("group", {name:"Vistas nos últimos 30 min"}).getByText("2", {exact:true}).waitFor();
    await page.getByText("1 estação(ões) sem nome cadastrado.",{exact:true}).waitFor();
    assert.equal(await page.getByText("“Vistas nos últimos 30 min” considera apenas o último registro no servidor. Não confirma que a tela ANDON ou o kiosk estejam abertos.",{exact:true}).count(),1);
    await page.getByRole("button",{name:"Atualizar resumo"}).click();
    await page.getByRole("group",{name:"Registradas"}).getByText("3",{exact:true}).waitFor();
    const hubNavLabel = "Seções administrativas do Hub";
    assert.equal(await countAdminNavItems(hubNavLabel), 5);
    const hubWorkspace = page.getByRole("region", { name: "Administração do Hub" });
    await hubWorkspace.waitFor();
    assert.equal(await page.getByRole("dialog", { name: "Administração do Hub" }).count(), 0);
    const hubBounds = await hubWorkspace.boundingBox();
    assert(hubBounds && Math.abs(hubBounds.width - viewport.width) <= 2,
      "Hub settings must use the same full-width frame as ANDON");
    assert.equal(await hubWorkspace.locator("aside").first().isVisible(), viewport.width >= 1024);
    if (viewport.width >= 640)
      assert.equal(await page.getByRole("link", { name: "Usuários e Acessos", exact: true }).count(), 1);
    else
      assert.equal(await page.getByRole("button", { name: hubNavLabel, exact: true }).getAttribute("aria-expanded"), "false");
    await noOverflow();
    if (viewport.width < 640) {
      // Edge-case: shortest supported phone still opens every authorized section.
      await page.setViewportSize({ width: 320, height: 568 });
      await noOverflow();
      assert.equal(await countAdminNavItems(hubNavLabel), 5);
      await page.screenshot({ path: `${output}/320-overview.png`, fullPage: true });
      await page.setViewportSize(viewport);
      await noOverflow();
    }
    await page.screenshot({ path: `${output}/${viewport.width}-overview.png`, fullPage: true });
    assert.equal(await page.getByRole("link",{name:"Gerenciar workstations",exact:true}).getAttribute("href"),
      "/hub/admin?section=workstations");

    for (const [label, section] of [
      ["Usuários e Acessos", "users"],
      ["Workstations", "workstations"],
      ["Segurança", "security"],
      ["Módulos e senhas", "modules"],
      ["Visão geral", "overview"],
    ]) {
      await clickAdminItem(hubNavLabel, "link", label);
      await page.waitForURL((url) => url.searchParams.get("section") === section);
      await assertActiveAdminItem(hubNavLabel, "link", label);
    }

    await clickAdminItem(hubNavLabel, "link", "Segurança");
    await page.getByText("Admin legado e Admin central são contas distintas",{exact:true}).waitFor();
    await clickAdminItem(hubNavLabel, "link", "Visão geral");
    await clickAdminItem(hubNavLabel, "link", "Usuários e Acessos");
    await page.waitForURL((url) => url.searchParams.get("section") === "users");
    await page.reload();
    await page.getByText("Sessão central: Admin Central · admin.central", { exact: true }).waitFor();
    await assertActiveAdminItem(hubNavLabel, "link", "Usuários e Acessos");
    await noOverflow();
    await page.screenshot({ path: `${output}/${viewport.width}-users.png`, fullPage: true });

    const language = page.getByRole("combobox").first();
    await language.click();
    await page.getByRole("option", { name: "English", exact: true }).click();
    await page.getByRole("heading", { name: "Users and Access", exact: true }).first().waitFor();
    await language.click();
    await page.getByRole("option", { name: "繁體中文", exact: true }).click();
    await page.getByRole("heading", { name: "使用者與存取權", exact: true }).first().waitFor();

    await page.goto("http://127.0.0.1:4187/hub/admin?section=users");
    await page
      .getByText(
        "Não foi possível verificar as permissões administrativas.",
        { exact: true },
      )
      .waitFor();
    assert.equal(await page.getByRole("button", { name: "Tentar novamente", exact: true }).count(), 0);
    await noOverflow();
    await page.screenshot({ path: `${output}/${viewport.width}-https-required.png`, fullPage: true });

    // Fresh Hub session: settings opens sign-in here, before navigating to Admin.
    delayModules = true;
    await page.goto("https://127.0.0.1:4188/hub");
    const loadingModules = page.locator('section[role="status"][aria-label]');
    await loadingModules.waitFor();
    assert.equal(await page.getByText("Nenhum módulo liberado para esta workstation. Solicite a liberação ao administrador do Hub.",{exact:true}).count(),0,
      "a slow API response must not briefly display a false no-modules state");
    await loadingModules.waitFor({state:"hidden"});
    delayModules = false;
    // Previous tests deliberately end in Chinese; reset locale before matching
    // the Portuguese Hub login labels in this independent scenario.
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "Português", exact: true }).click();
    await page.evaluate(() => {
      localStorage.setItem("andon.test.skipAdminAutoLogin", "1");
      sessionStorage.removeItem("andonAdminSession");
    });
    await page.reload();
    // MOB 2: verify the compiled manifest and mobile installation UI. The
    // synthetic event exercises the prompt lifecycle, not the OS installer.
    await page.getByRole("button", { name: "Administração do Hub", exact: true }).waitFor();
    const manifestLink = page.locator('link[rel="manifest"]');
    assert.equal(await manifestLink.getAttribute("href"), "/manifest.webmanifest");
    const manifestResponse = await page.request.get("https://127.0.0.1:4188/manifest.webmanifest");
    assert.equal(manifestResponse.status(), 200);
    assert.match(manifestResponse.headers()["content-type"], /application\/(manifest\+json|json)/);
    assert.equal((await manifestResponse.json()).start_url, "/hub");
    const iconResponse = await page.request.get("https://127.0.0.1:4188/andon-app-192.png");
    assert.equal(iconResponse.status(), 200);
    assert.match(iconResponse.headers()["content-type"], /image\/png/);
    const installCard = page.locator("[data-mobile-app-install]");
    if (viewport.width < 640) {
      await installCard.waitFor();
      assert.equal(await installCard.locator("img").evaluate(async img => { await img.decode(); return img.naturalWidth === 192; }), true);
      await page.evaluate(() => {
        const event = new Event("beforeinstallprompt", { cancelable: true });
        Object.defineProperties(event, {
          prompt: { value: async () => {} },
          userChoice: { value: Promise.resolve({ outcome: "dismissed" }) },
        });
        window.dispatchEvent(event);
      });
      await installCard.getByRole("button", { name: "Instalar ANDON", exact: true }).click();
      const instructions = page.getByRole("dialog", { name: "ANDON no smartphone" });
      await instructions.waitFor();
      await instructions.getByText("Abra o menu do navegador e procure Instalar app ou Adicionar à tela inicial.").waitFor();
      await instructions.getByRole("button", { name: "Fechar", exact: true }).last().click();
      await instructions.waitFor({ state: "hidden" });
      await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
      await installCard.waitFor({ state: "hidden" });
    } else {
      assert.equal(await installCard.count(), 0, "installation card must not change the desktop Hub");
    }
    await noOverflow();

    // REFINE22: an unresolved router state must never leave a global loading
    // backdrop obscuring the Hub login or preventing an administrator click.
    assert.equal(await page.getByRole("status", { name: "Carregando página…" }).count(), 0);
    await page.getByRole("button", { name: "Administração do Hub", exact: true }).click();
    const login = page.getByRole("dialog", { name: "Acesso administrativo" });
    await login.waitFor();
    assert.equal(new URL(page.url()).pathname, "/hub");
    assert.equal(await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).count(), 0);
    await login.getByRole("button", { name: "Cancelar", exact: true }).click();
    assert.equal(new URL(page.url()).pathname, "/hub");

    await page.getByRole("button", { name: "Administração do Hub", exact: true }).click();
    await login.getByLabel("Senha", { exact: true }).fill("wrong-password");
    await login.getByRole("button", { name: "Entrar", exact: true }).click();
    await login.getByText("Usuário ou senha inválidos.", { exact: true }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/hub");
    await login.getByLabel("Senha", { exact: true }).fill("valid-fixture-password");
    await login.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/hub/admin");
    await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).waitFor();
    await noOverflow();
    await page.screenshot({ path: `${output}/${viewport.width}-admin-after-login.png`, fullPage: true });

    // Expired/missing session on direct route must not show the Admin UI.
    await page.evaluate(() => sessionStorage.removeItem("andonAdminSession"));
    await page.goto("https://127.0.0.1:4188/hub/admin?section=security");
    await page.getByRole("dialog", { name: "Acesso administrativo" }).waitFor();
    assert.equal(await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).count(), 0);
    assert.equal(await page.getByRole("heading", { name: "Administração do Hub", exact: true }).count(), 0);
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/hub");
    await noOverflow();

    // Central mode uses server-owned cookie identity, not the legacy Admin
    // session. Direct URL, limited tabs and role revocation are exercised.
    centralMode = true;
    centralInitialized = false;
    centralWorkstationActive = false;
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.getByRole("heading", { name: "Workstation ainda não aprovada" }).waitFor();
    assert.equal(await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Criar administrador e abrir painel" }).count(), 0);
    // Even an uninitialized installation cannot bootstrap from an unapproved station.
    centralWorkstationActive = true;
    // The mandatory Hub login overlay must preserve a safe path to Admin
    // initialization, without bypassing the approved-station guard.
    await page.goto("https://127.0.0.1:4188/hub");
    const setupDialog = page.getByRole("dialog", { name: "Identifique-se para acessar o Hub" });
    await setupDialog.waitFor();
    const inlineInstall = setupDialog.locator('[data-mobile-app-install="inline"]');
    if (viewport.width < 640) {
      await inlineInstall.getByRole("button", { name: /Instalar ANDON|Criar atalho/ }).click();
      await inlineInstall.getByText("O ANDON precisa de conexão com o servidor da empresa. O aplicativo não autoriza acesso nem operações offline.").waitFor();
      assert.equal(await page.getByRole("dialog", { name: "ANDON no smartphone" }).count(), 0);
    } else {
      assert.equal(await inlineInstall.count(), 0);
    }
    await setupDialog.getByRole("link", { name: "Primeiro acesso — Admin principal" }).click();
    await page.waitForURL((url) => url.pathname === "/hub/admin");
    await page.getByRole("heading", { name: "Primeiro acesso — Admin principal" }).waitFor();
    assert.equal(await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).count(), 0);
    assert.equal(await page.getByRole("heading", { name: "Resumo administrativo" }).count(), 0);
    await page.getByLabel("Usuário administrador").fill("admin.central");
    await page.getByLabel("Senha Admin existente").fill("fixture-legacy-secret");
    await page.getByLabel("Nova senha pessoal").fill("fixture-central-secret");
    await page.getByLabel("Confirmar nova senha").fill("fixture-central-secret");
    await page.getByRole("button", { name: "Criar administrador e abrir painel" }).click();
    await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).waitFor();
    assert.equal(centralInitialized, true);
    // The first-run form is gone; account validation now controls Admin access.
    primaryAdmin = false;
    await page.reload();
    await page.waitForURL((url) => url.pathname === "/hub");
    await page.getByText(
      "Identifique-se no Hub com uma conta Admin principal autorizada. A senha legada não libera a administração central.",
      { exact: true },
    ).waitFor();
    assert.equal(await page.getByRole("button", { name: "Criar administrador e abrir painel" }).count(), 0);
    primaryAdmin = true;
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    const centralNav = page.getByRole("navigation", { name: "Seções administrativas do Hub" });
    await centralNav.waitFor();
    assert.equal(await countAdminNavItems(hubNavLabel), 4);
    const centralItems = await openAdminNav(hubNavLabel);
    assert.equal(await centralItems.getByRole("link", { name: "Configurações gerais do Hub" }).count(), 0);
    assert.equal(await centralItems.getByRole("link", { name: "Integrações API" }).count(), 1);
    // A modal drawer correctly makes the background inaccessible to screen
    // readers; verify underlying content only after the drawer is closed.
    await closeAdminNav();
    await page.getByRole("region", { name: "Identificação da empresa e unidade" }).waitFor();
    await page.getByRole("region", { name: "Estado da autenticação do Hub" }).waitFor();
    await page.getByRole("region", { name: "Identificação da versão instalada" }).waitFor();
    assert.equal(await page.getByRole("dialog", { name: "Acesso administrativo" }).count(), 0);
    await noOverflow();
    await page.screenshot({ path: `${output}/${viewport.width}-central-overview.png`, fullPage: true });
    // R9.2: a non-Admin user can sign out without leaving a functional
    // workstation, and a failing backend revocation NEVER claims logout.
    primaryAdmin = false;
    managerPermissions = ["andon.read"];
    await page.goto("https://127.0.0.1:4188/hub");
    const humanLogout = page.getByRole("button", { name: "Sair desta sessão" });
    await humanLogout.waitFor();
    logoutShouldFail = true;
    await humanLogout.click();
    await page.getByRole("alert").waitFor();
    assert.equal(centralHasPrincipal, true);
    assert.equal(await humanLogout.count(), 1);
    logoutShouldFail = false;
    await humanLogout.click();
    await page.getByRole("dialog", { name: "Identifique-se para acessar o Hub" }).waitFor();
    assert.equal(centralHasPrincipal, false);
    // Restore the isolated fixture before subsequent Admin/appearance checks.
    // Login/logout test has already asserted the real transition.
    centralHasPrincipal = true;
    primaryAdmin = true;
    managerPermissions = [];
    // REFINE 9.1: central login is a required modal over the three locked
    // modules, not an inline card that pushes the Hub layout down.
    centralHasPrincipal = false;
    await page.goto("https://127.0.0.1:4188/hub");
    const centralLogin = page.getByRole("dialog", { name: "Identifique-se para acessar o Hub" });
    await centralLogin.waitFor();
    // R10-03: recovery entry is accessible in the non-dismissible Hub
    // overlay and reuses the existing central Admin recovery UI.
    const forgottenPassword = centralLogin.getByRole("button", { name: "Esqueci a senha" });
    // Session discovery resolves asynchronously after the modal mounts.
    await forgottenPassword.waitFor({ state: "visible" });
    assert.equal(await forgottenPassword.count(), 1);
    await forgottenPassword.click();
    const recoveryDialog = page.getByRole("dialog", { name: "Recuperar conta Admin central" });
    await recoveryDialog.waitFor();
    await recoveryDialog.getByText("Use o código de recuperação guardado", { exact: false }).waitFor();
    assert.equal(await recoveryDialog.getByRole("textbox", { name: "Código de recuperação" }).count(), 1);
    assert.equal(await recoveryDialog.getByLabel("Nova senha Admin central").count(), 1);
    await recoveryDialog.getByRole("button", { name: "Cancelar" }).click();
    await recoveryDialog.waitFor({ state: "hidden" });
    assert.equal(await centralLogin.count(), 1);
    assert.equal(await centralLogin.getByText("Para outras contas, solicite a redefinição da senha ao Admin principal.").count(), 1);
    assert.equal(await centralLogin.getByLabel("Usuário").count(), 1);
    assert.equal(await centralLogin.getByRole("combobox", { name: "Idioma da interface" }).count(), 1);
    assert.equal(await page.locator('[aria-disabled="true"]').count() >= 3, true);
    await page.keyboard.press("Escape");
    assert.equal(await centralLogin.count(), 1);
    await page.mouse.click(20, 20);
    assert.equal(await centralLogin.count(), 1);
    await noOverflow();
    centralHasPrincipal = true;
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.getByRole("heading", { name: "Resumo administrativo" }).waitFor();

    // Pilot: the Hub owns security/user/terminal settings. The full historical
    // ANDON panel is accessible from the dashboard under a verified central session.
    await page.goto("https://127.0.0.1:4188/hub/admin?section=hub");
    await page.getByRole("heading", { name: "Resumo administrativo" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Configurações gerais do Hub" }).count(), 0);
    assert.equal(await page.getByRole("region", { name: "Aparência e cores" }).count(), 0);
    const openAndonAppearance = async () => {
      await page.goto("https://127.0.0.1:4188/andon");
      const button = page.getByRole("button", { name: "Configurar sons do ANDON" });
      await button.waitFor();
      const mobileInstall = page.getByRole("button", { name: /Instalar ANDON|Criar atalho/ });
      if (viewport.width < 640) await mobileInstall.waitFor();
      else assert.equal(await mobileInstall.count(), 0);
      await noOverflow();
      await button.click();
      await page.waitForURL((url) => url.pathname === "/andon/admin");
      const workspace = page.getByRole("region", { name: "Painel administrativo do ANDON" });
      await workspace.waitFor();
      assert.equal(await page.getByRole("dialog", { name: "Painel administrativo do ANDON" }).count(), 0);
      const bounds = await workspace.boundingBox();
      assert(bounds && Math.abs(bounds.width - viewport.width) <= 2,
        "ANDON admin must occupy full viewport width, not a centered overlay");
      const desktopNav = workspace.locator("aside").first();
      assert.equal(await desktopNav.isVisible(), viewport.width >= 1024);
      await noOverflow();
      await page.screenshot({
        path: `${output}/${viewport.width}-andon-admin-fullscreen.png`, fullPage: true,
      });
      const andonNavLabel = "Seções administrativas do ANDON";
      const tabs = [
        "Configurações da operação", "Aparência e cores", "Sons do ANDON",
        "Modo de atendimento", "Mantenedores", "Turnos",
        "Setores / categorias", "Grupos de chamados", "Classificações",
        "Catálogos de ativos", "Máquinas",
      ];
      for (const label of tabs) {
        await clickAdminItem(andonNavLabel, "button", label);
        await assertActiveAdminItem(andonNavLabel, "button", label);
        assert(await workspace.getByRole("heading", { name: label, exact: true }).count() >= 1,
          "Tab content heading must exist: " + label);
      }
      // Groups have their own full-screen sidebar page; no nested motivos tab.
      await clickAdminItem(andonNavLabel, "button", "Grupos de chamados");
      await workspace.getByRole("heading", { name: "Grupos de chamados", exact: true }).first().waitFor();
      assert.equal(await workspace.getByRole("navigation", { name: "Organização dos cadastros de chamados" }).count(), 0);
      await clickAdminItem(andonNavLabel, "button", "Setores / categorias");
      await workspace.getByRole("heading", { name: "Setores / categorias", exact: true }).first().waitFor();
      // P1 failed field test: verify Return works and re-entering config
      // mounts the same fullscreen page without an overlay or lost session.
      await workspace.getByRole("button", { name: "Voltar ao ANDON", exact: true }).click();
      await page.waitForURL(url => url.pathname === "/andon");
      await page.getByRole("button", { name: "Configurar sons do ANDON" }).click();
      await page.waitForURL(url => url.pathname === "/andon/admin");
      const reopened = page.getByRole("region", { name: "Painel administrativo do ANDON" });
      await reopened.waitFor();
      assert.equal(await page.getByRole("dialog", { name: "Painel administrativo do ANDON" }).count(), 0);
      await clickAdminItem(andonNavLabel, "button", "Aparência e cores");
      return reopened.getByRole("region", { name: "Aparência e cores" });
    };
    // UX-12 still fails closed until the server authorizes palette writes.
    let appearance = await openAndonAppearance();
    await appearance.getByText("Gravação global desabilitada no servidor ou nesta sessão. Prévia disponível.").waitFor();
    assert.equal(await appearance.getByRole("button", { name: "Salvar globalmente" }).isDisabled(), true);
    // Authorized Admin settings remain accessible as an independent page even
    // when the workstation screen is pinned. No dashboard redirect or modal.
    pinnedMachineId = "37";
    await page.goto("https://127.0.0.1:4188/andon/admin");
    await page.getByRole("region", { name: "Painel administrativo do ANDON" }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/andon/admin");
    assert.equal(await page.getByRole("dialog", { name: "Painel administrativo do ANDON" }).count(), 0);
    pinnedMachineId = null;
    paletteWriteEnabled = true;
    // The preceding test used a server-mocked fixed-screen workstation.
    // Reload once after releasing that fixture so the access snapshot cannot
    // race a stale lockedMachineId redirect during this unrelated palette test.
    await page.goto("https://127.0.0.1:4188/hub");
    await page.reload();
    appearance = await openAndonAppearance();
    await appearance.getByText("Paleta global autorizada para esta sessão. Revisão 0.").waitFor();
    const openColorDialog = async () => {
      await appearance.getByRole("button", { name: "Personalizar cor de Contorno padrão dos cards" }).click();
      const picker = page.getByRole("dialog", { name: "Contorno padrão dos cards" });
      await picker.waitFor();
      return picker;
    };
    let colorDialog = await openColorDialog();
    const cardBorder = page.getByRole("textbox", { name: "Código HEX de Contorno padrão dos cards" });
    await cardBorder.fill("#BC18CF");
    await colorDialog.getByRole("button", { name: "Cancelar" }).click();
    assert.equal(await appearance.getByRole("button", { name: "Salvar globalmente" }).isDisabled(), true);
    assert.match(await appearance.getByRole("button", { name: "Personalizar cor de Contorno padrão dos cards" }).innerText(), /#526578/);
    colorDialog = await openColorDialog();
    const spectrum = colorDialog.getByRole("slider", {
      name: "Painel multicolorido de Contorno padrão dos cards",
    });
    await spectrum.click({ position: { x: 65, y: 60 } });
    await spectrum.press("ArrowRight");
    const brightness = colorDialog.getByRole("slider", {
      name: "Brilho de Contorno padrão dos cards",
    });
    await brightness.press("ArrowLeft");
    await cardBorder.fill("#34A1C9");
    const rgbRed = colorDialog.getByRole("spinbutton", { name: "Contorno padrão dos cards · R" });
    await rgbRed.fill("51");
    await rgbRed.press("Tab");
    await page.waitForFunction(() => {
      const field = document.querySelector('input[aria-label="Código HEX de Contorno padrão dos cards"]');
      return field && field.value === "#33A1C9";
    });
    assert.equal(await cardBorder.inputValue(), "#33A1C9");
    await colorDialog.getByRole("button", { name: "Aplicar à prévia" }).click();
    assert.equal(await appearance.getByRole("button", { name: "Salvar globalmente" }).isEnabled(), true);
    await appearance.getByRole("button", { name: "Salvar globalmente" }).click();
    await appearance.getByText("Paleta global autorizada para esta sessão. Revisão 1.").waitFor();
    assert.equal(paletteRevision, 1);
    assert.equal(globalPalette.cardBorder, "#33A1C9");
    await appearance.getByRole("button", { name: "Restaurar padrão global" }).click();
    await appearance.getByRole("button", { name: "Confirmar restauração global" }).click();
    await appearance.getByText("Paleta global autorizada para esta sessão. Revisão 2.").waitFor();
    assert.equal(paletteRevision, 2);
    assert.equal(globalPalette.cardBorder, "slate");
    // A competing Admin update must return 409 and prevent silent overwrite.
    paletteRevision += 1;
    globalPalette = { ...globalPalette, cardBorder: "violet" };
    colorDialog = await openColorDialog();
    await cardBorder.fill("#3366CC");
    await colorDialog.getByRole("button", { name: "Aplicar à prévia" }).click();
    await appearance.getByRole("button", { name: "Salvar globalmente" }).click();
    await appearance.getByText("A paleta foi modificada por outro administrador. Recarregue antes de salvar.").waitFor();
    assert.equal(await appearance.getByRole("button", { name: "Salvar globalmente" }).isDisabled(), true);
    await appearance.getByRole("button", { name: "Recarregar paleta" }).click();
    colorDialog = await openColorDialog();
    assert.equal(await cardBorder.inputValue(), "#C69BF5");
    await colorDialog.getByRole("button", { name: "Cancelar" }).click();
    paletteWriteEnabled = false;
    // UX-12 acceptance: two independent browser contexts with different
    // local visual preferences still receive the SAME revisioned global palette.
    // Both contexts use the same server mock, not a shared browser storage.
    const otherContext = await browser.newContext({
      viewport: { width: 1024, height: 768 }, ignoreHTTPSErrors: true,
    });
    await otherContext.addInitScript(({ id }) => {
      localStorage.setItem("andon.workstationId", id);
      localStorage.setItem("andon.theme.v1", "light");
      localStorage.setItem("andon.dashboardAttention.v1", "highlighted");
    }, { id: "ws_00000000-0000-4000-8000-000000000022" });
    const otherPage = await otherContext.newPage();
    await otherPage.route("**/api/**", mockApi);
    await otherPage.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await otherPage.waitForFunction(() => (
      document.documentElement.classList.contains("light") &&
      document.documentElement.style.getPropertyValue("--andon-palette-card-border") === "#7837A6"
    ), { timeout: 10000 });
    // Trigger read refresh on the original device, without transferring
    // its independently chosen theme or alert-intensity preference.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const expectedDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    assert.equal(expectedDark, true, "first terminal's theme remains dark");
    await page.waitForFunction(() =>
      document.documentElement.style.getPropertyValue("--andon-palette-card-border") === "#C69BF5");
    assert.equal(await otherPage.evaluate(() => localStorage.getItem("andon.theme.v1")), "light");
    assert.equal(await otherPage.evaluate(() => localStorage.getItem("andon.dashboardAttention.v1")), "highlighted");
    assert.notEqual(await page.evaluate(() => localStorage.getItem("andon.dashboardAttention.v1")), "highlighted");
    // Updating the same global palette will be picked up when the second
    // workstation becomes active, without changing either local preference.
    paletteRevision += 1;
    globalPalette = { ...globalPalette, cardBorder: "ocean" };
    await otherPage.evaluate(() => window.dispatchEvent(new Event("focus")));
    await otherPage.waitForFunction(() =>
      document.documentElement.style.getPropertyValue("--andon-palette-card-border") === "#12668F");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(() =>
      document.documentElement.style.getPropertyValue("--andon-palette-card-border") === "#55B6EF");
    await otherContext.close();
    await noOverflow();

    await page.goto("https://127.0.0.1:4188/hub/admin?section=security");
    await page.getByText(
      "Configuração indisponível na administração central enquanto as operações sensíveis não estiverem migradas.",
      { exact: true },
    ).waitFor();
    assert.equal(await page.getByRole("link", { name: "Módulos e senhas" }).count(), 0);
    primaryAdmin = false;
    await page.reload();
    await page.waitForURL((url) => url.pathname === "/hub");
    assert.equal(await page.getByRole("navigation", { name: "Seções administrativas do Hub" }).count(), 0);
    await noOverflow();

    // S2B: a full-scope account with explicit read grants sees a restricted
    // Manager view. Neither a display role nor an old Admin token grants it.
    managerPermissions = ["workstations.read", "andon.read"];
    managerScope = "all";
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.getByRole("heading", { name: "Painel do gerente" }).waitFor();
    const managerNav = await openAdminNav(hubNavLabel);
    assert.equal(await managerNav.getByRole("link").count(), 2);
    assert.equal(await managerNav.getByRole("link", { name: "Usuários e Acessos" }).count(), 0);
    await closeAdminNav();
    assert.equal(await page.getByRole("button", { name: "Cadastrar usuário" }).count(), 0);
    assert.equal(await page.getByRole("heading", { name: "Resumo gerencial" }).count(), 1);
    await page.goto("https://127.0.0.1:4188/hub/admin?section=workstations");
    await page.getByRole("heading", { name: "Workstations — consulta" }).waitFor();
    await page.getByText("Notebook de validação", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Aprovar" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Salvar alterações" }).count(), 0);
    // Managers cannot configure ANDON from the Hub, even with a presentation
    // grant. Their central module/settings access is authorized separately.
    await page.goto("https://127.0.0.1:4188/hub/admin?section=hub");
    await page.waitForURL((url) => url.pathname === "/hub/admin" && url.searchParams.get("section") === "overview");
    await page.getByRole("heading", { name: "Painel do gerente" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Configurações operacionais — consulta" }).count(), 0);
    operationalSettingsWriteEnabled = true;
    managerPermissions = ["workstations.read", "andon.read", "andon.settings.open", "hub.settings.presentation.write"];
    await page.goto("https://127.0.0.1:4188/andon");
    await page.getByRole("button", { name: "Configurar sons do ANDON" }).click();
    await page.waitForURL((url) => url.pathname === "/andon/admin");
    const managerAndon = page.getByRole("region", { name: "Painel administrativo do ANDON" });
    await managerAndon.waitFor();
    assert.equal(await page.getByRole("dialog", { name: "Painel administrativo do ANDON" }).count(), 0);
    await clickAdminItem("Seções administrativas do ANDON", "button", "Configurações da operação");
    const safeWrite = await page.evaluate(async () => {
      const res = await fetch("/api/system-settings", {
        method: "PATCH", headers: { "Content-Type": "application/json", "X-Andon-CSRF": "a".repeat(64) },
        body: JSON.stringify({ virtualKeyboardEnabled: false }),
      });
      return res.status;
    });
    assert.equal(safeWrite, 200);
    const illicit = await page.evaluate(async () => {
      const res = await fetch("/api/system-settings", {
        method: "PATCH", headers: { "Content-Type": "application/json", "X-Andon-CSRF": "a".repeat(64) },
        body: JSON.stringify({ virtualKeyboardEnabled: true, requireWorkOrderAtOpen: false }),
      });
      return res.status;
    });
    assert.equal(illicit, 403, "a Manager cannot edit sensitive operational fields");
    operationalSettingsWriteEnabled = false;
    await page.goto("https://127.0.0.1:4188/hub/admin?section=hub");
    await page.waitForURL((url) => url.pathname === "/hub/admin" && url.searchParams.get("section") === "overview");
    await page.goto("https://127.0.0.1:4188/hub/admin?section=users");
    await page.waitForURL((url) => url.pathname === "/hub/admin" && url.searchParams.get("section") === "overview");
    await page.getByText("Esta seção exige a conta Admin principal.", { exact: true }).waitFor();
    assert.equal(await countAdminNavItems(hubNavLabel), 2);
    managerScope = "selected";
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.waitForURL((url) => url.pathname === "/hub");
    managerScope = "all";
    managerPermissions = [];
    await page.goto("https://127.0.0.1:4188/hub/admin?section=overview");
    await page.waitForURL((url) => url.pathname === "/hub");
    assert.equal(await page.getByRole("heading", { name: "Painel do gerente" }).count(), 0);
    await noOverflow();

    assert.deepEqual(errors, []);
    results.push({ viewport, navigationSections: 5, centralSections: 4, screenshots: 6, noOverflow: true, adminFullscreen: true });
    await context.close();
  }
  await writeFile(
    `${output}/browser-results.json`,
    JSON.stringify({ environment: "Production build with isolated API fixtures", results }, null, 2),
  );
  console.log(`Hub Admin navigation browser PASS: ${results.length} viewports, 6 screenshots.`);
} finally {
  await browser.close();
  await new Promise((resolve) => proxy.close(resolve));
}
