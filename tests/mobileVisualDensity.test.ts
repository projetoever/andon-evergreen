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

test("MOB 1.2: every machine remains visible in a vertical two-column mobile grid", async () => {
  const grid = await source("components/machines/MachineGrid.tsx");
  assert.match(grid, /grid-cols-2 items-stretch/);
  assert.match(grid, /lg:grid-cols-5/);
  assert.match(grid, /hidden lg:absolute lg:flex/);
  assert.match(grid, /grid-cols-2 items-stretch gap-2 p-1\\.5 sm:grid-cols-2 md:grid-cols-3 lg:flex/);
  assert.match(grid, /contents lg:block lg:h-full lg:min-w-full/);
  assert.match(grid, /contents lg:grid lg:h-full/);
  assert.match(grid, /lg:translate-x-\[var\(--dashboard-page-offset\)\]/);
  assert.match(grid, /pages\.map\(\(page, index\)/);
  assert.doesNotMatch(grid, /max-lg:h-0 max-lg:overflow-hidden/);
  assert.doesNotMatch(grid, /style=\{\{ transform: `translateX/);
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
