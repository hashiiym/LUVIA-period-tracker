import { AppShell } from "@/components/layout/app-shell";

export default function PersonalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell mode="personal">{children}</AppShell>;
}
