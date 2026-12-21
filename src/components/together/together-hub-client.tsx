"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  Copy,
  Flag,
  Heart,
  Link2,
  Lock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  UserX,
  Users,
  VolumeX,
} from "lucide-react";
import {
  REPRODUCTIVE_TIMING_CONSENT_WARNING,
  SHARING_SCOPE_METADATA,
  createDefaultSharingPermissions,
} from "@/features/sharing/permissions";
import { CARE_REQUEST_LABELS } from "@/lib/together/suggestions";
import {
  CARE_REQUEST_OPTIONS,
  SHARING_SCOPES,
  type CareRequestOption,
  type SharingPermissionMap,
  type SharingScope,
} from "@/types/domain";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { clearPrivateClientCaches } from "@/lib/security/headers";
import { Alert } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  PermissionToggleRow,
  type PendingScopeState,
} from "@/components/together/permission-toggle-row";
import { cn } from "@/lib/utils";

interface TogetherState {
  userId: string;
  connection: {
    id: string;
    status: string;
    isOwner: boolean;
    initiatedByRole: "owner" | "partner";
    counterpartNickname: string | null;
    approvedAt: string | null;
    pausedAt: string | null;
    consentRevision: number;
  } | null;
  activeInvite: {
    id: string;
    initiatorRole: "owner" | "partner";
    expiresAt: string;
    createdAt: string;
  } | null;
  permissions: SharingPermissionMap;
  unreadNotes: number;
  unreadNotifications: number;
}

interface NotificationItem {
  id: string;
  type: string;
  message: string;
  scheduledAt: string;
  readAt: string | null;
}

interface FreshInvite {
  id: string;
  code: string;
  inviteUrl: string;
  expiresAt: string;
}

const STATUS_DISPLAY: Record<string, { label: string; variant: "default" | "wellness" | "outline" | "preview" }> = {
  awaiting_owner_approval: { label: "Awaiting approval", variant: "preview" },
  active: { label: "Connected", variant: "wellness" },
  paused: { label: "Sharing paused", variant: "outline" },
  disconnected: { label: "Disconnected", variant: "outline" },
  blocked: { label: "Blocked", variant: "outline" },
};

export function TogetherHubClient({
  authenticated,
  mode,
  inviteTokenFromUrl,
}: {
  authenticated: boolean;
  mode: "owner" | "partner";
  inviteTokenFromUrl?: string | null;
}) {
  const [state, setState] = useState<TogetherState | null>(null);
  const [freshInvite, setFreshInvite] = useState<FreshInvite | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(authenticated);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "info" | "success" | "warning";
    text: string;
  } | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [careSelections, setCareSelections] = useState<CareRequestOption[]>([]);
  const [careText, setCareText] = useState("");
  const [activeCare, setActiveCare] = useState<{
    selections: CareRequestOption[];
    shared_text: string | null;
    expires_at: string;
  } | null>(null);
  const [muted, setMuted] = useState(false);
  const [pendingScopes, setPendingScopes] = useState<
    Partial<Record<SharingScope, PendingScopeState>>
  >({});
  // Monotonic sequence counters prevent stale responses from overwriting rapid toggles.
  const scopeSeqRef = useRef<Partial<Record<SharingScope, number>>>({});
  const localMutationAtRef = useRef<number>(0);
  const realtimeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadState = useCallback(async () => {
    if (!authenticated) return;
    try {
      const [stateRes, notifRes, careRes] = await Promise.all([
        fetch(`/api/together/state?mode=${mode}`, { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
        mode === "owner"
          ? fetch("/api/together/care-requests", { cache: "no-store" })
          : Promise.resolve(null),
      ]);
      if (stateRes.ok) {
        const json = (await stateRes.json()) as TogetherState;
        setState(json);
      }
      if (notifRes.ok) {
        const nj = await notifRes.json();
        setNotifications(nj.notifications ?? []);
      }
      if (careRes && careRes.ok) {
        const cj = await careRes.json();
        setActiveCare(cj.careRequest ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [authenticated, mode]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  // Auto-redeem if arriving via shareable invite URL (?invite=<token>)
  useEffect(() => {
    if (!authenticated || !inviteTokenFromUrl) return;
    let active = true;
    const id = setTimeout(() => {
      setBusy(true);
      fetch("/api/together/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteTokenFromUrl }),
      })
        .then(async (res) => {
          const json = await res.json();
          if (!active) return;
          if (!res.ok) {
            setFeedback({
              tone: "warning",
              text: json.message ?? "Could not redeem invitation link.",
            });
          } else {
            setFeedback({
              tone: "success",
              text: "Invitation accepted! Awaiting explicit approval from the health data owner before any data is shared.",
            });
            await loadState();
          }
        })
        .finally(() => {
          if (active) setBusy(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, inviteTokenFromUrl]);

  // Filtered Supabase Realtime subscription + debounced & visibility-aware polling (30s)
  const connId = state?.connection?.id ?? null;
  useEffect(() => {
    if (!authenticated || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();

    const scheduleRefresh = () => {
      // Skip self-echo triggered by our own permission PATCH within the last 2.5s.
      if (Date.now() - localMutationAtRef.current < 2500) return;
      if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current);
      realtimeDebounceRef.current = setTimeout(() => {
        void loadState();
      }, 300);
    };

    let channel = supabase
      .channel(`together-state-${mode}-${connId ?? "unlinked"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "couple_connections" },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        scheduleRefresh,
      );

    if (connId) {
      channel = channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sharing_permissions",
          filter: `connection_id=eq.${connId}`,
        },
        scheduleRefresh,
      );
    }

    channel.subscribe();

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadState();
    }, 30_000);

    return () => {
      clearInterval(interval);
      if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current);
      void supabase.removeChannel(channel);
    };
  }, [authenticated, mode, connId, loadState]);

  async function handleGenerateInvite() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/together/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initiatorRole: mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not generate code." });
        return;
      }
      setFreshInvite(json.invite);
      setFeedback({
        tone: "success",
        text: "Connection code created. Share it privately — it expires in 24 hours and works once.",
      });
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelInvite() {
    setBusy(true);
    try {
      await fetch("/api/together/invites", { method: "DELETE" });
      setFreshInvite(null);
      setFeedback({ tone: "info", text: "Unused invitation revoked." });
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleAcceptCode(event: React.FormEvent) {
    event.preventDefault();
    if (!codeInput.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/together/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Invalid connection code." });
        return;
      }
      setCodeInput("");
      setFeedback({
        tone: "success",
        text: "Code accepted! Explicit owner approval is required before any health information is shared.",
      });
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectionAction(
    action: "approve" | "reject" | "pause" | "resume" | "disconnect" | "block",
  ) {
    if (!state?.connection) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/together/connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: state.connection.id, action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Action could not be completed." });
        return;
      }
      if (action === "pause" || action === "disconnect" || action === "block" || action === "reject") {
        clearPrivateClientCaches();
      }
      const messages: Record<typeof action, string> = {
        approve: "Connected! All sharing permissions remain OFF until you enable them below.",
        reject: "Connection request declined.",
        pause: "Sharing paused immediately.",
        resume: "Sharing resumed using your selected permissions.",
        disconnect: "Disconnected. A fresh invitation is required to reconnect.",
        block: "Blocked. Further messages and invitations from this account are prevented.",
      };
      setFeedback({ tone: "success", text: messages[action] });
      await loadState();
    } finally {
      setBusy(false);
    }
  }

  // Optimistic per-scope toggle: immediate visual response, ZERO full-page refresh,
  // exactly 1 HTTP request per click, sequence-guarded against rapid consecutive toggles.
  // Privacy invariant: disabling shows "Revoking…" and clears client caches immediately,
  // NEVER falsely claiming access is revoked before server confirmation.
  const handleToggleScope = useCallback(
    async (scope: SharingScope, nextEnabled: boolean) => {
      const connectionId = state?.connection?.id;
      if (!connectionId) return;

      const seq = (scopeSeqRef.current[scope] ?? 0) + 1;
      scopeSeqRef.current[scope] = seq;
      localMutationAtRef.current = Date.now();

      // Capture previous confirmed value for rollback on error.
      const previousEnabled = state?.permissions[scope] ?? false;

      if (!nextEnabled) {
        clearPrivateClientCaches();
      }

      // Immediate optimistic UI update (does NOT freeze other switches or page).
      setState((prev) =>
        prev
          ? {
              ...prev,
              permissions: {
                ...prev.permissions,
                [scope]: nextEnabled,
              },
            }
          : prev,
      );
      setPendingScopes((prev) => ({
        ...prev,
        [scope]: nextEnabled ? "enabling" : "revoking",
      }));

      try {
        const res = await fetch("/api/together/permissions", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            connectionId,
            scope,
            enabled: nextEnabled,
          }),
        });
        const json = await res.json();

        // Ignore stale response if a newer toggle for this same scope fired.
        if (scopeSeqRef.current[scope] !== seq) return;

        if (!res.ok) {
          // Roll back strictly to last confirmed state.
          setState((prev) =>
            prev
              ? {
                  ...prev,
                  permissions: {
                    ...prev.permissions,
                    [scope]: previousEnabled,
                  },
                }
              : prev,
          );
          setFeedback({
            tone: "warning",
            text: json.message ?? "Could not update permission. Reverted to previous state.",
          });
          return;
        }

        // Reconcile directly from confirmed server response (NO full loadState refetch).
        const confirmed = Boolean(json.enabled);
        localMutationAtRef.current = Date.now();
        setState((prev) =>
          prev
            ? {
                ...prev,
                permissions: {
                  ...prev.permissions,
                  [scope]: confirmed,
                },
              }
            : prev,
        );
        if (!confirmed && scope === "care_preference") {
          setActiveCare(null);
        }
      } catch {
        if (scopeSeqRef.current[scope] !== seq) return;
        setState((prev) =>
          prev
            ? {
                ...prev,
                permissions: {
                  ...prev.permissions,
                  [scope]: previousEnabled,
                },
              }
            : prev,
        );
        setFeedback({
          tone: "warning",
          text: "Network error — change was not confirmed and has been reverted.",
        });
      } finally {
        if (scopeSeqRef.current[scope] === seq) {
          setPendingScopes((prev) => {
            const next = { ...prev };
            delete next[scope];
            return next;
          });
        }
      }
    },
    [state?.connection?.id, state?.permissions],
  );

  async function handleShareCareRequest(event: React.FormEvent) {
    event.preventDefault();
    if (careSelections.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/together/care-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selections: careSelections,
          sharedText: careText.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ tone: "warning", text: json.message ?? "Could not share care request." });
        return;
      }
      setActiveCare(json.careRequest);
      setCareSelections([]);
      setCareText("");
      setFeedback({ tone: "success", text: "Care request shared with permission." });
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdrawCare() {
    setBusy(true);
    try {
      await fetch("/api/together/care-requests", { method: "DELETE" });
      setActiveCare(null);
      setFeedback({ tone: "info", text: "Care request withdrawn." });
    } finally {
      setBusy(false);
    }
  }

  async function handleSafety(action: "mute" | "unmute" | "report") {
    if (!state?.connection) return;
    setBusy(true);
    try {
      const res = await fetch("/api/together/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: state.connection.id, action }),
      });
      if (res.ok) {
        if (action === "mute") setMuted(true);
        if (action === "unmute") setMuted(false);
        setFeedback({
          tone: "success",
          text:
            action === "report"
              ? "Safety report recorded privately."
              : action === "mute"
                ? "Incoming notifications muted."
                : "Notifications unmuted.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkNotificationsRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await loadState();
  }

  async function copyText(text: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setFeedback({ tone: "info", text: `Copy manually: ${text}` });
    }
  }

  // Unauthenticated preview fallback (Phase 0 smoke test safe)
  if (!authenticated) {
    const defaults = createDefaultSharingPermissions();
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            Luvia Together · Preview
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
          <CardTitle>Sign in to connect</CardTitle>
          <CardDescription className="mt-1 mb-4">
            {inviteTokenFromUrl
              ? "Sign in with Google or email to review and redeem your invitation link. Nothing is approved automatically."
              : "Create separate adult accounts to generate expiring connection codes, approve sharing scopes, and send Love Notes."}
          </CardDescription>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={
                inviteTokenFromUrl
                  ? `/register?next=${encodeURIComponent(
                      `${mode === "partner" ? "/partner/settings" : "/together"}?invite=${inviteTokenFromUrl}`,
                    )}`
                  : "/register"
              }
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Create account
            </Link>
            <Link
              href={
                inviteTokenFromUrl
                  ? `/login?next=${encodeURIComponent(
                      `${mode === "partner" ? "/partner/settings" : "/together"}?invite=${inviteTokenFromUrl}`,
                    )}`
                  : "/login"
              }
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              Sign in
            </Link>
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
          <ul className="divide-y divide-border pt-1">
            {SHARING_SCOPES.map((scope) => (
              <li key={scope} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{SHARING_SCOPE_METADATA[scope].label}</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {SHARING_SCOPE_METADATA[scope].description}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {defaults[scope] ? "On" : "Off"}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  const conn = state?.connection ?? null;
  const statusMeta = conn
    ? (STATUS_DISPLAY[conn.status] ?? { label: conn.status, variant: "outline" as const })
    : { label: state?.activeInvite ? "Invitation generated" : "Not connected", variant: "outline" as const };
  const perms = state?.permissions ?? createDefaultSharingPermissions();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            Luvia Together · {mode === "partner" ? "Partner" : "Personal"}
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Connection &amp; consent</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void loadState()}
            aria-label="Refresh connection status"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}

      {loading && !state ? (
        <Card>
          <p className="text-sm text-ink-muted">Loading connection state…</p>
        </Card>
      ) : null}

      {/* UNCONNECTED: Generate code OR Enter code (Bidirectional!) */}
      {!conn && state ? (
        <div className="grid grid-cols-1 gap-4">
          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-soft-embrace/55 text-deep-love">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <CardTitle>Generate Connection Code</CardTitle>
                <CardDescription>
                  Create a single-use, HMAC-protected connection code and shareable link expiring in
                  24 hours.
                </CardDescription>
              </div>
            </div>

            {freshInvite ? (
              <div className="rounded-2xl border border-rose-bloom/40 bg-warm-care p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-deep-love">
                  Share this code privately (shown once)
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tracking-[0.16em] text-ink tabular-nums">
                    {freshInvite.code}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void copyText(freshInvite.code, "code")}
                    >
                      {copied === "code" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied === "code" ? "Copied" : "Copy code"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void copyText(freshInvite.inviteUrl, "link")}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {copied === "link" ? "Link copied" : "Copy link"}
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-ink-muted">
                  Expires {new Date(freshInvite.expiresAt).toLocaleString()}.
                </p>
              </div>
            ) : state.activeInvite ? (
              <Alert tone="info" title="Active invitation waiting">
                An unused invitation is active until{" "}
                {new Date(state.activeInvite.expiresAt).toLocaleString()}. Regenerate if you need a
                fresh code to display.
              </Alert>
            ) : null}

            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => void handleGenerateInvite()} disabled={busy}>
                <Share2 className="h-4 w-4" aria-hidden="true" />
                {state.activeInvite ? "Regenerate code" : "Generate Connection Code"}
              </Button>
              {state.activeInvite ? (
                <Button variant="ghost" onClick={() => void handleCancelInvite()} disabled={busy}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Revoke invite
                </Button>
              ) : null}
            </div>
          </Card>

          <Card className="space-y-4">
            <CardTitle>Have a connection code?</CardTitle>
            <CardDescription>
              Enter the 8-character code shared by your partner. Possession of a code alone grants{" "}
              <strong>zero</strong> health data access.
            </CardDescription>
            <form onSubmit={handleAcceptCode} className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 space-y-1">
                <Label htmlFor="conn-code" className="sr-only">
                  Connection code
                </Label>
                <Input
                  id="conn-code"
                  placeholder="XXXX-XXXX"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  maxLength={12}
                  className="font-mono tracking-widest uppercase"
                  required
                />
              </div>
              <Button type="submit" disabled={busy}>
                Connect
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {/* AWAITING OWNER APPROVAL */}
      {conn && conn.status === "awaiting_owner_approval" ? (
        <Card className="space-y-4 border-rose-bloom/40 luvia-hero-gradient">
          <CardTitle>
            {conn.isOwner
              ? `${conn.counterpartNickname ?? "Partner"} wants to connect`
              : "Awaiting owner approval"}
          </CardTitle>
          <CardDescription>
            {conn.isOwner
              ? "Confirm you recognize this account before approving. All sharing permissions will start OFF."
              : "Your invitation has been linked. No health information is shared until the health data owner explicitly approves."}
          </CardDescription>
          <div className="flex flex-wrap gap-2.5">
            {conn.isOwner ? (
              <Button onClick={() => void handleConnectionAction("approve")} disabled={busy}>
                <Check className="h-4 w-4" aria-hidden="true" />
                Approve connection
              </Button>
            ) : null}
            <Button
              variant="secondary"
              onClick={() => void handleConnectionAction("reject")}
              disabled={busy}
            >
              Decline / cancel
            </Button>
            <Button
              variant="ghost"
              onClick={() => void handleConnectionAction("block")}
              disabled={busy}
            >
              Block
            </Button>
          </div>
        </Card>
      ) : null}

      {/* CONNECTED / PAUSED */}
      {conn && (conn.status === "active" || conn.status === "paused") ? (
        <>
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
                  {conn.isOwner ? "Connected partner" : "Connected to"}
                </p>
                <CardTitle className="mt-0.5 text-xl">
                  {conn.counterpartNickname ?? "Partner"}
                </CardTitle>
              </div>
              <Link
                href="/partner/love"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <Heart className="h-4 w-4" aria-hidden="true" />
                Love Notes
                {state && state.unreadNotes > 0 ? ` (${state.unreadNotes})` : ""}
              </Link>
            </div>

            <div className="flex flex-wrap gap-2">
              {conn.isOwner && conn.status === "active" ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleConnectionAction("pause")}
                  disabled={busy}
                >
                  <PauseCircle className="h-4 w-4" aria-hidden="true" />
                  Pause sharing
                </Button>
              ) : null}
              {conn.isOwner && conn.status === "paused" ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleConnectionAction("resume")}
                  disabled={busy}
                >
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  Resume sharing
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleSafety(muted ? "unmute" : "mute")}
                disabled={busy}
              >
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                {muted ? "Unmute" : "Mute notices"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleSafety("report")}
                disabled={busy}
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                Report
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleConnectionAction("disconnect")}
                disabled={busy}
              >
                <UserX className="h-4 w-4" aria-hidden="true" />
                Disconnect
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => void handleConnectionAction("block")}
                disabled={busy}
              >
                Block
              </Button>
            </div>
          </Card>

          {/* Granular Sharing Permissions — Health Data Owner ONLY */}
          {conn.isOwner ? (
            <>
              <Alert tone="warning" title="Reproductive timing disclosure">
                {REPRODUCTIVE_TIMING_CONSENT_WARNING}
              </Alert>

              <Card className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-deep-love" aria-hidden="true" />
                    Sharing permissions (all off by default)
                  </CardTitle>
                </div>
                <CardDescription>
                  Toggle each scope independently. Revoking stops further server reads immediately.
                  Private journal notes, pain scores, flow detail, sexual activity, pregnancy data,
                  and fertility estimates never share.
                </CardDescription>

                <ul className="divide-y divide-border pt-1">
                  {SHARING_SCOPES.map((scope) => (
                    <PermissionToggleRow
                      key={scope}
                      scope={scope}
                      meta={SHARING_SCOPE_METADATA[scope]}
                      enabled={perms[scope]}
                      pendingState={pendingScopes[scope] ?? null}
                      onToggle={(s, next) => void handleToggleScope(s, next)}
                    />
                  ))}
                </ul>
              </Card>

              {/* What I Need Today (Owner) */}
              {perms.care_preference && conn.status === "active" ? (
                <Card className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>What I Need Today</CardTitle>
                    {activeCare ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleWithdrawCare()}
                        disabled={busy}
                      >
                        Withdraw
                      </Button>
                    ) : null}
                  </div>
                  {activeCare ? (
                    <Alert tone="success" title="Currently shared">
                      {activeCare.selections.map((s) => CARE_REQUEST_LABELS[s]).join(" · ")}
                      {activeCare.shared_text ? ` — “${activeCare.shared_text}”` : ""}
                    </Alert>
                  ) : null}
                  <form onSubmit={handleShareCareRequest} className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {CARE_REQUEST_OPTIONS.map((opt) => {
                        const selected = careSelections.includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setCareSelections((prev) =>
                                prev.includes(opt)
                                  ? prev.filter((item) => item !== opt)
                                  : [...prev, opt],
                              )
                            }
                            aria-pressed={selected}
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-xs font-semibold min-h-9 cursor-pointer",
                              selected
                                ? "bg-deep-love text-surface border-deep-love"
                                : "bg-warm-care text-ink border-border hover:bg-soft-embrace/30",
                            )}
                          >
                            {CARE_REQUEST_LABELS[opt]}
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      placeholder="Optional short note (max 280 chars)"
                      value={careText}
                      onChange={(e) => setCareText(e.target.value)}
                      maxLength={280}
                    />
                    <Button type="submit" size="sm" disabled={busy || careSelections.length === 0}>
                      Share care preference
                    </Button>
                  </form>
                </Card>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {/* Discreet In-App Notifications */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="inline-flex items-center gap-2">
            <Bell className="h-4 w-4 text-deep-love" aria-hidden="true" />
            Notifications
            {state && state.unreadNotifications > 0 ? (
              <Badge variant="burgundy">{state.unreadNotifications}</Badge>
            ) : null}
          </CardTitle>
          {notifications.some((n) => !n.readAt) ? (
            <Button variant="ghost" size="sm" onClick={() => void handleMarkNotificationsRead()}>
              Mark all read
            </Button>
          ) : null}
        </div>
        {notifications.length === 0 ? (
          <CardDescription>No notifications yet. All updates stay discreet.</CardDescription>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {notifications.slice(0, 8).map((n) => (
              <li key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                <span className={cn(n.readAt ? "text-ink-muted" : "font-semibold text-ink")}>
                  {n.message}
                </span>
                <span className="text-[0.7rem] text-ink-muted shrink-0 tabular-nums">
                  {new Date(n.scheduledAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
