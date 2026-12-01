import { ui } from "@/i18n/translate";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Bell, ChevronRight, MessageSquareText, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Machine } from "@/types/machine";
import type { DashboardAttentionMode } from "@/theme/dashboardAttentionMode";
import { useAndon } from "@/context/AndonProvider";
import { useTicker } from "@/hooks/useTicker";
import { MachineStatusBadge } from "./MachineStatusBadge";
import { AndonStatusBadge } from "./AndonStatusBadge";
import { ProductionModeBadge } from "./ProductionModeBadge";
import {
  calculateAttendanceMinutes,
  calculateCallWaitingMinutes,
  calculateMachineStoppedMinutes,
  calculatePostMaintenanceMinutes,
  formatDurationMinutes,
  formatElapsedSince,
  getLastMachineOccurrence,
} from "@/utils/durationUtils";
import { formatDateTime } from "@/utils/dateTimeUtils";
import { getDashboardCallIdentity } from "@/utils/dashboardCallIdentity";
import {
  getAlertLevel,
  getCallSubtypeLabel,
  getDashboardCardAttentionTone,
  getMachineStatusLabel,
  getAndonStatusLabel,
  getProductionModeLabel,
} from "@/utils/statusUtils";

interface MachineCardProps {
  machine: Machine;
  productionPriorityRank?: number | null;
  highlightIndividualPriority?: boolean;
  attentionMode?: DashboardAttentionMode;
}

export function MachineCard({ machine, productionPriorityRank = null, highlightIndividualPriority = false, attentionMode = "discreet" }: MachineCardProps) {
  const { calls, settings } = useAndon();
  const { t } = useLanguage();
  const [operatorNoteOpen, setOperatorNoteOpen] = useState(false);
  const currentCall = machine.currentCallId
    ? calls.find((c) => c.id === machine.currentCallId)
    : null;
  // Never use the reason snapshot of a different simultaneous active call.
  const currentCallIdentity = currentCall ? getDashboardCallIdentity(currentCall) : null;

  const hasLiveTimer = machine.machineStatus === "stopped" || Boolean(currentCall);
  useTicker(hasLiveTimer ? 1000 : 60000);

  const isNotScheduled = machine.productionMode === "not_scheduled";
  const stoppedMin = calculateMachineStoppedMinutes(machine);
  const stoppedAlert = getAlertLevel(
    stoppedMin,
    settings.alertRules.machineStoppedWarningMinutes,
    settings.alertRules.machineStoppedCriticalMinutes,
  );
  const waitingMin = currentCall ? calculateCallWaitingMinutes(currentCall) : 0;
  const attendingMin = currentCall ? calculateAttendanceMinutes(currentCall) : 0;
  const postMaintenanceMin = currentCall ? calculatePostMaintenanceMinutes(currentCall) : 0;
  const callAlert = currentCall
    ? getAlertLevel(
        waitingMin,
        settings.alertRules.callOpenWarningMinutes,
        settings.alertRules.callOpenCriticalMinutes,
      )
    : "normal";
  const callElapsedLabel =
    currentCall?.status === "open"
      ? t("Aguardando")
      : currentCall?.status === "in_progress"
        ? t("Atendimento")
        : currentCall?.status === "post_maintenance"
          ? t("Acompanhamento")
          : null;
  const callElapsedMinutes =
    currentCall?.status === "open"
      ? waitingMin
      : currentCall?.status === "in_progress"
        ? attendingMin
        : currentCall?.status === "post_maintenance"
          ? postMaintenanceMin
          : null;
  const visibleOperatorNote =
    currentCall?.status === "open" ? currentCall.operatorNote?.trim() || null : null;
  const operatorNoteSummary =
    visibleOperatorNote && visibleOperatorNote.length > 58
      ? `${visibleOperatorNote.slice(0, 55).trimEnd()}...`
      : visibleOperatorNote;

  useEffect(() => {
    if (!visibleOperatorNote) {
      setOperatorNoteOpen(false);
    }
  }, [visibleOperatorNote]);

  const lastOccurrence = getLastMachineOccurrence(machine, calls);
  const lastOccurrenceDetails = lastOccurrence
    ? [
        lastOccurrence.kind === "call"
          ? `${t("Chamado aberto em")} ${formatDateTime(lastOccurrence.occurredAt)}`
          : `${t("Falha iniciada em")} ${formatDateTime(lastOccurrence.occurredAt)}`,
        lastOccurrence.kind === "failure" &&
        typeof lastOccurrence.durationMinutes === "number" &&
        lastOccurrence.durationMinutes > 0
          ? `${t("Duração")}: ${formatDurationMinutes(lastOccurrence.durationMinutes)}`
          : null,
        lastOccurrence.kind === "failure" && lastOccurrence.endedAt
          ? `${t("Encerrada em")} ${formatDateTime(lastOccurrence.endedAt)}`
          : null,
      ]
        .filter(Boolean)
        .join(" • ")
    : t("Nenhum chamado ou falha registrado");

  const isCritical = !isNotScheduled && (stoppedAlert === "critical" || callAlert === "critical");
  const isWarning = !isNotScheduled && (stoppedAlert === "warning" || callAlert === "warning");
  const cardAttentionTone = getDashboardCardAttentionTone(
    machine.machineStatus,
    machine.productionMode,
    currentCall?.status ?? machine.andonStatus,
  );
  const compactBadgeClass =
    "min-w-fit shrink-0 whitespace-nowrap gap-1 px-1.5 py-0.5 text-[9px] leading-none tracking-normal sm:text-[10px] 2xl:text-[11px]";
  const mobileAndonStatus = currentCall?.status ?? machine.andonStatus;
  const mobileAndonTone =
    mobileAndonStatus === "open" ? "bg-warning" :
    mobileAndonStatus === "in_progress" || mobileAndonStatus === "post_maintenance" ? "bg-info" :
    mobileAndonStatus === "finished" ? "bg-success" : "bg-muted-foreground";
  const mobileCallLabel = mobileAndonStatus === "none" ? t("Sem chamado") :
    mobileAndonStatus === "open" ? t("Abertos") :
    mobileAndonStatus === "in_progress" ? t("Em atendimento") :
    mobileAndonStatus === "post_maintenance" ? t("Acompanhamento") :
    t("ANDON");


  return (
    <>
      {/* One full-card touch target; detailed industrial states remain on the
          machine screen, while critical state and active-call context stay visible. */}
      <article
        data-mobile-machine-card="true"
        className={cn(
          "relative flex min-w-0 flex-col rounded-xl border-2 bg-card p-2 shadow-sm sm:hidden",
          machine.machineStatus === "stopped" && !isNotScheduled ? "border-danger/70" : "border-border",
          isNotScheduled && "bg-muted/20",
          productionPriorityRank !== null && "border-orange-500/65",
          isCritical && "ring-1 ring-danger",
          isWarning && !isCritical && "ring-1 ring-warning",
        )}
      >
        <Link
          to="/machines/$machineId"
          params={{ machineId: machine.id }}
          aria-label={`${t("Ver Máquina")} ${machine.id} — ${machine.name}. ${t(getMachineStatusLabel(machine.machineStatus))}. ANDON: ${t(getAndonStatusLabel(mobileAndonStatus))}. ${t(getProductionModeLabel(machine.productionMode))}${currentCallIdentity?.label ? ` — ${currentCallIdentity.label}` : ""}`}
          className="flex min-h-[126px] min-w-0 flex-1 flex-col gap-1.5 rounded-md text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex min-w-0 items-start justify-between gap-1">
            <strong className="min-w-0 break-all text-xl font-black leading-tight tracking-tight">{machine.id}</strong>
            {productionPriorityRank !== null && (
              <span className="shrink-0 rounded-full border border-orange-500/50 bg-orange-500/10 px-1.5 py-0.5 text-[10px] font-black leading-none text-orange-400">
                P{productionPriorityRank}
              </span>
            )}
          </div>
          <span
            className="min-h-[2rem] min-w-0 break-words text-[11px] font-bold leading-4 line-clamp-2 [overflow-wrap:anywhere]"
            title={machine.name}
          >
            {machine.name}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold text-muted-foreground">
            <span className="inline-flex items-center gap-1" title={t(getMachineStatusLabel(machine.machineStatus))}
              aria-label={`${t("Máquina")}: ${t(getMachineStatusLabel(machine.machineStatus))}`}>
              <span aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-full",
                machine.machineStatus === "running" ? "bg-success" : "bg-danger")} />
              {t("Máquina")}
            </span>
            <span className="inline-flex items-center gap-1" title={t(getAndonStatusLabel(mobileAndonStatus))}
              aria-label={`ANDON: ${t(getAndonStatusLabel(mobileAndonStatus))}`}>
              <span aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-full", mobileAndonTone)} />
              ANDON
            </span>
            <span className="inline-flex items-center gap-1" title={t(getProductionModeLabel(machine.productionMode))}
              aria-label={`${t("Produção")}: ${t(getProductionModeLabel(machine.productionMode))}`}>
              <span aria-hidden="true" className={cn("h-2 w-2 shrink-0 rounded-full",
                isNotScheduled ? "bg-muted-foreground" : "bg-success")} />
              {t("Produção")}
            </span>
          </div>
          {currentCall && (
            <div className="min-w-0 rounded-md bg-muted/40 px-1.5 py-1">
              <span className="block min-w-0 break-words text-[11px] font-black leading-4 line-clamp-2 [overflow-wrap:anywhere]"
                title={currentCallIdentity?.label} data-call-id={currentCall.id}>
                {currentCallIdentity?.label}
              </span>
            </div>
          )}
          {machine.machineStatus === "stopped" && currentCall && callElapsedLabel && callElapsedMinutes !== null && (
            <span className="block min-w-0 truncate text-[10px] text-info"
              title={`${callElapsedLabel}: ${formatDurationMinutes(callElapsedMinutes)}`}>
              {callElapsedLabel}: {formatDurationMinutes(callElapsedMinutes)}
            </span>
          )}
          <div className="mt-auto flex min-w-0 items-center justify-between gap-1 border-t border-border/50 pt-1 text-[10px] leading-tight text-muted-foreground">
            <span className="min-w-0 truncate" title={machine.machineStatus === "stopped" ? `${t("Tempo de parada")}: ${formatDurationMinutes(stoppedMin)}` : currentCall ? mobileCallLabel : lastOccurrenceDetails}>
              {machine.machineStatus === "stopped"
                ? isNotScheduled
                  ? `${t("Fora de produção")} · ${formatDurationMinutes(stoppedMin)}`
                  : `${t("Em falha")}: ${formatDurationMinutes(stoppedMin)}`
                : currentCall && callElapsedLabel && callElapsedMinutes !== null
                  ? `${callElapsedLabel}: ${formatDurationMinutes(callElapsedMinutes)}`
                  : formatElapsedSince(lastOccurrence?.occurredAt, undefined, t("Sem ocorrência"))}
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
          </div>
        </Link>
        {visibleOperatorNote && (
          <button type="button" onClick={() => setOperatorNoteOpen(true)}
            aria-label={t("Informação do operador")} title={visibleOperatorNote}
            className="mt-1 inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-md border border-warning/30 bg-warning/10 px-2 text-[10px] font-bold text-warning">
            <MessageSquareText aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 truncate">{operatorNoteSummary}</span>
          </button>
        )}
      </article>
      <div
        className={cn(
          "relative isolate hidden h-full min-h-0 flex-col gap-1.5 overflow-visible rounded-xl border-2 bg-card p-2 shadow-md transition-all sm:flex 2xl:gap-2 2xl:p-2.5",
        highlightIndividualPriority && productionPriorityRank !== null && "ring-2 ring-orange-500/70 ring-offset-1 ring-offset-background",
        cardAttentionTone === null && !isCritical && !isWarning && "andon-palette-machine-card",
        attentionMode === "highlighted" && cardAttentionTone === "danger" && "andon-card-highlighted-danger",
        attentionMode === "highlighted" && cardAttentionTone === "warning" && "andon-card-highlighted-warning",
        machine.machineStatus === "stopped" && !isNotScheduled
          ? "border-danger/60"
          : "border-border",
        isNotScheduled && "opacity-60 grayscale-[0.35]",
        isCritical && "ring-2 ring-danger",
        isWarning && !isCritical && "ring-2 ring-warning",
      )}
      data-production-priority={productionPriorityRank ?? undefined}
    >
      {cardAttentionTone && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -inset-1.5 rounded-[1rem] border-2",
            cardAttentionTone === "danger"
              ? (attentionMode === "highlighted"
                  ? "border-danger text-danger animate-andon-card-halo-danger-strong"
                  : "border-danger/80 text-danger animate-andon-card-halo-danger")
              : (attentionMode === "highlighted"
                  ? "border-warning text-warning animate-andon-card-halo-warning-strong"
                  : "border-warning/80 text-warning animate-andon-card-halo-warning"),
          )}
        />
      )}

      {productionPriorityRank !== null && (
        <span
          className="absolute right-1.5 top-1.5 z-10 rounded-full border border-orange-500/55 bg-orange-500/12 px-3 py-1 text-[13px] font-black leading-none tracking-wide text-orange-400 sm:text-sm 2xl:text-[15px]"
          title={ui("{0} P{1}", { 0: t("Prioridade de produção"), 1: productionPriorityRank })}
        >
          P{productionPriorityRank}
        </span>
      )}

      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase leading-none tracking-widest text-muted-foreground 2xl:text-xs">
            {t("Máquina")}
          </div>
          <div className="max-w-full break-all text-3xl font-black leading-tight tracking-tight text-foreground sm:text-4xl 2xl:text-5xl">
            {machine.id}
          </div>
          {machine.name && machine.name.trim() !== machine.id && (
            <p className="mt-1 min-w-0 break-words text-sm font-bold leading-snug text-foreground lg:hidden [overflow-wrap:anywhere]">
              {machine.name}
            </p>
          )}
        </div>
      </div>

      <div className="-m-1.5 flex shrink-0 flex-wrap gap-1 overflow-visible p-1.5">
        <MachineStatusBadge status={machine.machineStatus} className={compactBadgeClass} />
        <AndonStatusBadge status={machine.andonStatus} className={compactBadgeClass} />
        <ProductionModeBadge
          productionMode={machine.productionMode}
          className={compactBadgeClass}
        />
      </div>

      <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-visible px-1 text-xs leading-tight text-muted-foreground 2xl:text-sm">
        {machine.machineStatus === "stopped" && !isNotScheduled && (
          <div className="andon-palette-failure-highlight flex min-w-0 items-center justify-between gap-1.5 rounded-md bg-danger/10 px-2 py-1 font-bold text-danger ring-1 ring-danger/20 shadow-sm shadow-danger/20">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {t("Em falha")}
            </span>
            <strong className="min-w-0 truncate text-right text-foreground">
              {formatDurationMinutes(stoppedMin)}
            </strong>
          </div>
        )}
        {machine.machineStatus === "stopped" && isNotScheduled && (
          <div className="flex min-w-0 items-center gap-1 rounded-md bg-muted px-2 py-1 font-bold text-muted-foreground ring-1 ring-border/60 shadow-sm">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {t("Fora de produção")}
          </div>
        )}
        {machine.machineStatus === "running" && !currentCall && (
          <div
            className="truncate rounded-md bg-muted/35 px-2 py-1 text-center font-black text-foreground"
            title={`${t("Última ocorrência")} • ${lastOccurrenceDetails}`}
          >
            {formatElapsedSince(lastOccurrence?.occurredAt, undefined, t("Sem ocorrência"))}
          </div>
        )}

        {currentCall && (
          <div className="grid min-w-0 gap-1 rounded-lg border border-border bg-muted/40 p-1.5 shadow-sm shadow-background/20">
            <div className="flex min-w-0 items-center gap-1 text-xs font-black uppercase leading-tight text-foreground 2xl:text-sm">
              {currentCall.category === "maintenance" ? (
                <Wrench className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Bell className="h-3.5 w-3.5 shrink-0" />
              )}
              <span
                className="min-w-0 break-words leading-snug line-clamp-2 lg:truncate lg:line-clamp-1 [overflow-wrap:anywhere]"
                title={currentCallIdentity?.label}
                aria-label={currentCallIdentity?.label}
                data-call-id={currentCall.id}
              >
                {currentCallIdentity?.label}
              </span>
            </div>
            {callElapsedLabel && callElapsedMinutes !== null && (
              <div className="truncate text-xs text-muted-foreground 2xl:text-sm">
                {callElapsedLabel}:{" "}
                <strong className="text-foreground">
                  {formatDurationMinutes(callElapsedMinutes)}
                </strong>
              </div>
            )}
            {visibleOperatorNote && (
              <button
                type="button"
                onClick={() => setOperatorNoteOpen(true)}
                className="flex min-w-0 items-center gap-1 rounded-md border border-warning/30 bg-warning/10 px-1.5 py-1 text-left text-[11px] font-bold text-warning transition hover:bg-warning/15 2xl:text-xs"
                title={t("Clique para ler a informação completa do operador")}
              >
                <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 break-words line-clamp-2 lg:truncate lg:line-clamp-1">{operatorNoteSummary}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <Link
        to="/machines/$machineId"
        params={{ machineId: machine.id }}
        className="inline-flex min-h-11 lg:min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-border bg-background px-2 text-[11px] font-black uppercase tracking-wide text-foreground transition hover:bg-accent 2xl:min-h-[38px] 2xl:text-xs"
      >
        {t("Ver Máquina")}
      </Link>

      <Dialog open={operatorNoteOpen} onOpenChange={setOperatorNoteOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Informação do operador")}</DialogTitle>
            <DialogDescription>
              {t("Registrada na abertura do chamado de")}{" "}
              {currentCall ? getCallSubtypeLabel(currentCall.subtype) : "ANDON"}.
            </DialogDescription>
          </DialogHeader>
          <div className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground">
            {visibleOperatorNote ?? t("Sem informação registrada.")}
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </>
  );
}
