import { systemMessage, ui } from "@/i18n/translate";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LayoutGrid, LogOut, ScrollText, Settings } from "lucide-react";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import { AppInstallButton } from "@/components/layout/AppInstall";
import { ModuleCards } from "@/components/layout/ModuleCards";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useModuleAccess } from "@/context/ModuleAccessProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { HubIdentityPanel } from "@/components/security/HubIdentityPanel";
import { HubAuditPanel } from "@/components/security/HubAuditPanel";
import { AdminLoginModal } from "@/components/settings/AdminLoginModal";
import { isAdminAuthenticated } from "@/services/adminAuthService";
import { getSystemSettings } from "@/services/systemSettingsService";
import { CONFIGURED_DATA_MODE } from "@/config/dataMode";
import { getAdminAuthStatus, type AdminAuthStatus } from "@/services/adminAuthService";
import { InitialAdminSetup } from "@/components/security/InitialAdminSetup";
import { accessRequest, type AccessState } from "@/services/accessService";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getSafeHubHttpsUrl } from "@/utils/secureHubEntry";
import { withHubTransientRetry } from "@/services/hubTransitionRetry";
import { toast } from "@/i18n/toast";

export function HubPage() {
  const { access, error, checking, refresh } = useModuleAccess();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const centralIdentityRequired = access?.centralAccessEnabled === true &&
    (!access.workstation.active || access.workstation.pendingApproval ||
      access.principal?.purpose !== "normal");
  // The server has no access to the browser's saved locale. Keep the first
  // hydration frame deterministic, then translate after the client mounts.
  const [clientHydrated, setClientHydrated] = useState(false);
  useEffect(() => { setClientHydrated(true); }, []);
  // Browser address-bar shortcuts often choose HTTP while the notebook API
  // intentionally accepts HTTPS only. Show the secure URL rather than
  // misdiagnosing a transport mismatch as a broken Admin configuration.
  // Do not automatically redirect: legacy HTTP deployments still exist.
  const secureHubUrl = getSafeHubHttpsUrl(
    typeof window !== "undefined" ? window.location : null,
  );
  const [initialStatus, setInitialStatus] = useState<AdminAuthStatus | null>(null);
  const [initialStatusError, setInitialStatusError] = useState("");
  const [initialStatusPending, setInitialStatusPending] = useState(
    CONFIGURED_DATA_MODE === "api",
  );
  const refreshInitialStatus = async () => {
    if (CONFIGURED_DATA_MODE !== "api") return;
    setInitialStatusPending(true);
    try {
      // A short transient failure during route navigation is not a real
      // first-run configuration failure. No cached status grants access.
      setInitialStatus(await withHubTransientRetry(getAdminAuthStatus));
      setInitialStatusError("");
    } catch {
      setInitialStatusError(ui("Não foi possível verificar a configuração administrativa inicial."));
    } finally {
      setInitialStatusPending(false);
    }
  };
  useEffect(() => {
    void refreshInitialStatus();
  }, []);

  const [identity, setIdentity] = useState({ clientName: "", clientUnit: "" });
  useEffect(() => {
    let mounted = true;
    void getSystemSettings().then((settings) => {
      if (mounted) setIdentity({ clientName: settings.clientName, clientUnit: settings.clientUnit });
    }).catch(() => { /* Keep explicit default rather than inventing new values. */ });
    return () => { mounted = false; };
  }, []);
  const endOwnCentralSession = async () => {
    if (logoutBusy || !access?.centralAccessEnabled || !access.principal) return;
    setLogoutBusy(true);
    setLogoutError("");
    try {
      // A refreshed browser session may have an HttpOnly cookie but no CSRF
      // token in memory yet. Retrieve server-bound CSRF before the mutation.
      const current = await accessRequest<AccessState>("/session");
      if (current.principal?.purpose !== "normal" ||
          current.principal.userId !== access.principal.userId)
        throw new Error("authentication_required");
      await accessRequest("/logout", "POST", {});
      await refresh();
    } catch (cause) {
      setLogoutError(cause instanceof Error ? systemMessage(cause.message) : ui("Não foi possível encerrar a sessão."));
    } finally {
      setLogoutBusy(false);
    }
  };
  const enterAdministration = () => {
    if (access?.centralAccessEnabled) {
      // Secure HttpOnly central session cookies cannot authenticate over HTTP.
      if (window.location.protocol !== "https:") {
        toast.error(ui("A autenticação central exige HTTPS. Abra o Hub pelo endereço seguro configurado."));
        return;
      }
      // Never open the restricted route just to show an access-denied page
      // when the Hub already knows there is no authenticated central user.
      if (!access.principal || access.principal.purpose !== "normal") {
        toast.error(ui("Identifique-se para acessar o Hub"));
        return;
      }
      // Manager read-only vs Admin is decided from GET /session on the route;
      // no role display label or local flag may grant privileged content.
      void navigate({ to: "/hub/admin" });
    } else if (isAdminAuthenticated()) {
      void navigate({ to: "/hub/admin" });
    } else {
      setAdminLoginOpen(true);
    }
  };
  if (CONFIGURED_DATA_MODE === "api") {
    if (initialStatusPending) return (
      <main className="min-h-dvh bg-background p-6 text-foreground">
        <section role="status" aria-live="polite" className="mx-auto max-w-6xl space-y-5 py-6">
          <p className="text-sm font-semibold text-muted-foreground">
            {clientHydrated
              ? ui("Verificando a configuração inicial do administrador...")
              : "Verificando a configuração inicial do administrador..."}
          </p>
          <div className="grid gap-4 md:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-4 rounded-xl border border-border bg-card p-6">
                <Skeleton className="h-10 w-10 motion-reduce:animate-none" />
                <Skeleton className="h-6 w-3/4 motion-reduce:animate-none" />
                <Skeleton className="h-4 w-full motion-reduce:animate-none" />
              </div>
            ))}
          </div>
        </section>
      </main>
    );
    if (initialStatusError || !initialStatus) return (
      <main className="min-h-dvh bg-background p-6 text-foreground">
        <div role="alert">{secureHubUrl
          ? ui("Este navegador abriu o ANDON por HTTP. Se o servidor utiliza HTTPS, abra o endereço seguro abaixo.")
          : initialStatusError || ui("Configuração inicial indisponível.")}</div>
        {secureHubUrl && (
          <a href={secureHubUrl}
            className="mt-4 inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground"
            aria-label={ui("Abrir Hub em HTTPS")}>
            {ui("Abrir Hub em HTTPS")}
          </a>
        )}
        <Button className="mt-4" variant={secureHubUrl ? "outline" : "default"}
          onClick={() => void refreshInitialStatus()}>
          {ui("Tentar novamente")}
        </Button>
        <AppInstallButton variant="inline" />
      </main>
    );
    if (!initialStatus.passwordConfigured) return (
      <InitialAdminSetup status={initialStatus} onComplete={async () => {
        await refreshInitialStatus();
        await refresh();
      }} />
    );
  }
  return (
    <main className="andon-screen-enter min-h-dvh bg-background p-3 text-foreground sm:p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-4 md:space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 sm:gap-4 sm:pb-5">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-3 text-primary">
              <LayoutGrid className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {ui("ANDON WEB INDUSTRIAL")}
              </p>
              <h1 className="text-2xl font-black">{ui("HUB")}</h1>
              {identity.clientName && <p className="text-xs text-muted-foreground">{identity.clientName}{identity.clientUnit ? ` · ${identity.clientUnit}` : ""}</p>}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <LanguageSelector mobileCompact />
            {access?.centralAccessEnabled && access.audit?.read && (
              <Button type="button" variant="outline" size="icon"
                data-audit-action="audit.open"
                aria-label={ui("Abrir central de auditoria")} title={ui("Abrir central de auditoria")}
                onClick={() => setAuditOpen(true)}>
                <ScrollText className="h-5 w-5" aria-hidden="true" />
              </Button>
            )}

            <Button variant="outline" className="min-h-11 gap-1.5 px-2 sm:min-h-9 sm:px-4" aria-label={t("Administração do Hub")} data-audit-action="hub.open.administration" onClick={enterAdministration}>
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span className="sm:hidden">{t("Administração")}</span>
              <span className="hidden sm:inline">{t("Administração do Hub")}</span>
            </Button>
            {access?.centralAccessEnabled && access.principal?.purpose === "normal" && (
              <Button variant="outline" disabled={logoutBusy} data-audit-action="hub.logout"
                aria-label={ui("Sair desta sessão")} title={ui("Sair desta sessão")}
                onClick={() => void endOwnCentralSession()}>
                <LogOut className="h-4 w-4 sm:mr-2" aria-hidden="true" />
                <span className="hidden sm:inline">{ui("Sair")}</span>
              </Button>
            )}
          </div>
        </header>
        {logoutError && <p role="alert" className="text-sm text-danger">{logoutError}</p>}
        <section className="space-y-1.5 py-1.5 sm:space-y-3 sm:py-4">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            {t("Central de módulos")}
          </p>
          <h2 className="text-xl font-black tracking-tight sm:text-3xl md:text-4xl">
            {t("Selecione seu módulo de trabalho")}
          </h2>
          <p className="max-w-2xl text-muted-foreground">
            {t("Operação, indicadores e prioridades em um só lugar.")}
          </p>
        </section>
        {!centralIdentityRequired && <AppInstallButton />}
        {checking && (
          <section
            role="status"
            aria-label={t("Carregando módulos e permissões...")}
            className="space-y-3"
          >
            <p className="text-sm text-muted-foreground">
              {t("Carregando módulos e permissões...")}
            </p>
            <div className="grid gap-4 md:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-6">
                  <Skeleton className="h-12 w-12 rounded-xl motion-reduce:animate-none" />
                  <Skeleton className="h-6 w-3/4 motion-reduce:animate-none" />
                  <Skeleton className="h-4 w-full motion-reduce:animate-none" />
                  <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          </section>
        )}
        {!checking && !access && (
          <div role={error ? "alert" : "status"} className="space-y-3 rounded-xl border border-border bg-card p-6">
            <p>{error ? systemMessage(error) : t("Nenhuma informação de acesso disponível.")}</p>
            <Button onClick={() => void refresh()}>{t("Verificar novamente")}</Button>
            <ModuleCards />
          </div>
        )}
        {!checking && access && (
          <>
            {!access.centralAccessEnabled && !access.workstation.active && (
              <p role="alert" className="text-danger">
                {t(
                  access.workstation.pendingApproval
                    ? "Workstation aguardando aprovação do administrador do Hub."
                    : "Solicite ao administrador a liberação desta workstation.",
                )}
              </p>
            )}
            <ModuleCards />
            {access.centralAccessEnabled && (
              <Dialog open={centralIdentityRequired}>
                <DialogContent
                  hideDefaultClose
                  className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto border-0 bg-transparent p-0 shadow-2xl"
                  onEscapeKeyDown={(event) => event.preventDefault()}
                  onInteractOutside={(event) => event.preventDefault()}
                >
                  <DialogTitle className="sr-only">{ui("Identifique-se para acessar o Hub")}</DialogTitle>
                  <DialogDescription className="sr-only">
                    {ui("Autenticação necessária para liberar os módulos autorizados nesta workstation.")}
                  </DialogDescription>
                  <div className="flex justify-end gap-2 px-1 pt-1" aria-label={ui("Idioma da interface")}>
                    <LanguageSelector compact />
                  </div>
                  <HubIdentityPanel access={access} onChanged={refresh} />
                  <AppInstallButton variant="inline" />
                </DialogContent>
              </Dialog>
            )}
            <footer className="flex flex-wrap justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
              <span>
                {t("Workstation")}: {access.workstation.name || access.workstation.id.slice(-8)}
              </span>
              <span>{t("Permissões administradas pelo Hub")}</span>
              {access.principal && (
                <span>
                  {t("Acesso")}: {access.principal.roleLabel} · {access.principal.displayName}
                </span>
              )}
              {access.principal?.purpose === "normal" &&
                access.principal.sessionPolicy === "persistent" && (
                  <span role="status" className={access.principal.persistentOperational
                    ? "font-bold text-success" : "font-bold text-warning"}>
                    {ui(access.principal.persistentOperational
                      ? "Sessão sem expiração confirmada pelo servidor"
                      : "Sessão sem expiração não ativada — confira a workstation e entre novamente")}
                  </span>
                )}
            </footer>
          </>
        )}
        {access?.centralAccessEnabled && access.audit?.read && (
          <HubAuditPanel open={auditOpen} onOpenChange={setAuditOpen}
            canExport={access.audit.export} />
        )}
        {!access?.centralAccessEnabled && <AdminLoginModal
          open={adminLoginOpen}
          onOpenChange={setAdminLoginOpen}
          onSuccess={() => { void navigate({ to: "/hub/admin" }); }}
        />}
      </div>
    </main>
  );
}
