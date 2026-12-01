import { CircleHelp } from "lucide-react";
import { ui } from "@/i18n/translate";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * PENTE 3-I: one keyboard/touch-accessible explanatory control for History.
 * Content is authored, never derived from untrusted call data. The trigger
 * works with click/tap, Enter and Space, not hover alone.
 */
export function HistoryHelp({
  title, explanation, className = "",
}: {
  title: string;
  explanation: string;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button"
          aria-label={`${ui("Ajuda sobre")} ${ui(title)}`}
          title={`${ui("Ajuda sobre")} ${ui(title)}`}
          onClick={event => event.stopPropagation()}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}>
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="bottom"
        className="w-[min(21rem,calc(100vw-2rem))] max-h-[65vh] overflow-y-auto border-border bg-popover p-4 text-popover-foreground shadow-lg">
        <h4 className="break-words text-sm font-bold">{ui(title)}</h4>
        <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed">{ui(explanation)}</p>
      </PopoverContent>
    </Popover>
  );
}
