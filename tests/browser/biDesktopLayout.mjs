// Layout-only browser regression: real compiled stylesheet, representative BI markup.
// No requests, credentials, production records or analytics computations are involved.
import assert from "node:assert/strict";
import { readdir, readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
const { chromium, firefox } = await import(process.env.ANDON_PLAYWRIGHT_MODULE || "playwright");
const dir = "dist/client/assets";
const cssFiles = (await readdir(dir)).filter(name => name.endsWith(".css"));
const sheets = await Promise.all(cssFiles.map(name => readFile(join(dir, name), "utf8")));
const css = sheets.find(sheet => sheet.includes(".bi-overview-plot") && sheet.includes(".bi-workspace-select"));
assert(css, "compiled BI stylesheet missing");
const out = process.env.ANDON_BI_LAYOUT_EVIDENCE_DIR || "/tmp/andon-bi-layout";
await mkdir(out, { recursive: true });
const kpis = ["Disponibilidade", "MTBF", "MTTA", "MTTR", "Tempo de parada", "Taxa de retorno"];
const html = (note, longText) => '<!doctype html><html class="dark"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>' +
  '<main class="bi-page min-h-dvh bg-background lg:h-dvh lg:overflow-hidden text-foreground">' +
  '<div class="bi-page-shell mx-auto flex w-full min-w-0 max-w-[1920px] flex-col gap-3 px-3 py-3 sm:px-4 md:px-6 lg:h-full">' +
  '<header class="bi-page-header flex shrink-0 flex-wrap items-center justify-between gap-4 border-b pb-3"><div><div class="text-xs">INTELIGÊNCIA DE MANUTENÇÃO</div><h1 class="text-2xl md:text-3xl font-black">ANDON BI</h1></div><button class="h-9 w-9">?</button></header>' +
  '<section class="bi-page-filters grid shrink-0 grid-cols-2 gap-2 rounded-xl border bg-card p-2 sm:gap-3 sm:p-3 lg:grid-cols-4">' +
  ["Período", "Máquina", "Setor", "Classificação"].map(x => '<label class="grid min-w-0 gap-1 text-xs">' + x + '<select class="h-11 min-w-0 w-full sm:h-9"><option>Todos</option></select></label>').join("") + '</section>' +
  '<label class="bi-workspace-select block min-w-0 rounded-xl border bg-card p-2 text-xs sm:hidden">Áreas do ANDON BI<select class="mt-1 min-h-11 w-full"><option>Visão Geral</option></select></label>' +
  '<nav class="bi-workspace-tabs hidden shrink-0 gap-2 overflow-x-auto sm:flex lg:grid lg:grid-cols-5 lg:overflow-visible rounded-xl border p-2">' +
  ["Visão Geral", "Confiabilidade", "Falhas", "Manutenção", "Qualidade dos Dados"].map(x => '<button class="relative inline-flex h-10 shrink-0 items-center justify-center rounded-lg px-3 text-xs"><span class="whitespace-nowrap">' + x + '</span></button>').join("") + '</nav>' +
  '<section class="min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-hidden"><div class="bi-overview-layout grid min-w-0 gap-3 lg:h-full lg:min-h-0 lg:grid-rows-[auto_auto_minmax(12rem,1fr)] lg:overflow-y-auto">' +
  (note ? '<p class="text-xs">Indicadores a partir de 03/12/2026. Histórico anterior preservado.</p>' : '') +
  '<section class="bi-overview-kpis grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">' +
  kpis.map((x,i) => '<article class="bi-kpi-card min-w-0 rounded-xl border p-3 lg:p-4"><div class="flex items-center justify-between gap-3"><span class="text-xs font-black">' + x + '</span><button class="h-7 w-7 shrink-0">?</button></div><div class="bi-kpi-value mt-3 flex flex-wrap items-end gap-2"><div class="break-words text-2xl lg:text-3xl font-black">' + (i%2 ? 'Sem amostra' : '95,01%') + '</div></div><p class="bi-kpi-detail mt-2 min-h-8 text-xs leading-4">' + (longText ? 'Dados registrados para a seleção, com cobertura incompleta e critérios de validação disponíveis para conferência.' : 'Amostra e cobertura registradas') + '</p>' + (i===2 ? '<span class="bi-kpi-sample mt-2 inline-flex text-xs">Baixa amostra</span>' : '') + '</article>').join("") + '</section>' +
  '<section class="bi-executive-summary rounded-xl border bg-card p-3"><h2 class="text-xs font-black">Resumo executivo</h2><div class="bi-executive-context mt-1 text-[11px] leading-4"><p>Parada por causa: pendente</p><p>Excluídos: 0 chamados</p></div><div class="bi-executive-items mt-2 grid gap-2 lg:grid-cols-4">' +
  Array.from({length:4},(_,i)=>'<div class="bi-executive-item flex gap-2 rounded-lg border p-2"><span class="flex h-6 w-6 shrink-0">'+(i+1)+'</span><p class="lg:line-clamp-3 text-xs leading-4">Comparação do período e informação disponível para análise.</p></div>').join("") + '</div></section>' +
  '<section class="bi-overview-charts grid min-w-0 gap-3 lg:min-h-0 lg:grid-cols-3">' +
  ["Disponibilidade por dia","Tempo de parada por dia","Máquinas com maior parada"].map(x=>'<article class="flex min-h-0 min-w-0 flex-col rounded-xl border bg-card p-3 xl:p-4"><h2 class="text-xs font-black">'+x+'</h2><p class="mt-1 text-[11px] leading-4">Dados por dia e período</p><div class="bi-overview-plot mt-2 h-60 min-w-0 lg:h-auto lg:min-h-0 lg:flex-1"><div class="flex h-full min-h-0 flex-col"><div class="mb-2 shrink-0 p-1 text-xs">Barras · Linha · Área</div><div class="test-plot flex-1 min-h-0 rounded border bg-muted"></div></div></div><p class="mt-1 shrink-0 text-[10px]">Cobertura e dados registrados</p></article>').join("") + '</section></div></section>' +
  '<footer class="flex shrink-0 border-t pt-2 text-[10px]">POSTGRESQL · SOMENTE LEITURA</footer></div></main></body></html>';
for (const [name, engine] of [["chromium", chromium], ["firefox", firefox]]) {
  const browser = await engine.launch({headless:true});
  try {
    for (const [width,height,note,longText] of [[1366,650,true,true],[1666,820,false,false],[1920,950,true,false],[390,844,false,false],[800,700,false,false]]) {
      const page = await browser.newPage({viewport:{width,height}});
      await page.setContent(html(note,longText));
      await page.addStyleTag({content:css});
      const m=await page.evaluate(()=>{
        const one=s=>document.querySelector(s);
        const rect=e=>e.getBoundingClientRect();
        const root=one(".bi-overview-layout");
        const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
        const cards=[...document.querySelectorAll(".bi-overview-charts > article")];
        return {
          rem, viewport:innerWidth, scrollWidth:document.documentElement.scrollWidth,
          select:getComputedStyle(one(".bi-workspace-select")).display,
          tabs:getComputedStyle(one(".bi-workspace-tabs")).display,
          layout:getComputedStyle(root).display,
          overflow:getComputedStyle(root).overflowY,
          cards:cards.map(card=>({
            height:rect(card).height, left:rect(card).left, top:rect(card).top,
            plot:rect(card.querySelector(".test-plot")).height,
            contained:rect(card.querySelector(".bi-overview-plot")).bottom <= rect(card).bottom + 1
          }))
        };
      });
      assert(m.scrollWidth<=m.viewport+1, JSON.stringify(m));
      assert.equal(m.select==="none",width>=640);
      assert.equal(m.tabs==="none",width<640);
      if(width>=1024){
        assert.equal(m.layout,"flex");
        assert.equal(m.overflow,"auto");
        assert(m.cards.every(c=>c.height>=19*m.rem-1 && c.plot>=10*m.rem && c.contained),JSON.stringify(m));
        assert(m.cards.every(c=>Math.abs(c.top-m.cards[0].top)<=1),JSON.stringify(m));
        const last = page.locator(".bi-overview-charts > article").last();
        await last.scrollIntoViewIfNeeded();
        const visible = await last.evaluate(e=>{
          const r=e.getBoundingClientRect(), view=e.closest(".bi-overview-layout").getBoundingClientRect();
          return Math.min(r.bottom,view.bottom)-Math.max(r.top,view.top);
        });
        assert(visible>0,"chart row cannot be reached");
      } else if(width<640) {
        assert(m.cards[1].top>m.cards[0].top,"mobile cards must remain stacked");
      }
      await page.screenshot({path:join(out,name+"-"+width+"x"+height+".png"),fullPage:true});
      console.log("BI layout PASS",name,width,height,JSON.stringify(m));
      await page.close();
    }
  } finally { await browser.close(); }
}
