import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Download, Smartphone } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

interface NativeInstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type DevicePlatform = "ios" | "android" | "other";
interface InstallState {
  platform: DevicePlatform;
  mobile: boolean;
  secure: boolean;
  installed: boolean;
  prompt: NativeInstallEvent | null;
  consumePrompt: () => void;
}
const initialState: InstallState = {
  platform: "other", mobile: false, secure: false, installed: false,
  prompt: null, consumePrompt: () => {},
};
const InstallContext = createContext<InstallState>(initialState);

export function AppInstallProvider({ children }: { children: ReactNode }) {
  const [device, setDevice] = useState(initialState);
  const [nativePrompt, setNativePrompt] = useState<NativeInstallEvent | null>(null);
  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const compactTouch = window.matchMedia("(max-width: 767px)");
    const nav = navigator as Navigator & { standalone?: boolean };
    const ios = /iPhone|iPad|iPod/i.test(nav.userAgent) ||
      (/Macintosh/i.test(nav.userAgent) && nav.maxTouchPoints > 1);
    const android = /Android/i.test(nav.userAgent);
    const isMobile = () => ios || android || compactTouch.matches;
    const update = () => {
      setDevice(previous => ({
        ...previous,
        platform: ios ? "ios" : android ? "android" : "other",
        mobile: isMobile(),
        secure: window.isSecureContext,
        installed: previous.installed || display.matches || nav.standalone === true,
      }));
    };
    const capture = (event: Event) => {
      // Do not suppress native browser installation behavior on desktop.
      if (!isMobile() || !window.isSecureContext) return;
      event.preventDefault();
      setNativePrompt(event as NativeInstallEvent);
    };
    const installed = () => {
      setDevice(previous => ({ ...previous, installed: true }));
      setNativePrompt(null);
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    display.addEventListener("change", update);
    compactTouch.addEventListener("change", update);
    update();
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
      display.removeEventListener("change", update);
      compactTouch.removeEventListener("change", update);
    };
  }, []);
  return (
    <InstallContext.Provider value={{ ...device, prompt: nativePrompt, consumePrompt: () => setNativePrompt(null) }}>
      {children}
    </InstallContext.Provider>
  );
}

/** Installation entry only. No new sessions, permissions, caching or operational requests. */
export function AppInstallButton({ variant = "card" }: { variant?: "card" | "toolbar" | "inline" } = {}) {
  const { t } = useLanguage();
  const { mobile, secure, installed, platform, prompt, consumePrompt } = useContext(InstallContext);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!mobile || installed) return null;
  async function install() {
    if (busy) return;
    if (!secure || !prompt || variant === "inline") {
      setOpen(true);
      return;
    }
    setBusy(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "dismissed") setOpen(true);
    } catch {
      setOpen(true);
    } finally {
      consumePrompt();
      setBusy(false);
    }
  }
  const label = secure ? t("Instalar ANDON") : t("Criar atalho");
  const guidance = (
    <>
      {!secure && <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 p-2 text-sm text-foreground">
        {t("Conexão sem contexto seguro. A instalação completa exige HTTPS confiável. Confira a validade, o endereço e a autoridade do certificado com a TI.")}
      </p>}
      <div className="space-y-2 text-sm text-foreground">
        <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
        {platform === "ios" ? (
          <ol className="list-decimal space-y-2 pl-5">
            <li>{t("Abra este endereço no Safari.")}</li>
            <li>{t("Toque em Compartilhar e em Adicionar à Tela de Início.")}</li>
            <li>{t("Ative Abrir como App da Web, se aparecer, e confirme em Adicionar.")}</li>
          </ol>
        ) : (
          <ol className="list-decimal space-y-2 pl-5">
            <li>{t("Abra este endereço no Chrome ou em um navegador compatível.")}</li>
            <li>{t("Abra o menu do navegador e procure Instalar app ou Adicionar à tela inicial.")}</li>
            <li>{t("Confirme a criação do ícone do ANDON.")}</li>
          </ol>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{t("O ANDON precisa de conexão com o servidor da empresa. O aplicativo não autoriza acesso nem operações offline.")}</p>
    </>
  );
  const trigger = (
    <Button type="button" variant="outline" onClick={() => void install()} disabled={busy}
      aria-label={label} title={label}
      className={variant === "toolbar"
        ? "h-11 w-11 shrink-0 p-0 lg:hidden"
        : "min-h-11 shrink-0 gap-1.5 px-2 text-xs font-bold"}>
      <Download className="h-4 w-4" aria-hidden="true" />
      {variant !== "toolbar" && label}
    </Button>
  );
  if (variant === "inline") return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-2" data-mobile-app-install="inline">
      {trigger}
      {open && <div className="space-y-2">{guidance}</div>}
    </div>
  );
  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <div className="flex items-center gap-3 pr-8">
          <img src="/andon-app-192.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl" />
          <DialogTitle>{t("ANDON no smartphone")}</DialogTitle>
        </div>
        <DialogDescription>{t("Adicione o ANDON à tela inicial para abrir o Hub com um toque.")}</DialogDescription>
        {guidance}
        <Button type="button" className="min-h-11" onClick={() => setOpen(false)}>{t("Fechar")}</Button>
      </DialogContent>
    </Dialog>
  );
  if (variant === "toolbar") return <>{trigger}{dialog}</>;
  return (
    <div className="rounded-xl border border-border bg-card p-2.5" data-mobile-app-install>
      <div className="flex min-w-0 items-center gap-2.5">
        <img src="/andon-app-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">ANDON</p>
          <p className="text-xs leading-snug text-muted-foreground">{t("Acesso rápido pela tela inicial do smartphone.")}</p>
        </div>
        {trigger}
      </div>
      {dialog}
    </div>
  );
}
