/**
 * The switch (body-2m phase 8, lane body-push): her 2 m R15 body (ModelBody.tsx, the girl build, ledger rows 346 and
 * 347) as the player's default body, today's Puppet (Character.tsx) the fallback. Flipping it needs David's go and the
 * list in specs/lanes/body-push.md ("At switch time") done first.
 */
export const HER_BODY_DEFAULT = false;

/**
 * The player's body: a build of her model body, or null for today's Puppet. In dev ?body=girl|boy|old picks one (with
 * the switch off, dev defaults to the boy build, as since 2026-11-15). The applicant island (recruitment) keeps
 * today's body either way.
 */
export function playerBody(): "boy" | "girl" | null {
  if (typeof location === "undefined") return null;
  const dev = process.env.NODE_ENV === "development", q = dev ? new URLSearchParams(location.search).get("body") : null;
  if (q === "old") return null;
  if (q === "girl" || q === "boy") return q;
  if (HER_BODY_DEFAULT) return location.pathname.startsWith("/student/apply") ? null : "girl";
  return dev ? "boy" : null;
}

/**
 * The body other players are drawn on (RemoteAvatar): her body once the switch is on, as everyone then gets her (the
 * look has no body type), today's Puppet otherwise. In dev an explicit ?body=girl|boy draws them on that build too; the
 * dev default (the boy build for you) leaves them on today's body.
 */
export function remoteBody(): "boy" | "girl" | null {
  if (typeof location === "undefined") return null;
  const q = process.env.NODE_ENV === "development" ? new URLSearchParams(location.search).get("body") : null;
  if (q === "girl" || q === "boy") return q;
  return HER_BODY_DEFAULT && q !== "old" && !location.pathname.startsWith("/student/apply") ? "girl" : null;
}

/** Her clip file: in dev the gitignored build in art/characters/r15/out (the dev-only /api/lab/r15 route); in
 * production the packed copy that must be shipped in web/public before the switch. */
export const bodyUrl = (build: "boy" | "girl") => process.env.NODE_ENV === "production"
  ? `/assets/characters/r15/r15_dl_${build}_g15_h115_clips.glb`
  : `/api/lab/r15/r15_dl_${build}_g15_h115_clips.glb`;
