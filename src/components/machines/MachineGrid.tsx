import { ui } from "@/i18n/translate";
import { useLanguage as useInterfaceLanguage } from "@/i18n/LanguageProvider";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Factory } from "lucide-react";
import type { Machine } from "@/types/machine";
import type { DashboardMachineOrderMode } from "@/types/systemSettings";
import type { DashboardAttentionMode } from "@/theme/dashboardAttentionMode";
import { cn } from "@/lib/utils";
import { useAndon } from "@/context/AndonProvider";
import { EmptyState } from "@/components/common/EmptyState";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  MAX_DASHBOARD_CARDS,
  compareByMachineNumber,
  compareByProductionPriority,
  getDashboardPrioritySignature,
  getProductionPrioritySignature,
  splitMachinesByDashboardPriority,
  splitMachinesByProductionPriority,
} from "@/utils/dashboardPriorityUtils";
import { MachineCard } from "./MachineCard";

const AUTO_RETURN_MS = 30_000;
const GRID_CLASS =
  "contents lg:grid lg:h-full lg:min-h-0 lg:grid-cols-5 lg:grid-rows-[repeat(3,minmax(0,1fr))] lg:items-stretch lg:gap-1.5 lg:overflow-visible lg:p-2 xl:grid-cols-7 xl:grid-rows-2 2xl:gap-2";

interface MachineGridProps {
  machines: Machine[];
  className?: string;
  orderMode?: DashboardMachineOrderMode;
  attentionMode?: DashboardAttentionMode;
  priorityHighlightCount?: number;
}

function MachinePageGrid({
  machines,
  priorityRanks,
  attentionMode,
}: {
  machines: Machine[];
  priorityRanks: Map<string, number>;
  attentionMode: DashboardAttentionMode;
}) {
  useInterfaceLanguage();
  const groupedPriorityMachines = machines.filter((machine) => priorityRanks.has(machine.id));
  const remainingMachines = machines.filter((machine) => !priorityRanks.has(machine.id));
  const hasPriorityGroup =
    groupedPriorityMachines.length > 0 &&
    priorityRanks.size <= 5 &&
    groupedPriorityMachines.every((machine, index) => machines[index]?.id === machine.id);

  function renderMachineCard(machine: Machine) {
    return (
      <MachineCard
        key={machine.id}
        machine={machine}
        productionPriorityRank={priorityRanks.get(machine.id) ?? null}
        highlightIndividualPriority={priorityRanks.size > 5}
        attentionMode={attentionMode}
      />
    );
  }

  return (
    <div className={GRID_CLASS}>
      {hasPriorityGroup ? (
        <>
          <div
            className="contents lg:relative lg:grid lg:min-h-0 lg:gap-1.5 2xl:gap-2"
            style={{
              gridColumn: `span ${groupedPriorityMachines.length} / span ${groupedPriorityMachines.length}`,
              gridTemplateColumns: `repeat(${groupedPriorityMachines.length}, minmax(0, 1fr))`,
            }}
            data-production-priority-group="true"
          >
            <div
              aria-hidden="true"
              className="andon-palette-priority-border pointer-events-none absolute -inset-1 hidden rounded-[1rem] border-2 border-orange-500/70 shadow-[0_0_0_1px_rgba(249,115,22,0.10)] lg:block"
            />
            {groupedPriorityMachines.map(renderMachineCard)}
          </div>
          {remainingMachines.map(renderMachineCard)}
        </>
      ) : (
        machines.map(renderMachineCard)
      )}
    </div>
  );
}

export function MachineGrid({
  machines, className, orderMode = "default", attentionMode = "discreet",
  priorityHighlightCount = 5,
}: MachineGridProps) {
  const { calls } = useAndon();
  const { t } = useLanguage();
  const [pageIndex, setPageIndex] = useState(0);

  const orderedMachines = useMemo(
    () =>
      machines
        .slice()
        .sort(orderMode === "priority" ? compareByProductionPriority : compareByMachineNumber),
    [machines, orderMode],
  );
  const hasOverflow = orderedMachines.length > MAX_DASHBOARD_CARDS;
  const effectiveHighlightCount = orderMode === "priority" && Number.isInteger(priorityHighlightCount)
    ? Math.min(Math.max(1, priorityHighlightCount), orderedMachines.length) : 0;

  const priorityRanks = useMemo(() => {
    const ranks = new Map<string, number>();
    if (orderMode !== "priority") return ranks;

    orderedMachines.slice(0, effectiveHighlightCount).forEach((machine, index) => {
      ranks.set(machine.id, index + 1);
    });
    return ranks;
  }, [orderMode, orderedMachines, effectiveHighlightCount]);

  const pages = useMemo(() => {
    if (!hasOverflow) return [orderedMachines];
    return orderMode === "priority"
      ? splitMachinesByProductionPriority(orderedMachines, calls, MAX_DASHBOARD_CARDS, effectiveHighlightCount)
      : splitMachinesByDashboardPriority(orderedMachines, calls);
  }, [calls, hasOverflow, orderMode, orderedMachines, effectiveHighlightCount]);

  const prioritySignature = useMemo(
    () =>
      orderMode === "priority"
        ? getProductionPrioritySignature(orderedMachines, calls)
        : getDashboardPrioritySignature(orderedMachines, calls),
    [calls, orderMode, orderedMachines],
  );

  const overflowCount = Math.max(0, orderedMachines.length - MAX_DASHBOARD_CARDS);

  useEffect(() => {
    if (pageIndex <= pages.length - 1) return;
    setPageIndex(0);
  }, [pageIndex, pages.length]);

  useEffect(() => {
    setPageIndex(0);
  }, [prioritySignature, effectiveHighlightCount]);

  useEffect(() => {
    if (pageIndex === 0) return;

    const timer = window.setTimeout(() => setPageIndex(0), AUTO_RETURN_MS);
    return () => window.clearTimeout(timer);
  }, [pageIndex]);

  if (orderedMachines.length === 0) {
    return (
      <div className={cn("flex h-full min-h-0 items-center justify-center", className)}>
        <EmptyState
          icon={<Factory className="h-12 w-12" />}
          title={t("Nenhuma máquina cadastrada")}
          description={t(
            "Abra as configurações administrativas para cadastrar a primeira máquina do ANDON.",
          )}
        />
      </div>
    );
  }

  if (!hasOverflow) {
    return (
      <div className={cn("grid min-h-0 grid-cols-2 items-stretch gap-2 p-1.5 sm:grid-cols-2 md:grid-cols-3 lg:block lg:h-full lg:p-0", className)}>
        <MachinePageGrid machines={orderedMachines} priorityRanks={priorityRanks} attentionMode={attentionMode} />
      </div>
    );
  }

  function handleSlideClick() {
    setPageIndex((current) => (current + 1) % pages.length);
  }

  return (
    <div className={cn("relative min-h-0 lg:h-full lg:overflow-hidden", className)}>
      <button
        type="button"
        onClick={handleSlideClick}
        className="relative ml-auto z-20 mb-2 hidden lg:absolute lg:flex lg:right-0 lg:top-1/2 lg:mb-0 lg:-translate-y-1/2 items-center justify-center rounded-lg border border-border lg:rounded-l-lg lg:rounded-r-none lg:border-r-0 bg-card/95 px-1.5 py-3 text-muted-foreground opacity-70 shadow-lg backdrop-blur transition hover:opacity-100 hover:text-foreground"
        title={
          pageIndex === 0
            ? ui("Ver {0} máquina(s) restante(s)", { 0: overflowCount })
            : t("Voltar aos cards principais")
        }
        aria-label={
          pageIndex === 0
            ? ui("Ver {0} máquina(s) restante(s)", { 0: overflowCount })
            : t("Voltar aos cards principais")
        }
      >
        {pageIndex === 0 ? (
          <ChevronRight className="h-5 w-5" />
        ) : (
          <ChevronLeft className="h-5 w-5" />
        )}
      </button>

      <div className="min-h-0 w-full lg:h-full lg:overflow-hidden">
        <div
          className="grid min-h-0 w-full grid-cols-2 items-stretch gap-2 p-1.5 sm:grid-cols-2 md:grid-cols-3 lg:flex lg:h-full lg:flex-row lg:items-stretch lg:gap-0 lg:p-0 lg:translate-x-[var(--dashboard-page-offset)] lg:transition-transform lg:duration-500 lg:ease-in-out"
          style={{ "--dashboard-page-offset": `-${pageIndex * 100}%` } as CSSProperties}
        >
          {pages.map((page, index) => (
            <div key={index} className="contents lg:block lg:h-full lg:min-w-full lg:shrink-0">
              <MachinePageGrid machines={page} priorityRanks={priorityRanks} attentionMode={attentionMode} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
