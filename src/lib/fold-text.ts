/** Definitions longer than this fold after their first two sentences behind “More”. */
export const DEF_FOLD_CHARS = 320;

/**
 * Split a long definition into a lead (first two sentences) and the rest, or null when it is
 * short enough to show whole. Keeps the Definitions lists on a phone to a readable height.
 */
export function foldDefinition(text: string): { lead: string; rest: string } | null {
  if (text.length <= DEF_FOLD_CHARS) return null;
  const parts = text.match(/[^.!?]+[.!?]+(\s+|$)/g);
  if (!parts || parts.length <= 2) return null;
  const lead = parts.slice(0, 2).join("").trim();
  const rest = text.slice(text.indexOf(lead) + lead.length).trim();
  return rest ? { lead, rest } : null;
}
