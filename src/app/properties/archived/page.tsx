"use client";

import Link from "next/link";
import { Archive, MapPin, BedDouble, Bath, Clock } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/hooks";
import { getAuth, getArchivedPropertiesForUser } from "@/lib/storage";
import { formatDateTime } from "@/lib/utils";

const TYPE_LABEL: Record<string, string> = {
  APARTAMENTO: "Apartamento",
  CASA: "Casa",
  STUDIO: "Studio",
  KITNET: "Kitnet",
  COMERCIAL: "Comercial",
  TERRENO: "Terreno",
};

export default function ArchivedPropertiesPage() {
  const user = useStore(getAuth);
  const properties = useStore(() =>
    user ? getArchivedPropertiesForUser(user) : []
  );

  return (
    <AppShell>
      <PageHeader
        title="Imóveis arquivados"
        description="Contratos encerrados — vistorias e relatórios preservados"
        backHref="/dashboard"
        backLabel="Voltar ao painel"
      />

      {properties.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          <Archive className="mx-auto mb-3 h-8 w-8 opacity-30" />
          <p className="text-sm">Nenhum imóvel arquivado ainda.</p>
          <p className="mt-1 text-xs">
            Use "Encerrar contrato" em um imóvel para movê-lo aqui.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {properties
            .slice()
            .sort((a, b) => (a.archivedAt! < b.archivedAt! ? 1 : -1))
            .map((p) => (
              <Link key={p.id} href={`/properties/${p.id}`}>
                <Card className="h-full cursor-pointer opacity-80 transition-opacity hover:opacity-100">
                  <CardContent className="p-4">
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold leading-snug">{p.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {TYPE_LABEL[p.type] ?? p.type}
                        </p>
                      </div>
                      <Badge tone="neutral">Arquivado</Badge>
                    </div>

                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {p.address}
                        {p.city ? `, ${p.city}` : ""}
                      </p>
                      <p className="flex items-center gap-2">
                        <BedDouble className="h-3 w-3" />
                        {p.bedrooms} quartos
                        <Bath className="h-3 w-3 ml-1" />
                        {p.bathrooms} banheiros
                      </p>
                      {p.archivedAt && (
                        <p className="flex items-center gap-1 mt-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          Encerrado em {formatDateTime(p.archivedAt)}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
        </div>
      )}
    </AppShell>
  );
}
