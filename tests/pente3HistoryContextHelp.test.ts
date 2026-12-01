import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { translateLabel } from "../src/i18n/translate";
import { buildBiCallTrace } from "../src/components/history/CallBiParticipationPanel";

const src = (path: string) => readFile(new URL(path, import.meta.url), "utf8");

test("PENTE 3-I: help opens on click/tap with accessible trigger and readable responsive content", async () => {
  const help = await src("../src/components/history/HistoryInfoButton.tsx");
  assert.match(help, /<Popover>/);
  assert.match(help, /<PopoverTrigger asChild>/);
  assert.match(help, /<button type="button"/);
  assert.match(help, /aria-label=\{ui\("Ajuda sobre \{0\}"/);
  assert.match(help, /<PopoverContent side="bottom"/);
  assert.match(help, /w-\[min\(88vw,360px\)\]/);
  assert.match(help, /overflow-y-auto/);
  assert.match(help, /focus-visible:ring-2/);
  assert.match(help, /useInterfaceLanguage\(\)/);
  assert.match(help, /ui\(description\)/);
  assert.match(help, /ui\(detail\)/);
  assert.doesNotMatch(help, /onMouseEnter|dangerouslySetInnerHTML/);
});

test("PENTE 3-I: all major History Global sections and per-KPI rows have contextual help", async () => {
  const [global, summary, page, panel] = await Promise.all([
    src("../src/components/history/GlobalHistoryDetailSections.tsx"),
    src("../src/components/history/GlobalHistorySummaryPanel.tsx"),
    src("../src/pages/GlobalCallHistoryPage.tsx"),
    src("../src/components/history/CallBiParticipationPanel.tsx"),
  ]);
  for (const section of [
    "Evolução operacional do chamado", "Tempos de cada etapa",
    "Impacto operacional", "Participação dos mantenedores",
    "Eventos de falha vinculados", "Rastreabilidade e eventos de auditoria",
    "Anotações e diagnóstico", "Critérios e participação nos indicadores do BI",
  ]) {
    assert.ok(global.includes(`<HistoryInfoButton title={"${section}"}`), section);
  }
  // A hidden <details> child cannot expose help until expanded. Every help
  // button for a collapsible block must be positioned as its visible sibling.
  for (const section of [
    "Detalhar impacto por período de produção", "Intervalos de parada atribuídos ao chamado",
    "Eventos de falha vinculados", "Rastreabilidade e eventos de auditoria",
    "Critérios e participação nos indicadores do BI",
  ]) {
    const index = global.indexOf(`<HistoryInfoButton title={"${section}"}`);
    assert.ok(index > 0, section);
    assert.ok(global.lastIndexOf("</details>", index) > global.lastIndexOf("<details", index),
      `${section}: help must remain visible when details is closed`);
  }
  for (const section of [
    "Indicadores dos chamados filtrados", "Por situação",
    "Por categoria", "Origem dos registros",
  ]) assert.ok(summary.includes(`<HistoryInfoButton title={"${section}"}`), section);
  for (const section of [
    "Filtros e ocorrências", "Histórico de chamados",
    "Detalhamento do chamado", "Lista de chamados",
    "Detalhe do histórico",
  ]) assert.ok(page.includes(`<HistoryInfoButton title={"${section}"}`), section);
  for (const metric of ["operational", "mtta", "mttr", "mtbf", "physical", "availability", "technical", "return"])
    assert.match(panel, new RegExp(`^\\s*${metric}: \\{`, "m"));
  assert.match(panel, /trace\.rows\.map\(row =>/);
  assert.match(panel, /HistoryInfoButton title=\{info\.title\} description=\{info\.meaning\} detail=\{info\.rule\}/);
  assert.match(panel, /HistoryInfoButton title=\{field\.title\} description=\{field\.explanation\}/);
  assert.match(page, /SUMMARY_FIELD_HELP\[label\]/);
});

test("PENTE 3-I: the source-of-truth BI trace does not change eligibility or assert actual counting", () => {
  const call = {
    status: "finished", isSystemTest: false,
    openedAt: "2026-11-25T10:00:00Z", attendedAt: "2026-11-25T10:10:00Z",
    finishedAt: "2026-11-25T11:00:00Z",
    failureResponsibility: "maintenance", analyticsDisposition: "include",
    callReasonSnapshot: {
      reasonNameSnapshot: "Manutenção", optionNameSnapshot: "Mecânica",
      nature: "corrective_failure", maintenanceKpiPolicy: "eligible",
      analyticsDisposition: "include",
    },
    impactIntervals: [{id:"s1"}], technicianSessions: [{id:"t1"}],
  };
  const r = buildBiCallTrace(call);
  assert.deepEqual(r.rows.map(row => row.key), [
    "operational","mtta","mttr","mtbf","physical","availability","technical","return"
  ]);
  assert.equal(r.rows.find(row=>row.key==="mttr")?.verdict, "needs_evidence");
  assert.equal(r.rows.find(row=>row.key==="mtbf")?.verdict, "needs_evidence");
  assert.equal(r.rows.find(row=>row.key==="physical")?.verdict, "recorded");
  assert.equal(r.rows.find(row=>row.key==="return")?.verdict, "candidate");
  const noSnapshot = buildBiCallTrace({...call,callReasonSnapshot:null});
  assert.equal(noSnapshot.origin,"no_group_snapshot");
  assert.equal(noSnapshot.correctiveCandidate,true);
  const setup = buildBiCallTrace({...call,callReasonSnapshot:{
    reasonNameSnapshot:"SETUP", optionNameSnapshot:"Mecânica",
    nature:"planned_setup",maintenanceKpiPolicy:"excluded",analyticsDisposition:"include",
  }});
  assert.equal(setup.correctiveCandidate,false);
  assert.equal(setup.rows.find(row=>row.key==="physical")?.verdict,"recorded");
});

test("PENTE 3-I: help texts and BI terms are translated in English and Traditional Chinese", () => {
  const keys = [
    "Ajuda sobre {0}", "Abrir explicação", "Fora da candidatura",
    "Possível participação", "A confirmar no BI", "Evidência registrada",
    "Não comprovado", "Origem do chamado", "Regra de BI na abertura",
    "Responsável apurado", "Contexto registrado do chamado",
    "Possível relação com cada indicador", "Parada física",
    "Lista de chamados", "Origem dos registros",
    "A candidatura corretiva não comprova participação efetiva em MTTR, MTBF ou outros KPIs.",
    "Um evento de auditoria comprova a ação, não representa nova parada ou novo chamado.",
  ];
  for (const key of keys) for (const locale of ["en","zh-TW"] as const) {
    assert.notEqual(translateLabel(locale,key),key,`${locale}: ${key}`);
  }
});
