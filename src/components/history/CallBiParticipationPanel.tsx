import { ui } from "@/i18n/translate";
import { HistoryInfoButton } from "@/components/history/HistoryInfoButton";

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

type MetricKey = ReturnType<typeof buildBiCallTrace>["rows"][number]["key"];

const metricCopy: Record<MetricKey, { title: string; meaning: string; rule: string }> = {
  operational: {
    title: "BI operacional",
    meaning: "Organiza chamados operacionais segundo os filtros e políticas da análise.",
    rule: "Este registro pode aparecer nos relatórios operacionais; a inclusão final depende das regras e do período selecionado no BI.",
  },
  mtta: {
    title: "MTTA corretivo",
    meaning: "Tempo médio entre a abertura e o primeiro atendimento de chamados corretivos elegíveis.",
    rule: "Um horário de atendimento registrado ajuda a comprovar o evento, mas a amostra válida é determinada no BI.",
  },
  mttr: {
    title: "MTTR corretivo",
    meaning: "Tempo médio de reparo de ocorrências corretivas elegíveis atribuíveis à manutenção.",
    rule: "Para participar, o BI ainda verifica encerramento, responsabilidade, causalidade, período e filtros. Esta ficha não calcula o MTTR.",
  },
  mtbf: {
    title: "MTBF programado",
    meaning: "Tempo médio de operação programada entre falhas elegíveis da máquina.",
    rule: "Exige falhas confirmadas, histórico de produção programada e recorte válido; um chamado isolado não determina o MTBF.",
  },
  physical: {
    title: "Parada física",
    meaning: "Indica episódios de falha ou parada física associados a este chamado.",
    rule: "A existência de registros não significa que todo o intervalo será contabilizado como downtime no BI.",
  },
  availability: {
    title: "Disponibilidade",
    meaning: "Percentual de tempo em que a máquina esteve disponível durante a produção programada.",
    rule: "Depende da programação, dos intervalos reais de parada e do período analisado. Não é calculada diretamente por este chamado.",
  },
  technical: {
    title: "Horas técnicas",
    meaning: "Tempo de atuação dos mantenedores registrado em sessões de atendimento ou acompanhamento.",
    rule: "Sessões simultâneas representam esforço individual e não devem ser somadas como tempo parado da máquina.",
  },
  return: {
    title: "Taxa de retorno",
    meaning: "Participação de chamados elegíveis que exigiram retorno à manutenção após uma conclusão.",
    rule: "Uma candidatura não comprova retorno. O percentual só pode ser calculado com numerador e denominador válidos no BI.",
  },
};

const verdictCopy: Record<BiTraceVerdict, string> = {
  excluded: "Fora da candidatura",
  candidate: "Possível participação",
  needs_evidence: "A confirmar no BI",
  recorded: "Evidência registrada",
  unknown: "Não comprovado",
};

function readable(code?: string | null) {
  if (!code) return "—";
  const values: Record<string, string> = {
    maintenance: "Manutenção", production: "Produção", quality: "Qualidade",
    process: "Processos", leadership: "Liderança", unassigned: "Não atribuída",
    mechanical_failure: "Falha mecânica", electrical_failure: "Falha elétrica",
    include: "Incluir (política registrada)", excluded: "Excluir (política registrada)",
    exclude: "Excluir (política registrada)", test: "Teste",
    false_call: "Chamado indevido", duplicate: "Duplicado",
    corrective_failure: "Falha corretiva", planned_setup: "Setup planejado",
    eligible: "Elegível na configuração", ineligible: "Fora do KPI corretivo",
  };
  return ui(values[code] ?? code);
}

function reasonForVerdict(key: MetricKey, verdict: BiTraceVerdict, trace: ReturnType<typeof buildBiCallTrace>): string {
  if (verdict === "excluded") {
    if (trace.callExcluded) return "O chamado está cancelado, é de teste ou possui marcação de exclusão analítica.";
    if (key === "mtta" || key === "mttr" || key === "mtbf" || key === "return")
      return "A origem ou a responsabilidade registrada não atende aos critérios corretivos iniciais.";
    return "O registro não atende à candidatura deste indicador.";
  }
  if (verdict === "recorded") return key === "physical"
    ? "Há episódios físicos vinculados ao chamado. O BI determina quais intervalos entram no cálculo."
    : "Há tempo ou sessões técnicas registrados. A contabilização depende do recorte e da qualidade dos dados.";
  if (verdict === "candidate") return key === "mtta"
    ? "Existe horário de primeiro atendimento; os demais critérios são conferidos no BI."
    : key === "return"
      ? "Chamado corretivo concluído com manutenção confirmada; o retorno efetivo precisa ser verificado."
      : "Sem exclusão estrutural detectada; o BI ainda precisa confirmar o recorte e as políticas.";
  if (verdict === "needs_evidence") return key === "availability"
    ? "São necessários períodos de produção e paradas confiáveis para calcular a disponibilidade."
    : key === "mtta"
      ? "Não há horário suficiente para confirmar o tempo até o primeiro atendimento."
      : "São necessárias evidências, causalidade ou filtros adicionais antes da contabilização.";
  return "As informações disponíveis neste chamado não comprovam a participação no indicador.";
}

export function CallBiParticipationPanel({ call }: { call: BiTraceCall }) {
  const trace = buildBiCallTrace(call);
  const group = call.callReasonSnapshot;
  const fields = [
    {
      key: "opening", title: "Origem do chamado",
      value: group
        ? [group.optionNameSnapshot, group.reasonNameSnapshot].filter(Boolean).join(" / ")
        : ui("Sem identificação de Grupo na abertura"),
      explanation: "Identifica a origem registrada no momento da abertura. Sem registro de Grupo, não é possível afirmar se foi botão direto ou um chamado legado.",
    },
    {
      key: "policy", title: "Regra de BI na abertura",
      value: group
        ? [readable(group.nature), readable(group.maintenanceKpiPolicy), readable(group.analyticsDisposition)].join(" · ")
        : ui("Regra original não comprovada"),
      explanation: "A configuração do Grupo é uma fotografia da abertura; ela não comprova, sozinha, que o chamado entrou nos cálculos.",
    },
    {
      key: "responsibility", title: "Responsável apurado",
      value: call.failureResponsibility ? readable(call.failureResponsibility) : ui("Responsabilidade não informada"),
      explanation: "Responsabilidade registrada na análise final da falha. A atribuição a uma área não garante elegibilidade em todos os indicadores.",
    },
    {
      key: "diagnosis", title: "Classificação da falha",
      value: readable(call.failureClassification),
      explanation: "Diagnóstico registrado para este chamado. A classificação pode ser revisada e precisa ser interpretada conforme a política do BI.",
    },
    {
      key: "disposition", title: "Tratamento analítico",
      value: call.analyticsDisposition ? readable(call.analyticsDisposition) : ui("Tratamento não informado"),
      explanation: "Política analítica registrada no chamado. Incluir significa uma orientação de classificação, não confirmação de contabilização no período.",
    },
  ] as const;
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-label={ui("Participação nos indicadores do BI")}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold">{ui("Participação nos indicadores do BI")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {ui("Esta ficha mostra indícios do chamado. Apenas o BI confirma a contabilização após aplicar período, filtros e regras.")}
          </p>
        </div>
        <HistoryInfoButton title={"Participação nos indicadores do BI"}
          description={"O Histórico Global explica como este chamado pode se relacionar com os indicadores; não é um relatório de KPIs calculados."}
          detail={"Candidato, evidência registrada e a confirmar não significam participação efetiva. Consulte os indicadores agregados no módulo BI."} />
      </header>
      <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-muted-foreground">{ui("Contexto registrado do chamado")}</h4>
      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
        {fields.map(field => <div key={field.key} className="min-w-0 rounded-lg border border-border bg-muted/15 p-3">
          <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{ui(field.title)}</span>
            <HistoryInfoButton title={field.title} description={field.explanation} />
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold">{field.value}</dd>
        </div>)}
      </dl>
      <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-muted-foreground">{ui("Possível relação com cada indicador")}</h4>
      <p className="mt-1 text-xs text-muted-foreground">{ui("Status de evidência individual, não resultado ou percentual consolidado.")}</p>
      <dl className="mt-2 grid gap-2 lg:grid-cols-2">
        {trace.rows.map(row => {
          const info = metricCopy[row.key];
          const reason = reasonForVerdict(row.key, row.verdict, trace);
          return <div key={row.key} className="min-w-0 rounded-lg border border-border bg-muted/10 p-3">
            <dt className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">{ui(info.title)}</span>
              <HistoryInfoButton title={info.title} description={info.meaning} detail={info.rule} />
            </dt>
            <dd>
              <p className="mt-1 text-xs font-semibold text-foreground">{ui(verdictCopy[row.verdict])}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ui(reason)}</p>
            </dd>
          </div>;
        })}
      </dl>
      <p role="note" className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
        {trace.groupDispositionExcluded
          ? ui("A política do Grupo restringe a candidatura corretiva; verificar a participação operacional no BI.")
          : trace.callExcluded
            ? ui("Este chamado tem sinalização de cancelamento, teste ou exclusão analítica.")
            : !trace.correctiveCandidate
              ? ui("Sem candidatura corretiva, registros físicos e técnicos ainda podem ser relevantes para outras análises.")
              : ui("A candidatura corretiva não comprova participação efetiva em MTTR, MTBF ou outros KPIs.")}
      </p>
    </section>
  );
}
