import type { AndonCall } from "@/types/andon";
import type { MachineStatus } from "@/types/machine";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useTicker } from "@/hooks/useTicker";
import {
  calculateAttendanceMinutes,
  calculateCallWaitingMinutes,
  calculatePostMaintenanceMinutes,
  calculateTotalCallMinutes,
  formatDurationMinutes,
  formatMachinePanelDurationMinutes,
} from "@/utils/durationUtils";
import { formatDateTime } from "@/utils/dateTimeUtils";
import {
  getAndonStatusLabel,
  getCallSubtypeLabel,
  getCriticalityColorClass,
  getCriticalityLabel,
  getMachineConditionLabel,
} from "@/utils/statusUtils";
import { EmptyState } from "@/components/common/EmptyState";
import { CallIdLabel } from "@/components/common/CallIdLabel";
import { Inbox } from "lucide-react";

interface MachineCurrentCallPanelProps {
  call: AndonCall | null;
  className?: string;
  compactEmpty?: boolean;
  currentMachineStatus?: MachineStatus;
}

interface TimerMetricProps {
  label: string;
  value: string;
  tone?: "warning" | "info" | "success" | "foreground";
}

function TimerMetric({ label, value, tone = "foreground" }: TimerMetricProps) {
  return (
    <div className="min-w-0 [container-type:inline-size]">
      <dt className="text-xs uppercase text-muted-foreground max-sm:text-[11px]">{label}</dt>
      <dd
        className={cn(
          "mt-1 whitespace-nowrap pb-0.5 text-[clamp(1rem,10cqw,2.5rem)] font-black leading-none",
          tone === "warning" && "text-warning",
          tone === "info" && "text-info",
          tone === "success" && "text-success",
          tone === "foreground" && "text-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

export function MachineCurrentCallPanel({
  call,
  className,
  compactEmpty = false,
  currentMachineStatus,
}: MachineCurrentCallPanelProps) {
  useTicker(1000);
  const { t } = useLanguage();
  if (!call) {
    if (compactEmpty) {
      return (
        <div
          className={cn(
            "flex h-full min-h-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/40 px-6 py-5 text-center shadow-md",
            className,
          )}
        >
          <div className="text-muted-foreground">
            <Inbox className="h-9 w-9" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">{t("Sem chamado ativo")}</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            {t("Selecione um dos setores abaixo para registrar um novo chamado.")}
          </p>
        </div>
      );
    }

    return (
      <EmptyState
        icon={<Inbox className="h-12 w-12" />}
        title={t("Sem chamado ativo")}
        description={t("Selecione um dos setores abaixo para registrar um novo chamado.")}
        className={cn("h-full min-h-0 border-solid bg-card px-6 py-8 shadow-md", className)}
      />
    );
  }
  const waiting = calculateCallWaitingMinutes(call);
  const attending = calculateAttendanceMinutes(call);
  const postMaintenance =
    call.status === "finished"
      ? call.postMaintenanceMinutes
      : calculatePostMaintenanceMinutes(call);
  const total = calculateTotalCallMinutes(call);
  const displayedMachineCondition = currentMachineStatus ?? call.machineCondition;

  const showOpeningCondition = Boolean(
    currentMachineStatus && currentMachineStatus !== call.machineCondition,
  );

  return (
    <div
      className={cn(
        "machine-detail-call flex h-full min-h-0 flex-col overflow-y-auto rounded-xl border border-border bg-card p-2 pb-3 shadow-md max-sm:pb-2",
        className,
      )}
    >
      <div className="machine-detail-panel-heading mb-2 flex min-h-[2.5rem] min-w-0 flex-wrap items-start justify-between gap-1 max-sm:mb-1 max-sm:min-h-0 max-sm:flex-col max-sm:gap-0.5">
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground md:text-base">
          {t("Chamado atual")}
        </h3>
        <CallIdLabel callId={call.id} className="text-right max-sm:text-left max-sm:break-all" />
      </div>
      <dl className="machine-detail-facts grid min-h-0 shrink-0 grid-cols-2 gap-x-3 gap-y-1.5 text-sm lg:grid-cols-3 lg:auto-rows-fr max-sm:gap-x-2 max-sm:gap-y-1.5">
        <div>
          <dt className="text-xs uppercase text-muted-foreground">
            {t(call.callReasonSnapshot ? "Motivo do chamado" : "Categoria")}
          </dt>
          <dd className="text-base font-bold leading-tight text-foreground md:text-lg">
            {call.callReasonSnapshot?.reasonNameSnapshot ??
              (call.category === "maintenance" ? t("Manutenção") : t("Produção"))}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">
            {t(call.callReasonSnapshot ? "Especialidade" : "Subtipo")}
          </dt>
          <dd className="text-base font-bold leading-tight text-foreground md:text-lg">
            {call.callReasonSnapshot?.optionNameSnapshot ?? getCallSubtypeLabel(call.subtype)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">{t("Status")}</dt>
          <dd className="text-base font-bold leading-tight text-foreground md:text-lg">
            {t(getAndonStatusLabel(call.status))}
          </dd>
        </div>

        <div>
          <dt className="text-xs uppercase text-muted-foreground">{t("Criticidade")}</dt>
          <dd
            className={
              "inline-flex rounded-md border px-2 py-0.5 text-sm font-bold " +
              getCriticalityColorClass(call.criticality)
            }
          >
            <span className="max-sm:hidden">{t("Criticidade")}: </span>{t(getCriticalityLabel(call.criticality))}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">{t("Aberto em")}</dt>
          <dd className="font-mono text-sm leading-tight text-foreground">
            {formatDateTime(call.openedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">{t("Atendido em")}</dt>
          <dd className="font-mono text-sm leading-tight text-foreground">
            {formatDateTime(call.attendedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">
            {t(call.callReasonSnapshot?.nature === "planned_setup" ||
              call.callReasonSnapshot?.nature === "production_support"
              ? "Conclusão do atendimento técnico" : "Conclusão da manutenção")}
          </dt>
          <dd className="font-mono text-sm leading-tight text-foreground">
            {formatDateTime(call.maintenanceCompletedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">
            {t("Condição atual da máquina")}
          </dt>
          <dd className="text-base font-bold leading-tight text-foreground md:text-lg">
            {t(getMachineConditionLabel(displayedMachineCondition))}
          </dd>
        </div>
        {showOpeningCondition && (
          <div>
            <dt className="text-xs uppercase text-muted-foreground">{t("Condição ao abrir")}</dt>
            <dd className="text-base font-bold leading-tight text-muted-foreground md:text-lg">
              {t(getMachineConditionLabel(call.machineCondition))}
            </dd>
          </div>
        )}
        {call.notes && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs uppercase text-muted-foreground">{t("Descrição")}</dt>
            <dd className="text-sm text-foreground">{call.notes}</dd>
          </div>
        )}
      </dl>

      <dl className="mt-1.5 grid shrink-0 grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-border/60 bg-muted/20 p-3 lg:grid-cols-4 max-sm:gap-x-2 max-sm:gap-y-2 max-sm:p-2">
        <TimerMetric
          label={t("Aguardando")}
          value={formatMachinePanelDurationMinutes(waiting)}
          tone="warning"
        />
        <TimerMetric
          label={t("Em atendimento")}
          value={formatMachinePanelDurationMinutes(attending)}
          tone="info"
        />
        <TimerMetric
          label={t("Acompanhamento")}
          value={formatMachinePanelDurationMinutes(postMaintenance)}
          tone="success"
        />
        <TimerMetric label={t("Total")} value={formatMachinePanelDurationMinutes(total)} />
      </dl>
    </div>
  );
}
