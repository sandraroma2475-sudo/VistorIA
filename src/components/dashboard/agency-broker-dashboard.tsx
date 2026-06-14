"use client";

import Link from "next/link";
import {
  Building2,
  ClipboardList,
  ClipboardCheck,
  Clock,
  Info,
  Plus,
  MapPin,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { PropertyCard } from "@/components/property/property-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { useStore } from "@/lib/hooks";
import { getInspections, getOrganization, getPropertiesForUser } from "@/lib/storage";
import { User } from "@/types";

export function AgencyBrokerDashboard({ user }: { user: User }) {
  const org = useStore(() => getOrganization(user.organizationId));
  const properties = useStore(() => getPropertiesForUser(user));
  const inspections = useStore(getInspections);

  const propIds = new Set(properties.map((p) => p.id));
  const mine = inspections.filter((i) => propIds.has(i.propertyId));

  // Link sent to tenant but photos not submitted yet
  const pendingCount = mine.filter((i) => i.tenantLinkSentAt && !i.tenantSubmitted).length;
  // Tenant submitted photos, broker hasn't approved/rejected yet
  const reviewCount = mine.filter((i) => i.tenantSubmitted && i.status === "EM_REVISAO").length;
  const completedCount = mine.filter((i) => i.status === "APROVADA").length;
  // Properties with at least one contested inspection → need presential visit
  const contestedPropIds = new Set(mine.filter((i) => i.status === "CONTESTADA").map((i) => i.propertyId));
  const presentialCount = contestedPropIds.size;

  return (
    <AppShell>
      <PageHeader
        title={`Painel do corretor — ${org?.name ?? "Imobiliária"}`}
        description="Seus imóveis atribuídos e cadastrados"
        actions={
          <Link href="/properties/new">
            <Button>
              <Plus /> Cadastrar imóvel
            </Button>
          </Link>
        }
      />

      {/* Info banner */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <p className="text-sm text-indigo-800">
          Você é corretor da <strong>{org?.name}</strong>. Aqui aparecem os imóveis atribuídos pela imobiliária
          e os que você mesmo cadastrar. O administrador da imobiliária também visualiza toda a carteira.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Imóveis atribuídos" value={properties.length} icon={Building2} tone="text-blue-600 bg-blue-50" />
        <StatCard label="Vistorias pendentes" value={pendingCount} icon={Clock} tone="text-amber-600 bg-amber-50" hint="Link enviado, inquilino ainda não enviou fotos" />
        <StatCard label="Aguardando revisão" value={reviewCount} icon={UserCheck} tone="text-indigo-600 bg-indigo-50" hint="Fotos enviadas pelo inquilino, pendente revisão" />
        <StatCard label="Vistorias aprovadas" value={completedCount} icon={ClipboardCheck} tone="text-green-600 bg-green-50" />
        <StatCard label="Vistoria presencial" value={presentialCount} icon={MapPin} tone="text-red-600 bg-red-50" hint="Imóveis com vistoria contestada" />
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Imóveis atribuídos</h2>
          <span className="text-sm text-muted-foreground">
            {properties.length} {properties.length === 1 ? "imóvel" : "imóveis"}
          </span>
        </div>
        {properties.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            Nenhum imóvel atribuído a você ainda. Aguarde a imobiliária designar imóveis.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {properties.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
