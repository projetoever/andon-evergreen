import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { translateLabel } from "../src/i18n/translate";
import { buildHistoryMilestones } from "../src/utils/globalHistoryTimeline";
import type { GlobalHistoryCallDetail } from "../src/services/globalHistoryService";

const src = (p: string) => readFile(new URL(`../src/${p}`, import.meta.url), "utf8");

test("PENTE 3-D/H: impact intervals remain real, independent and chronologically ordered", async () => {
  const [detail, timeline, schema] = await Promise.all([
    src("components/history/GlobalHistoryDetailSections.tsx"),
    src("utils/globalHistoryTimeline.ts"),
    src("services/globalHistoryService.ts"),
  ]);
  assert.match(timeline, /call\.impactIntervals \?\? \[\]/);
  assert.match(timeline, /id: "impact-start-" \+ interval\.id/);
  assert.match(timeline, /id: "impact-end-" \+ interval\.id/);
  assert.match(timeline, /if \(interval\.endedAt\)/);
  assert.match(timeline, /label: "Início de parada registrada"/);
  assert.match(timeline, /label: "Fim de parada registrada"/);
  assert.match(timeline, /return items\.sort\(/);
  assert.match(detail, /call\.impactIntervals\.map/);
  assert.match(detail, /Intervalos podem se sobrepor/);
  assert.match(schema, /impactIntervals: GlobalHistoryImpactInterval\[\]/);
  const fixture = {
    openedAt: "2026-11-23T10:00:00Z",
    impactIntervals: [{id:"st1",startedAt:"2026-11-23T10:02:00Z",
      endedAt:"2026-11-23T10:05:00Z",durationSeconds:180,source:"manual"}],
  } as GlobalHistoryCallDetail;
  const milestones=buildHistoryMilestones(fixture);
  assert.equal(milestones.find(row=>row.kind==="impact_start")?.durationSeconds,180);
  assert.equal(milestones.find(row=>row.kind==="impact_end")?.at,"2026-11-23T10:05:00Z");
});

test("PENTE 3-H: operational stop labels translate in all languages", () => {
  for (const label of ["Início de parada registrada", "Fim de parada registrada"])
    for (const language of ["en", "zh-TW"] as const)
      assert.notEqual(translateLabel(language, label), label);
});
