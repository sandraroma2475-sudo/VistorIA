"use client";

import { useStore } from "@/lib/hooks";
import { getAuth } from "@/lib/storage";
import { SoloDashboard } from "@/components/dashboard/solo-dashboard";
import { AgencyBrokerDashboard } from "@/components/dashboard/agency-broker-dashboard";
import { AgencyAdminDashboard } from "@/components/dashboard/agency-admin-dashboard";

export default function DashboardPage() {
  const user = useStore(getAuth);

  if (!user) return null; // AppShell handles redirect

  switch (user.role) {
    case "SOLO_BROKER":
    case "CORRETOR_INDEPENDENTE":
      return <SoloDashboard user={user} />;
    case "AGENCY_ADMIN":
      return <AgencyAdminDashboard user={user} />;
    case "AGENCY_BROKER":
    case "CORRETOR_IMOBILIARIA":
      return <AgencyBrokerDashboard user={user} />;
    default:
      return <SoloDashboard user={user} />;
  }
}
