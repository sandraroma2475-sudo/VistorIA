"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea, Field } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RoomBuilder } from "@/components/rooms/room-builder";
import { saveProperty, getAuth, getBrokersByOrganization, getOrganization } from "@/lib/storage";
import { DEFAULT_ROOM_NAMES, buildRoomsFromNames } from "@/lib/room-checklist";
import { uid } from "@/lib/utils";
import { Organization, Property, PropertyType, Room, User } from "@/types";

const PROPERTY_TYPES: PropertyType[] = [
  "APARTAMENTO",
  "CASA",
  "STUDIO",
  "KITNET",
  "COMERCIAL",
  "TERRENO",
];
const TYPE_LABEL: Record<PropertyType, string> = {
  APARTAMENTO: "Apartamento",
  CASA: "Casa",
  STUDIO: "Studio",
  KITNET: "Kitnet",
  COMERCIAL: "Comercial",
  TERRENO: "Terreno",
};

function defaultRoomsForType(type: PropertyType, bedrooms: number, bathrooms: number): Room[] {
  const names: string[] = [];

  // Sala
  if (type === "STUDIO") names.push("Sala de estar");
  else names.push("Sala de estar");

  // Quartos
  const beds = Math.max(1, bedrooms);
  if (beds === 1) {
    names.push("Quarto");
  } else {
    for (let i = 0; i < beds; i++) names.push("Quarto");
  }

  // Cozinha
  if (type === "STUDIO") names.push("Cozinha americana");
  else names.push("Cozinha");

  // Banheiros
  const baths = Math.max(1, bathrooms);
  for (let i = 0; i < baths; i++) names.push("Banheiro social");

  // Área de serviço
  if (type !== "STUDIO") names.push("Área de serviço");

  // Varanda for apts/studios
  if (type === "APARTAMENTO" || type === "STUDIO") names.push("Varanda");

  return buildRoomsFromNames(names);
}

export default function NewPropertyPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [brokers, setBrokers] = useState<User[]>([]);
  const [selectedBrokerId, setSelectedBrokerId] = useState("");
  const [form, setForm] = useState({
    title: "",
    address: "",
    city: "",
    state: "SP",
    type: "APARTAMENTO" as PropertyType,
    areaM2: "",
    bedrooms: "2",
    bathrooms: "1",
    parkingSpots: "1",
    description: "",
    owner: "",
  });
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const u = getAuth();
    if (!u) return;
    setUser(u);
    // Only legacy CORRETOR_IMOBILIARIA without org is blocked; AGENCY_BROKER can now create
    if (u.role === "CORRETOR_IMOBILIARIA" && !u.organizationId) {
      router.replace("/dashboard");
      return;
    }
    setOrg(getOrganization(u.organizationId) ?? null);
    if (u.role === "AGENCY_ADMIN") {
      setBrokers(getBrokersByOrganization(u.organizationId));
    }
    // Pre-populate default rooms
    setRooms(defaultRoomsForType("APARTAMENTO", 2, 1));
  }, [router]);

  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  // Clamp numeric fields to non-negative integers
  const setPositive = (k: keyof typeof form, v: string) => {
    const n = parseInt(v, 10);
    set(k, isNaN(n) ? "" : String(Math.max(0, n)));
  };

  const setPositiveDecimal = (k: keyof typeof form, v: string) => {
    const n = parseFloat(v);
    set(k, isNaN(n) ? "" : String(Math.max(0, n)));
  };

  const handleTypeOrBedsChange = (
    k: "type" | "bedrooms" | "bathrooms",
    v: string
  ) => {
    const next = { ...form, [k]: v };
    set(k as keyof typeof form, v);
    setRooms(
      defaultRoomsForType(
        next.type as PropertyType,
        Number(next.bedrooms) || 1,
        Number(next.bathrooms) || 1
      )
    );
  };

  const handleSave = () => {
    if (!form.title.trim()) {
      setError("Informe ao menos o título do imóvel.");
      return;
    }
    if (!user) return;
    if (user.role === "AGENCY_ADMIN" && !selectedBrokerId) {
      setError("Selecione o corretor responsável.");
      return;
    }

    const isAdmin = user.role === "AGENCY_ADMIN";
    const isAgencyBroker = user.role === "AGENCY_BROKER" || user.role === "CORRETOR_IMOBILIARIA";
    const assignedBrokerId = isAdmin ? selectedBrokerId : user.id;
    const assignedBroker = isAdmin
      ? brokers.find((b) => b.id === selectedBrokerId)
      : user;
    const agentLabel = (isAdmin || isAgencyBroker) && org
      ? `${isAdmin ? (assignedBroker?.name ?? "Corretor") : user.name} — ${org.name}`
      : user.name;

    const property: Property = {
      id: uid("prop"),
      organizationId: user.organizationId,
      assignedBrokerId,
      title: form.title.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      type: form.type,
      areaM2: Number(form.areaM2) || 0,
      bedrooms: Number(form.bedrooms) || 0,
      bathrooms: Number(form.bathrooms) || 0,
      parkingSpots: Number(form.parkingSpots) || 0,
      description: form.description.trim(),
      owner: form.owner.trim(),
      agent: agentLabel,
      agentUserId: assignedBrokerId,
      rooms: rooms.length > 0 ? rooms : defaultRoomsForType(form.type, Number(form.bedrooms) || 1, Number(form.bathrooms) || 1),
      createdAt: new Date().toISOString(),
      initialStatus: "NAO_INICIADA",
      finalStatus: "NAO_INICIADA",
    };
    saveProperty(property);
    router.push(`/properties/${property.id}`);
  };

  if (!user) return null;

  const totalRegionsSelected = rooms.reduce(
    (acc, r) => acc + r.regions.filter((reg) => reg.required !== false).length,
    0
  );

  return (
    <AppShell>
      <PageHeader
        title="Cadastrar imóvel"
        description="Preencha os dados e configure o checklist de fotos para o inquilino."
        backHref="/dashboard"
        backLabel="Voltar ao dashboard"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* ---------------------------------------------------------------- */}
        {/* Property form — takes 3/5 of the grid                           */}
        {/* ---------------------------------------------------------------- */}
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Dados do imóvel</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Título" className="sm:col-span-2">
                <Input
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="Ex: Apartamento Vila Mariana"
                />
              </Field>
              <Field label="Endereço" className="sm:col-span-2">
                <Input
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  placeholder="Rua, número, complemento"
                />
              </Field>
              <Field label="Cidade">
                <Input
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                  placeholder="São Paulo"
                />
              </Field>
              <Field label="Estado">
                <Input
                  value={form.state}
                  onChange={(e) => set("state", e.target.value)}
                  placeholder="SP"
                  maxLength={2}
                />
              </Field>
              <Field label="Tipo de imóvel">
                <Select
                  value={form.type}
                  onChange={(e) =>
                    handleTypeOrBedsChange("type", e.target.value)
                  }
                >
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABEL[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Área (m²)">
                <Input
                  type="number"
                  min="0"
                  value={form.areaM2}
                  onChange={(e) => setPositiveDecimal("areaM2", e.target.value)}
                  placeholder="68"
                />
              </Field>
              <Field label="Quartos">
                <Input
                  type="number"
                  min="0"
                  value={form.bedrooms}
                  onChange={(e) =>
                    handleTypeOrBedsChange("bedrooms", String(Math.max(0, parseInt(e.target.value, 10) || 0)))
                  }
                />
              </Field>
              <Field label="Banheiros">
                <Input
                  type="number"
                  min="0"
                  value={form.bathrooms}
                  onChange={(e) =>
                    handleTypeOrBedsChange("bathrooms", String(Math.max(0, parseInt(e.target.value, 10) || 0)))
                  }
                />
              </Field>
              <Field label="Vagas">
                <Input
                  type="number"
                  min="0"
                  value={form.parkingSpots}
                  onChange={(e) => setPositive("parkingSpots", e.target.value)}
                />
              </Field>
              <Field label="Proprietário">
                <Input
                  value={form.owner}
                  onChange={(e) => set("owner", e.target.value)}
                  placeholder="Nome do proprietário"
                />
              </Field>
              {user?.role === "AGENCY_ADMIN" && brokers.length > 0 && (
                <Field label="Corretor responsável">
                  <Select
                    value={selectedBrokerId}
                    onChange={(e) => setSelectedBrokerId(e.target.value)}
                  >
                    <option value="">Selecionar corretor…</option>
                    {brokers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Descrição" className="sm:col-span-2">
                <Textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Detalhes relevantes do imóvel…"
                />
              </Field>
            </CardContent>
          </Card>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Room builder — takes 2/5 of the grid                            */}
        {/* ---------------------------------------------------------------- */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Checklist de fotos</CardTitle>
            </CardHeader>
            <CardContent>
              <RoomBuilder
                rooms={rooms}
                onChange={setRooms}
                readonlyRooms={false}
                isPremium={user?.isPremium ?? false}
              />
            </CardContent>
          </Card>

          {error ? (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <Badge tone="info">
              {rooms.length} cômodos • {totalRegionsSelected} fotos
            </Badge>
            <Button onClick={handleSave} size="lg">
              <Save /> Salvar imóvel
            </Button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
