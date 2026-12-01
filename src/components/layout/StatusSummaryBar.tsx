import { useDashboardSummary } from "@/hooks/useDashboardSummary";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useTicker } from "@/hooks/useTicker";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  XCircle,
  Bell,
  Wrench,
  CheckCheck,
  CalendarX,
} from "lucide-react";

interface StatCardProps {
  label: string;
  mobileLabel?: string;
  value: number;
  subtitle?: string;
  tone: "success" | "danger" | "warning" | "info" | "neutral";
  icon: React.ReactNode;
  pulse?: boolean;
}

const toneBg: Record<StatCardProps["tone"], string> = {
  success: "bg-success/15 text-success",
  danger: "bg-danger/15 text-danger",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/15 text-info",
  neutral: "bg-muted text-muted-foreground",
};

function StatCard({ label, mobileLabel, value, subtitle, tone, icon, pulse }: StatCardProps) {
  return (
    <div
      className={cn(
        "andon-palette-summary-card relative flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-border bg-card px-2 py-1.5 shadow-sm sm:gap-2.5 sm:border-2 sm:px-3 sm:py-2 sm:shadow-md",
        pulse && value > 0 && "ring-2 ring-danger animate-andon-pulse",
      )}
    >
      <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md sm:h-9 sm:w-9 md:h-10 md:w-10", toneBg[tone])}>
        {icon}
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-muted-foreground sm:text-[11px]">{mobileLabel ? <><span className="sm:hidden">{mobileLabel}</span><span className="hidden sm:inline">{label}</span></> : label}</span>
        {subtitle && <span className="hidden text-[11px] text-muted-foreground sm:inline">{subtitle}</span>}
        <span className="text-xl font-bold tabular-nums leading-tight text-foreground sm:text-xl md:text-2xl">{value}</span>
      </div>
    </div>
  );
}

export function StatusSummaryBar() {
  useTicker(5000); // re-render para atualizar tempos e contadores
  const summary = useDashboardSummary();
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 md:grid-cols-4 xl:grid-cols-7 [&>div:last-child]:col-span-2 md:[&>div:last-child]:col-span-1">
      <StatCard
        label={t("Máquinas")}
        value={summary.totalMachines}
        tone="neutral"
        icon={<Wrench className="h-5 w-5" />}
      />
      <StatCard
        label={t("Pronta para rodar")}
        mobileLabel={t("Rodando")}
        value={summary.runningMachines}
        tone="success"
        icon={<CheckCircle2 className="h-5 w-5" />}
      />
      <StatCard
        label={t("Em falha")}
        value={summary.stoppedMachines}
        tone="danger"
        icon={<XCircle className="h-5 w-5" />}
      />
      <StatCard
        label={t("Abertos")}
        value={summary.openCalls}
        tone="warning"
        icon={<Bell className="h-5 w-5" />}
      />
      <StatCard
        label={t("Em atendimento")}
        mobileLabel={t("Atendimento")}
        value={summary.inProgressCalls}
        tone="info"
        icon={<Wrench className="h-5 w-5" />}
      />
      <StatCard
        label={t("Finalizados hoje")}
        value={summary.finishedCallsToday}
        tone="success"
        icon={<CheckCheck className="h-5 w-5" />}
      />
      <StatCard
        label={t("Fora de produção")}
        subtitle={t("Programação")}
        value={summary.notScheduledMachines}
        tone="neutral"
        icon={<CalendarX className="h-5 w-5" />}
      />
    </div>
  );
}
