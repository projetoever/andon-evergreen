import { ui } from "@/i18n/translate";
import { HistoryHelp } from "@/components/history/HistoryHelp";

/**
 * PENTE 5: structural evidence only. Participation in a filtered KPI needs
 * the authorized analytics cohort, period/baseline and physical episode union.
 * These labels never assert that a single call was actually counted in a KPI.
 */
export type BiTraceCall = {
  status: string;
  isSystemTest: boolean;
  openedAt: string;
  attendedAt?: string | null;
  finishedAt?: string | null;
  failureResponsibility?: string | null;
  analyticsDisposition?: string | null;
  failureClassification?: string | null;
  maintenanceReturnCount?: number | null;
  attendanceMinutes?: number | null;
  callReasonSnapshot?: {
    reasonNameSnapshot: string;
    optionNameSnapshot: string;
    nature: string;
    maintenanceKpiPolicy?: string | null;
    analyticsDisposition?: string | null;
  } | null;
  impactIntervals?: readonly unknown[];
  failureEvents?: readonly unknown[];
  technicianSessions?: readonly unknown[];
};

const excludedDispositions = new Set(["test", "false_call", "duplicate"]);
const legacyExcludedDiagnoses = new Set([
  "test", "teste", "testing", "system_test", "teste_sistema",
  "false_call", "falso_chamado", "duplicate", "duplicado",
]);

export type BiTraceVerdict = "excluded" | "candidate" | "needs_evidence" | "recorded" | "unknown";

export function buildBiCallTrace(call: BiTraceCall) {
  const snapshot = call.callReasonSnapshot;
  const callExcluded = call.isSystemTest || ["cancelled", "canceled"].includes(call.status) ||
    excludedDispositions.has(call.analyticsDisposition ?? "") ||
    legacyExcludedDiagnoses.has(call.failureClassification ?? "");
  const groupDispositionExcluded = snapshot != null &&
    snapshot.analyticsDisposition != null && snapshot.analyticsDisposition !== "include";
  const correctiveCandidate = !callExcluded && (snapshot == null ||
    (snapshot.nature === "corrective_failure" &&
     snapshot.maintenanceKpiPolicy === "eligible" &&
     snapshot.analyticsDisposition === "include"));
  const confirmedMaintenance = call.failureResponsibility === "maintenance";
  const finished = call.status === "finished" && Boolean(call.finishedAt);
  const hasStopEvidence = Boolean(call.impactIntervals?.length || call.failureEvents?.length);
  const hasTechnicalEvidence = Boolean(call.technicianSessions?.length) ||
    (typeof call.attendanceMinutes === "number" && Number.isFinite(call.attendanceMinutes));
  const returnEligible = correctiveCandidate && confirmedMaintenance && finished;
  return {
    origin: snapshot == null ? "no_group_snapshot" as const : "group" as const,
    callExcluded, groupDispositionExcluded, correctiveCandidate,
    confirmedMaintenance, finished, hasStopEvidence, hasTechnicalEvidence, returnEligible,
    rows: [
      { key: "operational" as const,
        verdict: callExcluded ? "excluded" as const : groupDispositionExcluded
          ? "unknown" as const : "candidate" as const },
      { key: "mtta" as const,
        verdict: !correctiveCandidate ? "excluded" as const :
          call.attendedAt ? "candidate" as const : "needs_evidence" as const },
      { key: "mttr" as const,
        verdict: !correctiveCandidate || (call.failureResponsibility != null &&
          !["maintenance", "unassigned"].includes(call.failureResponsibility))
          ? "excluded" as const : "needs_evidence" as const },
      { key: "mtbf" as const,
        verdict: !correctiveCandidate || (call.failureResponsibility != null &&
          !["maintenance", "unassigned"].includes(call.failureResponsibility))
          ? "excluded" as const : "needs_evidence" as const },
      { key: "physical" as const, verdict: hasStopEvidence ? "recorded" as const : "unknown" as const },
      { key: "availability" as const, verdict: "needs_evidence" as const },
      { key: "technical" as const,
        verdict: callExcluded ? "excluded" as const : hasTechnicalEvidence
          ? "recorded" as const : "unknown" as const },
      { key: "return" as const,
        verdict: returnEligible ? "candidate" as const : "excluded" as const },
    ],
  };
}


const KPI_HELP = {
  operational: "Avalia a possível participação deste chamado nas análises operacionais. O status aqui é preliminar; confirme sua inclusão nos filtros do BI.",
  mtta: "MTTA: tempo médio até o primeiro atendimento. Precisa do horário de abertura e do início de atendimento, além de enquadramento corretivo válido.",
  mttr: "MTTR: tempo médio de reparo corretivo. Exige diagnóstico, responsabilidade, período e eventos adequados. Este histórico não confirma sozinho a contagem.",
  mtbf: "MTBF: tempo médio entre falhas na produção programada. Requer falhas elegíveis, causalidade e períodos efetivos de operação; não é calculado pelo chamado isolado.",
  physical: "Parada física documentada associada ao chamado. Ter um episódio registrado não garante minutos computados no recorte do BI.",
  availability: "Disponibilidade relaciona tempo programado de produção e parada elegível. É um indicador consolidado e não pode ser afirmado a partir de um único chamado.",
  technical: "Horas técnicas são apuradas a partir de atendimento e sessões válidas de mantenedores. Atuação simultânea não deve ser confundida com tempo de máquina.",
  return: "Taxa de retorno verifica a reincidência ou retorno à manutenção nos critérios do BI. Ser candidato não significa que houve retorno ou que a taxa será diferente de zero.",
} as const;

const CONTEXT_HELP = {
  origin: "Identifica como o chamado foi registrado. Sem fotografia de Grupo na abertura, não é possível afirmar se era botão direto ou registro antigo.",
  policy: "Conjunto de regras preservadas na abertura de um Grupo. Em registros antigos sem fotografia, o sistema não pode reconstituir a política original.",
  responsibility: "Responsabilidade de diagnóstico registrada no chamado. Não equivale automaticamente à equipe que contabilizará os indicadores.",
  classification: "Descrição da falha ou diagnóstico. O código original permanece no registro; sua interpretação deve respeitar as classificações cadastradas.",
  disposition: "Decisão analítica registrada para incluir ou excluir o chamado. A efetiva participação depende também dos demais critérios e do período.",
} as const;

function readableCode(code: string | null | undefined, kind: "responsibility"|"classification"|"disposition"|"nature"|"policy") {
  if (!code) return ui("Não informado");
  const labels: Record<string, string> = {
    maintenance: "Manutenção",
    production: "Produção",
    quality: "Qualidade",
    unassigned: "Não atribuída",
    mechanical_failure: "Falha mecânica",
    electrical_failure: "Falha elétrica",
    include: "Incluir na análise",
    exclude: "Excluir da análise",
    test: "Teste",
    false_call: "Chamado indevido",
    duplicate: "Duplicado",
    corrective_failure: "Falha corretiva",
    eligible: "Elegível conforme regra do Grupo",
    ineligible: "Não elegível conforme regra do Grupo",
  };
  void kind;
  return ui(labels[code] ?? code);
}

export function CallBiParticipationPanel({ call }: { call: BiTraceCall }) {
  const trace = buildBiCallTrace(call);
  const group = call.callReasonSnapshot;
  const labels = {
    operational: "BI operacional",
    mtta: "MTTA corretivo",
    mttr: "MTTR corretivo",
    mtbf: "MTBF programado",
    physical: "Parada física",
    availability: "Disponibilidade",
    technical: "Horas técnicas",
    return: "Taxa de retorno",
  } as const;
  const statuses: Record<BiTraceVerdict, string> = {
    excluded: "Não elegível",
    candidate: "Possível participação",
    needs_evidence: "Exige validação",
    recorded: "Há registros associados",
    unknown: "Não comprovado",
  };
  const stateText: Record<BiTraceVerdict, string> = {
    excluded: "Os critérios observados neste registro não sustentam sua candidatura para este indicador.",
    candidate: "Este registro apresenta condições iniciais; consulte o período e os filtros do BI para confirmar sua contagem.",
    needs_evidence: "Não é possível determinar a participação sem evidências complementares e as regras do período analisado.",
    recorded: "Há evidência associada ao chamado; o recorte do BI pode contabilizá-la de modo diferente.",
    unknown: "Os dados disponíveis não permitem confirmar participação nem afirmar ausência do evento.",
  };
  const facts = [
    { key: "origin", label: "Origem do chamado",
      value: group ? "Grupo de chamados" : "Origem sem registro de Grupo",
      explanation: CONTEXT_HELP.origin },
    { key: "policy", label: "Regra de BI na abertura",
      value: group
        ? [readableCode(group.nature,"nature"),readableCode(group.maintenanceKpiPolicy,"policy"),
           readableCode(group.analyticsDisposition,"disposition")].join(" · ")
        : "Regra original não comprovada",
      explanation: CONTEXT_HELP.policy },
    { key: "responsibility", label: "Responsabilidade registrada",
      value: readableCode(call.failureResponsibility,"responsibility"), explanation: CONTEXT_HELP.responsibility },
    { key: "classification", label: "Classificação da falha",
      value: readableCode(call.failureClassification,"classification"), explanation: CONTEXT_HELP.classification },
    { key: "disposition", label: "Tratamento analítico",
      value: readableCode(call.analyticsDisposition,"disposition"), explanation: CONTEXT_HELP.disposition },
  ] as const;
  return (
    <section className="rounded-xl border border-border bg-card p-4"
      aria-label={ui("Participação nos indicadores do BI")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold">{ui("Participação nos indicadores do BI")}</h3>
        <HistoryHelp title={ui("Como interpretar a participação no BI")}
          explanation={ui("Este painel descreve indícios e regras do chamado individual. Não calcula os KPIs e não confirma que o registro entrou nos resultados do BI. Para confirmar, consulte o período, a programação e os filtros do módulo BI.")}/>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {ui("Consulta individual: evidências do chamado, não resultado consolidado do BI.")}
      </p>
      <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {ui("Contexto e critérios registrados")}
      </h4>
      <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        {facts.map(fact => <div key={fact.key} className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
          <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{ui(fact.label)}</span>
            <HistoryHelp title={fact.label} explanation={fact.explanation}/>
          </dt>
          <dd className="mt-1 break-words font-semibold">{ui(fact.value)}</dd>
        </div>)}
        {group && <div className="rounded-lg border border-border bg-muted/20 p-3 sm:col-span-2">
          <dt className="text-xs text-muted-foreground">{ui("Grupo e opção registrados na abertura")}</dt>
          <dd className="mt-1 break-words font-semibold">
            {group.optionNameSnapshot} — {group.reasonNameSnapshot}
          </dd>
        </div>}
      </dl>
      <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {ui("Relação potencial com os indicadores")}
      </h4>
      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
        {trace.rows.map(row => <div key={row.key}
          className="min-w-0 rounded-lg border border-border bg-muted/10 p-3 text-sm">
          <dt className="flex items-center justify-between gap-2 font-semibold">
            <span>{ui(labels[row.key])}</span>
            <HistoryHelp title={labels[row.key]} explanation={KPI_HELP[row.key]}/>
          </dt>
          <dd className="mt-1 font-semibold text-foreground">{ui(statuses[row.verdict])}</dd>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ui(stateText[row.verdict])}</p>
        </div>)}
      </dl>
      <p className="mt-3 rounded-lg border border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
        {trace.groupDispositionExcluded
          ? ui("A regra do Grupo não permite presumir inclusão corretiva. Confira separadamente eventuais registros físicos.")
          : trace.callExcluded
            ? ui("Há indicação de cancelamento, teste ou exclusão analítica. Evidências físicas devem ser avaliadas separadamente.")
            : !trace.correctiveCandidate
              ? ui("Sem comprovação de enquadramento corretivo. Registros de parada e sessões técnicas são informações independentes.")
              : ui("Candidatura corretiva não equivale a participação confirmada nos KPIs do BI.")}
      </p>
    </section>
  );
}
