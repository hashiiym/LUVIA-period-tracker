"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCheck,
  Clock,
  Heart,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { LoveNoteDTO, LoveNoteReaction, LoveNoteType } from "@/types/domain";
import { GENERAL_LOVE_SUGGESTIONS } from "@/lib/together/suggestions";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/config/env";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type LocalLoveNote = LoveNoteDTO & {
  deliveryState?: "sending" | "sent" | "failed";
  idempotencyKey?: string;
};

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `note-${crypto.randomUUID()}`;
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

/** Memoized bubble prevents re-rendering message history while typing in the composer. */
const LoveNoteBubble = React.memo(function LoveNoteBubble({
  note,
  onReact,
  onHide,
  onRetry,
}: {
  note: LocalLoveNote;
  onReact: (id: string, current: LoveNoteReaction | null, reaction: LoveNoteReaction) => void;
  onHide: (id: string) => void;
  onRetry: (note: LocalLoveNote) => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-col max-w-[85%] gap-1",
        note.isMine ? "ml-auto items-end" : "mr-auto items-start",
      )}
    >
      <div
        className={cn(
          "rounded-2xl px-4 py-2.5 text-sm leading-relaxed break-words transition-opacity",
          note.isMine
            ? "bg-deep-love text-surface rounded-br-sm"
            : "bg-soft-embrace/45 text-ink border border-rose-bloom/25 rounded-bl-sm",
          note.deliveryState === "sending" ? "opacity-75" : "",
          note.deliveryState === "failed" ? "bg-[#9e1c33]/90" : "",
        )}
      >
        {note.messageType === "hug" ? (
          <span className="block text-[0.7rem] font-semibold opacity-85 mb-0.5">
            Virtual hug
          </span>
        ) : note.messageType === "heart" ? (
          <span className="block text-[0.7rem] font-semibold opacity-85 mb-0.5">
            Sending love
          </span>
        ) : null}
        <p className="whitespace-pre-wrap">{note.body}</p>
      </div>

      <div className="flex items-center gap-2 px-1 text-[0.68rem] text-ink-muted">
        {note.deliveryState === "sending" ? (
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Sending…
          </span>
        ) : note.deliveryState === "failed" ? (
          <button
            type="button"
            onClick={() => onRetry(note)}
            className="inline-flex items-center gap-1 font-semibold text-deep-love hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Failed · Tap to retry
          </button>
        ) : (
          <>
            <span className="tabular-nums">{formatTime(note.sentAt)}</span>
            {note.isMine ? (
              note.readAt ? (
                <CheckCheck className="h-3.5 w-3.5 text-deep-love" aria-label="Read" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-label="Sent" />
              )
            ) : (
              <button
                type="button"
                onClick={() => onReact(note.id, note.reaction, "heart")}
                aria-label="Send heart reaction"
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 hover:bg-soft-embrace/40 cursor-pointer",
                  note.reaction === "heart" ? "text-deep-love font-semibold" : "",
                )}
              >
                <Heart
                  className="h-3 w-3"
                  fill={note.reaction === "heart" ? "currentColor" : "none"}
                />
                {note.reaction === "heart" ? "Loved" : "React"}
              </button>
            )}
            {note.isMine && note.reaction === "heart" ? (
              <span className="text-deep-love font-semibold">Loved</span>
            ) : null}
            <button
              type="button"
              onClick={() => onHide(note.id)}
              aria-label="Remove message from my view"
              className="hover:text-deep-love cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </>
        )}
      </div>
    </div>
  );
});

export function LoveNotesClient({
  authenticated,
  initialDraft = "",
}: {
  authenticated: boolean;
  initialDraft?: string;
}) {
  const [notes, setNotes] = useState<LocalLoveNote[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [connection, setConnection] = useState<{
    id: string;
    status: string;
    isOwner: boolean;
  } | null>(null);
  const [counterpart, setCounterpart] = useState<string>("Partner");
  const [draft, setDraft] = useState(initialDraft);
  const [messageType, setMessageType] = useState<LoveNoteType>(
    initialDraft ? "suggestion" : "text",
  );
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(authenticated);
  const [error, setError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const localSendAtRef = useRef<number>(0);

  const loadConversation = useCallback(async () => {
    if (!authenticated) return;
    try {
      const res = await fetch("/api/together/notes?limit=50", { cache: "no-store" });
      if (!res.ok) {
        setError("Unable to load messages right now.");
        return;
      }
      const json = await res.json();
      setConnection(json.connection);
      setCounterpart(json.counterpartNickname || "Partner");
      setHasMore(Boolean(json.hasMore));
      // Merge confirmed notes while preserving any in-flight optimistic/failed bubbles.
      setNotes((prev) => {
        const pendingOrFailed = prev.filter(
          (n) => n.deliveryState === "sending" || n.deliveryState === "failed",
        );
        const serverNotes: LocalLoveNote[] = json.notes ?? [];
        const serverIds = new Set(serverNotes.map((n) => n.id));
        const merged = [
          ...serverNotes,
          ...pendingOrFailed.filter((p) => !serverIds.has(p.id)),
        ];
        return merged;
      });
      setError(null);
    } catch {
      setError("Network issue loading conversation.");
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  async function loadOlderMessages() {
    const oldest = notes[0];
    if (!oldest || loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    const el = scrollContainerRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    try {
      const res = await fetch(
        `/api/together/notes?limit=50&before=${encodeURIComponent(oldest.sentAt)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const json = await res.json();
      const older: LocalLoveNote[] = json.notes ?? [];
      setHasMore(Boolean(json.hasMore));
      setNotes((prev) => {
        const existingIds = new Set(prev.map((n) => n.id));
        return [...older.filter((o) => !existingIds.has(o.id)), ...prev];
      });
      // Preserve scroll position when prepending older messages.
      requestAnimationFrame(() => {
        if (el) {
          el.scrollTop = el.scrollHeight - prevHeight;
        }
      });
    } finally {
      setLoadingOlder(false);
    }
  }

  useEffect(() => {
    const id = setTimeout(() => {
      void loadConversation();
    }, 0);
    return () => clearTimeout(id);
  }, [loadConversation]);

  // Connection-scoped Realtime + visibility-aware 25s fallback
  useEffect(() => {
    if (!authenticated || !connection?.id || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (Date.now() - localSendAtRef.current < 1500) return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => void loadConversation(), 200);
    };

    const channel = supabase
      .channel(`love-notes-${connection.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "love_notes",
          filter: `connection_id=eq.${connection.id}`,
        },
        schedule,
      )
      .subscribe();

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadConversation();
    }, 25_000);

    return () => {
      clearInterval(interval);
      if (debounce) clearTimeout(debounce);
      void supabase.removeChannel(channel);
    };
  }, [authenticated, connection?.id, loadConversation]);

  useEffect(() => {
    if (!loadingOlder) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [notes.length, loadingOlder]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{ day: string; items: LocalLoveNote[] }> = [];
    for (const note of notes) {
      const day = formatDay(note.sentAt);
      const last = groups.at(-1);
      if (last && last.day === day) {
        last.items.push(note);
      } else {
        groups.push({ day, items: [note] });
      }
    }
    return groups;
  }, [notes]);

  const sendNote = useCallback(
    async (text: string, type: LoveNoteType, existingKey?: string, replaceId?: string) => {
      const trimmed = text.trim();
      if (!trimmed || !connection?.id) return;

      const key = existingKey ?? newIdempotencyKey();
      const tempId = replaceId ?? `temp-${key}`;
      localSendAtRef.current = Date.now();

      const optimisticNote: LocalLoveNote = {
        id: tempId,
        connectionId: connection.id,
        senderId: "me",
        recipientId: "partner",
        body: trimmed,
        messageType: type,
        sentAt: new Date().toISOString(),
        readAt: null,
        reaction: null,
        reactedAt: null,
        isMine: true,
        deliveryState: "sending",
        idempotencyKey: key,
      };

      // Clear input & show pending bubble IMMEDIATELY without blocking typing/scrolling.
      if (!replaceId) {
        setDraft("");
        setMessageType("text");
        setShowSuggestions(false);
        setNotes((prev) => [...prev, optimisticNote]);
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === replaceId ? { ...n, deliveryState: "sending" } : n)),
        );
      }
      setError(null);

      try {
        const res = await fetch("/api/together/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: trimmed,
            messageType: type,
            idempotencyKey: key,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setNotes((prev) =>
            prev.map((n) => (n.id === tempId ? { ...n, deliveryState: "failed" } : n)),
          );
          setError(json.message ?? "Message could not be sent. Tap retry on the message.");
          return;
        }
        localSendAtRef.current = Date.now();
        // Replace optimistic pending bubble with persisted server row (no duplicates).
        setNotes((prev) => {
          const withoutTemp = prev.filter((n) => n.id !== tempId && n.id !== json.note.id);
          return [...withoutTemp, { ...json.note, deliveryState: "sent" }];
        });
      } catch {
        setNotes((prev) =>
          prev.map((n) => (n.id === tempId ? { ...n, deliveryState: "failed" } : n)),
        );
        setError("Network issue — message was not confirmed. Tap retry to resend safely.");
      }
    },
    [connection],
  );

  const handleReact = useCallback(
    async (noteId: string, current: LoveNoteReaction | null, reaction: LoveNoteReaction) => {
      const next = current === reaction ? null : reaction;
      // Optimistic reaction update
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, reaction: next } : n)),
      );
      const res = await fetch(`/api/together/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "react", reaction: next }),
      });
      if (!res.ok) {
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, reaction: current } : n)),
        );
      }
    },
    [],
  );

  const handleHide = useCallback(async (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    await fetch(`/api/together/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "hide" }),
    });
  }, []);

  const handleRetry = useCallback(
    (note: LocalLoveNote) => {
      void sendNote(note.body, note.messageType, note.idempotencyKey, note.id);
    },
    [sendNote],
  );

  if (!authenticated) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            Love Notes · Preview
          </p>
          <h1 className="font-serif text-3xl text-ink mt-1">Love Notes</h1>
        </div>
        <EmptyState
          icon={<Heart className="h-5 w-5" aria-hidden="true" />}
          title="Sign in to message"
          description="Two-way plain-text Love Notes with virtual hugs, heart reactions, and curated suggestions are available once you sign in and connect."
          action={
            <Link href="/login" className={buttonVariants({ variant: "primary", size: "sm" })}>
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  if (!loading && !connection) {
    return (
      <div className="space-y-5">
        <h1 className="font-serif text-3xl text-ink">Love Notes</h1>
        <EmptyState
          icon={<Heart className="h-5 w-5" aria-hidden="true" />}
          title="Not connected yet"
          description="Connect with your partner in Luvia Together to start exchanging supportive Love Notes."
          action={
            <Link
              href="/partner/settings"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Open Together setup
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-deep-love">
            Conversation
          </p>
          <h1 className="font-serif text-3xl text-ink">{counterpart}</h1>
        </div>
        <Badge variant={connection?.status === "active" ? "wellness" : "outline"}>
          {connection?.status === "active" ? "Connected" : "Sharing paused"}
        </Badge>
      </div>

      {error ? <Alert tone="warning">{error}</Alert> : null}

      <Card
        ref={scrollContainerRef}
        className="p-3 sm:p-5 min-h-[300px] max-h-[55svh] overflow-y-auto space-y-4"
      >
        {hasMore ? (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              disabled={loadingOlder}
              onClick={() => void loadOlderMessages()}
            >
              {loadingOlder ? "Loading older…" : "Load older messages"}
            </Button>
          </div>
        ) : null}

        {loading ? (
          <p className="text-sm text-ink-muted text-center py-10">Loading conversation…</p>
        ) : groupedByDay.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-5 w-5" aria-hidden="true" />}
            title="Start with something gentle"
            description="Send a short note, a virtual hug, or pick a curated message below."
            className="border-0 bg-transparent py-6"
          />
        ) : (
          groupedByDay.map((group) => (
            <div key={group.day} className="space-y-2.5">
              <div className="flex justify-center">
                <span className="rounded-full bg-warm-care border border-border px-3 py-0.5 text-[0.7rem] font-medium text-ink-muted">
                  {group.day}
                </span>
              </div>
              {group.items.map((note) => (
                <LoveNoteBubble
                  key={note.id}
                  note={note}
                  onReact={handleReact}
                  onHide={handleHide}
                  onRetry={handleRetry}
                />
              ))}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </Card>

      {showSuggestions ? (
        <Card className="p-3.5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-deep-love">
            Tap to edit before sending
          </p>
          <div className="grid gap-2">
            {GENERAL_LOVE_SUGGESTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDraft(item.body);
                  setMessageType("suggestion");
                  setShowSuggestions(false);
                }}
                className="rounded-xl border border-border bg-warm-care/60 px-3 py-2 text-left text-xs hover:bg-soft-embrace/30 cursor-pointer"
              >
                <span className="block font-semibold text-ink">{item.context}</span>
                <span className="text-ink-muted">{item.body}</span>
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="blush"
            size="sm"
            disabled={connection?.status !== "active"}
            onClick={() => void sendNote("Sending you a warm virtual hug.", "hug")}
          >
            Virtual hug
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={connection?.status !== "active"}
            onClick={() => void sendNote("Thinking of you with love.", "heart")}
          >
            <Heart className="h-3.5 w-3.5 text-deep-love" aria-hidden="true" />
            Send heart
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowSuggestions((v) => !v)}>
            <Sparkles className="h-3.5 w-3.5 text-deep-love" aria-hidden="true" />
            Suggestions
          </Button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendNote(draft, messageType);
          }}
          className="flex items-end gap-2"
        >
          <div className="flex-1 min-w-0">
            <label htmlFor="love-note-input" className="sr-only">
              Write a Love Note
            </label>
            <textarea
              id="love-note-input"
              rows={2}
              maxLength={500}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                connection?.status === "active"
                  ? "Write a gentle, supportive note (max 500 chars)…"
                  : "Messaging is paused while sharing is paused."
              }
              disabled={connection?.status !== "active"}
              className="w-full rounded-xl border border-border bg-warm-care/60 px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/80 focus-visible:outline-2 focus-visible:outline-deep-love"
            />
            <p className="text-[0.68rem] text-ink-muted text-right tabular-nums">
              {draft.length}/500
            </p>
          </div>
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || connection?.status !== "active"}
            aria-label="Send message"
            className="mb-5 shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
