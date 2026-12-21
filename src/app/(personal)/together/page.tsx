import { Lock, ShieldCheck, Users } from "lucide-react";
import {
  REPRODUCTIVE_TIMING_CONSENT_WARNING,
  SHARING_SCOPE_METADATA,
  createDefaultSharingPermissions,
} from "@/features/sharing/permissions";
import { SHARING_SCOPES } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/feedback";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

export default function PersonalTogetherPage() {
  const defaults = createDefaultSharingPermissions();

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
          Luvia Together · Phase 4 scaffold
        </p>
        <h1 className="font-serif text-3xl text-ink mt-1">Connection &amp; consent</h1>
        <p className="text-sm text-ink-muted mt-1">
          Entirely optional. Solo users always keep the full Luvia experience.
        </p>
      </div>

      <Alert tone="warning" title="Reproductive timing disclosure">
        {REPRODUCTIVE_TIMING_CONSENT_WARNING}
      </Alert>

      <Card>
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft-embrace/55 text-deep-love">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <CardTitle>No active connection</CardTitle>
            <CardDescription className="mt-1">
              Single-use expiring invite links, mutual adult approval, and instant revocation
              connect in Phase 4. Acceptance alone grants zero access.
            </CardDescription>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-deep-love" aria-hidden="true" />
            Default-off permission scopes
          </CardTitle>
          <Badge variant="outline">All off</Badge>
        </div>
        <CardDescription>
          Every scope defaults to disabled. Mood, symptoms, and care requests also require a
          deliberate per-entry Share action expiring at the end of your local day.
        </CardDescription>

        <ul className="divide-y divide-border pt-1">
          {SHARING_SCOPES.map((scope) => {
            const meta = SHARING_SCOPE_METADATA[scope];
            return (
              <li
                key={scope}
                className="flex items-start justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {meta.label}
                    {meta.requiresPerEntryConsent ? (
                      <span className="ml-2 text-[0.7rem] font-medium text-ink-muted">
                        (per-entry)
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                    {meta.description}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {defaults[scope] ? "On" : "Off"}
                </Badge>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
