"use client";

import Link from "next/link";
import {
  Building2,
  ClipboardList,
  ClipboardCheck,
  Clock,
  Plus,
  Info,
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
import { getAuth, getInspections, getOrganization, getPropertiesForUser } from "@/lib/storage";
import { User } from "@/types";

export function SoloDashboard({ user }: { user: User }) {
  const org = useStore(() => getOrganization(user.organizationId));
  const properties = useStore(() => getPropertiesForUser(user));
  const inspections = useStore(getInspections);

  const propIds = new Set(properties.map((p) => p.id));
  const mine = inspections.filter((i) => propIds.has(i.propertyId));

  const initialCount = mine.filter((i) => i.kind === "INICIAL").length;
  const finalCount = mine.filter((i) => i.kind === "FINAL").length;
  // Link sent to tenant but photos not submitted yet
  const pendingLinkCount = mine.filter((i) => i.tenantLinkSentAt && !i.tenantSubmitted).length;
  // Tenant submitted photos, broker hasn't approved/rejected yet
  const awaitingReviewCount = mine.filter((i) => i.tenantSubmitted && i.status === "EM_REVISAO").length;
  // Properties with at least one contested inspection → need presential visit
  const contestedPropIds = new Set(mine.filter((i) => i.status === "CONTESTADA").map((i) => i.propertyId));
  const presentialCount = contestedPropIds.size;

  return (
    <AppShell>
      <PageHeader
        title="Painel do corretor independente"
        description={org?.name ?? "Seus imóveis e vistorias"}
        actions={
          <>
            <Link href="/properties/new">
              <Button variant="outline">
                <Building2 /> Cadastrar imóvel
              </Button>
            </Link>
            <Link href="/properties/new">
              <Button>
                <Plus /> Nova vistoria
              </Button>
            </Link>
          </>
        }
      />

      {/* Info banner */}
      <div className="mb-6 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p className="text-sm text-blue-800">
          Você é um corretor autônomo. Todos os imóveis cadastrados aqui são de sua gestão exclusiva —
          apenas você os visualiza.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Meus imóveis" value={properties.length} icon={Building2} tone="text-blue-600 bg-blue-50" />
        <StatCard label="Vistorias iniciais" value={initialCount} icon={ClipboardList} tone="text-indigo-600 bg-indigo-50" />
        <StatCard label="Vistorias finais" value={finalCount} icon={ClipboardCheck} tone="text-green-600 bg-green-50" />
        <StatCard
          label="Vistorias pendentes"
          value={pendingLinkCount}
          icon={Clock}
          tone="text-amber-600 bg-amber-50"
          hint="Link enviado, inquilino ainda não enviou fotos"
        />
        <StatCard
          label="Aguardando revisão"
          value={awaitingReviewCount}
          icon={UserCheck}
          tone="text-indigo-600 bg-indigo-50"
          hint="Fotos enviadas pelo inquilino, pendente revisão"
        />
        <StatCard
          label="Vistoria presencial"
          value={presentialCount}
          icon={MapPin}
          tone="text-red-600 bg-red-50"
          hint="Imóveis com vistoria contestada"
        />
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Meus imóveis</h2>
          <span className="text-sm text-muted-foreground">
            {properties.length} {properties.length === 1 ? "imóvel" : "imóveis"}
          </span>
        </div>
        {properties.length === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            Nenhum imóvel cadastrado.{" "}
            <Link href="/properties/new" className="text-primary hover:underline">
              Cadastre o primeiro.
            </Link>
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
