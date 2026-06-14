"use client";

import * as React from "react";
import {
  Link2,
  Copy,
  CheckCheck,
  MessageCircle,
  Send,
  CalendarClock,
} from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Inspection, Property } from "@/types";
import { updateInspection, updateProperty } from "@/lib/storage";

function buildTenantUrl(inspectionId: string): string {
  if (typeof window === "undefined") return `/tenant/${inspectionId}`;
  return `${window.location.origin}/tenant/${inspectionId}`;
}

function formatDeadlineForMessage(isoDate: string): string {
  const d = new Date(isoDate);
  return d.toLocaleString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildWhatsAppUrl(url: string, propertyTitle: string, deadline?: string): string {
  const deadlineLine = deadline
    ? `\n⏰ *Prazo para envio: ${formatDeadlineForMessage(deadline)}*`
    : "";
  const msg = encodeURIComponent(
    `Olá! Você foi convidado(a) para realizar a vistoria fotográfica do imóvel *${propertyTitle}*.${deadlineLine}\n\nClique no link abaixo para começar. Siga as instruções na tela e envie as fotos de cada cômodo conforme solicitado.\n\n${url}\n\n_VistorIA — Vistorias mais inteligentes. Decisões mais seguras._`
  );
  return `https://wa.me/?text=${msg}`;
}

/** Returns a datetime-local string (YYYY-MM-DDTHH:mm) for 3 days from now at 18:00 */
function defaultDeadline(): string {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ShareLinkButton({
  inspection,
  property,
}: {
  inspection: Inspection;
  property: Property;
}) {
  const [open, setOpen] = React.useState(false);

  const handleOpen = () => {
    if (!inspection.tenantLinkSentAt) {
      updateInspection(inspection.id, {
        tenantLinkSentAt: new Date().toISOString(),
        status: "EM_ANDAMENTO",
      });
      updateProperty(property.id, {
        [inspection.kind === "INICIAL" ? "initialStatus" : "finalStatus"]:
          "EM_ANDAMENTO",
      });
    }
    setOpen(true);
  };

  return (
    <>
      <Button variant="outline" onClick={handleOpen}>
        <Link2 /> Enviar link ao inquilino
      </Button>
      <ShareLinkModal
        open={open}
        onClose={() => setOpen(false)}
        inspection={inspection}
        property={property}
      />
    </>
  );
}

export function ShareLinkModal({
  open,
  onClose,
  inspection,
  property,
}: {
  open: boolean;
  onClose: () => void;
  inspection: Inspection;
  property: Property;
}) {
  const url = buildTenantUrl(inspection.id);
  const [copied, setCopied] = React.useState(false);

  // Deadline state — seed from saved value or default (+3 days at 18:00)
  const [deadline, setDeadline] = React.useState<string>(
    inspection.tenantDeadline
      ? inspection.tenantDeadline.slice(0, 16) // trim seconds for datetime-local
      : defaultDeadline()
  );

  const saveDeadline = (value: string) => {
    setDeadline(value);
    updateInspection(inspection.id, {
      tenantDeadline: value ? new Date(value).toISOString() : undefined,
    });
  };

  const copy = () => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const openWhatsApp = () => {
    const isoDeadline = deadline ? new Date(deadline).toISOString() : undefined;
    window.open(buildWhatsAppUrl(url, property.title, isoDeadline), "_blank");
  };

  const openDirect = () => {
    window.open(url, "_blank");
  };

  return (
    <Dialog open={open} onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Link para o inquilino"
        description="Envie este link para que o inquilino realize a vistoria fotográfica."
      />

      <div className="space-y-4">
        {/* Type badge */}
        <Badge tone={inspection.kind === "INICIAL" ? "info" : "purple"}>
          Vistoria {inspection.kind === "INICIAL" ? "inicial" : "final"} —{" "}
          {property.title}
        </Badge>

        {/* Deadline picker */}
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-amber-800">
            <CalendarClock className="h-4 w-4" />
            Prazo limite para envio das fotos
          </label>
          <input
            type="datetime-local"
            value={deadline}
            min={new Date().toISOString().slice(0, 16)}
            onChange={(e) => saveDeadline(e.target.value)}
            className="w-full rounded-md border border-amber-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          {deadline && (
            <p className="mt-1 text-xs text-amber-700">
              O prazo aparece no link e na mensagem de WhatsApp.
            </p>
          )}
        </div>

        {/* URL box */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 p-3">
          <span className="flex-1 truncate font-mono text-sm">{url}</span>
          <Button size="icon" variant="ghost" onClick={copy} title="Copiar link">
            {copied ? (
              <CheckCheck className="h-4 w-4 text-green-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={openWhatsApp}>
            <MessageCircle /> Enviar pelo WhatsApp
          </Button>
          <Button variant="outline" className="flex-1" onClick={openDirect}>
            <Send /> Abrir interface do inquilino
          </Button>
        </div>

        {/* Instructions */}
        <div className="rounded-lg border border-blue-200 bg-accent/60 p-3 text-sm text-accent-foreground">
          <p className="font-medium">O inquilino irá:</p>
          <ol className="mt-1 list-inside list-decimal space-y-0.5 text-muted-foreground">
            <li>Acessar o link em qualquer dispositivo</li>
            <li>Fotografar cada cômodo e região conforme o checklist</li>
            <li>A IA avalia cada foto e pede nova se necessário</li>
            <li>Ao final, revisa tudo e envia para você</li>
          </ol>
        </div>

        <p className="text-xs text-muted-foreground">
          Para fins de demonstração, o link usa <code>localhost:3000</code>.
          Em produção, usaria o domínio da plataforma.
        </p>
      </div>
    </Dialog>
  );
}
