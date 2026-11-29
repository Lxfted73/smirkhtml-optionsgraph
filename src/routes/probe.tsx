import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The page that teaches the Greeks used to be called Probe and lived at /probe. Old links (and
 * old deep links such as /probe#deeper-notes-atm or /probe?case=…) land on /greeks instead of 404.
 */
export const Route = createFileRoute("/probe")({
  beforeLoad: ({ location }) => {
    throw redirect({
      to: "/greeks",
      search: location.search,
      hash: location.hash || undefined,
      replace: true,
    });
  },
});
