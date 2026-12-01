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
  assert.match(dashboard, /max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end/);
  assert.match(dashboard, /max-sm:overflow-x-auto max-sm:overscroll-x-contain/);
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

test("MOB 1.3: original desktop header remains intact and phone changes are max-sm only", async () => {
  const dashboard = await source("pages/DashboardPage.tsx");
  assert.equal(dashboard.match(/<ClockDisplay \/>/g)?.length, 1);
  assert.equal(dashboard.match(/<ModuleNavigation showModuleLinks \/>/g)?.length, 1);
  assert.match(dashboard, /grid shrink-0 grid-cols-1 sm:grid-cols-\[minmax\(0,1fr\)_auto\] items-center gap-x-3 gap-y-1 md:grid-cols-\[minmax\(0,1fr\)_auto_minmax\(0,1fr\)\]/);
  assert.match(dashboard, /row-start-3 justify-self-center sm:col-span-2 sm:row-start-2 md:col-span-1 md:col-start-2 md:row-start-1/);
  assert.match(dashboard, /row-start-2 flex max-w-full flex-wrap items-center justify-start gap-2 sm:col-start-2 sm:row-start-1 sm:justify-end sm:justify-self-end md:col-start-3/);
  assert.match(dashboard, /max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end/);
  assert.match(dashboard, /max-sm:flex-nowrap max-sm:gap-1\.5 max-sm:overflow-x-auto/);
  assert.match(dashboard, /<LanguageSelector mobileCompact \/>/);
  assert.doesNotMatch(dashboard, /lg:hidden|hidden lg:contents/);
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


test("MOB 1.4: machine detail header has one clock, concise touch controls and original desktop contract", async () => {
  const header = await source("components/machines/MachineDetailHeader.tsx");
  assert.equal((header.match(/<ClockDisplay \/>/g) ?? []).length, 1);
  assert.match(header, /xl:grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(header, /line-clamp-2/);
  assert.match(header, /aria-label=\{machineName\}/);
  assert.match(header, /max-sm:pr-\[5\.5rem\]/);
  assert.match(header, /max-sm:absolute max-sm:right-2\.5 max-sm:top-3/);
  assert.match(header, /max-sm:flex-nowrap max-sm:gap-1\.5 max-sm:overflow-x-auto/);
  assert.match(header, /max-sm:\[&>div\]:flex-nowrap/);
  assert.match(header, /to="\/machines\/\$machineId\/call-history"/);
  assert.match(header, /onClick=\{onToggleScreenLock\}/);
  assert.match(header, /onClick=\{onToggleMachineSound\}/);
  assert.match(header, /<MachineStatusBadge/);
  assert.match(header, /<AndonStatusBadge/);
  assert.match(header, /<ProductionModeBadge/);
});

test("MOB 1.4: machine operational timeline stays complete in compact two-column phone layout", async () => {
  const status = await source("components/machines/MachineCurrentStatusPanel.tsx");
  assert.match(status, /grid-cols-1 gap-2 sm:grid-cols-2 max-sm:grid-cols-2 max-sm:gap-1\.5/);
  assert.match(status, /max-sm:col-span-2 max-sm:p-2/);
  for (const key of ["Condição operacional", "Última alteração de status", "Falha iniciada em",
    "Tempo total em falha", "Última ocorrência"])
    assert.ok(status.includes(key), key);
  assert.match(status, /formatMachineStoppedDurationMinutes\(stoppedMin\)/);
  assert.match(status, /calculateMachineStoppedMinutes\(machine\)/);
  assert.match(status, /max-sm:text-\[clamp\(1\.5rem,6vw,2rem\)\]/);
  assert.match(status, /<InfoHint/);
});

test("MOB 1.4: machine call, schedule and sector actions retain meaning and permissions on phone", async () => {
  const [call, schedule, actions, page] = await Promise.all([
    source("components/machines/MachineCurrentCallPanel.tsx"),
    source("components/machines/ProductionSchedulePanel.tsx"),
    source("components/machines/MachineActionPanel.tsx"),
    source("pages/MachineDetailPage.tsx"),
  ]);
  for (const key of ["Motivo do chamado", "Especialidade", "Criticidade", "Aberto em",
    "Atendido em", "Condição atual da máquina", "Condição ao abrir", "Descrição"])
    assert.ok(call.includes(key), key);
  assert.match(call, /max-sm:flex-col max-sm:gap-0\.5/);
  assert.match(call, /<span className="max-sm:hidden">\{t\("Criticidade"\)\}: <\/span>/);
  for (const key of ["Aguardando", "Em atendimento", "Acompanhamento", "Total"])
    assert.ok(call.includes(key), key);
  assert.match(schedule, /onChange\("scheduled"\)/);
  assert.match(schedule, /onChange\("not_scheduled"\)/);
  assert.match(schedule, /max-sm:min-h-11/);
  assert.match(actions, /max-sm:!min-h-14 max-sm:text-sm/);
  assert.match(actions, /onOpenSubtype=\{onOpenSubtype\}/);
  assert.match(actions, /onOpenReason\?\.\(reason\.id\)/);
  assert.match(page, /requestProductionModeChange\(productionMode\)/);
  assert.match(page, /<MachineCurrentStatusPanel/);
  assert.match(page, /<MachineCurrentCallPanel/);
});

test("MOB 1.4: larger dashboard typography is isolated inside phone-only cards", async () => {
  const card = await source("components/machines/MachineCard.tsx");
  const start = card.indexOf('data-mobile-machine-card="true"');
  const end = card.indexOf('"relative isolate hidden h-full', start);
  assert.ok(start > 0 && end > start);
  const mobile = card.slice(start, end);
  const desktop = card.slice(end);
  assert.match(mobile, /text-2xl font-black leading-tight tracking-tight/);
  assert.match(mobile, /text-\[13px\] font-bold leading-4 line-clamp-2/);
  assert.match(mobile, /text-\[11px\] font-bold text-muted-foreground/);
  assert.match(mobile, /text-xs leading-tight text-muted-foreground/);
  assert.match(desktop, /2xl:gap-2 2xl:p-2\.5/);
  assert.match(desktop, /<MachineStatusBadge/);
  assert.match(desktop, /<AndonStatusBadge/);
  assert.match(desktop, /<ProductionModeBadge/);
});
