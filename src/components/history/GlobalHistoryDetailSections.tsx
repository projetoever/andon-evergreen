import { ui, getInterfaceLocale } from "@/i18n/translate";
import type {
  GlobalHistoryCallDetail,
  GlobalHistoryFailureEvent,
  GlobalHistoryTechnicianSession,
} from "@/services/globalHistoryService";
import { Activity, Clock3, FileText, Gauge, ShieldCheck, Users, Wrench } from "lucide-react";
import {
  historicalCallImpact, historySessionMinutes, historyTechnicianTotals,
} from "@/utils/globalHistoryDetailMetrics";
import { formatBreakdownDuration } from "@/utils/timeBreakdownUtils";
import { CallBiParticipationPanel } from "@/components/history/CallBiParticipationPanel";
import { formatSessionEndReason } from "@/utils/technicianDisplayUtils";
import { buildHistoryMilestones } from "@/utils/globalHistoryTimeline";
import { HistoryHelp } from "@/components/history/HistoryHelp";

function showInstant(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString(getInterfaceLocale(), {
    dateStyle: "short", timeStyle: "short",
  }) : "—";
}

function showMinutes(value?: number | null) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? `${value.toLocaleString(getInterfaceLocale(), {maximumFractionDigits:1})} min`
    : "—";
}

const AUDIT_LABELS: Record<string, string> = {
  "calls.open": "Abertura confirmada",
  "calls.attend": "Atendimento confirmado",
  "calls.finishMaintenance": "Conclusão da manutenção confirmada",
  "calls.finish": "Finalização confirmada",
  "calls.cancel": "Cancelamento confirmado",
  "calls.returnToMaintenance": "Retorno à manutenção",
  "calls.technicianAdd": "Inclusão de mantenedor",
  "calls.technicianEnd": "Saída de mantenedor",
};

const CLASSIFICATION_LABELS: Record<string, string> = {
  mechanical_failure: "Falha mecânica",
  electrical_failure: "Falha elétrica",
};
const IMPACT_SOURCE_LABELS: Record<string, string> = {
  call_opened_stopped: "Parada registrada na abertura",
};
const AUDIT_RESULT_LABELS: Record<string, string> = {
  success: "Concluído",
  failure: "Falhou",
  denied: "Negado",
};

function validDuration(seconds: number | null | undefined) {
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0
    ? formatBreakdownDuration(seconds) : null;
}

function TechnicianRow({
  session,
  position,
}: {
  session: GlobalHistoryTechnicianSession;
  position: number;
}) {
  const minutes = historySessionMinutes(session);
  const followUp = session.phase === "follow_up";
  return (
    <li data-history-technician-session className="min-w-0 rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Clock3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {ui("Sessão {0}", { 0: position })}
        </span>
        <span className={followUp
          ? "rounded-md border border-success/30 bg-success/10 px-2 py-1 text-xs font-semibold text-success"
          : "rounded-md border border-info/30 bg-info/10 px-2 py-1 text-xs font-semibold text-info"}>
          {ui(followUp ? "Acompanhamento" : "Atendimento")}
        </span>
      </div>
      <dl className="mt-3 grid min-w-0 grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-muted-foreground">{ui("Início da sessão")}</dt>
          <dd className="mt-1 break-words font-semibold tabular-nums text-foreground">
            {showInstant(session.startedAt)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{ui("Fim da sessão")}</dt>
          <dd className="mt-1 break-words font-semibold tabular-nums text-foreground">
            {showInstant(session.endedAt)}
          </dd>
        </div>
      </dl>
      <dl className={followUp
        ? "mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs"
        : "mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs"}>
        <dt className="text-muted-foreground">{ui("Duração da sessão")}</dt>
        <dd className={followUp
          ? "font-mono font-black tabular-nums text-success"
          : "font-mono font-black tabular-nums text-info"}>
          {showMinutes(minutes)}
        </dd>
      </dl>
      {!session.endedAt && <p className="mt-2 text-xs text-muted-foreground">
        {ui("Sessão sem encerramento registrado; duração não apurada.")}
      </p>}
      {session.endReason && <p className="mt-2 break-words text-xs text-muted-foreground">
        {ui("Motivo de saída")}: <span title={session.endReason}>
          {formatSessionEndReason(session.endReason)}
        </span>
      </p>}
      {session.notes && <p className="mt-2 whitespace-pre-wrap break-words text-xs">
        {session.notes}
      </p>}
    </li>
  );
}

function TechnicianTotals({call}:{call:GlobalHistoryCallDetail}) {
  // This component only groups verified session snapshots for presentation.
  // Individual duration accounting remains owned by historyTechnicianTotals.
  const sessions = call.technicianSessions ?? [];
  const totals = historyTechnicianTotals(sessions);
  const sessionsByTechnician = new Map<string, GlobalHistoryTechnicianSession[]>();
  const unidentifiedSessions: GlobalHistoryTechnicianSession[] = [];
  for (const session of sessions) {
    const name = session.technicianName?.trim();
    if (!name) {
      unidentifiedSessions.push(session);
      continue;
    }
    const key = session.technicianId || name.toLocaleLowerCase("pt-BR");
    const grouped = sessionsByTechnician.get(key) ?? [];
    grouped.push(session);
    sessionsByTechnician.set(key, grouped);
  }
  const legacy = (!totals.length ? call.technicianTimeAllocations ?? [] : [])
    .filter(row => Number.isFinite(row.minutes) && row.minutes >= 0);
  return (
    <>
      {totals.length > 0 && (
        <ul className="mt-3 space-y-3">
          {totals.map(row => (
            <li key={row.key} data-history-technician-group className="min-w-0 rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="min-w-0 break-words text-sm font-bold text-foreground sm:text-base">
                  {row.name}
                </strong>
                <span className="rounded-md border border-border bg-background px-2 py-1 text-xs text-muted-foreground">
                  {row.sessions} {ui("sessões registradas")}
                </span>
              </div>
              <dl className="mt-3 grid min-w-0 gap-2 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg border border-info/20 bg-info/10 p-3">
                  <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">{ui("Atendimento")}<HistoryHelp title={ui("Atendimento individual")} explanation={ui("Soma das sessões de atendimento registradas para este mantenedor; pode coincidir com sessões de outros profissionais.")}/></dt>
                  <dd className="mt-1 font-mono text-sm font-black tabular-nums text-info">
                    {showMinutes(row.maintenanceMinutes)}
                  </dd>
                </div>
                <div className="min-w-0 rounded-lg border border-success/20 bg-success/10 p-3">
                  <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">{ui("Acompanhamento")}<HistoryHelp title={ui("Acompanhamento individual")} explanation={ui("Tempo individual de acompanhamento registrado após a etapa principal de manutenção.")}/></dt>
                  <dd className="mt-1 font-mono text-sm font-black tabular-nums text-success">
                    {showMinutes(row.followUpMinutes)}
                  </dd>
                </div>
                <div className="min-w-0 rounded-lg border border-border bg-background p-3">
                  <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">{ui("Total individual")}<HistoryHelp title={ui("Total individual")} explanation={ui("Soma das sessões medidas deste profissional. Não equivale à duração total da máquina ou ao tempo de parada produtiva.")}/></dt>
                  <dd className="mt-1 font-mono text-sm font-black tabular-nums text-foreground">
                    {showMinutes(row.maintenanceMinutes + row.followUpMinutes)}
                  </dd>
                </div>
              </dl>
              {row.measuredSessions !== row.sessions && (
                <p className="mt-2 text-xs text-warning">
                  {ui("Total parcial: há sessões sem duração comprovada.")}
                </p>
              )}
              <details className="mt-3 border-t border-border pt-3">
                <summary className="cursor-pointer text-xs font-semibold text-primary">
                  {ui("Consultar sessões detalhadas")} ({(sessionsByTechnician.get(row.key) ?? []).length})
                </summary>
                <ol aria-label={ui("Sessões detalhadas")} className="mt-2 grid min-w-0 gap-3 xl:grid-cols-2">
                  {(sessionsByTechnician.get(row.key) ?? []).map((session, index) => (
                    <TechnicianRow key={session.id} session={session} position={index + 1} />
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      )}
      {legacy.length > 0 && <div className="mt-3 space-y-2">
        <p className="text-xs text-muted-foreground">
          {ui("Alocações legadas registradas; os tempos não foram reconstruídos por sessão.")}
        </p>
        {legacy.map((row, index) => <div key={index}
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-3 text-sm">
          <strong>{row.technicianName || ui("Sem mantenedor apontado")}</strong>
          <span className="font-mono font-bold tabular-nums">{showMinutes(row.minutes)}</span>
        </div>)}
      </div>}
      {unidentifiedSessions.length > 0 && (
        <div className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
          <p className="text-sm font-semibold">{ui("Sessões sem mantenedor identificado")}</p>
          <ol aria-label={ui("Sessões detalhadas")} className="mt-2 grid min-w-0 gap-3 xl:grid-cols-2">
            {unidentifiedSessions.map((session, index) => (
              <TechnicianRow key={session.id} session={session} position={index + 1} />
            ))}
          </ol>
        </div>
      )}
      {!sessions.length && !legacy.length &&
        <p className="mt-2 text-sm text-muted-foreground">{ui("Sem sessões de mantenedores registradas.")}</p>}
      <p className="mt-3 text-xs text-muted-foreground">
        {ui("Tempos individuais representam sessões comprovadas; atuações simultâneas não devem ser somadas como tempo de máquina.")}
      </p>
    </>
  );
}

function OperationalImpact({call}:{call:GlobalHistoryCallDetail}) {
  const breakdown = historicalCallImpact(call, new Date().toISOString());
  const categories = [
    {label: "Parada produtiva", seconds: breakdown?.productiveDowntimeSeconds, color: "text-danger"},
    {label: "Em falha sem produção programada", seconds: breakdown?.nonScheduledDowntimeSeconds, color: "text-warning"},
    {label: "Atendimento sem impacto produtivo", seconds: breakdown?.productionBlockedSupportSeconds, color: "text-info"},
    {label: "Atendimento fora de produção", seconds: breakdown?.nonScheduledSupportSeconds, color: "text-success"},
  ];
  const stopped = call.machineStoppedMinutes;
  const stopState = typeof stopped !== "number" || !Number.isFinite(stopped)
    ? "Parada não apurada"
    : stopped > 0 ? "Com parada registrada" : "Sem parada registrada";
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-label={ui("Impacto operacional")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Gauge className="h-4 w-4 text-primary" />{ui("Impacto operacional")}
              <HistoryHelp title={ui("Impacto operacional")} explanation={ui("Apresenta a parada física vinculada a este chamado. A divisão entre produção programada e não programada requer dados válidos. Não representa, isoladamente, a disponibilidade do BI.")}/>
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {ui("Impacto atribuído ao chamado e classificação por histórico de produção, quando comprovada.")}
          </p>
        </div>
        <span className="rounded-md border border-border bg-muted/30 px-2 py-1 text-xs font-semibold">
          {ui(stopState)}
        </span>
      </div>
      <div className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
        <div className="text-xs text-muted-foreground">{ui("Parada atribuída ao chamado")}</div>
        <strong className="font-mono text-xl tabular-nums">{showMinutes(stopped)}</strong>
      </div>
      {breakdown && <details className="mt-3 rounded-lg border border-border bg-muted/10 p-3">
        <summary className="cursor-pointer text-xs font-bold">
          {ui("Detalhar impacto por período de produção")}
        </summary>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {categories.map(item => <div key={item.label}
          className="rounded-lg border border-border bg-background p-3">
          <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">{ui(item.label)}<HistoryHelp title={item.label} explanation={ui("Faixa de tempo atribuída ao chamado segundo os registros de produção. A classificação depende da cobertura dos períodos programados e não deve ser interpretada como um KPI final.")}/></dt>
          <dd className={`mt-1 font-mono text-lg font-black tabular-nums ${item.color}`}>
            {typeof item.seconds === "number" ? formatBreakdownDuration(item.seconds) : "—"}
          </dd>
        </div>)}
        </dl>
      </details>}
      {!breakdown && <p role="note" className="mt-2 text-xs text-warning">
        {ui("Classificação produtiva indisponível: faltam intervalos completos de programação ou rastreamento confiável da parada. O tempo oficial de parada permanece exibido acima.")}
      </p>}
      {breakdown && <p role="note" className="mt-2 text-xs text-muted-foreground">
        {ui("Distribuição temporal do chamado conforme intervalos reais de produção e de parada, sem alterar indicadores oficiais do BI.")}
      </p>}
      {(call.impactIntervals?.length ?? 0) > 0 && <details className="mt-3 rounded-lg border border-border bg-muted/10 p-3 text-xs">
        <summary className="cursor-pointer font-bold">{ui("Intervalos de parada atribuídos ao chamado")}</summary>
        <ul className="mt-2 space-y-2">
          {call.impactIntervals.map(row => <li key={row.id} className="rounded-md border border-border bg-background p-2">
            <div className="flex flex-wrap justify-between gap-2">
              <span>{showInstant(row.startedAt)} — {showInstant(row.endedAt)}</span>
              <strong>{row.durationSeconds !== null && Number.isFinite(row.durationSeconds)
                ? formatBreakdownDuration(row.durationSeconds!) : "—"}</strong>
            </div>
            <div className="mt-1 text-muted-foreground" title={row.source}>{ui("Origem")}: {ui(IMPACT_SOURCE_LABELS[row.source] ?? row.source)}</div>
          </li>)}
        </ul>
      </details>}
    </section>
  );
}

function FailureEventRow({event}:{event:GlobalHistoryFailureEvent}) {
  return (
    <li className="rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2">
        <strong title={event.classification || undefined}>{event.classification ? ui(CLASSIFICATION_LABELS[event.classification] ?? event.classification) : ui("Falha sem classificação")}</strong>
        <span className="text-xs text-muted-foreground">{showInstant(event.startedAt)}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {ui("Fim")} {showInstant(event.endedAt)}
        {" · "}{ui("Duração registrada")} {event.durationSeconds != null &&
          Number.isFinite(event.durationSeconds) && event.durationSeconds >= 0
          ? showMinutes(event.durationSeconds/60) : "—"}
      </p>
      {event.notes && <p className="mt-2 whitespace-pre-wrap break-words">{event.notes}</p>}
    </li>
  );
}

export function GlobalHistoryDetailSections({call}:{call:GlobalHistoryCallDetail}) {
  const durations = [
    { label: "Espera", value: call.callWaitingMinutes, note: "Da abertura ao primeiro atendimento" },
    { label: "Atendimento", value: call.attendanceMinutes, note: "Tempo técnico registrado" },
    { label: "Acompanhamento", value: call.postMaintenanceMinutes, note: "Após a manutenção" },
    { label: "Tempo total", value: call.totalCallMinutes, note: "Da abertura ao fechamento" },
  ];
  const timeline = buildHistoryMilestones(call);
  const notes = ([
    ["Informação do operador", call.operatorNote],
    ["Descrição da falha", call.failureDescription],
    ["Anotações do chamado", call.notes],
    ["Motivo do cancelamento", call.cancelReason],
  ] as const).filter(([, value]) => Boolean(value?.trim()));
  return (
    <div className="space-y-5" aria-label={ui("Registro completo disponível")}>
      <section className="rounded-xl border border-border bg-card p-4" aria-label={ui("Linha do tempo do chamado")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <Activity className="h-4 w-4 text-primary"/>{ui("Evolução operacional do chamado")}
            <HistoryHelp title={ui("Evolução operacional")} explanation={ui("Mostra marcos cronológicos comprovados: abertura, atendimento, manutenção, impactos e encerramento. Auditorias e sessões não são repetidas como novos marcos.")}/>
          </h3>
          <span className="text-xs text-muted-foreground">{timeline.length} {ui("marcos registrados")}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {ui("Ações operacionais e paradas documentadas. Os registros auditáveis e as sessões individuais ficam disponíveis em detalhes, sem repetições aqui.")}
        </p>
        {timeline.length ? (
          <ol className="mt-4 space-y-4 border-l-2 border-border pl-4">
            {timeline.map(event => <li key={event.id} className="relative min-w-0 text-sm">
              <span className={"absolute -left-[21px] top-1 h-2 w-2 rounded-full " + (
                event.kind.startsWith("impact") ? "bg-danger" :
                event.kind === "technician" || event.kind === "attended" ? "bg-info" :
                event.kind === "diagnosis" || event.kind === "cancelled" ? "bg-warning" : "bg-primary"
              )} aria-hidden="true"/>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <strong className="break-words">{ui(event.label)}</strong>
                <time dateTime={event.at} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {showInstant(event.at)}
                </time>
              </div>
              {event.description && <p className="mt-1 break-words text-xs text-muted-foreground">{event.description}</p>}
              {event.kind === "impact_start" && validDuration(event.durationSeconds) && (
                <p className="mt-1 text-xs font-semibold text-danger">
                  {ui("Duração da parada registrada")}: {validDuration(event.durationSeconds)}
                </p>
              )}
              {event.diagnosticChanges && <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {event.diagnosticChanges.map(change => <li key={change.field}>
                  <strong>{ui(change.field)}:</strong> {change.previous || ui("Não informado")}
                  {" → "}{change.next || ui("Não informado")}
                </li>)}
              </ul>}
            </li>)}
          </ol>
        ) : <p className="mt-2 text-sm text-muted-foreground">{ui("Nenhum evento com horário válido.")}</p>}
      </section>
      <section className="rounded-xl border border-border bg-card p-4" aria-label={ui("Tempos registrados")}>
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Clock3 className="h-4 w-4 text-primary"/>{ui("Tempos de cada etapa")}
          <HistoryHelp title={ui("Tempos de cada etapa")} explanation={ui("A espera mede a chegada do atendimento; o atendimento e o acompanhamento são fases operacionais. Intervalos podem se sobrepor. O total não deve ser calculado pela soma dessas durações.")}/>
        </h3>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {durations.map(item => <div key={item.label} className="rounded-lg border border-border bg-muted/20 p-3">
            <dt className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">{ui(item.label)}<HistoryHelp title={item.label} explanation={ui("Duração desta fase conforme os horários registrados. Não deve ser somada diretamente às outras fases para calcular o total ou um KPI.")}/></dt>
            <dd className="mt-1 font-mono text-lg font-black tabular-nums">{showMinutes(item.value)}</dd>
            <p className="mt-1 text-xs text-muted-foreground">{ui(item.note)}</p>
          </div>)}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">
          {ui("Os tempos registrados não são parcelas somáveis. Intervalos podem se sobrepor; sem dado comprovado, exibimos —.")}
        </p>
        {typeof call.maintenanceReturnCount === "number" && Number.isFinite(call.maintenanceReturnCount) &&
          <p className="mt-2 text-xs font-semibold">
            {ui("Retornos à manutenção registrados")}: {call.maintenanceReturnCount}
          </p>}
      </section>
      <OperationalImpact call={call}/>
      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold"><Users className="h-4 w-4 text-primary"/>{ui("Participação dos mantenedores")}<HistoryHelp title={ui("Participação dos mantenedores")} explanation={ui("Os tempos individuais são apurados por sessões registradas. Mantenedores trabalhando ao mesmo tempo podem acumular horas técnicas sem aumentar a duração real de parada da máquina.")}/></h3>
        <TechnicianTotals call={call}/>
      </section>
      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold">
          <Wrench className="h-4 w-4 text-primary"/>{ui("Eventos de falha vinculados")}
          <HistoryHelp title={ui("Eventos de falha vinculados")} explanation={ui("Exibe episódios de falha associados ao chamado, com horários e classificações documentados. Evento de falha e impacto de parada são conceitos diferentes; um não deve ser somado ao outro.")}/>
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {call.failureEvents?.length ?? 0} {ui("eventos")}
          </span>
        </summary>
        {call.failureEvents?.length ? <ul className="mt-3 space-y-2">
          {call.failureEvents.map(e=><FailureEventRow key={e.id} event={e}/>)}
        </ul> : <p className="mt-2 text-sm text-muted-foreground">{ui("Nenhum evento de falha vinculado a este chamado.")}</p>}
      </details>
      {notes.length > 0 && <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <FileText className="h-4 w-4 text-primary"/>{ui("Anotações e diagnóstico")}
          <HistoryHelp title={ui("Anotações e diagnóstico")} explanation={ui("Registros descritivos feitos durante o chamado. Não são medições de duração nem evidência automática de enquadramento nos indicadores do BI.")}/>
        </h3>
        <dl className="mt-3 space-y-3">
          {notes.map(([label,value]) => <div key={label} className="text-sm">
            <dt className="text-xs font-semibold text-muted-foreground">{ui(label)}</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words">{value}</dd>
          </div>)}
        </dl>
      </section>}
      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold">
          <ShieldCheck className="h-4 w-4 text-primary"/>{ui("Rastreabilidade e eventos de auditoria")}
          <HistoryHelp title={ui("Rastreabilidade e auditoria")} explanation={ui("Registra ações confirmadas, autoria e horários. O mesmo atendimento pode ter evento operacional e auditoria, sem representar uma ocorrência duplicada.")}/>
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {call.auditEvents?.length ?? 0} {ui("registros")}
          </span>
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          {ui("Os eventos auditados comprovam ações, mas não representam novos atendimentos ou paradas.")}
        </p>
        {call.auditEvents?.length ? <ol className="mt-3 space-y-2">
          {call.auditEvents.map(audit => <li key={audit.id}
            className="flex flex-wrap items-baseline justify-between gap-3 rounded-lg border border-border p-3 text-xs">
            <div className="min-w-0">
              <strong>{ui(AUDIT_LABELS[audit.action] ?? audit.action)}</strong>
              <p className="mt-1 break-words text-muted-foreground">
                {[audit.actorName || ui("Ator não informado"), ui(AUDIT_RESULT_LABELS[audit.result] ?? audit.result)].join(" · ")}
              </p>
              <code className="mt-1 block break-all text-[11px] text-muted-foreground">{audit.action}</code>
            </div>
            <time dateTime={audit.occurredAt} className="tabular-nums text-muted-foreground">
              {showInstant(audit.occurredAt)}
            </time>
          </li>)}
        </ol> : <p className="mt-2 text-xs text-muted-foreground">{ui("Nenhum evento de auditoria vinculado.")}</p>}
        {call.auditTruncated && <strong className="mt-3 block text-xs text-warning">
          {ui("Há mais de 200 registros auditáveis. Exibição parcial; consulte a auditoria autorizada para análise integral.")}
        </strong>}
      </details>
      <details className="rounded-xl border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-bold">
          {ui("Critérios e participação nos indicadores do BI")}
          <HistoryHelp title={ui("Critérios de participação no BI")} explanation={ui("A elegibilidade apresentada aqui é estrutural, por chamado. A contagem efetiva de MTTR, MTTA, MTBF, disponibilidade e demais indicadores exige consultar as coortes, filtros e períodos do BI.")}/>
        </summary>
        <div className="mt-3"><CallBiParticipationPanel call={call}/></div>
      </details>
      <p role="note" className="rounded-lg border border-info/40 bg-info/10 p-3 text-xs text-muted-foreground">
        {ui("A linha do tempo contém apenas eventos vinculados a este chamado e máquina. Eventos administrativos sem vínculo e registros legados ausentes não são inventados.")}

      </p>
    </div>
  );
}
