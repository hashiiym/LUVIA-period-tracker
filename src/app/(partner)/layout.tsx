import { AppShell } from "@/components/layout/app-shell";

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell mode="partner">{children}</AppShell>;
}
