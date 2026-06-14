"use client";

import Link from "next/link";
import {
  Building2,
  ClipboardList,
  ClipboardCheck,
  Clock,
  Users,
  Plus,
  TrendingUp,
  Info,
  ArrowRight,
  MapPin,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { PropertyCard } from "@/components/property/property-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/hooks";
import {
  getInspections,
  getOrganization,
  getProperties,
  getPropertiesForUser,
  getUsersByOrganization,
} from "@/lib/storage";
import { MOCK_PRODUCTIVITY } from "@/lib/mock-data";
import { User } from "@/types";

export function AgencyAdminDashboard({ user }: { user: User }) {
  const org = useStore(() => getOrganization(user.organizationId));
  const allOrgProperties = useStore(() => getPropertiesForUser(user));
  const allInspections = useStore(getInspections);
  const teamMembers = useStore(() => getUsersByOrganization(user.organizationId));

  const brokers = teamMembers.filter((u) => u.role === "AGENCY_BROKER");
  const propIds = new Set(allOrgProperties.map((p) => p.id));
  const orgInspections = allInspections.filter((i) => propIds.has(i.propertyId));

  const initialCount = orgInspections.filter((i) => i.kind === "INICIAL").length;
  const finalCount = orgInspections.filter((i) => i.kind === "FINAL").length;
  // Link sent to tenant but photos not submitted yet
  const pendingCount = orgInspections.filter((i) => i.tenantLinkSentAt && !i.tenantSubmitted).length;
  // Tenant submitted photos, broker hasn't approved/rejected yet
  const awaitingReviewCount = orgInspections.filter((i) => i.tenantSubmitted && i.status === "EM_REVISAO").length;
  // Properties with at least one contested inspection → need presential visit
  const contestedPropIds = new Set(orgInspections.filter((i) => i.status === "CONTESTADA").map((i) => i.propertyId));
  const presentialCount = contestedPropIds.size;

  return (
    <AppShell>
      <PageHeader
        title={`Painel administrativo — ${org?.name ?? "Imobiliária"}`}
        description="Visão geral da sua equipe e carteira de imóveis"
        actions={
          <>
            <Link href="/team">
              <Button variant="outline">
                <Users /> Gerenciar equipe
              </Button>
            </Link>
            <Link href="/properties/new">
              <Button>
                <Plus /> Cadastrar imóvel
              </Button>
            </Link>
          </>
        }
      />

      {/* Info banner */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-purple-200 bg-purple-50 p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-purple-600" />
        <p className="text-sm text-purple-800">
          Você é administrador da <strong>{org?.name}</strong>. Aqui você vê toda a carteira,
          acompanha a equipe e gerencia vistorias de todos os corretores.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Imóveis na carteira" value={allOrgProperties.length} icon={Building2} tone="text-blue-600 bg-blue-50" />
        <StatCard label="Corretores ativos" value={brokers.length} icon={Users} tone="text-purple-600 bg-purple-50" />
        <StatCard label="Vistorias iniciais" value={initialCount} icon={ClipboardList} tone="text-indigo-600 bg-indigo-50" />
        <StatCard label="Vistorias finais" value={finalCount} icon={ClipboardCheck} tone="text-green-600 bg-green-50" />
        <StatCard label="Aguardando revisão" value={awaitingReviewCount} icon={UserCheck} tone="text-amber-600 bg-amber-50" />
        <StatCard label="Vistoria presencial" value={presentialCount} icon={MapPin} tone="text-red-600 bg-red-50" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Property list */}
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Carteira de imóveis</h2>
            <span className="text-sm text-muted-foreground">
              {allOrgProperties.length} {allOrgProperties.length === 1 ? "imóvel" : "imóveis"}
            </span>
          </div>
          {allOrgProperties.length === 0 ? (
            <Card className="p-10 text-center text-muted-foreground">
              Nenhum imóvel cadastrado.{" "}
              <Link href="/properties/new" className="text-primary hover:underline">
                Cadastre o primeiro.
              </Link>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {allOrgProperties.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          )}
        </div>

        {/* Team sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Produtividade da equipe
                </CardTitle>
                <Link href="/team">
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs">
                    Ver tudo <ArrowRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {brokers.map((broker) => {
                const prod = MOCK_PRODUCTIVITY[broker.id] ?? { properties: 0, inspections: 0, approved: 0, contested: 0 };
                const brokerProps = allOrgProperties.filter((p) => p.assignedBrokerId === broker.id);
                return (
                  <div key={broker.id} className="rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{broker.name}</p>
                      <Badge tone="neutral">{brokerProps.length} imóveis</Badge>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1 text-center text-xs text-muted-foreground">
                      <div>
                        <p className="font-semibold text-foreground">{prod.inspections}</p>
                        <p>vistorias</p>
                      </div>
                      <div>
                        <p className="font-semibold text-green-600">{prod.approved}</p>
                        <p>aprovadas</p>
                      </div>
                      <div>
                        <p className="font-semibold text-red-600">{prod.contested}</p>
                        <p>contest.</p>
                      </div>
                    </div>
                  </div>
                );
              })}
              {brokers.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Nenhum corretor na equipe.{" "}
                  <Link href="/team" className="text-primary hover:underline">
                    Adicionar corretor
                  </Link>
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
