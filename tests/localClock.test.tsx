import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ClockDisplay } from "../src/components/common/ClockDisplay";
import { formatLocalTime, scheduleClockUpdates } from "../src/utils/localClockUtils";
import { resetServerClockForTests, setServerClockFromTimestamp } from "../src/utils/serverClock";

test("formata a hora local em HH:mm", () => {
  const localTime = new Date(2026, 8, 17, 7, 5, 30);

  assert.equal(formatLocalTime(localTime), "07:05");
});

test("modo API não exibe hora da workstation antes da sincronização", () => {
  resetServerClockForTests();
  const markup = renderToStaticMarkup(<ClockDisplay />);
  assert.match(markup, /Hora atual: —:—/);
  assert.match(markup, />—:—<\/time>/);
});

test("renderiza uma hora válida e identificada para acessibilidade", () => {
  const now = Date.now();
  setServerClockFromTimestamp(new Date(now).toISOString(), now, now, "America/Sao_Paulo");
  const markup = renderToStaticMarkup(<ClockDisplay />);

  assert.match(markup, /aria-label="Hora atual: \d{2}:\d{2}"/);
  assert.match(markup, />\d{2}:\d{2}<\/time>/);
  assert.match(markup, /shrink-0/);
  assert.match(markup, /pointer-events-none/);
  assert.match(markup, /select-none/);
  assert.match(markup, /bg-transparent/);
  assert.match(markup, /text-2xl/);
  assert.match(markup, /md:text-3xl/);
  assert.doesNotMatch(markup, /:\d{2}:\d{2}<\/time>/);
  resetServerClockForTests();
});

test("agenda atualização automática e limpa o timer", () => {
  let scheduledCallback: (() => void) | undefined;
  let scheduledDelay = 0;
  let clearedIntervalId: number | undefined;
  let ticks = 0;

  const cleanup = scheduleClockUpdates(
    () => {
      ticks += 1;
    },
    {
      setInterval: (callback, delay) => {
        scheduledCallback = callback;
        scheduledDelay = delay;
        return 42;
      },
      clearInterval: (intervalId) => {
        clearedIntervalId = intervalId;
      },
    },
  );

  assert.equal(scheduledDelay, 1000);
  scheduledCallback?.();
  assert.equal(ticks, 1);

  cleanup();
  assert.equal(clearedIntervalId, 42);
});

test("alinha relógio ao título no celular, centraliza no desktop e preserva relógio da máquina", async () => {
  const [dashboard, machineHeader] = await Promise.all([
    readFile(new URL("../src/pages/DashboardPage.tsx", import.meta.url), "utf8"),
    readFile(
      new URL("../src/components/machines/MachineDetailHeader.tsx", import.meta.url),
      "utf8",
    ),
  ]);

  assert.match(dashboard, /Máquinas[\s\S]*<ClockDisplay \/>[\s\S]*audioUnlocked/);
  assert.match(
    dashboard,
    /md:grid-cols-\[minmax\(0,1fr\)_auto_minmax\(0,1fr\)\]/,
  );
  assert.match(
    dashboard,
    /row-start-3 justify-self-center sm:col-span-2 sm:row-start-2 md:col-span-1 md:col-start-2 md:row-start-1 max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end[\s\S]*<ClockDisplay \/>/,
  );
  assert.match(
    dashboard,
    /row-start-2 flex max-w-full flex-wrap items-center justify-start gap-2 sm:col-start-2 sm:row-start-1 sm:justify-end sm:justify-self-end md:col-start-3 max-sm:col-span-2 max-sm:w-full max-sm:flex-nowrap/,
  );

  assert.match(machineHeader, /<ClockDisplay \/>[\s\S]*Som do ANDON/);
  // On the machine page, identity gets available width while controls wrap independently.
  assert.match(machineHeader, /xl:grid-cols-\[minmax\(0,1fr\)_auto\]/);
  assert.match(machineHeader, /line-clamp-2/);
  assert.match(machineHeader, /aria-label=\{machineName\}/);
  assert.doesNotMatch(machineHeader, /lg:grid-cols-\[minmax\(0,8rem\)_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(machineHeader, /grid-cols-\[minmax\(0,1fr\)_auto_minmax\(0,1fr\)\]/);
  assert.doesNotMatch(machineHeader, /xl:flex-nowrap/);
  assert.match(machineHeader, /flex min-w-0 flex-wrap items-center justify-start gap-2/);

  assert.equal(dashboard.match(/<ClockDisplay/g)?.length, 1);
  assert.equal(machineHeader.match(/<ClockDisplay/g)?.length, 1);
});
