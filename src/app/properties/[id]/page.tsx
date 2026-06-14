"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MapPin,
  User as UserIcon,
  Maximize,
  BedDouble,
  Bath,
  Car,
  Play,
  FileText,
  Building2,
  History,
  DoorOpen,
  Pencil,
  Check,
  X,
  Archive,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RoomBuilder } from "@/components/rooms/room-builder";
import { Input, Select, Textarea, Field } from "@/components/ui/input";
import { useStore } from "@/lib/hooks";
import {
  getProperty,
  getInspectionsByProperty,
  findInspection,
  updateProperty,
  archiveProperty,
  deleteProperty,
  getAuth,
  getBrokersByOrganization,
  getOrganization,
} from "@/lib/storage";
import { startInspection } from "@/lib/inspection-actions";
import {
  INSPECTION_STATUS_LABEL,
  INSPECTION_STATUS_TONE,
} from "@/lib/report";
import { formatDateTime } from "@/lib/utils";
import { Property, PropertyType, Room } from "@/types";

const PROPERTY_TYPES: PropertyType[] = [
  "APARTAMENTO", "CASA", "STUDIO", "KITNET", "COMERCIAL", "TERRENO",
];

const TYPE_LABEL: Record<string, string> = {
  APARTAMENTO: "Apartamento",
  CASA: "Casa",
  STUDIO: "Studio",
  KITNET: "Kitnet",
  COMERCIAL: "Comercial",
  TERRENO: "Terreno",
};

export default function PropertyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  // Rooms editing
  const [editingRooms, setEditingRooms] = useState(false);
  const [draftRooms, setDraftRooms] = useState<Room[]>([]);

  // Property data editing
  const [editingData, setEditingData] = useState(false);
  const [draft, setDraft] = useState<Partial<Property>>({});

  // Transfer
  const [transferTarget, setTransferTarget] = useState("");
  const [showTransferModal, setShowTransferModal] = useState(false);

  // Archive / Delete
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const user = getAuth();
  const property = useStore(() => getProperty(id));
  const inspections = useStore(() => getInspectionsByProperty(id));
  const brokers = user?.role === "AGENCY_ADMIN"
    ? getBrokersByOrganization(user.organizationId)
    : [];

  if (!property) {
    return (
      <AppShell>
        <PageHeader title="Imóvel não encontrado" backHref="/dashboard" />
        <Card className="p-8 text-center text-muted-foreground">
          O imóvel solicitado não existe.{" "}
          <Link href="/dashboard" className="text-primary hover:underline">
            Voltar ao dashboard
          </Link>
        </Card>
      </AppShell>
    );
  }

  const initial = findInspection(id, "INICIAL");
  const final = findInspection(id, "FINAL");
  const isImobCorretor = user?.role === "CORRETOR_IMOBILIARIA" || user?.role === "AGENCY_BROKER";
  const isAdmin = user?.role === "AGENCY_ADMIN";

  // ---- Transfer ----
  const handleTransfer = () => {
    if (!transferTarget || !property) return;
    const broker = brokers.find((b) => b.id === transferTarget);
    if (!broker) return;
    const org = user ? getOrganization(user.organizationId) : undefined;
    updateProperty(property.id, {
      assignedBrokerId: transferTarget,
      agent: `${broker.name} — ${org?.name ?? "Imobiliária"}`,
      agentUserId: transferTarget,
    });
    setShowTransferModal(false);
    setTransferTarget("");
  };

  // ---- Archive / Delete ----
  const handleArchive = () => {
    archiveProperty(id);
    router.push("/dashboard");
  };
  const handleDelete = () => {
    deleteProperty(id);
    router.push("/dashboard");
  };

  // ---- Inspection ----
  const start = (kind: "INICIAL" | "FINAL") => {
    const insp = startInspection(property, kind);
    router.push(`/inspections/${insp.id}`);
  };

  // ---- Room editing ----
  const startEditRooms = () => {
    setDraftRooms(property.rooms.map((r) => ({ ...r, regions: [...r.regions] })));
    setEditingRooms(true);
  };
  const saveRooms = () => {
    updateProperty(id, { rooms: draftRooms });
    setEditingRooms(false);
  };
  const cancelEditRooms = () => {
    setEditingRooms(false);
    setDraftRooms([]);
  };

  // ---- Data editing ----
  const startEditData = () => {
    setDraft({
      title: property.title,
      address: property.address,
      city: property.city,
      state: property.state,
      type: property.type,
      areaM2: property.areaM2,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      parkingSpots: property.parkingSpots,
      description: property.description,
      owner: property.owner,
      ownerEmail: property.ownerEmail,
    });
    setEditingData(true);
  };
  const saveData = () => {
    updateProperty(id, draft);
    setEditingData(false);
    setDraft({});
  };
  const cancelEditData = () => {
    setEditingData(false);
    setDraft({});
  };
  const setD = (k: keyof Property, v: string | number) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const totalSelected = (rooms: Room[]) =>
    rooms.reduce(
      (acc, r) => acc + r.regions.filter((reg) => reg.required !== false).length,
      0
    );

  const displayProp = { ...property, ...draft };

  return (
    <AppShell>
      <PageHeader
        title={editingData ? (draft.title as string) || property.title : property.title}
        description={`${TYPE_LABEL[property.type] ?? property.type} • ${property.areaM2} m²`}
        backHref="/dashboard"
        backLabel="Voltar ao dashboard"
        actions={
          <>
            {isAdmin && brokers.length > 0 && (
              <Button variant="outline" onClick={() => setShowTransferModal(true)}>
                Transferir corretor
              </Button>
            )}
            <Button onClick={() => start("INICIAL")} variant="outline">
              <Play /> Vistoria inicial
            </Button>
            <Button onClick={() => start("FINAL")}>
              <Play /> Vistoria final
            </Button>
            <Button variant="outline" onClick={() => setShowArchiveModal(true)} className="text-amber-600 border-amber-200 hover:bg-amber-50">
              <Archive className="h-4 w-4" /> Encerrar contrato
            </Button>
            <Button variant="outline" onClick={() => setShowDeleteModal(true)} className="text-red-600 border-red-200 hover:bg-red-50">
              <Trash2 className="h-4 w-4" /> Excluir imóvel
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: property data + rooms */}
        <div className="space-y-6 lg:col-span-2">

          {/* ---- Property data card ---- */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Dados do imóvel</CardTitle>
                {!editingData ? (
                  <Button size="sm" variant="outline" onClick={startEditData}>
                    <Pencil className="h-4 w-4" /> Editar
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={cancelEditData}>
                      <X className="h-4 w-4" /> Cancelar
                    </Button>
                    <Button size="sm" onClick={saveData}>
                      <Check className="h-4 w-4" /> Salvar
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingData ? (
                /* ---- Edit form ---- */
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Título" className="sm:col-span-2">
                    <Input
                      value={(draft.title as string) ?? ""}
                      onChange={(e) => setD("title", e.target.value)}
                      placeholder="Ex: Apartamento Vila Mariana"
                    />
                  </Field>
                  <Field label="Endereço" className="sm:col-span-2">
                    <Input
                      value={(draft.address as string) ?? ""}
                      onChange={(e) => setD("address", e.target.value)}
                    />
                  </Field>
                  <Field label="Cidade">
                    <Input
                      value={(draft.city as string) ?? ""}
                      onChange={(e) => setD("city", e.target.value)}
                    />
                  </Field>
                  <Field label="Estado">
                    <Input
                      value={(draft.state as string) ?? ""}
                      onChange={(e) => setD("state", e.target.value)}
                      maxLength={2}
                    />
                  </Field>
                  <Field label="Tipo">
                    <Select
                      value={(draft.type as string) ?? ""}
                      onChange={(e) => setD("type", e.target.value)}
                    >
                      {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>{TYPE_LABEL[t]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Área (m²)">
                    <Input
                      type="number"
                      value={(draft.areaM2 as number) ?? ""}
                      onChange={(e) => setD("areaM2", Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Quartos">
                    <Input
                      type="number"
                      value={(draft.bedrooms as number) ?? ""}
                      onChange={(e) => setD("bedrooms", Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Banheiros">
                    <Input
                      type="number"
                      value={(draft.bathrooms as number) ?? ""}
                      onChange={(e) => setD("bathrooms", Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Vagas">
                    <Input
                      type="number"
                      value={(draft.parkingSpots as number) ?? ""}
                      onChange={(e) => setD("parkingSpots", Number(e.target.value))}
                    />
                  </Field>
                  <Field label="Proprietário">
                    <Input
                      value={(draft.owner as string) ?? ""}
                      onChange={(e) => setD("owner", e.target.value)}
                    />
                  </Field>
                  <Field label="E-mail do proprietário">
                    <Input
                      type="email"
                      value={(draft.ownerEmail as string) ?? ""}
                      onChange={(e) => setD("ownerEmail", e.target.value)}
                      placeholder="proprietario@email.com"
                    />
                  </Field>
                  <Field label="Descrição" className="sm:col-span-2">
                    <Textarea
                      value={(draft.description as string) ?? ""}
                      onChange={(e) => setD("description", e.target.value)}
                    />
                  </Field>
                </div>
              ) : (
                /* ---- Read view ---- */
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoRow icon={MapPin} label="Endereço">
                    {property.address}<br />{property.city}/{property.state}
                  </InfoRow>
                  <InfoRow icon={UserIcon} label="Proprietário">
                    {property.owner || "—"}
                    {property.ownerEmail && (
                      <span className="block text-xs text-muted-foreground">{property.ownerEmail}</span>
                    )}
                  </InfoRow>
                  <InfoRow icon={Building2} label="Responsável">
                    {property.agent || "—"}
                  </InfoRow>
                  <InfoRow icon={Maximize} label="Metragem">
                    {property.areaM2} m²
                  </InfoRow>
                  <InfoRow icon={BedDouble} label="Quartos">
                    {property.bedrooms}
                  </InfoRow>
                  <InfoRow icon={Bath} label="Banheiros">
                    {property.bathrooms}
                  </InfoRow>
                  <InfoRow icon={Car} label="Vagas">
                    {property.parkingSpots}
                  </InfoRow>
                  {property.description && (
                    <div className="sm:col-span-2">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Descrição</p>
                      <p className="mt-1 text-sm">{property.description}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ---- Room checklist card ---- */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <DoorOpen className="h-5 w-5 text-primary" />
                  Checklist de fotos
                  {!editingRooms && (
                    <Badge tone="neutral">
                      {totalSelected(property.rooms)} fotos em {property.rooms.length} cômodos
                    </Badge>
                  )}
                </CardTitle>
                {!editingRooms ? (
                  <Button size="sm" variant="outline" onClick={startEditRooms}>
                    <Pencil className="h-4 w-4" /> Editar cômodos
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={cancelEditRooms}>
                      <X className="h-4 w-4" /> Cancelar
                    </Button>
                    <Button size="sm" onClick={saveRooms}>
                      <Check className="h-4 w-4" /> Salvar
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingRooms ? (
                <RoomBuilder
                  rooms={draftRooms}
                  onChange={setDraftRooms}
                  readonlyRooms={isImobCorretor}
                  isPremium={user?.isPremium ?? false}
                  sourceHint={
                    isImobCorretor
                      ? `Cômodos configurados pela ${user?.company ?? "imobiliária"}. Desmarque apenas as fotos que não se aplicam.`
                      : undefined
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {property.rooms.map((room) => {
                    const active = room.regions.filter((r) => r.required !== false);
                    return (
                      <div key={room.id} className="rounded-lg border border-border p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold">{room.label}</p>
                          <Badge tone="neutral">{active.length} fotos</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {active.map((r) => r.name).join(" · ")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: inspections */}
        <div className="space-y-6">
          <InspectionCard
            title="Vistoria inicial"
            subtitle="Mapeia defeitos pré-existentes na entrada."
            status={property.initialStatus}
            inspection={initial}
            onStart={() => start("INICIAL")}
          />
          <InspectionCard
            title="Vistoria final"
            subtitle="Compara entrada × saída e indica responsabilidade."
            status={property.finalStatus}
            inspection={final}
            onStart={() => start("FINAL")}
          />

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-primary" />
                Histórico de vistorias
              </CardTitle>
            </CardHeader>
            <CardContent>
              {inspections.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma vistoria registrada ainda.
                </p>
              ) : (
                <ul className="space-y-2">
                  {inspections
                    .slice()
                    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
                    .map((i) => (
                      <li
                        key={i.id}
                        className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <Link href={`/inspections/${i.id}`} className="font-medium hover:text-primary">
                          {i.kind === "INICIAL" ? "Inicial" : "Final"}
                        </Link>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(i.updatedAt)}
                        </span>
                        <Badge tone={INSPECTION_STATUS_TONE[i.status]}>
                          {INSPECTION_STATUS_LABEL[i.status]}
                        </Badge>
                      </li>
                    ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Archive modal */}
      {showArchiveModal && (
        <ConfirmModal
          icon={<Archive className="h-6 w-6 text-amber-500" />}
          title="Encerrar contrato"
          description={`O imóvel "${property.title}" será movido para os arquivados. As vistorias e relatórios ficam preservados. Você pode consultar imóveis arquivados a qualquer momento.`}
          confirmLabel="Encerrar contrato"
          confirmClass="bg-amber-500 hover:bg-amber-600 text-white"
          onCancel={() => setShowArchiveModal(false)}
          onConfirm={handleArchive}
        />
      )}

      {/* Delete modal */}
      {showDeleteModal && (
        <ConfirmModal
          icon={<AlertTriangle className="h-6 w-6 text-red-500" />}
          title="Excluir imóvel"
          description={`Tem certeza que deseja excluir "${property.title}"? Esta ação é permanente e não pode ser desfeita. Todas as vistorias associadas serão perdidas.`}
          confirmLabel="Excluir permanentemente"
          confirmClass="bg-red-600 hover:bg-red-700 text-white"
          onCancel={() => setShowDeleteModal(false)}
          onConfirm={handleDelete}
        />
      )}

      {/* Transfer broker modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 className="mb-1 text-base font-semibold">Transferir corretor responsável</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Atribua este imóvel a outro corretor da sua equipe.
            </p>
            <select
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              value={transferTarget}
              onChange={(e) => setTransferTarget(e.target.value)}
            >
              <option value="">Selecionar corretor…</option>
              {brokers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <div className="mt-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowTransferModal(false)}>
                Cancelar
              </Button>
              <Button className="flex-1" disabled={!transferTarget} onClick={handleTransfer}>
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-sm">{children}</p>
      </div>
    </div>
  );
}

function ConfirmModal({
  icon,
  title,
  description,
  confirmLabel,
  confirmClass,
  onCancel,
  onConfirm,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  confirmClass: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-3">
          {icon}
          <h3 className="text-base font-semibold">{title}</h3>
        </div>
        <p className="mb-6 text-sm text-muted-foreground leading-relaxed">{description}</p>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onCancel}>
            Cancelar
          </Button>
          <button
            onClick={onConfirm}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function InspectionCard({
  title,
  subtitle,
  status,
  inspection,
  onStart,
}: {
  title: string;
  subtitle: string;
  status: import("@/types").InspectionStatus;
  inspection?: import("@/types").Inspection;
  onStart: () => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge tone={INSPECTION_STATUS_TONE[status]}>
            {INSPECTION_STATUS_LABEL[status]}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {inspection ? (
          <>
            <Link href={`/inspections/${inspection.id}`}>
              <Button size="sm"><Play /> Abrir vistoria</Button>
            </Link>
            <Link href={`/reports/${inspection.id}`}>
              <Button size="sm" variant="outline"><FileText /> Ver relatório</Button>
            </Link>
          </>
        ) : (
          <Button size="sm" onClick={onStart}><Play /> Iniciar</Button>
        )}
      </CardContent>
    </Card>
  );
}
