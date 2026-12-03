import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("PENTE6C: áreas de análise podem rolar sem comprimir tabelas ou gráficos", () => {
  const page = read("../src/pages/AndonBiPage.tsx");
  const actors = read("../src/components/bi/BiBadActorsPanel.tsx");
  assert.match(page, /activeTab === "overview" \? "lg:overflow-hidden" : "lg:overflow-y-auto/);
  assert.match(actors, /min-h-\[242px\] max-h-\[360px\]/);
  assert.match(actors, /min-w-\[880px\]/);
  assert.match(actors, /sticky top-0 z-10/);
  assert.match(actors, /onClick=\{\(\) => onSelectMachine/);
});

test("PENTE6C: modal de cobertura distingue histórico, programação e posição atual", () => {
  const modal = read("../src/components/bi/BiProductionCoverageDialog.tsx");
  assert.match(modal, /machineCoverage/);
  assert.match(modal, /setFilter\("incomplete"\)/);
  assert.match(modal, /Históricos incompletos/);
  assert.match(modal, /Máquinas a verificar:/);
  assert.match(modal, /complete_no_scheduled/);
  assert.match(modal, /no_history/); // reasons stay a readonly snapshot
  assert.match(modal, /overflow-auto/);
  assert.doesNotMatch(modal, /fetch\(|axios\(|POST|PATCH|DELETE|localStorage/);
});

test("PENTE6C: qualidade reduz gráficos zeros, prioriza listagem e recolhe legenda", () => {
  const quality = read("../src/components/bi/BiDataHealthPanel.tsx");
  assert.match(quality, /every\(id=>counts\[id\]===0\)/);
  assert.match(quality, /Nenhum alerta neste grupo/);
  assert.match(quality, /min-h-\[200px\] max-h-\[480px\]/);
  assert.match(quality, /min-w-\[760px\]/);
  assert.match(quality, /<details className="rounded-lg border/);
  assert.match(quality, /onCategoryChange/);
});

test("PENTE6C: Falhas remove seções duplicadas, amplia gráfico e preserva drilldown", () => {
  const fail = read("../src/components/bi/BiFailureWorkspace.tsx");
  assert.match(fail, /items-stretch gap-4 lg:grid-cols-2/);
  assert.match(fail, /height=\{330\}/g);
  assert.doesNotMatch(fail, /Ver classificações detalhadas|Ver setores detalhados/);
  assert.doesNotMatch(fail, /<details/);
  assert.match(fail, /<BiChartExplorer launcher/g);
  assert.match(fail, /onDrilldown\(/);
  assert.doesNotMatch(fail, /lg:h-full lg:min-h-0/);
});

test("PENTE6C: testes anteriores de precisão e apresentações permanecem registrados", () => {
  const packageJson = JSON.parse(read("../server/package.json")) as {scripts:Record<string,string>};
  for (const file of ["biPente6Visualization.test.ts","biPente6bInlineCharts.test.ts","pente5cBiSamplesUi.test.ts"]) {
    assert.ok(packageJson.scripts["test:ui"].includes(file), file);
  }
});

test("PENTE5-B desktop: overview keeps one navigation, a protected plot row and scroll fallback", () => {
  const css = read("../src/styles.css");
  const overview = read("../src/components/bi/BiOverviewWorkspace.tsx");
  const tabs = read("../src/components/bi/BiWorkspaceTabs.tsx");
  const page = read("../src/pages/AndonBiPage.tsx");
  assert.match(tabs, /bi-workspace-select/);
  assert.match(tabs, /bi-workspace-tabs/);
  assert.match(css, /@media \(min-width: 40rem\)\s*\{\s*\.bi-page \.bi-workspace-select\s*\{\s*display: none;/);
  assert.match(css, /@media \(min-width: 64rem\) and \(max-height: 56rem\)/);
  assert.match(css, /\.bi-page \.bi-overview-layout\s*\{[^}]*display: flex;[^}]*flex-direction: column;[^}]*overflow-y: auto;/);
  assert.match(css, /\.bi-page \.bi-overview-charts\s*\{[^}]*min-height: 19rem;/);
  assert.match(css, /\.bi-page \.bi-overview-charts \.bi-overview-plot\s*\{[^}]*min-height: 13\.5rem;/);
  assert.match(css, /\.bi-page \.bi-overview-kpis \.bi-kpi-detail\s*\{[^}]*min-height: 0;/);
  assert.match(overview, /biMeasurementStartAt/);
  assert.equal((overview.match(/bi-overview-layout/g) ?? []).length, 2);
  assert.equal((overview.match(/bi-overview-charts/g) ?? []).length, 2);
  assert.match(page, /bi-page-shell/);
  assert.match(page, /bi-page-filters/);
  for (const file of ["BiOverviewWorkspace", "BiDailyAvailabilityCard", "BiDowntimeTrendCard"]) {
    const component = read("../src/components/bi/" + file + ".tsx");
    assert.match(component, /bi-overview-plot mt-2 h-60/);
    assert.match(component, /BiChartExplorer/);
    assert.match(component, /ResponsiveContainer/);
  }
  assert.match(overview, /onDrilldown\(\{/);
  assert.match(read("../src/components/bi/BiKpiCard.tsx"), /Baixa amostra/);
  assert.match(read("../src/components/bi/BiExecutiveSummary.tsx"), /bi-executive-context/);
});
