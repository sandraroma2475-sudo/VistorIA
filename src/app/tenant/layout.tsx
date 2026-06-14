// Tenant layout — no AppShell, no auth. Lightweight wrapper.
export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
