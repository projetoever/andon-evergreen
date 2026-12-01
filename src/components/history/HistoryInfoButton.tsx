import { CircleHelp } from "lucide-react";
import { ui } from "@/i18n/translate";
import { useLanguage as useInterfaceLanguage } from "@/i18n/LanguageProvider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** A real, keyboard/touch accessible explanation. Unlike a hover tooltip,
 * it works on tablets and mobile and can be closed using Esc/outside-click.
 * Text is authored in the translation catalog; no call data leaves the UI.
 */
export function HistoryInfoButton({
  title, description, detail,
}: {
  title: string;
  description: string;
  detail?: string;
}) {
  useInterfaceLanguage();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button"
          aria-label={ui("Ajuda sobre {0}", {0: ui(title)})}
          title={ui("Abrir explicação")}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" sideOffset={8}
        className="z-[80] max-h-[min(65dvh,460px)] w-[min(88vw,360px)] overflow-y-auto rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl"
        aria-label={ui("Ajuda sobre {0}", {0: ui(title)})}
      >
        <h4 className="pr-3 text-sm font-bold leading-snug">{ui(title)}</h4>
        <p className="mt-2 text-sm leading-relaxed">{ui(description)}</p>
        {detail && <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{ui(detail)}</p>}
      </PopoverContent>
    </Popover>
  );
}
