import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BarChart3, Factory, History, ListOrdered, Lock } from "lucide-react";
import { useModuleAccess } from "@/context/ModuleAccessProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { ModuleDefinition } from "@/types/modules";

const icons = { factory: Factory, chart: BarChart3, priority: ListOrdered };

/** Never infer authorization from missing server access data. */
const LOCKED_MODULES: readonly ModuleDefinition[] = [
  { id: "operational", name: "ANDON operacional",
    description: "Máquinas, chamados e atendimento em tempo real.",
    route: "/andon", icon: "factory",
    available: false, enabled: false, allowed: false, passwordRequired: false, authenticated: false },
  { id: "bi", name: "ANDON BI",
    description: "Indicadores, análises e confiabilidade industrial.",
    route: "/bi", icon: "chart",
    available: false, enabled: false, allowed: false, passwordRequired: false, authenticated: false },
  { id: "priorities", name: "Prioridades de produção",
    description: "Organização da sequência visual das máquinas.",
    route: "/machine-priorities", icon: "priority",
    available: false, enabled: false, allowed: false, passwordRequired: false, authenticated: false },
];

/**
 * Keep the three modules visible in the Hub, including those denied by the
 * logged-in user's central permissions. A denied module must not create a
 * Link or a click handler: access remains enforced on the API and routes.
 */
export function ModuleCards({
  onNavigate,
}: {
  onNavigate?: (module: ModuleDefinition) => boolean;
}) {
  const { access } = useModuleAccess();
  const { t } = useLanguage();
  const historyAllowed = access?.centralAccessEnabled === true &&
    access.globalHistory?.available === true &&
    access.globalHistory.allowed === true;
  const showHistory = access?.centralAccessEnabled === true;
  const modules = LOCKED_MODULES.map((fallback) =>
    access?.modules.find((module) => module.id === fallback.id) ?? fallback
  );
  return (
    <div className="grid gap-2.5 sm:gap-4 md:grid-cols-3">
      {modules.map((module) => {
        const Icon = icons[module.icon];
        const permitted = module.available && module.enabled && module.allowed;
        const deniedReason = !access
          ? t("Nenhuma informação de módulos disponível. Tente novamente.")
          : !module.available || !module.enabled
            ? t("Módulo indisponível nesta instalação.")
            : t("Acesso restrito ao perfil do usuário conectado.");
        const children = (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className={"inline-flex h-9 w-9 items-center justify-center rounded-xl sm:h-12 sm:w-12 " +
                (permitted ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              {permitted && !module.passwordRequired
                ? <ArrowUpRight className="h-5 w-5 text-primary" />
                : <Lock className={"h-5 w-5 " + (permitted ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />}
            </div>
            <h2 className="mt-2 text-lg font-black tracking-tight sm:mt-6 sm:text-xl">{t(module.name)}</h2>
            <p className="mt-1 text-sm leading-snug text-muted-foreground sm:mt-2 sm:leading-relaxed">
              {t(module.description)}
            </p>
            <p className={"mt-2 text-xs font-bold uppercase tracking-wide sm:mt-6 " +
              (permitted ? "text-primary" : "text-muted-foreground")}>
              {permitted
                ? t(module.passwordRequired ? "Entrar com credencial do módulo" : "Abrir módulo")
                : <span className="inline-flex items-center gap-2"><Lock className="h-3.5 w-3.5" aria-hidden="true" />{deniedReason}</span>}
            </p>
          </>
        );
        return permitted ? (
          <Link
            key={module.id}
            to={module.route}
            data-audit-action={`hub.open.${module.id}`}
            onClick={(event) => {
              if (onNavigate && !onNavigate(module)) event.preventDefault();
            }}
            className="block min-w-0 rounded-xl border border-border bg-card p-3 text-left sm:p-6 shadow-sm transition hover:border-primary/60 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {children}
          </Link>
        ) : (
          <div
            key={module.id}
            aria-disabled="true"
            title={deniedReason}
            className="block min-w-0 cursor-not-allowed rounded-xl border border-border/60 bg-card/60 p-3 text-left sm:p-6 opacity-55"
          >
            {children}
          </div>
        );
      })}
      {showHistory && (historyAllowed ? (
        <Link to="/history" data-audit-action="hub.open.history" className="block min-w-0 rounded-xl border border-border bg-card p-3 text-left sm:p-6 shadow-sm transition hover:border-primary/60 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl sm:h-12 sm:w-12 bg-primary/10 text-primary"><History className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" /></span>
            <ArrowUpRight className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <h2 className="mt-2 text-lg font-black tracking-tight sm:mt-6 sm:text-xl">{t("Histórico Global")}</h2>
          <p className="mt-1 text-sm leading-snug text-muted-foreground sm:mt-2 sm:leading-relaxed">{t("Chamados de todas as máquinas autorizadas, com filtros e consulta cronológica.")}</p>
          <p className="mt-2 text-xs font-bold uppercase tracking-wide text-primary sm:mt-6">{t("Abrir módulo")}</p>
        </Link>
      ) : (
        <div aria-disabled="true" title={t(access?.globalHistory?.available
          ? "Acesso restrito ao perfil do usuário conectado." : "Módulo indisponível nesta instalação.")}
          className="block min-w-0 cursor-not-allowed rounded-xl border border-border/60 bg-card/60 p-3 text-left sm:p-6 opacity-55">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl sm:h-12 sm:w-12 bg-muted text-muted-foreground"><History className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" /></span>
            <Lock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="mt-2 text-lg font-black tracking-tight sm:mt-6 sm:text-xl">{t("Histórico Global")}</h2>
          <p className="mt-1 text-sm leading-snug text-muted-foreground sm:mt-2 sm:leading-relaxed">{t("Chamados de todas as máquinas autorizadas, com filtros e consulta cronológica.")}</p>
          <p className="mt-2 inline-flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground sm:mt-6"><Lock className="h-3.5 w-3.5" />{t(access?.globalHistory?.available
            ? "Acesso restrito ao perfil do usuário conectado." : "Em homologação")}</p>
        </div>
      ))}

    </div>
  );
}
