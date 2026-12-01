import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { translateLabel } from "../src/i18n/translate";
import { buildBiCallTrace } from "../src/components/history/CallBiParticipationPanel";

const source = (p: string) => readFile(new URL(`../src/${p}`, import.meta.url), "utf8");

test("PENTE 3-I: help popovers are explicit buttons, keyboard accessible, mobile-friendly and never hover-only", async () => {
  const s = await source("components/history/HistoryHelp.tsx");
  assert.match(s, /<Popover>/);
  assert.match(s, /<PopoverTrigger asChild>/);
  assert.match(s, /<button type="button"/);
  assert.match(s, /aria-label=/);
  assert.match(s, /onClick=\{event => event\.stopPropagation\(\)\}/);
  assert.match(s, /focus-visible:ring-2/);
  assert.match(s, /<PopoverContent/);
  assert.match(s, /max-h-\[65vh\] overflow-y-auto/);
  assert.doesNotMatch(s, /onMouseEnter|onHover/);
});

test("PENTE 3-I: contextual help spans all global history sections and summary", async () => {
  const [detail, summary, page, bi] = await Promise.all([
    source("components/history/GlobalHistoryDetailSections.tsx"),
    source("components/history/GlobalHistorySummaryPanel.tsx"),
    source("pages/GlobalCallHistoryPage.tsx"),
    source("components/history/CallBiParticipationPanel.tsx"),
  ]);
  for (const name of [
    "Evolução operacional", "Tempos de cada etapa", "Impacto operacional",
    "Participação dos mantenedores", "Eventos de falha vinculados",
    "Anotações e diagnóstico", "Rastreabilidade e auditoria", "Critérios de participação no BI",
  ]) assert.ok(detail.includes(`<HistoryHelp title={ui("${name}")}`),name);
  assert.ok((detail.match(/<HistoryHelp/g)||[]).length >= 12);
  assert.ok((summary.match(/<HistoryHelp/g)||[]).length >= 4);
  assert.ok((page.match(/<HistoryHelp/g)||[]).length >= 5);
  assert.ok((bi.match(/<HistoryHelp/g)||[]).length >= 3);
  assert.match(bi, /KPI_HELP\[row\.key\]/);
  assert.match(bi, /stateText\[row\.verdict\]/);
});

test("PENTE 3-I: BI evidence calculation, server analytics and audit are unchanged", async () => {
  const [bi, detail, page] = await Promise.all([
    source("components/history/CallBiParticipationPanel.tsx"),
    source("components/history/GlobalHistoryDetailSections.tsx"),
    source("pages/GlobalCallHistoryPage.tsx"),
  ]);
  assert.match(bi, /export function buildBiCallTrace\(call: BiTraceCall\)/);
  assert.match(bi, /returnEligible = correctiveCandidate && confirmedMaintenance && finished/);
  assert.match(bi, /verdict: returnEligible \? "candidate"/);
  assert.match(bi, /groupDispositionExcluded/);
  assert.match(detail, /call\.auditEvents\.map/);
  assert.match(detail, /call\.auditTruncated/);
  assert.match(page, /getAuditedGlobalHistoryExport\(requested\)/);
  const call = {
    status:"finished", openedAt:"2026-11-25T10:00:00Z",
    finishedAt:"2026-11-25T11:00:00Z",
    attendedAt:"2026-11-25T10:10:00Z", isSystemTest:false,
    failureResponsibility:"maintenance",
    failureClassification:"mechanical_failure",analyticsDisposition:"include",
    impactIntervals:[{id:"i"}], technicianSessions:[{id:"t"}],
  };
  const before = JSON.stringify(call);
  const result = buildBiCallTrace(call);
  assert.equal(result.correctiveCandidate,true);
  assert.equal(result.rows.find(x=>x.key==="mtta")?.verdict,"candidate");
  assert.equal(result.rows.find(x=>x.key==="physical")?.verdict,"recorded");
  assert.equal(JSON.stringify(call),before);
});

test("PENTE 3-I: new help labels have English and Chinese translations", () => {
  for(const key of [
    "Ajuda sobre","Como interpretar a participação no BI","Origem do chamado",
    "Regra de BI na abertura","Relação potencial com os indicadores",
    "MTTA: tempo médio até o primeiro atendimento. Precisa do horário de abertura e do início de atendimento, além de enquadramento corretivo válido.",
    "A elegibilidade apresentada aqui é estrutural, por chamado. A contagem efetiva de MTTR, MTTA, MTBF, disponibilidade e demais indicadores exige consultar as coortes, filtros e períodos do BI.",
  ]) for(const language of ["en","zh-TW"] as const)
    assert.notEqual(translateLabel(language,key),key,`${language}: ${key}`);
});
