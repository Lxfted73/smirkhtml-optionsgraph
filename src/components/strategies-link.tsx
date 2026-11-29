import { appHref } from "@/lib/app-href";
import { STRATEGY_SECTIONS } from "@/lib/strategies";

export function StrategiesLink({
  hash,
  label = "More on Strategies →",
}: {
  hash?: (typeof STRATEGY_SECTIONS)[keyof typeof STRATEGY_SECTIONS];
  label?: string;
}) {
  const href = appHref("/strategies") + (hash ? "#" + hash : "");
  return (
    <a
      href={href}
      data-testid="strategies-link"
      className="text-brass underline decoration-brass/40 underline-offset-2"
    >
      {label}
    </a>
  );
}
