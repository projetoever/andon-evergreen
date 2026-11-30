import type { GlobalHistoryCallDetail } from "../services/globalHistoryService";

/** Only meaningful operational milestones. Audits and raw session records stay
 * available in the detailed trace; no data is removed or synthesized.
 * A failure event and a productive stop are distinct physical concepts.
 */
export type HistoryMilestoneKind =
  | "opened" | "attended" | "maintenance" | "follow_up" | "finished" | "cancelled"
  | "impact_start" | "impact_end" | "failure_start" | "failure_end"
  | "technician" | "diagnosis";

export type HistoryMilestone = {
  id: string;
  kind: HistoryMilestoneKind;
  at: string;
  label: string;
  description?: string | null;
  durationSeconds?: number | null;
  diagnosticChanges?: Array<{ field: string; previous: string | null; next: string | null }>;
};

const validTime = (iso?: string | null): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};
const near = (a?: string | null, b?: string | null, withinMs = 60_000) => {
  const start = validTime(a), end = validTime(b);
  return start !== null && end !== null && Math.abs(start - end) <= withinMs;
};

export function buildHistoryMilestones(call: GlobalHistoryCallDetail): HistoryMilestone[] {
  const items: HistoryMilestone[] = [];
  const put = (item: HistoryMilestone) => {
    if (validTime(item.at) !== null) items.push(item);
  };

  put({ id: "opened", kind: "opened", at: call.openedAt, label: "Abertura do chamado" });

  const sessions = (call.technicianSessions ?? []).filter(s => validTime(s.startedAt) !== null);
  const initialTechNames = [...new Set(sessions
    .filter(s => near(s.startedAt, call.attendedAt))
    .map(s => s.technicianName?.trim()).filter((name): name is string => Boolean(name)))];

  if (call.attendedAt) put({
    id: "attended", kind: "attended", at: call.attendedAt, label: "Atendimento iniciado",
    description: initialTechNames.join(", ") || null,
  });
  if (call.maintenanceCompletedAt) put({
    id: "maintenance", kind: "maintenance", at: call.maintenanceCompletedAt,
    label: "Manutenção concluída",
  });

  const followUps = sessions.filter(s => s.phase === "follow_up")
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const firstFollowUp = followUps[0];
  if (firstFollowUp && !near(firstFollowUp.startedAt, call.maintenanceCompletedAt)) {
    put({ id: "follow-up", kind: "follow_up", at: firstFollowUp.startedAt,
      label: "Acompanhamento iniciado" });
  }

  // Only additional distinct technician starts become milestones. Arrivals at
  // the initial attendance or maintenance/finalization transitions remain in
  // the per-person session trace, avoiding the duplicate lines seen in PENTE 3.
  const laterStarts = new Map<string, string[]>();
  for (const session of sessions) {
    if (!session.technicianName?.trim() || session.phase === "follow_up" ||
        near(session.startedAt, call.attendedAt) ||
        near(session.startedAt, call.maintenanceCompletedAt) ||
        near(session.startedAt, call.finishedAt)) continue;
    const participants = laterStarts.get(session.startedAt) ?? [];
    if (!participants.includes(session.technicianName)) participants.push(session.technicianName);
    laterStarts.set(session.startedAt, participants);
  }
  for (const [at, names] of laterStarts) put({
    id: "technician-" + at, kind: "technician", at, label: "Entrada de mantenedor adicional",
    description: names.join(", "),
  });

  for (const interval of call.impactIntervals ?? []) {
    put({ id: "impact-start-" + interval.id, kind: "impact_start",
      at: interval.startedAt, label: "Início de parada registrada",
      durationSeconds: interval.durationSeconds });
    if (interval.endedAt) put({ id: "impact-end-" + interval.id, kind: "impact_end",
      at: interval.endedAt, label: "Fim de parada registrada" });
  }

  // If physical downtime is already represented by documented impact
  // intervals, avoid a second parallel pair of failure markers. The separate
  // event details below still expose all failure episodes and classifications.
  if (!(call.impactIntervals?.length ?? 0)) {
    for (const event of call.failureEvents ?? []) {
      if (!near(event.startedAt, call.openedAt))
        put({ id: "failure-start-" + event.id, kind: "failure_start",
          at: event.startedAt, label: "Início de falha registrada" });
      if (event.endedAt &&
          !near(event.endedAt, call.maintenanceCompletedAt) &&
          !near(event.endedAt, call.finishedAt))
        put({ id: "failure-end-" + event.id, kind: "failure_end",
          at: event.endedAt, label: "Fim de falha registrada" });
    }
  }

  for (const revision of call.diagnosisAudits ?? []) {
    const changes = [
      { field: "Classificação", previous: revision.previousClassification,
        next: revision.newClassification },
      { field: "Responsabilidade", previous: revision.previousResponsibility,
        next: revision.newResponsibility },
      { field: "Política analítica", previous: revision.previousDisposition,
        next: revision.newDisposition },
    ].filter(row => row.previous !== row.next);
    if (!changes.length) continue;
    put({ id: "diagnosis-" + revision.id, kind: "diagnosis", at: revision.createdAt,
      label: "Diagnóstico revisado", description: revision.technicianName,
      diagnosticChanges: changes });
  }

  if (call.finishedAt) put({ id: "ended", kind: call.status === "cancelled" ? "cancelled" : "finished",
    at: call.finishedAt,
    label: call.status === "cancelled" ? "Chamado cancelado" : "Chamado finalizado",
    description: call.status === "cancelled" ? call.cancelReason : null });

  const precedence: Record<HistoryMilestoneKind, number> = {
    opened: 0, failure_start: 1, impact_start: 2, attended: 3, technician: 4,
    maintenance: 5, follow_up: 6, diagnosis: 7, failure_end: 8,
    impact_end: 9, finished: 10, cancelled: 10,
  };
  return items.sort((a, b) =>
    Date.parse(a.at) - Date.parse(b.at) ||
    precedence[a.kind] - precedence[b.kind] || a.id.localeCompare(b.id));
}
