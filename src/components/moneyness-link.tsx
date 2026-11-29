import { appHref } from "@/lib/app-href";
import { jumpToSection } from "@/lib/help-jump";
import { MONEYNESS_DEF_ID } from "@/lib/moneyness";

export function PriceMoneynessLink({
  local = false,
  label,
}: {
  local?: boolean;
  /** Defaults: in-page jump vs a link over to Price. */
  label?: string;
}) {
  const text = label ?? (local ? "At, in, and out of the money →" : "More on Price →");
  if (local) {
    return (
      <a
        href={"#" + MONEYNESS_DEF_ID}
        data-testid="price-moneyness-link"
        className="inline-flex min-h-11 items-center text-brass underline decoration-brass/40 underline-offset-2"
        onClick={(event) => {
          event.preventDefault();
          jumpToSection(MONEYNESS_DEF_ID);
        }}
      >
        {text}
      </a>
    );
  }
  return (
    <a
      href={appHref("/price") + "#" + MONEYNESS_DEF_ID}
      data-testid="price-moneyness-link"
      className="text-brass underline decoration-brass/40 underline-offset-2"
    >
      {text}
    </a>
  );
}
