"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Calendar,
  Eye,
  Heart,
  HeartHandshake,
  LogOut,
  PlusCircle,
  Settings,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import {
  BRAND,
  PARTNER_BOTTOM_NAV,
  PARTNER_SECONDARY_NAV,
  PERSONAL_BOTTOM_NAV,
  PERSONAL_SECONDARY_NAV,
  type NavItem,
} from "@/config/brand";
import { clearPrivateClientCaches } from "@/lib/security/headers";
import type { AppMode } from "@/types/domain";
import { LuviaWordmark } from "@/components/brand/luvia-wordmark";
import { cn } from "@/lib/utils";

function NavIcon({ name, className }: { name: NavItem["icon"]; className?: string }) {
  const icons = {
    sun: Sun,
    calendar: Calendar,
    "plus-circle": PlusCircle,
    "bar-chart-3": BarChart3,
    "heart-handshake": HeartHandshake,
    heart: Heart,
    sparkles: Sparkles,
    settings: Settings,
    users: Users,
  } as const;
  const Icon = icons[name];
  return <Icon className={className} aria-hidden="true" />;
}

export function PreviewBanner({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 border-b border-deep-love/20 bg-soft-embrace/55 px-3 py-1.5 text-center text-xs font-semibold text-ink",
        className,
      )}
    >
      <Eye className="h-3.5 w-3.5 shrink-0 text-deep-love" aria-hidden="true" />
      <span>{BRAND.previewBannerLabel}</span>
    </div>
  );
}

/**
 * Explicit mode switcher (PRD §2.1).
 * Always purges unrelated cached client state before navigating between modes.
 */
export function ModeSwitcher({
  currentMode,
  compact = false,
}: {
  currentMode: AppMode;
  compact?: boolean;
}) {
  const router = useRouter();
  const targetMode: AppMode = currentMode === "personal" ? "partner" : "personal";
  const targetHref = targetMode === "partner" ? "/partner/today" : "/today";

  function handleSwitch() {
    clearPrivateClientCaches();
    router.push(targetHref);
  }

  return (
    <button
      type="button"
      onClick={handleSwitch}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-xs font-semibold text-ink hover:bg-soft-embrace/30 transition-colors min-h-11 px-3 cursor-pointer",
        compact ? "min-w-11 px-2.5" : "w-full justify-between px-3.5",
      )}
      aria-label={`Switch to ${targetMode === "partner" ? "Partner Mode (Luvia Together)" : "Personal Mode"}`}
    >
      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
        <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-deep-love" aria-hidden="true" />
        <span className={compact ? "sr-only sm:not-sr-only" : ""}>
          {targetMode === "partner" ? "Partner view" : "Personal view"}
        </span>
      </span>
    </button>
  );
}

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  async function handleSignOut() {
    clearPrivateClientCaches();
    try {
      const { createSupabaseBrowserClient } = await import("@/lib/supabase/client");
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Fail gracefully if session is already expired or env is unconfigured.
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      aria-label="Sign out"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-xs font-semibold text-ink-muted hover:text-deep-love hover:bg-soft-embrace/25 transition-colors min-h-11 px-3 cursor-pointer",
        compact ? "min-w-11 px-2.5" : "w-full justify-between px-3.5",
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? "sr-only" : ""}>Sign out</span>
      </span>
    </button>
  );
}

function DesktopSidebar({
  mode,
  primaryNav,
  secondaryNav,
  isAuthenticated,
}: {
  mode: AppMode;
  primaryNav: readonly NavItem[];
  secondaryNav: readonly NavItem[];
  isAuthenticated: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside
      aria-label={`${mode === "personal" ? "Personal" : "Partner"} navigation`}
      className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface/90 md:px-4 md:py-5 min-h-svh sticky top-0 h-svh"
    >
      <div className="mb-6 px-2">
        <LuviaWordmark href="/" showTagline />
        <p className="mt-3 inline-flex items-center rounded-full border border-border bg-warm-care px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-deep-love">
          {mode === "personal" ? "Personal mode" : "Luvia Together · Partner"}
        </p>
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label="Primary">
        {primaryNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium min-h-11 transition-colors",
                active
                  ? "bg-deep-love text-surface shadow-xs"
                  : "text-ink hover:bg-soft-embrace/30",
              )}
            >
              <NavIcon name={item.icon} className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div className="my-3 border-t border-border" />

        {secondaryNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium min-h-11 transition-colors",
                active
                  ? "bg-soft-embrace/60 text-ink font-semibold"
                  : "text-ink-muted hover:bg-soft-embrace/25 hover:text-ink",
              )}
            >
              <NavIcon name={item.icon} className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 pt-4 border-t border-border space-y-2">
        <ModeSwitcher currentMode={mode} />
        {isAuthenticated ? <SignOutButton /> : null}
      </div>
    </aside>
  );
}

function BottomNav({
  items,
  label,
}: {
  items: readonly NavItem[];
  label: string;
}) {
  const pathname = usePathname();
  const colsClass = items.length === 4 ? "grid-cols-4" : "grid-cols-5";

  return (
    <nav
      aria-label={label}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom,0px)]"
    >
      <ul className={cn("grid items-stretch", colsClass)}>
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-14 px-1 py-2 text-[0.68rem] font-semibold transition-colors",
                  active ? "text-deep-love" : "text-ink-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                    active ? "bg-soft-embrace/65" : "bg-transparent",
                  )}
                >
                  <NavIcon name={item.icon} className="h-4.5 w-4.5" />
                </span>
                <span className="truncate max-w-full leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function AppShell({
  mode,
  isAuthenticated = false,
  children,
}: {
  mode: AppMode;
  isAuthenticated?: boolean;
  children: React.ReactNode;
}) {
  const primaryNav = mode === "personal" ? PERSONAL_BOTTOM_NAV : PARTNER_BOTTOM_NAV;
  const secondaryNav =
    mode === "personal" ? PERSONAL_SECONDARY_NAV : PARTNER_SECONDARY_NAV;
  const headerSettingsHref = mode === "personal" ? "/settings" : "/partner/settings";

  return (
    <div className="flex min-h-svh bg-warm-care text-ink">
      <DesktopSidebar
        mode={mode}
        primaryNav={primaryNav}
        secondaryNav={secondaryNav}
        isAuthenticated={isAuthenticated}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {!isAuthenticated ? <PreviewBanner /> : null}

        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-warm-care/95 backdrop-blur-sm px-4 py-2.5 md:px-6">
          <div className="flex items-center gap-2 min-w-0 md:hidden">
            <LuviaWordmark href="/" />
            <span className="sr-only">
              {mode === "personal" ? "Personal mode" : "Partner mode"}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-ink">
              {mode === "personal" ? BRAND.title : BRAND.togetherName}
            </span>
            <span className="text-xs text-ink-muted">
              · {mode === "personal" ? "Private personal space" : "Connected view"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mode === "personal" ? (
              <Link
                href="/together"
                aria-label="Open Luvia Together"
                className="md:hidden inline-flex items-center justify-center rounded-xl border border-border bg-surface text-deep-love min-h-11 min-w-11 hover:bg-soft-embrace/30 transition-colors"
              >
                <Users className="h-4.5 w-4.5" aria-hidden="true" />
              </Link>
            ) : null}

            <div className="md:hidden">
              <ModeSwitcher currentMode={mode} compact />
            </div>

            <Link
              href={headerSettingsHref}
              aria-label="Settings"
              className="md:hidden inline-flex items-center justify-center rounded-xl border border-border bg-surface text-ink min-h-11 min-w-11 hover:bg-soft-embrace/30 transition-colors"
            >
              <Settings className="h-4.5 w-4.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          className="flex-1 w-full max-w-4xl mx-auto px-4 pt-5 pb-24 md:px-8 md:py-8 md:pb-12"
        >
          {children}
        </main>

        <BottomNav
          items={primaryNav}
          label={mode === "personal" ? "Personal mode navigation" : "Partner mode navigation"}
        />
      </div>
    </div>
  );
}
