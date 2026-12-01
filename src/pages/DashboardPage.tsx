import { ui } from "@/i18n/translate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAndon } from "@/context/AndonProvider";
import { StatusSummaryBar } from "@/components/layout/StatusSummaryBar";
import { LanguageSelector } from "@/components/layout/LanguageSelector";
import { ModuleNavigation } from "@/components/layout/ModuleNavigation";
import { AudioPlaybackRecovery } from "@/components/common/AudioPlaybackRecovery";
import { useModuleAccess } from "@/context/ModuleAccessProvider";
import { useLanguage } from "@/i18n/LanguageProvider";
import { MachineGrid } from "@/components/machines/MachineGrid";
import { Skeleton } from "@/components/ui/skeleton";
import { BigButton } from "@/components/common/BigButton";
import { ClockDisplay } from "@/components/common/ClockDisplay";
import { stopAndonSound, unlockAudio } from "@/services/soundService";
import { Volume2, VolumeX, Settings, Eye } from "lucide-react";
import { DASHBOARD_ATTENTION_STORAGE_KEY, parseDashboardAttentionMode, type DashboardAttentionMode } from "@/theme/dashboardAttentionMode";
import { accessRequest, type AccessState } from "@/services/accessService";
import { AdminLoginModal } from "@/components/settings/AdminLoginModal";
import { isAdminAuthenticated } from "@/services/adminAuthService";
import { refreshMachineScreenLock } from "@/services/machineScreenLockService";
import { toast } from "@/i18n/toast";
import { registerCurrentWorkstation } from "@/services/workstationService";
import { useAndonOpenCallSound } from "@/hooks/useAndonOpenCallSound";
import {
  getSystemSettings,
  SYSTEM_SETTINGS_CHANGED_EVENT,
} from "@/services/systemSettingsService";
import {
  readBrowserDashboardSoundState,
  updateBrowserDashboardSoundState,
} from "@/services/dashboardBrowserSoundState";
import type { DashboardMachineOrderMode, SystemSettings } from "@/types/systemSettings";
import {
  DEFAULT_DASHBOARD_SOUND_ACTIVE_DURATION_MINUTES,
  DEFAULT_DASHBOARD_SOUND_MUTE_DURATION_MINUTES,
  getKnownRealCallIds,
  hasDashboardAlertingCall,
  hasNewRealCall,
  hasRealCallOpenedAfter,
  startDashboardSoundActiveTimer,
  startDashboardSoundMuteDeadlineTimer,
} from "@/utils/dashboardSoundMuteUtils";

export function DashboardPage() {
  const {
    machines,
    initialSnapshotState,
    calls,
    settings,
    soundConfigs,
    audioUnlocked,
    audioPlaybackBlocked,
    setAudioUnlocked,
  } = useAndon();

  const navigate = useNavigate();
  const { t } = useLanguage();
  // SSR-safe dark-factory dashboard stays discreet until browser preferences load.
  const [attentionMode, setAttentionMode] = useState<DashboardAttentionMode>("discreet");
  useEffect(() => {
    try {
      setAttentionMode(parseDashboardAttentionMode(
        window.localStorage.getItem(DASHBOARD_ATTENTION_STORAGE_KEY),
      ));
    } catch {
      setAttentionMode("discreet");
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === DASHBOARD_ATTENTION_STORAGE_KEY || event.key === null)
        setAttentionMode(parseDashboardAttentionMode(event.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const toggleAttentionMode = () => {
    const next: DashboardAttentionMode = attentionMode === "discreet" ? "highlighted" : "discreet";
    setAttentionMode(next);
    try {
      window.localStorage.setItem(DASHBOARD_ATTENTION_STORAGE_KEY, next);
    } catch {
      // In-memory selection still works for kiosk browsers without storage.
    }
  };

  const { access } = useModuleAccess();
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [dashboardSoundMuted, setDashboardSoundMuted] = useState(false);
  const [dashboardSoundStateLoaded, setDashboardSoundStateLoaded] = useState(false);
  const [dashboardSoundSyncing, setDashboardSoundSyncing] = useState(false);
  const [dashboardMachineOrderMode, setDashboardMachineOrderMode] =
    useState<DashboardMachineOrderMode>("default");
  const [priorityHighlightCount, setPriorityHighlightCount] = useState(5);
  const [dashboardMuteTimerEnabled, setDashboardMuteTimerEnabled] = useState(false);
  const [dashboardMuteDurationMinutes, setDashboardMuteDurationMinutes] = useState(
    DEFAULT_DASHBOARD_SOUND_MUTE_DURATION_MINUTES,
  );
  const [dashboardAutoMuteTimerEnabled, setDashboardAutoMuteTimerEnabled] = useState(false);
  const [dashboardActiveDurationMinutes, setDashboardActiveDurationMinutes] = useState(
    DEFAULT_DASHBOARD_SOUND_ACTIVE_DURATION_MINUTES,
  );
  const muteTimerCancelRef = useRef<(() => void) | null>(null);
  const activeTimerCancelRef = useRef<(() => void) | null>(null);
  const dashboardMutedAtRef = useRef<string | null>(null);
  const dashboardMuteReasonRef = useRef<"manual" | "auto" | null>(null);
  const knownCallsAtMuteRef = useRef<ReadonlySet<string> | null>(null);
  const currentCallsRef = useRef(calls);
  const reactivatingRef = useRef(false);
  currentCallsRef.current = calls;

  const hasDashboardAlertCall = useMemo(
    () => settings.soundsEnabled && hasDashboardAlertingCall(calls, machines, soundConfigs),
    [calls, machines, settings.soundsEnabled, soundConfigs],
  );

  useAndonOpenCallSound({
    calls,
    machines,
    settings,
    soundConfigs,
    audioUnlocked: audioUnlocked && dashboardSoundStateLoaded && !dashboardSoundMuted,
    soundScope: "dashboard",
  });

  const cancelDashboardMuteTimer = useCallback(() => {
    muteTimerCancelRef.current?.();
    muteTimerCancelRef.current = null;
  }, []);

  const cancelDashboardActiveTimer = useCallback(() => {
    activeTimerCancelRef.current?.();
    activeTimerCancelRef.current = null;
  }, []);

  const persistDashboardSoundMuted = useCallback(
    async (muted: boolean, reason: "manual" | "auto" = "manual") => {
      setDashboardSoundSyncing(true);
      try {
        // R12-04G2: browser audio is always local, in central AND legacy modes.
        // The optional external siren/mini-PC GPIO has its own shared API; it
        // cannot block or change this workstation's speaker preference.
        return updateBrowserDashboardSoundState(
          muted, reason, dashboardMuteTimerEnabled, dashboardMuteDurationMinutes,
        );
      } catch {
        toast.error("Não foi possível atualizar o som deste navegador.");
        return null;
      } finally {
        setDashboardSoundSyncing(false);
      }
    },
    [dashboardMuteTimerEnabled, dashboardMuteDurationMinutes],
  );

  const reactivateDashboardSound = useCallback(
    async (message?: string) => {
      if (reactivatingRef.current) return false;
      reactivatingRef.current = true;

      try {
        const synced = await persistDashboardSoundMuted(false);
        if (!synced) return false;

        cancelDashboardMuteTimer();
        cancelDashboardActiveTimer();
        dashboardMutedAtRef.current = null;
        dashboardMuteReasonRef.current = null;
        knownCallsAtMuteRef.current = null;
        setDashboardSoundMuted(false);
        if (message) toast.success(message);
        return true;
      } finally {
        reactivatingRef.current = false;
      }
    },
    [cancelDashboardActiveTimer, cancelDashboardMuteTimer, persistDashboardSoundMuted],
  );

  const muteDashboardSound = useCallback(
    async (reason: "manual" | "auto", message?: string) => {
      cancelDashboardActiveTimer();
      cancelDashboardMuteTimer();
      dashboardMuteReasonRef.current = reason;
      // Captura os chamados conhecidos no instante do mute. Qualquer ID novo,
      // inclusive de setor dinâmico ou já atendido, interrompe o silêncio.
      knownCallsAtMuteRef.current = getKnownRealCallIds(currentCallsRef.current);
      setDashboardSoundMuted(true);
      stopAndonSound(undefined, "dashboard");

      const synced = await persistDashboardSoundMuted(true, reason);
      if (!synced) {
        dashboardMutedAtRef.current = null;
        dashboardMuteReasonRef.current = null;
        knownCallsAtMuteRef.current = null;
        setDashboardSoundMuted(false);
        return false;
      }

      dashboardMutedAtRef.current = synced.mutedAt;
      dashboardMuteReasonRef.current = synced.reason ?? reason;
      muteTimerCancelRef.current = startDashboardSoundMuteDeadlineTimer(synced.mutedUntil, () => {
        muteTimerCancelRef.current = null;
        void reactivateDashboardSound(
          reason === "auto"
            ? ui("Tempo de silêncio encerrado — ciclo do alarme reativado")
            : ui("Tempo de silêncio encerrado — som do dashboard reativado"),
        );
      });

      if (message) toast.success(message);
      return true;
    },
    [
      cancelDashboardActiveTimer,
      cancelDashboardMuteTimer,
      persistDashboardSoundMuted,
      reactivateDashboardSound,
    ],
  );

  useEffect(() => {
    let cancelled = false;

    const applySettings = (systemSettings: SystemSettings) => {
      setDashboardMuteTimerEnabled(systemSettings.dashboardSoundMuteTimerEnabled);
      setDashboardMuteDurationMinutes(systemSettings.dashboardSoundMuteDurationMinutes);
      setDashboardAutoMuteTimerEnabled(systemSettings.dashboardSoundAutoMuteTimerEnabled);
      setDashboardActiveDurationMinutes(systemSettings.dashboardSoundActiveDurationMinutes);
      setDashboardMachineOrderMode(
        systemSettings.dashboardMachineOrderMode === "priority" ? "priority" : "default",
      );
      setPriorityHighlightCount(typeof systemSettings.priorityHighlightCount === "number" &&
        Number.isInteger(systemSettings.priorityHighlightCount) &&
        systemSettings.priorityHighlightCount >= 1 ? systemSettings.priorityHighlightCount : 5);
    };
    const handleSettingsChanged = (event: Event) => {
      applySettings((event as CustomEvent<SystemSettings>).detail);
    };

    void getSystemSettings()
      .then((systemSettings) => {
        if (!cancelled) applySettings(systemSettings);
      })
      .catch(() => {
        // Defaults preservam as configuracoes locais se a leitura falhar.
      });

    // Local browser mute never reads the optional siren's shared server state,
    // even if the Hub/central access flag has not loaded yet.
    const readMute = Promise.resolve(readBrowserDashboardSoundState());
    void readMute
      .then((soundState) => {
        if (cancelled) return;

        cancelDashboardMuteTimer();
        dashboardMutedAtRef.current = soundState.mutedAt;
        dashboardMuteReasonRef.current = soundState.reason;
        knownCallsAtMuteRef.current = null; // timestamp retained across reloads
        setDashboardSoundMuted(soundState.muted);

        if (soundState.muted) {
          stopAndonSound(undefined, "dashboard");
          muteTimerCancelRef.current = startDashboardSoundMuteDeadlineTimer(
            soundState.mutedUntil,
            () => {
              muteTimerCancelRef.current = null;
              void reactivateDashboardSound(
                soundState.reason === "auto"
                  ? ui("Tempo de silêncio encerrado — ciclo do alarme reativado")
                  : ui("Tempo de silêncio encerrado — som do dashboard reativado"),
              );
            },
          );
        }

        setDashboardSoundStateLoaded(true);
      })
      .catch(() => {
        // Falha aberta: preserva o alarme em vez de manter o Dashboard silencioso indefinidamente.
        if (!cancelled) setDashboardSoundStateLoaded(true);
      });

    window.addEventListener(SYSTEM_SETTINGS_CHANGED_EVENT, handleSettingsChanged);

    // Cross-workstation priority count updates are reflected without page reload.
    // Poll ONLY the read-only highlight count, never overwrite local sound/mute.
    const prioritySync = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void getSystemSettings().then((latest) => {
        if (!cancelled && typeof latest.priorityHighlightCount === "number" &&
            Number.isInteger(latest.priorityHighlightCount) && latest.priorityHighlightCount >= 1) setPriorityHighlightCount(latest.priorityHighlightCount);
      }).catch(() => { /* Retain the last verified count until the API recovers. */ });
    }, 20_000);
    return () => {
      window.clearInterval(prioritySync);
      cancelled = true;
      window.removeEventListener(SYSTEM_SETTINGS_CHANGED_EVENT, handleSettingsChanged);
    };
  }, []);

  useEffect(
    () => () => {
      cancelDashboardMuteTimer();
      cancelDashboardActiveTimer();
    },
    [cancelDashboardActiveTimer, cancelDashboardMuteTimer],
  );

  useEffect(() => {
    if (!dashboardSoundStateLoaded || !dashboardSoundMuted || dashboardSoundSyncing) return;

    const newCallId =
      knownCallsAtMuteRef.current !== null && hasNewRealCall(knownCallsAtMuteRef.current, calls);
    const openedAfterMute = hasRealCallOpenedAfter(calls, dashboardMutedAtRef.current);
    if (!newCallId && !openedAfterMute) return;

    void reactivateDashboardSound(ui("Novo chamado recebido — som do dashboard reativado"));
  }, [
    calls,
    dashboardSoundMuted,
    dashboardSoundStateLoaded,
    dashboardSoundSyncing,
    reactivateDashboardSound,
  ]);

  useEffect(() => {
    cancelDashboardActiveTimer();

    if (
      !audioUnlocked ||
      !dashboardSoundStateLoaded ||
      dashboardSoundMuted ||
      !dashboardAutoMuteTimerEnabled ||
      !hasDashboardAlertCall
    ) {
      return;
    }

    activeTimerCancelRef.current = startDashboardSoundActiveTimer(
      true,
      dashboardActiveDurationMinutes,
      () => {
        activeTimerCancelRef.current = null;
        void muteDashboardSound(
          "auto",
          dashboardMuteTimerEnabled
            ? ui("Tempo com som encerrado — dashboard silenciado por {0} minuto(s)", {
                0: dashboardMuteDurationMinutes,
              })
            : ui("Tempo com som encerrado — dashboard silenciado"),
        );
      },
    );

    return cancelDashboardActiveTimer;
  }, [
    audioUnlocked,
    cancelDashboardActiveTimer,
    dashboardActiveDurationMinutes,
    dashboardAutoMuteTimerEnabled,
    dashboardMuteDurationMinutes,
    dashboardMuteTimerEnabled,
    dashboardSoundMuted,
    dashboardSoundStateLoaded,
    hasDashboardAlertCall,
    muteDashboardSound,
  ]);

  useEffect(() => {
    if (
      dashboardSoundMuted &&
      dashboardMuteReasonRef.current === "auto" &&
      !hasDashboardAlertCall
    ) {
      void reactivateDashboardSound();
    }
  }, [dashboardSoundMuted, hasDashboardAlertCall, reactivateDashboardSound]);

  const [lockedMachineId, setLockedMachineId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void registerCurrentWorkstation()
      .then(() => refreshMachineScreenLock())
      .then((lockedScreen) => {
        if (cancelled) return;
        if (!lockedScreen?.locked) {
          setLockedMachineId(null);
          return;
        }

        setLockedMachineId(lockedScreen.machineId);
        void navigate({
          to: "/machines/$machineId",
          params: { machineId: lockedScreen.machineId },
          replace: true,
        });
      })
      .catch(() => {
        if (!cancelled) setLockedMachineId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  function handleUnlock() {
    unlockAudio();
    setAudioUnlocked(true);
    toast.success(
      dashboardSoundMuted
        ? "Painel ativo — som do dashboard permanece silenciado"
        : "Painel ativo — sons habilitados",
    );
  }

  function handleToggleDashboardSound() {
    if (dashboardSoundSyncing) return;

    if (dashboardSoundMuted) {
      void reactivateDashboardSound(ui("Som do dashboard reativado"));
      return;
    }

    void muteDashboardSound(
      "manual",
      dashboardMuteTimerEnabled
        ? ui("Som do dashboard silenciado por {0} minuto(s)", { 0: dashboardMuteDurationMinutes })
        : ui("Som do dashboard silenciado"),
    );
  }

  if (lockedMachineId) {
    return (
      <div className="flex h-dvh min-h-0 items-center justify-center bg-background p-4 text-center text-sm font-bold uppercase tracking-wide text-muted-foreground">
        {ui("Tela fixada na máquina ")}
        {lockedMachineId}
        {ui(". Redirecionando...")}
      </div>
    );
  }

  return (
    <div className="andon-screen-enter andon-palette-dashboard-root flex min-h-dvh flex-col gap-1.5 p-2 md:p-3 lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      {!audioUnlocked && audioPlaybackBlocked && (
        <AudioPlaybackRecovery onActivate={handleUnlock} />
      )}
      {!audioUnlocked && !audioPlaybackBlocked && (
        <div className="flex shrink-0 flex-col items-center justify-between gap-2 rounded-xl border-2 border-warning bg-warning/10 px-3 py-1.5 text-warning sm:flex-row">
          <div className="flex items-center gap-3">
            <Volume2 className="h-6 w-6" />
            <span className="text-base font-bold">
              {t('Toque em "Iniciar Painel" para liberar os sons dos chamados.')}
            </span>
          </div>
          <BigButton tone="primary" size="md" onClick={handleUnlock}>
            {t("INICIAR PAINEL / ATIVAR SONS")}
          </BigButton>
        </div>
      )}

      <div className="shrink-0">
        <StatusSummaryBar />
      </div>

      {/* MOB 1.3: phone/tablet header isolated from desktop sizing and navigation. */}
      <div className="lg:hidden">
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="min-w-0 justify-self-start">
          <h2 className="text-base font-bold uppercase tracking-wide text-foreground sm:text-lg md:text-xl">
            {t("Máquinas")}
          </h2>
        </div>
        <div className="col-start-2 row-start-1 justify-self-end sm:col-span-2 sm:row-start-2 sm:justify-self-center md:col-span-1 md:col-start-2 md:row-start-1">
          <ClockDisplay />
        </div>
        <div className="col-span-2 row-start-2 flex w-full min-w-0 items-center justify-start gap-1.5 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:thin] sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:justify-self-end sm:gap-2 sm:overflow-visible sm:pb-0 md:col-start-3" role="toolbar" aria-label={t("Controles do ANDON")}>
          <LanguageSelector mobileCompact />
          <button
            type="button"
            title={t(attentionMode === "discreet" ? "Ativar destaque intenso dos cards" : "Ativar destaque discreto dos cards")}
            aria-label={t(attentionMode === "discreet" ? "Ativar destaque intenso dos cards" : "Ativar destaque discreto dos cards")}
            aria-pressed={attentionMode === "highlighted"}
            onClick={toggleAttentionMode}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-bold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:w-auto"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span className="hidden 2xl:inline">
              {t(attentionMode === "highlighted" ? "Destacado" : "Discreto")}
            </span>
          </button>
          <div className="min-w-max shrink-0 [&>div]:max-w-none [&>div]:flex-nowrap sm:min-w-0 sm:[&>div]:flex-wrap">
            <ModuleNavigation showModuleLinks />
          </div>
          {audioUnlocked && (
            <button
              type="button"
              title={
                dashboardSoundMuted
                  ? t("Reativar som do dashboard")
                  : t("Silenciar som do dashboard")
              }
              aria-label={
                dashboardSoundMuted
                  ? t("Reativar som do dashboard")
                  : t("Silenciar som do dashboard")
              }
              onClick={handleToggleDashboardSound}
              disabled={dashboardSoundSyncing || !dashboardSoundStateLoaded}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-md border border-border bg-card px-2 text-xs font-bold uppercase tracking-wide text-muted-foreground transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:w-auto sm:px-3"
            >
              {dashboardSoundMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span className="hidden xl:inline">
                {dashboardSoundMuted ? t("Som silenciado") : t("Silenciar som")}
              </span>
            </button>
          )}

          <button
            type="button"
            title={t("Configurar sons do ANDON")}
            aria-label={t("Configurar sons do ANDON")}
            onClick={() => {
              if (!access) {
                toast.error(t("Não foi possível verificar as permissões administrativas."));
                return;
              }
              if (access.centralAccessEnabled) {
                // A central primary Admin must be authenticated on the API, not
                // inferred from an old local Admin token or a role label.
                void accessRequest<AccessState>("/session")
                  .then((state) => {
                    const principal = state.principal;
                    const canOpenSettings = principal?.purpose === "normal" &&
                      (principal.isPrimaryAdmin || principal.permissions?.includes("andon.settings.open"));
                    if (canOpenSettings) {
                      void navigate({ to: "/andon/admin" });
                    } else {
                      toast.error(t("Sem permissão para configurar o ANDON."));
                    }
                  })
                  .catch(() => toast.error(t("Não foi possível verificar o acesso central.")));
              } else {
                isAdminAuthenticated()
                  ? void navigate({ to: "/andon/admin" })
                  : setAdminLoginOpen(true);
              }
            }}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground sm:h-9 sm:w-9"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
      </div>
      {/* Exact pre-MOB 1.2 desktop header, retained as a direct flex child. */}
      <div className="hidden lg:contents">
      <div className="grid shrink-0 grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="min-w-0 justify-self-start">
          <h2 className="text-lg font-bold uppercase tracking-wide text-foreground md:text-xl">
            {t("Máquinas")}
          </h2>
        </div>
        <div className="row-start-3 justify-self-center sm:col-span-2 sm:row-start-2 md:col-span-1 md:col-start-2 md:row-start-1">
          <ClockDisplay />
        </div>
        <div className="row-start-2 flex max-w-full flex-wrap items-center justify-start gap-2 sm:col-start-2 sm:row-start-1 sm:justify-end sm:justify-self-end md:col-start-3">
          <LanguageSelector />
          <button
            type="button"
            title={t(attentionMode === "discreet" ? "Ativar destaque intenso dos cards" : "Ativar destaque discreto dos cards")}
            aria-label={t(attentionMode === "discreet" ? "Ativar destaque intenso dos cards" : "Ativar destaque discreto dos cards")}
            aria-pressed={attentionMode === "highlighted"}
            onClick={toggleAttentionMode}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-bold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span className="hidden 2xl:inline">
              {t(attentionMode === "highlighted" ? "Destacado" : "Discreto")}
            </span>
          </button>
          <ModuleNavigation showModuleLinks />
          {audioUnlocked && (
            <button
              type="button"
              title={
                dashboardSoundMuted
                  ? t("Reativar som do dashboard")
                  : t("Silenciar som do dashboard")
              }
              aria-label={
                dashboardSoundMuted
                  ? t("Reativar som do dashboard")
                  : t("Silenciar som do dashboard")
              }
              onClick={handleToggleDashboardSound}
              disabled={dashboardSoundSyncing || !dashboardSoundStateLoaded}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-bold uppercase tracking-wide text-muted-foreground transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {dashboardSoundMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span className="hidden xl:inline">
                {dashboardSoundMuted ? t("Som silenciado") : t("Silenciar som")}
              </span>
            </button>
          )}

          <button
            type="button"
            title={t("Configurar sons do ANDON")}
            aria-label={t("Configurar sons do ANDON")}
            onClick={() => {
              if (!access) {
                toast.error(t("Não foi possível verificar as permissões administrativas."));
                return;
              }
              if (access.centralAccessEnabled) {
                // A central primary Admin must be authenticated on the API, not
                // inferred from an old local Admin token or a role label.
                void accessRequest<AccessState>("/session")
                  .then((state) => {
                    const principal = state.principal;
                    const canOpenSettings = principal?.purpose === "normal" &&
                      (principal.isPrimaryAdmin || principal.permissions?.includes("andon.settings.open"));
                    if (canOpenSettings) {
                      void navigate({ to: "/andon/admin" });
                    } else {
                      toast.error(t("Sem permissão para configurar o ANDON."));
                    }
                  })
                  .catch(() => toast.error(t("Não foi possível verificar o acesso central.")));
              } else {
                isAdminAuthenticated()
                  ? void navigate({ to: "/andon/admin" })
                  : setAdminLoginOpen(true);
              }
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:text-foreground"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
      </div>

      {access && (
        <>
          {!access.centralAccessEnabled && (
            <AdminLoginModal
              open={adminLoginOpen}
              onOpenChange={setAdminLoginOpen}
              onSuccess={() => void navigate({ to: "/andon/admin" })}
            />
          )}
        </>
      )}
      {initialSnapshotState === "loading" && machines.length === 0 ? (
        <section role="status" aria-label={t("Carregando máquinas do ANDON")}
          className="grid min-w-0 flex-1 grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} aria-hidden="true" className="space-y-4 rounded-xl border border-border bg-card p-4">
              <Skeleton className="h-6 w-1/2 motion-reduce:animate-none" />
              <Skeleton className="h-12 w-4/5 motion-reduce:animate-none" />
              <Skeleton className="h-5 w-2/3 motion-reduce:animate-none" />
              <Skeleton className="h-10 w-full motion-reduce:animate-none" />
            </div>
          ))}
        </section>
      ) : initialSnapshotState === "error" && machines.length === 0 ? (
        <div role="alert" className="rounded-xl border border-danger/60 bg-danger/10 p-5 text-sm text-danger">
          {t("Dados das máquinas indisponíveis. O sistema tentará reconectar automaticamente.")}
        </div>
      ) : initialSnapshotState === "ready" && machines.length === 0 ? (
        <div role="status" className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          {t("Nenhuma máquina cadastrada no ANDON.")}
        </div>
      ) : (
        <MachineGrid
          className="min-w-0 lg:min-h-0 lg:flex-1"
          orderMode={dashboardMachineOrderMode}
          priorityHighlightCount={priorityHighlightCount}
          attentionMode={attentionMode}
          machines={[...machines]
            .filter((machine) => machine.isActive)
            .sort((a, b) => (a.displayOrder ?? Number(a.id)) - (b.displayOrder ?? Number(b.id)))}
        />
      )}
    </div>
  );
}
