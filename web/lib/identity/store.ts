import type { Family } from "@/lib/oracle/engine";
import type { AccountSettings } from "./settings";
import { DomainError } from "@/lib/result";

export type IdentityErrorCode = "unavailable" | "name_taken" | "too_soon" | "forbidden" | "cooldown" | "insufficient" | "not_found" | "incomplete" | "failed";
export class IdentityError extends DomainError<IdentityErrorCode> {}

export interface IdentityRow {
  world_name: string | null;
  world_name_key: string | null;
  name_set_at: string | null;
  name_changes: number;
  mbti_type: string | null;
  family: Family | null;
  quiz_taken_at: string | null;
  muted_until: string | null;
}
export interface ProfileFacts {
  tier: number;
  membership: "member" | "public";
  is_active: boolean;
}
export interface IdentityStore {
  identity(memberId: string): Promise<IdentityRow>;
  profile(memberId: string): Promise<ProfileFacts>;
  keyOwner(key: string): Promise<string | null>;
  /** identity_set_name: uniqueness + change limit enforced atomically. */
  setName(memberId: string, name: string, key: string, actorId: string, cooldownDays: number): Promise<{ world_name: string; name_changes: number; replayed: boolean }>;
  auras(memberId: string): Promise<Family[]>;
  settings(memberId: string): Promise<AccountSettings>;
  saveSettings(memberId: string, s: AccountSettings): Promise<void>;
  /** True when it's a new report (a repeat of the reporter's about the same player is kept as it was). */
  report(reporterId: string, targetId: string, reason: string): Promise<boolean>;
  /** How many name reports this member has made since `since`. */
  reportsSince(reporterId: string, since: Date): Promise<number>;
  resolveReports(targetId: string, status: "actioned" | "dismissed"): Promise<void>;
  setMute(targetId: string, until: string | null): Promise<void>;
}
