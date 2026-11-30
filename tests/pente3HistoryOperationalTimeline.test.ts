import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import type { GlobalHistoryCallDetail } from "../src/services/globalHistoryService";
import { buildHistoryMilestones } from "../src/utils/globalHistoryTimeline";

function fixture(patch: Record<string, unknown> = {}): GlobalHistoryCallDetail {
  return {
    id: "call-1", machineId: "m10", status: "finished",
    openedAt: "2026-11-25T12:41:00Z",
    attendedAt: "2026-11-25T12:51:00Z",
    maintenanceCompletedAt: "2026-11-25T17:36:00Z",
    finishedAt: "2026-11-25T17:36:00Z",
    technicianSessions: [
      { id: "s1", technicianName: "Jorge", phase: "maintenance",
        startedAt: "2026-11-25T12:51:00Z", endedAt: "2026-11-25T17:36:00Z" },
      { id: "s2", technicianName: "Jorge", phase: "follow_up",
        startedAt: "2026-11-25T17:36:00Z", endedAt: "2026-11-25T17:36:00Z" },
    ],
    auditEvents: [
      { id: "a1", occurredAt: "2026-11-25T12:41:00Z", action: "calls.open", result: "success", actorName: "Admin" },
      { id: "a2", occurredAt: "2026-11-25T12:51:00Z", action: "calls.attend", result: "success", actorName: "Admin" },
      { id: "a3", occurredAt: "2026-11-25T17:36:00Z", action: "calls.finishMaintenance", result: "success", actorName: "Admin" },
      { id: "a4", occurredAt: "2026-11-25T17:36:00Z", action: "calls.finish", result: "success", actorName: "Admin" },
    ],
    impactIntervals: [
      { id:"p1", startedAt:"2026-11-25T12:41:00Z", endedAt:"2026-11-25T17:36:00Z",
        source:"call_opened_stopped", durationSeconds:17700 },
    ],
    failureEvents: [
      { id:"f1", startedAt:"2026-11-25T12:41:00Z", endedAt:"2026-11-25T17:36:00Z",
        classification:"mechanical_failure", notes:null, source:"internal", durationSeconds:17700 },
    ],
    diagnosisAudits: [],
    ...patch,
  } as GlobalHistoryCallDetail;
}

test("PENTE 3-H: full trace yields only material milestones; auditing and sessions remain separate", () => {
  const call = fixture();
  const entries = buildHistoryMilestones(call);
  assert.deepEqual(entries.map(x => x.kind), [
    "opened", "impact_start", "attended", "maintenance", "impact_end", "finished",
  ]);
  assert.equal(entries.find(x=>x.kind==="attended")?.description, "Jorge");
  assert.equal(entries.find(x=>x.kind==="impact_start")?.durationSeconds, 17700);
  assert.equal(call.auditEvents.length, 4);
  assert.equal(call.technicianSessions.length, 2);
  assert.equal(call.failureEvents.length, 1);
  assert(!entries.some(x=>/audit|tech-start|tech-end|failure-start/.test(x.id)));
});

test("PENTE 3-H: additional technician, followup and meaningful diagnosis edits appear chronologically", () => {
  const call = fixture({
    technicianSessions: [
      {id:"s1", technicianName:"Ana", phase:"maintenance",
        startedAt:"2026-11-25T12:51:00Z", endedAt:"2026-11-25T13:45:00Z"},
      {id:"s2", technicianName:"Bruno", phase:"maintenance",
        startedAt:"2026-11-25T13:00:00Z", endedAt:"2026-11-25T17:20:00Z"},
      {id:"s3", technicianName:"Ana", phase:"follow_up",
        startedAt:"2026-11-25T17:45:00Z", endedAt:"2026-11-25T17:50:00Z"},
    ],
    finishedAt:"2026-11-25T18:00:00Z",
    diagnosisAudits:[{
      id:"d1", technicianName:"Bruno",createdAt:"2026-11-25T13:12:00Z",
      previousClassification:"unknown", newClassification:"mechanical_failure",
      previousResponsibility:"maintenance", newResponsibility:"maintenance",
      previousDisposition:null,newDisposition:"include",
    }, {
      id:"d2", technicianName:"Ana",createdAt:"2026-11-25T13:13:00Z",
      previousClassification:"x", newClassification:"x",
      previousResponsibility:null, newResponsibility:null,
      previousDisposition:null,newDisposition:null,
    }],
  });
  const milestones = buildHistoryMilestones(call);
  assert(milestones.some(x=>x.kind==="technician"&&x.description==="Bruno"));
  assert(milestones.some(x=>x.kind==="follow_up"));
  assert.equal(milestones.filter(x=>x.kind==="diagnosis").length,1);
  assert.deepEqual(milestones.find(x=>x.kind==="diagnosis")?.diagnosticChanges?.map(x=>x.field),
    ["Classificação","Política analítica"]);
  assert(milestones.every((x,i)=>i===0||Date.parse(milestones[i-1].at)<=Date.parse(x.at)));
});

test("PENTE 3-H: no missing duration is invented and cancellation remains distinct", () => {
  const call = fixture({
    status:"cancelled", cancelReason:"Chamada duplicada",
    impactIntervals:[{id:"p",startedAt:"2026-11-25T12:45:00Z",
      endedAt:null,durationSeconds:null,source:"manual"}],
    technicianSessions:[], attendedAt:null, maintenanceCompletedAt:null,
  });
  const events=buildHistoryMilestones(call);
  assert.equal(events.find(x=>x.kind==="impact_start")?.durationSeconds,null);
  assert.equal(events.find(x=>x.kind==="cancelled")?.description,"Chamada duplicada");
  assert(!events.some(x=>x.kind==="attended"||x.kind==="maintenance"));
});

test("PENTE 3-H: first documented technician is not called additional when initial attendance is missing", () => {
  const events = buildHistoryMilestones(fixture({
    attendedAt: null,
    technicianSessions: [{
      id: "legacy", technicianName: "Ana", phase: "maintenance",
      startedAt: "2026-11-25T13:00:00Z", endedAt: null,
    }],
  }));
  const tech = events.filter(event => event.kind === "technician");
  assert.equal(tech.length, 1);
  assert.equal(tech[0].label, "Entrada de mantenedor");
  assert.equal(tech[0].description, "Ana");
});

test("PENTE 3-H: UI retains full authorized audit, impacts, breakdowns and analyst detail", async () => {
  const [page, detail] = await Promise.all([
    readFile(new URL("../src/pages/GlobalCallHistoryPage.tsx", import.meta.url),"utf8"),
    readFile(new URL("../src/components/history/GlobalHistoryDetailSections.tsx", import.meta.url),"utf8"),
  ]);
  assert.match(detail,/buildHistoryMilestones\(call\)/);
  assert.match(detail,/call\.auditEvents\.map/);
  assert.match(detail,/call\.auditTruncated/);
  assert.match(detail,/CallBiParticipationPanel call=\{call\}/);
  assert.match(detail,/call\.impactIntervals\.map/);
  assert.match(detail,/historyTechnicianTotals\(sessions\)/);
  assert.match(detail,/session\.notes/);
  assert.match(detail,/notes\.length > 0/);
  assert(detail.indexOf('aria-label={ui("Linha do tempo do chamado")}') <
    detail.indexOf('aria-label={ui("Tempos registrados")}'));
  assert.match(page,/call\.callReasonSnapshot\.reasonNameSnapshot/);
  assert.match(page,/displayClassification\(call\.failureClassification, classifications\)/);
  assert.match(page,/getAuditedGlobalHistoryExport\(requested\)/);
});
