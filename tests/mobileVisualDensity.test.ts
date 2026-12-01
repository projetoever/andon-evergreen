import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path: string) =>
  readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("MOB 1.2: ANDON presents a compact heading and horizontal tool strip on phones", async () => {
  const [dashboard, selector] = await Promise.all([
    source("pages/DashboardPage.tsx"),
    source("components/layout/LanguageSelector.tsx"),
  ]);
  assert.match(dashboard, /grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(dashboard, /col-start-2 row-start-1 justify-self-end/);
  assert.match(dashboard, /overflow-x-auto overscroll-x-contain/);
  assert.match(dashboard, /ModuleNavigation showModuleLinks/);
  assert.match(dashboard, /LanguageSelector mobileCompact/);
  assert.match(selector, /mobileCompact \? "sr-only sm:not-sr-only"/);
});

test("MOB 1.3: mobile machines scroll continuously, original desktop grid and carousel survive", async () => {
  const grid = await source("components/machines/MachineGrid.tsx");
  // Mobile renders *all* machines directly, so there is no artificial 15th-card break.
  assert.match(grid, /data-mobile-machine-grid="continuous"/);
  assert.match(grid, /grid min-w-0 grid-cols-2 items-stretch gap-2 p-1\.5/);
  assert.match(grid, /sm:grid-cols-2 md:grid-cols-3 lg:hidden/);
  assert.match(grid, /orderedMachines\.map\(\(machine\) => \(/);
  // Desktop renders the original paged layout, with original widths and offsets.
  assert.match(grid, /"grid h-full min-h-0 grid-cols-1 items-stretch gap-3 overflow-visible p-2 sm:grid-cols-2 md:grid-cols-3 lg:gap-1\.5 lg:grid-cols-5/);
  assert.match(grid, /data-production-priority-group="true"/);
  assert.match(grid, /<div className=\{cn\("relative hidden h-full min-h-0 overflow-hidden lg:block", className\)\}>/);
  assert.match(grid, /style=\{\{ transform: \`translateX\(-\$\{pageIndex \* 100\}%\)\` \}\}/);
  assert.match(grid, /pages\.map\(\(page, index\)/);
  assert.match(grid, /relative ml-auto z-20 mb-2 flex lg:absolute/);
  assert.doesNotMatch(grid, /--dashboard-page-offset|lg:translate-x-\[var\(/);
});

test("MOB 1.3: desktop ANDON header is isolated from compact phone header", async () => {
  const dashboard = await source("pages/DashboardPage.tsx");
  const phone = dashboard.slice(dashboard.indexOf("MOB 1.3: phone/tablet header isolated"),
    dashboard.indexOf("Exact pre-MOB 1.2 desktop header"));
  const desktop = dashboard.slice(dashboard.indexOf("Exact pre-MOB 1.2 desktop header"),
    dashboard.indexOf("{access && (", dashboard.indexOf("Exact pre-MOB 1.2 desktop header")));
  assert.match(phone, /lg:hidden/);
  assert.match(phone, /<LanguageSelector mobileCompact \/>/);
  assert.match(phone, /overflow-x-auto overscroll-x-contain/);
  assert.match(desktop, /hidden lg:contents/);
  assert.match(desktop, /grid shrink-0 grid-cols-1 sm:grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(desktop, /row-start-3 justify-self-center sm:col-span-2 sm:row-start-2 md:col-span-1 md:col-start-2 md:row-start-1/);
  assert.match(desktop, /<ClockDisplay \/>/);
  assert.match(desktop, /<LanguageSelector \/>/);
  assert.match(desktop, /row-start-2 flex max-w-full flex-wrap items-center justify-start gap-2/);
  assert.match(desktop, /<ModuleNavigation showModuleLinks \/>/);
});


test("MOB 1.2: phone machine cards are touch-friendly and keep critical operational context", async () => {
  const card = await source("components/machines/MachineCard.tsx");
  assert.match(card, /data-mobile-machine-card="true"/);
  assert.match(card, /sm:hidden/);
  assert.match(card, /hidden h-full min-h-0 flex-col/);
  assert.match(card, /min-h-\[126px\]/);
  assert.match(card, /currentCallIdentity\?\.label/);
  assert.match(card, /formatDurationMinutes\(stoppedMin\)/);
  assert.match(card, /formatDurationMinutes\(callElapsedMinutes\)/);
  assert.match(card, /getMachineStatusLabel/);
  assert.match(card, /getAndonStatusLabel/);
  assert.match(card, /getProductionModeLabel/);
  assert.match(card, /visibleOperatorNote && \(/);
  assert.match(card, /setOperatorNoteOpen\(true\)/);
  assert.match(card, /aria-label=\{.*getMachineStatusLabel/);
  assert.match(card, /to="\/machines\/\$machineId"/);
  assert.match(card, /P\{productionPriorityRank\}/);
});

test("MOB 1.2: operational overview and other modules conserve height without hiding content", async () => {
  const [summary, bi, priorities, hub, modules] = await Promise.all([
    source("components/layout/StatusSummaryBar.tsx"),
    source("pages/AndonBiPage.tsx"),
    source("components/priority/PriorityOverviewPanel.tsx"),
    source("pages/HubPage.tsx"),
    source("components/layout/ModuleCards.tsx"),
  ]);
  assert.match(summary, /grid-cols-2 gap-1\.5/);
  assert.match(summary, /last-child\]:col-span-2/);
  for (const metric of ["summary.totalMachines", "summary.runningMachines",
    "summary.stoppedMachines", "summary.openCalls", "summary.inProgressCalls",
    "summary.finishedCallsToday", "summary.notScheduledMachines"])
    assert.ok(summary.includes(metric), metric);
  assert.match(bi, /grid-cols-2 gap-2 rounded-xl/);
  assert.match(bi, /sm:h-9 sm:px-3/);
  assert.match(priorities, /grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4/);
  assert.match(hub, /LanguageSelector mobileCompact/);
  assert.match(modules, /p-3 text-left sm:p-6/);
  assert.match(modules, /const permitted = module\.available && module\.enabled && module\.allowed/);
});
