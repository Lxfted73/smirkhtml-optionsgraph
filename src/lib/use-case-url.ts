import { useEffect, useRef } from "react";
import { caseFromSearch, isCaseNumber, searchWithCase } from "@/lib/case-number";

/**
 * Keeps ?case=NNNNN in the address bar in step with the page's case, so the address is a link to
 * that case. A valid ?case= on first load sets the case (and its level, which is the leading digit).
 * An invalid one is ignored. The address is replaced, not pushed, so Back is not filled with cases.
 */
export function useCaseUrl(
  caseNumber: number,
  setCase: (caseNumber: number) => void,
  caseOn: boolean,
) {
  const loaded = useRef(false);
  const latestSet = useRef(setCase);
  latestSet.current = setCase;
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    const fromUrl = caseFromSearch(window.location.search);
    if (fromUrl != null && fromUrl !== caseNumber) latestSet.current(fromUrl);
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded.current || !caseOn || !isCaseNumber(caseNumber)) return;
    const next = searchWithCase(window.location.search, caseNumber);
    if (next !== window.location.search) {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${next}${window.location.hash}`,
      );
    }
  }, [caseNumber, caseOn]);
}
