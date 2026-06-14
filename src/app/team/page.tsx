"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  ArrowRightLeft,
  Mail,
  X,
  Check,
  UserPlus,
  Copy,
  AlertCircle,
  Phone,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  Building2,
  Eye,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/hooks";
import {
  getAuth,
  getBrokersByOrganization,
  getOrganization,
  getProperties,
  getProperty,
  inviteBroker,
  updateProperty,
} from "@/lib/storage";
import { MOCK_PRODUCTIVITY } from "@/lib/mock-data";
import { getBrokerLimit, getPlanName } from "@/lib/plans";
import { cn } from "@/lib/utils";

type InviteResult = { name: string; email: string; password: string };

export default function TeamPage() {
  const router = useRouter();
  const user = useStore(getAuth);
  const org = useStore(() => (user ? getOrganization(user.organizationId) : undefined));
  const brokers = useStore(() => (user ? getBrokersByOrganization(user.organizationId) : []));
  const allProperties = useStore(getProperties);

  // Transfer state
  const [transferPropId, setTransferPropId] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState("");

  // Property preview state
  const [previewPropId, setPreviewPropId] = useState<string | null>(null);
  const previewProp = previewPropId ? getProperty(previewPropId) : undefined;
  const previewBroker = previewProp?.assignedBrokerId
    ? brokers.find((b) => b.id === previewProp.assignedBrokerId)
    : undefined;

  // Invite form state
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Redirect non-admins
  if (user && user.role !== "AGENCY_ADMIN") {
    router.replace("/dashboard");
    return null;
  }

  const orgProperties = allProperties.filter((p) => p.organizationId === user?.organizationId);
  const brokerLimit = org ? getBrokerLimit(org) : 0;
  const atLimit = brokers.length >= brokerLimit;

  const handleTransfer = () => {
    if (!transferPropId || !transferTarget) return;
    const broker = brokers.find((b) => b.id === transferTarget);
    if (!broker) return;
    updateProperty(transferPropId, {
      assignedBrokerId: transferTarget,
      agent: `${broker.name} — ${org?.name}`,
    });
    setTransferPropId(null);
    setTransferTarget("");
  };

  const openInvite = () => {
    setInviteName("");
    setInviteEmail("");
    setInviteError("");
    setInviteResult(null);
    setCopied(false);
    setShowInvite(true);
  };

  const handleInvite = () => {
    if (!inviteName.trim()) { setInviteError("Informe o nome do corretor."); return; }
    if (!inviteEmail.trim() || !inviteEmail.includes("@")) { setInviteError("Informe um e-mail válido."); return; }
    if (!user || !org) return;
    setInviteLoading(true);
    setInviteError("");

    // Small artificial delay for UX
    setTimeout(() => {
      const result = inviteBroker(inviteName, inviteEmail, user.organizationId, org.name);
      setInviteLoading(false);
      if ("error" in result) {
        setInviteError(result.error);
      } else {
        setInviteResult({ name: result.user.name, email: result.user.email, password: result.password });
      }
    }, 600);
  };

  const copyCredentials = () => {
    if (!inviteResult) return;
    navigator.clipboard.writeText(`E-mail: ${inviteResult.email}\nSenha: ${inviteResult.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppShell>
      <PageHeader
        title="Equipe"
        description={`Gestão de corretores — ${org?.name}`}
        backHref="/dashboard"
        actions={
          <Button onClick={openInvite} disabled={atLimit}>
            <UserPlus /> Convidar corretor
          </Button>
        }
      />

      {/* Plan & limit strip */}
      {org && (
        <div className={cn(
          "mb-6 flex items-center justify-between rounded-lg border px-4 py-3 text-sm",
          atLimit
            ? "border-amber-200 bg-amber-50 text-amber-800"
            : "border-border bg-secondary/40 text-muted-foreground"
        )}>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>
              <strong>{brokers.length}</strong> de <strong>{brokerLimit === 999 ? "ilimitados" : brokerLimit}</strong> corretores —{" "}
              <Link href="/settings/billing" className="text-primary hover:underline">
                {getPlanName(org)}
              </Link>
            </span>
          </div>
          {atLimit && (
            <span className="flex items-center gap-1 text-xs font-medium text-amber-700">
              <AlertCircle className="h-3.5 w-3.5" />
              Limite atingido · faça upgrade para adicionar mais
            </span>
          )}
        </div>
      )}

      {/* Brokers grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brokers.map((broker) => {
          const prod = MOCK_PRODUCTIVITY[broker.id] ?? { properties: 0, inspections: 0, approved: 0, contested: 0 };
          const assignedProps = orgProperties.filter((p) => p.assignedBrokerId === broker.id);
          return (
            <Card key={broker.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{broker.name}</CardTitle>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <Mail className="h-3 w-3" />
                      {broker.email}
                    </p>
                    {broker.phone && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        {broker.phone}
                      </p>
                    )}
                  </div>
                  <Badge tone="success">Ativo</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-secondary p-3 text-center text-xs">
                  <div>
                    <p className="text-lg font-bold text-foreground">{assignedProps.length}</p>
                    <p className="text-muted-foreground">imóveis</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-green-600">{prod.approved}</p>
                    <p className="text-muted-foreground">aprovadas</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-red-600">{prod.contested}</p>
                    <p className="text-muted-foreground">contest.</p>
                  </div>
                </div>

                {assignedProps.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Imóveis atribuídos
                    </p>
                    <div className="space-y-1.5">
                      {assignedProps.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-xs"
                        >
                          <button
                            onClick={() => setPreviewPropId(p.id)}
                            className="truncate font-medium hover:text-primary flex items-center gap-1"
                          >
                            <Eye className="h-3 w-3 shrink-0 text-muted-foreground" />
                            {p.title}
                          </button>
                          <button
                            onClick={() => { setTransferPropId(p.id); setTransferTarget(""); }}
                            className="ml-2 flex shrink-0 items-center gap-1 text-primary hover:underline"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            Transferir
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {brokers.length === 0 && (
        <Card className="p-10 text-center text-muted-foreground">
          Nenhum corretor na equipe ainda.{" "}
          <button onClick={openInvite} className="text-primary hover:underline">
            Convidar o primeiro.
          </button>
        </Card>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Property preview modal                                               */}
      {/* ------------------------------------------------------------------ */}
      {previewProp && (
        <Modal onClose={() => setPreviewPropId(null)}>
          <ModalHeader icon={Building2} title="Detalhes do imóvel" onClose={() => setPreviewPropId(null)} />
          <div className="space-y-4 p-6 pt-0">
            <div>
              <p className="text-base font-semibold">{previewProp.title}</p>
              <p className="text-xs text-muted-foreground">{previewProp.type}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <PropDetailRow icon={MapPin} label="Endereço">
                {previewProp.address}
                {previewProp.city && `, ${previewProp.city}/${previewProp.state}`}
              </PropDetailRow>
              <PropDetailRow icon={Maximize} label="Área">
                {previewProp.areaM2} m²
              </PropDetailRow>
              <PropDetailRow icon={BedDouble} label="Quartos">
                {previewProp.bedrooms}
              </PropDetailRow>
              <PropDetailRow icon={Bath} label="Banheiros">
                {previewProp.bathrooms}
              </PropDetailRow>
              {previewProp.owner && (
                <PropDetailRow icon={Users} label="Proprietário">
                  {previewProp.owner}
                </PropDetailRow>
              )}
              <PropDetailRow icon={Users} label="Corretor atual">
                {previewBroker?.name ?? previewProp.agent ?? "—"}
              </PropDetailRow>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setPreviewPropId(null)}
              >
                Fechar
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setPreviewPropId(null);
                  setTransferPropId(previewProp.id);
                  setTransferTarget("");
                }}
              >
                <ArrowRightLeft className="h-4 w-4" />
                Transferir corretor
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Transfer modal                                                       */}
      {/* ------------------------------------------------------------------ */}
      {transferPropId && (
        <Modal onClose={() => setTransferPropId(null)}>
          <ModalHeader icon={ArrowRightLeft} title="Transferir imóvel" />
          <div className="space-y-4 p-6 pt-0">
            <p className="text-sm text-muted-foreground">
              Selecione o corretor que receberá este imóvel:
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
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setTransferPropId(null)}>
                Cancelar
              </Button>
              <Button className="flex-1" disabled={!transferTarget} onClick={handleTransfer}>
                Confirmar
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Invite broker modal                                                  */}
      {/* ------------------------------------------------------------------ */}
      {showInvite && (
        <Modal onClose={() => setShowInvite(false)}>
          <ModalHeader
            icon={UserPlus}
            title={inviteResult ? "Corretor adicionado!" : "Convidar corretor"}
            onClose={() => setShowInvite(false)}
          />

          {/* Success state */}
          {inviteResult ? (
            <div className="space-y-4 p-6 pt-0">
              <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
                <Check className="h-5 w-5 shrink-0 text-green-600" />
                <div>
                  <p className="text-sm font-semibold text-green-800">
                    {inviteResult.name} foi adicionado à equipe.
                  </p>
                  <p className="text-xs text-green-700">
                    Compartilhe as credenciais abaixo para o primeiro acesso.
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-secondary p-4 font-mono text-sm space-y-1">
                <p><span className="text-muted-foreground">E-mail:</span> {inviteResult.email}</p>
                <p><span className="text-muted-foreground">Senha:</span> {inviteResult.password}</p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={copyCredentials}
                >
                  {copied ? (
                    <><Check className="h-3.5 w-3.5 text-green-600" /> Copiado!</>
                  ) : (
                    <><Copy className="h-3.5 w-3.5" /> Copiar credenciais</>
                  )}
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setShowInvite(false);
                    setInviteResult(null);
                  }}
                >
                  Fechar
                </Button>
              </div>

              <p className="text-center text-xs text-muted-foreground">
                Em produção, as credenciais seriam enviadas por e-mail ao corretor.
              </p>
            </div>
          ) : (
            /* Invite form */
            <div className="space-y-4 p-6 pt-0">
              {/* Limit info */}
              {org && (
                <p className="text-xs text-muted-foreground">
                  {brokers.length} de {brokerLimit === 999 ? "ilimitados" : brokerLimit} corretores no plano{" "}
                  <strong>{getPlanName(org)}</strong>.
                </p>
              )}

              <FormField label="Nome completo" icon={Users}>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  disabled={inviteLoading}
                />
              </FormField>

              <FormField label="E-mail profissional" icon={Mail}>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                  placeholder="corretor@imobiliaria.com"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  disabled={inviteLoading}
                />
              </FormField>

              {inviteError && (
                <p className="flex items-center gap-1.5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {inviteError}
                </p>
              )}

              <div className="rounded-lg border border-border bg-secondary/50 px-3 py-2.5 text-xs text-muted-foreground">
                O corretor receberá credenciais de acesso e verá apenas os imóveis atribuídos a ele.
                O administrador pode reatribuir imóveis a qualquer momento.
              </div>

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowInvite(false)}>
                  Cancelar
                </Button>
                <Button
                  className="flex-1"
                  disabled={inviteLoading || !inviteName.trim() || !inviteEmail.trim()}
                  onClick={handleInvite}
                >
                  {inviteLoading ? "Adicionando…" : "Adicionar corretor"}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </AppShell>
  );
}

// ============================================================================
// Helpers
// ============================================================================

function Modal({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function ModalHeader({
  icon: Icon,
  title,
  onClose,
}: {
  icon: React.ElementType;
  title: string;
  onClose?: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border px-6 py-4">
      <div className="flex items-center gap-2">
        <Icon className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">{title}</h3>
      </div>
      {onClose && (
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function FormField({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </label>
      {children}
    </div>
  );
}

function PropDetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-sm">{children}</p>
      </div>
    </div>
  );
}
