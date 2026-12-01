import { ui } from "@/i18n/translate";
import { HelpCircle } from "lucide-react";
import type { AndonCall } from "@/types/andon";
import type { Machine } from "@/types/machine";
import { useTicker } from "@/hooks/useTicker";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  calculateMachineStoppedMinutes,
  getActiveMachineStoppedAt,
  formatDurationMinutes,
  formatMachinePanelDurationMinutes,
  formatMachineStoppedDurationMinutes,
  formatElapsedSince,
  getLastMachineOccurrence,
} from "@/utils/durationUtils";
import { formatDateTime } from "@/utils/dateTimeUtils";
import { getMachineStatusLabel, getProductionModeLabel } from "@/utils/statusUtils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface MachineCurrentStatusPanelProps {
  machine: Machine;
  className?: string;
  compactNormal?: boolean;
  calls: readonly AndonCall[];
}

interface InfoHintProps {
  summary: string;
  detail: string;
}

function InfoHint({ summary, detail }: InfoHintProps) {
  const { t } = useLanguage();
  return (
    <TooltipProvider delayDuration={150}>
      <div className="mt-1 flex min-w-0 items-center gap-1 text-xs text-muted-foreground max-sm:mt-0.5 max-sm:text-[11px]">
        <span className="truncate">{summary}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-background/80 text-muted-foreground transition hover:text-foreground max-sm:h-8 max-sm:w-8"
              aria-label={t("Mais informações")}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            className="max-w-xs border border-border bg-card text-card-foreground shadow-xl"
          >
            {detail}
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}

export function MachineCurrentStatusPanel({
  machine,
  className,
  compactNormal = false,
  calls,
}: MachineCurrentStatusPanelProps) {
  const { t } = useLanguage();
  const isStopped = machine.machineStatus === "stopped";
  const isNotScheduled = machine.productionMode === "not_scheduled";

  useTicker(isStopped ? 1000 : 60000);

  const stoppedMin = calculateMachineStoppedMinutes(machine);
  const activeStoppedAt = getActiveMachineStoppedAt(machine);
  const lastOccurrence = getLastMachineOccurrence(machine, calls);
  const lastOccurrenceDetail = lastOccurrence
    ? [
        lastOccurrence.kind === "call"
          ? `${t("Chamado aberto em")} ${formatDateTime(lastOccurrence.occurredAt)}.`
          : `${t("Falha iniciada em")} ${formatDateTime(lastOccurrence.occurredAt)}.`,
        lastOccurrence.kind === "failure" &&
        typeof lastOccurrence.durationMinutes === "number" &&
        lastOccurrence.durationMinutes > 0
          ? ui("Duração da falha: {0}.", {
              0: formatDurationMinutes(lastOccurrence.durationMinutes),
            })
          : null,
        lastOccurrence.kind === "failure" && lastOccurrence.endedAt
          ? ui("Falha encerrada em {0}.", { 0: formatDateTime(lastOccurrence.endedAt) })
          : null,
      ]
        .filter(Boolean)
        .join(" ")
    : t("Nenhum chamado ou falha foi registrado para esta máquina.");

  return (
    <div
      className={cn(
        compactNormal
          ? "machine-detail-status flex h-full min-h-0 flex-col overflow-y-auto rounded-xl border bg-card p-2 shadow-md"
          : "machine-detail-status flex h-full min-h-0 flex-col overflow-y-auto rounded-xl border bg-card p-2 shadow-md",
        isStopped && !isNotScheduled ? "border-danger/60" : "border-border",
        className,
      )}
    >
      <div className="machine-detail-panel-heading mb-2 flex min-h-[2.5rem] flex-wrap items-start justify-between gap-2 max-sm:mb-1 max-sm:min-h-0 max-sm:gap-1">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground md:text-base">
            {t("Status atual da máquina")}
          </h3>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            {t(getProductionModeLabel(machine.productionMode))}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wider",
            isStopped ? "bg-danger text-danger-foreground" : "bg-success text-success-foreground",
          )}
        >
          {t(getMachineStatusLabel(machine.machineStatus))}
        </span>
      </div>

      <dl
        className={cn(
          "grid min-h-0 shrink-0 grid-cols-1 gap-2 sm:grid-cols-2 max-sm:grid-cols-2 max-sm:gap-1.5",
          compactNormal
            ? "lg:grid-cols-3 lg:content-start"
            : "machine-detail-facts lg:grid-cols-3 lg:grid-rows-1 lg:items-stretch",
        )}
      >
        <div
          className={cn(
            compactNormal
              ? "rounded-lg border p-2.5 max-sm:col-span-2 max-sm:p-2"
              : "rounded-lg border p-2.5 sm:col-span-2 lg:col-span-1 lg:h-full max-sm:col-span-2 max-sm:p-2",
            isStopped ? "border-danger/30 bg-danger/10" : "border-success/30 bg-success/10",
          )}
        >
          <dt className="text-xs uppercase text-muted-foreground max-sm:text-[11px]">{t("Condição operacional")}</dt>
          <dd
            className={cn(
              compactNormal ? "mt-1 text-lg font-black max-sm:mt-0.5" : "mt-1 text-xl font-black max-sm:mt-0.5 max-sm:text-lg",
              isStopped ? "text-danger" : "text-success",
            )}
          >
            {isStopped ? t("Máquina em falha") : t("Pronta para rodar")}
          </dd>
          <InfoHint
            summary={
              isStopped ? t("Tempo contado desde a parada real.") : t("Sem falha ativa registrada.")
            }
            detail={
              isStopped
                ? t(
                    "O tempo usa a parada real da máquina. Ele pode ser maior que o tempo do ANDON quando a falha começou antes da abertura do chamado.",
                  )
                : t(
                    "A máquina está sem falha ativa no momento. O painel continua monitorando chamados ANDON e mudanças de status.",
                  )
            }
          />
        </div>

        <div
          className={cn(
            "rounded-lg border border-border bg-muted/20 p-2.5 max-sm:min-w-0 max-sm:p-2",
            !compactNormal && "lg:h-full",
          )}
        >
          <dt className="text-xs uppercase text-muted-foreground max-sm:text-[10px] max-sm:leading-tight">
            {t("Última alteração de status")}
          </dt>
          <dd className="mt-1 font-mono text-sm text-foreground md:text-base max-sm:mt-0.5 max-sm:break-words max-sm:text-[11px] max-sm:leading-snug">
            {formatDateTime(machine.lastStatusChangedAt)}
          </dd>
        </div>

        {isStopped && activeStoppedAt && (
          <div
            className={cn(
              "rounded-lg border border-warning/30 bg-warning/10 p-2.5 max-sm:min-w-0 max-sm:p-2",
              !compactNormal && "lg:h-full",
            )}
          >
            <dt className="text-xs uppercase text-muted-foreground max-sm:text-[10px] max-sm:leading-tight">{t("Falha iniciada em")}</dt>
            <dd className="mt-1 font-mono text-sm text-foreground md:text-base max-sm:mt-0.5 max-sm:break-words max-sm:text-[11px] max-sm:leading-snug">
              {formatDateTime(activeStoppedAt)}
            </dd>
          </div>
        )}

        {!isStopped && (
          <div
            className={cn(
              "rounded-lg border border-border bg-muted/20 p-2.5 max-sm:min-w-0 max-sm:p-2",
              compactNormal ? "" : "sm:col-span-2 lg:col-span-1 lg:h-full",
            )}
          >
            <dt className="text-xs uppercase text-muted-foreground max-sm:text-[10px] max-sm:leading-tight">{t("Última ocorrência")}</dt>
            <dd
              className={cn(
                "mt-1 font-bold text-foreground",
                compactNormal ? "text-lg" : "text-xl",
              )}
            >
              {formatElapsedSince(lastOccurrence?.occurredAt)}
            </dd>
            {!compactNormal && (
              <InfoHint
                summary={t("Tempo desde o último chamado ou falha.")}
                detail={lastOccurrenceDetail}
              />
            )}
          </div>
        )}
      </dl>

      {isStopped && activeStoppedAt && (
        <dl className="mt-1.5 shrink-0 max-sm:mt-1">
          <div className="rounded-lg border border-danger/40 bg-danger/15 p-2.5 max-sm:p-2">
            <dt className="text-xs uppercase text-muted-foreground max-sm:text-[10px] max-sm:leading-tight">{t("Tempo total em falha")}</dt>
            <dd className="mt-2 text-[clamp(2rem,3vw,3.25rem)] font-black leading-none text-danger max-sm:mt-1 max-sm:text-[clamp(1.5rem,6vw,2rem)]">
              {formatMachineStoppedDurationMinutes(stoppedMin)}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
