"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import {
  Printer,
  CheckCircle2,
  XCircle,
  MapPin,
  CalendarDays,
  UserCheck,
  ShieldCheck,
  ShieldAlert,
  Scale,
  MessageCircle,
  Copy,
  GitCompareArrows,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress, scoreColor } from "@/components/ui/progress";
import { Table, THead, TR, TH, TD } from "@/components/ui/table";
import { Logo } from "@/components/layout/logo";
import { useStore, useMounted } from "@/lib/hooks";
import {
  getInspection,
  getProperty,
  getLegalRules,
} from "@/lib/storage";
import { getReferenceInspection } from "@/lib/inspection-actions";
import { computeScore, decidePresentialVisit } from "@/lib/scoring";
import {
  COMPARISON_LABEL,
  COMPARISON_TONE,
  REGION_STATUS_LABEL,
  REGION_STATUS_TONE,
  RESPONSIBILITY_LABEL,
  RESPONSIBILITY_TONE,
  REVIEW_DECISION_LABEL,
  REVIEW_DECISION_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  hasContestation,
} from "@/lib/report";
import { ROOM_TYPE_LABELS } from "@/lib/checklist";
import { formatDate, formatDateTime } from "@/lib/utils";
import { DetectedIssue } from "@/types";

const TYPE_LABEL: Record<string, string> = {
  APARTAMENTO: "Apartamento",
  CASA: "Casa",
  STUDIO: "Studio",
  KITNET: "Kitnet",
  COMERCIAL: "Comercial",
  TERRENO: "Terreno",
};

export default function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const mounted = useMounted();
  const inspection = useStore(() => getInspection(id));
  const property = useStore(() =>
    inspection ? getProperty(inspection.propertyId) : undefined
  );
  const reference = useStore(() =>
    inspection ? getReferenceInspection(inspection) : undefined
  );
  const legal = useStore(getLegalRules);

  const score = useMemo(
    () => (inspection && property ? computeScore(inspection, property) : null),
    [inspection, property]
  );
  const [copied, setCopied] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);

  if (!mounted) return null;

  if (!inspection || !property || !score) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center text-muted-foreground">
        Relatório não encontrado.{" "}
        <Link href="/dashboard" className="text-primary hover:underline">
          Voltar ao dashboard
        </Link>
      </div>
    );
  }

  const isFinal = inspection.kind === "FINAL";
  const issues = inspection.issues;

  // Flatten comparison issues from inspection.comparisons (keyed by "roomId:regionId").
  // inspection.issues holds photo-analysis issues and never gets comparison_status populated,
  // so the authoritative source for NOVO/AGRAVADO counts is inspection.comparisons.
  const flatCmpIssues: DetectedIssue[] = Object.entries(
    inspection.comparisons ?? {}
  ).flatMap(([key, cmp]) => {
    const [roomId, regionId] = key.split(":");
    return (cmp.issues ?? []).map((issue, idx) => ({
      id: `${key}:${idx}`,
      issue_type: issue.issue_type,
      description: issue.description,
      severity: issue.severity,
      confidence: issue.confidence,
      location_in_image: "",
      evidence: issue.visual_evidence ?? "",
      comparison_status: issue.comparison_status,
      responsibility: issue.responsibility,
      responsibility_reason: issue.responsibility_reason,
      legal_basis: issue.legal_basis,
      source: "IA" as const,
      roomId,
      regionId,
    }));
  });

  const rejected = inspection.photos.filter((p) => p.status === "RECUSADA");
  const observations = issues.filter((i) => i.review?.note);
  const contestations = issues.filter(
    (i) => i.review?.decision === "CONTESTADO"
  );

  const roomById = (rid?: string) => property.rooms.find((r) => r.id === rid);
  const regionName = (rid?: string, regId?: string) =>
    roomById(rid)?.regions.find((r) => r.id === regId)?.name ?? "—";

  // Presential visit decision (live)
  const comparisons = Object.values(inspection.comparisons ?? {});
  const overallConfidence =
    comparisons.length > 0
      ? Math.round(
          comparisons.reduce((a, c) => a + c.overall_confidence, 0) /
            comparisons.length
        )
      : 100;
  const visit = decidePresentialVisit({
    completeness: score.total,
    overallConfidence,
    sameRegionMismatch: comparisons.some((c) => c.same_region_confidence < 70),
    criticalLowConfidence: issues.some(
      (i) => i.severity === "CRITICA" && i.confidence < 70
    ),
    hasContestation: hasContestation(issues),
    omissionSuspicion: score.total < 60,
    manyUndefined:
      issues.filter((i) => i.comparison_status === "INDEFINIDO").length >= 3,
  });

  const print = () => window.print(); // kept for keyboard Ctrl+P fallback

  // Build WhatsApp share text
  const whatsappText = (() => {
    const kind = inspection.kind === "INICIAL" ? "Inicial" : "Final";
    const criticals = issues.filter((i) => i.severity === "CRITICA");
    const highs = issues.filter((i) => i.severity === "ALTA");
    let t = `RELATÓRIO DE VISTORIA ${kind.toUpperCase()} — VistorIA\n\n`;
    t += `Imóvel: ${property.title}\n`;
    t += `Endereço: ${property.address}, ${property.city}/${property.state}\n`;
    t += `Data: ${formatDate(inspection.createdAt)}\n`;
    t += `Score de completude: ${score.total}/100 (${score.classification})\n`;
    t += `Defeitos detectados: ${issues.length}\n\n`;
    if (criticals.length > 0) {
      t += `CRÍTICOS (${criticals.length}):\n`;
      criticals.forEach((i) => { t += `• ${i.issue_type} — ${i.description}\n`; });
      t += "\n";
    }
    if (highs.length > 0) {
      t += `ALTA SEVERIDADE (${highs.length}):\n`;
      highs.forEach((i) => { t += `• ${i.issue_type} — ${i.description}\n`; });
      t += "\n";
    }
    t += `Documento indicativo — não substitui avaliação jurídica.`;
    return t;
  })();

  const copyReport = () => {
    navigator.clipboard.writeText(whatsappText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportPDF = async () => {
    const el = document.getElementById("report-article");
    if (!el) return;
    setPdfExporting(true);

    const prevElStyle = el.getAttribute("style") ?? "";
    const htmlEl = document.documentElement;
    const wasDark = htmlEl.classList.contains("dark");

    // Collect images so we can restore their styles after capture
    let imgEls: HTMLImageElement[] = [];
    let imgPrevStyles: string[] = [];
    let domRestored = false;

    const restoreDOM = () => {
      if (domRestored) return;
      domRestored = true;
      el.setAttribute("style", prevElStyle);
      imgEls.forEach((img, i) => {
        if (imgPrevStyles[i]) img.setAttribute("style", imgPrevStyles[i]);
        else img.removeAttribute("style");
      });
      // Restore dark mode if it was active
      if (wasDark) htmlEl.classList.add("dark");
    };

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);

      // Always render in light mode — dark CSS variables break html2canvas colors
      if (wasDark) htmlEl.classList.remove("dark");

      // Force a stable, known width so responsive classes don't shift layout
      const CAPTURE_W = 960;
      el.style.cssText = [
        prevElStyle,
        `width:${CAPTURE_W}px !important`,
        "max-width:none !important",
        "border-radius:0 !important",
        "box-shadow:none !important",
        "overflow:visible !important",
      ].join(";");

      // Fix image dimensions — html2canvas ignores object-contain and stretches
      // images to their element box. We compute the exact display size from each
      // image's natural dimensions so the aspect ratio is always preserved.
      imgEls = Array.from(el.querySelectorAll<HTMLImageElement>("img"));
      imgPrevStyles = imgEls.map((img) => img.getAttribute("style") ?? "");
      for (const img of imgEls) {
        const nw = img.naturalWidth;
        const nh = img.naturalHeight;
        if (!nw || !nh) continue; // image not yet decoded — leave as-is
        const containerW =
          img.parentElement?.getBoundingClientRect().width || CAPTURE_W;
        const MAX_H = 224; // corresponds to max-h-56 (14rem × 16px)
        let w = Math.min(containerW, nw);
        let h = (w / nw) * nh;
        if (h > MAX_H) {
          h = MAX_H;
          w = (h / nh) * nw;
        }
        img.style.cssText = [
          `width:${Math.round(w)}px`,
          `height:${Math.round(h)}px`,
          "object-fit:fill", // dimensions are exact; fill = no letterboxing
          "max-width:none",
          "max-height:none",
          "display:block",
        ].join(";");
      }

      // Let the browser reflow before capturing (light-mode styles + image sizes)
      await new Promise((r) => setTimeout(r, 150));

      const canvas = await html2canvas(el, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: CAPTURE_W,
        height: el.scrollHeight,
        windowWidth: CAPTURE_W,
        scrollX: 0,
        scrollY: -window.scrollY,
      });

      // Restore DOM immediately after capture so the UI returns to normal
      restoreDOM();

      // A4 dimensions in mm with 12 mm margins on each side
      const MARGIN = 12;
      const A4_W = 210;
      const A4_H = 297;
      const contentW = A4_W - MARGIN * 2; // 186 mm
      const contentH = A4_H - MARGIN * 2; // 273 mm

      const pxPerMm = canvas.width / contentW;
      const pageHeightPx = Math.round(contentH * pxPerMm);
      const totalPages = Math.ceil(canvas.height / pageHeightPx);

      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

      for (let page = 0; page < totalPages; page++) {
        if (page > 0) pdf.addPage();

        const srcY = page * pageHeightPx;
        const srcH = Math.min(pageHeightPx, canvas.height - srcY);

        // Slice canvas must be exactly srcH tall — if it were pageHeightPx tall,
        // jsPDF would squish the oversized canvas into srcH/pxPerMm mm, compressing
        // all content vertically (especially visible on short reports / last pages).
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = srcH;
        const ctx = slice.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(
          canvas,
          0, srcY, canvas.width, srcH,
          0, 0,    canvas.width, srcH,
        );

        pdf.addImage(
          slice.toDataURL("image/jpeg", 0.97),
          "JPEG",
          MARGIN, MARGIN,
          contentW, srcH / pxPerMm,
        );
      }

      const kind = inspection.kind === "INICIAL" ? "inicial" : "final";
      const slug = property.title
        .replace(/[^a-zA-Z0-9À-ɏ]/g, "-")
        .replace(/-+/g, "-");
      pdf.save(`vistoria-${kind}-${slug}.pdf`);
    } catch (err) {
      restoreDOM();
      console.error("[exportPDF]", err);
    } finally {
      setPdfExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary/40 py-6 print:bg-white print:py-0">
      {/* Toolbar (hidden on print) */}
      <div className="no-print mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4">
        <Link
          href={`/inspections/${inspection.id}`}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Voltar à vistoria
        </Link>
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 text-sm font-medium text-white hover:bg-[#1ebe5d]"
          >
            <MessageCircle className="h-4 w-4" /> Resumo por WhatsApp
          </a>
          <Button variant="outline" size="sm" onClick={copyReport}>
            <Copy className="h-4 w-4" /> {copied ? "Copiado!" : "Copiar resumo"}
          </Button>
          <Button onClick={exportPDF} disabled={pdfExporting} className="gap-2">
            {pdfExporting ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Gerando PDF…</>
            ) : (
              <><Printer className="h-4 w-4" /> Exportar PDF</>
            )}
          </Button>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Para enviar ao proprietário: clique em <strong>Exportar PDF</strong>, salve o arquivo e compartilhe.
        </p>
      </div>

      {/* Report sheet */}
      <article id="report-article" className="mx-auto max-w-4xl space-y-6 bg-card p-8 shadow-sm print:max-w-none print:mx-0 print:bg-white print:shadow-none print:rounded-none print:border-0 sm:rounded-xl sm:border sm:border-border">
        {/* Cover */}
        <header className="flex items-start justify-between border-b border-border pb-6">
          <div>
            <Logo />
            <h1 className="mt-4 text-2xl font-bold">
              Relatório de Vistoria {isFinal ? "Final" : "Inicial"}
            </h1>
            <p className="mt-1 text-muted-foreground">{property.title}</p>
          </div>
          <Badge tone={isFinal ? "purple" : "info"}>
            {isFinal ? "VISTORIA FINAL" : "VISTORIA INICIAL"}
          </Badge>
        </header>

        {/* Meta grid */}
        <section className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 print:grid-cols-2">
          <Meta icon={MapPin} label="Imóvel">
            {property.address}, {property.city}/{property.state} •{" "}
            {TYPE_LABEL[property.type]} • {property.areaM2} m²
          </Meta>
          <Meta icon={UserCheck} label="Proprietário / Responsável">
            {property.owner || "—"} • {property.agent}
          </Meta>
          <Meta icon={CalendarDays} label="Data">
            {formatDate(inspection.createdAt)}
            {inspection.approvedAt
              ? ` • aprovada em ${formatDate(inspection.approvedAt)}`
              : ""}
          </Meta>
          <Meta icon={ShieldCheck} label="Status">
            {inspection.approvedBy
              ? `Aprovada por ${inspection.approvedBy}`
              : "Em andamento"}
          </Meta>
        </section>

        {/* Score */}
        <section className="break-inside-avoid">
          <SectionTitle>Score de completude</SectionTitle>
          <div className="flex items-center gap-4">
            <div className="text-3xl font-bold">{score.total}/100</div>
            <div className="flex-1">
              <Progress
                value={score.total}
                indicatorClassName={scoreColor(score.total)}
              />
              <p className="mt-1 text-sm text-muted-foreground">
                {score.classification}
              </p>
            </div>
          </div>
        </section>

        {/* Executive summary */}
        <section className="break-inside-avoid">
          <SectionTitle>Resumo executivo</SectionTitle>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isFinal
              ? `Esta vistoria final do imóvel "${property.title}" comparou ${comparisons.length} região(ões) com a vistoria inicial de referência. Foram avaliados ${issues.length} item(ns), com confiança geral de ${overallConfidence}%. ${visit.label}.`
              : `Esta vistoria inicial do imóvel "${property.title}" registrou ${inspection.photos.length} foto(s), com ${issues.length} defeito(s) pré-existente(s) detectado(s). O score de completude foi de ${score.total}/100 (${score.classification.toLowerCase()}).`}
          </p>
        </section>

        {/* Presential visit recommendation */}
        <section
          className={`rounded-lg border p-4 break-inside-avoid ${
            visit.recommended
              ? "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/40"
              : "border-green-200 bg-green-50 dark:border-green-900/50 dark:bg-green-950/40"
          }`}
        >
          <p className="flex items-center gap-2 font-semibold">
            {visit.recommended ? (
              <ShieldAlert className="h-5 w-5 text-amber-600" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-green-600" />
            )}
            {visit.label}
          </p>
          <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">
            {visit.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </section>

        {/* FINAL: comparison tables */}
        {isFinal ? (
          <>
            {reference ? (
              <section>
                <SectionTitle>Vistoria inicial de referência</SectionTitle>
                <p className="text-sm text-muted-foreground">
                  Comparação baseada na vistoria inicial de{" "}
                  {formatDate(reference.createdAt)} (
                  {reference.photos.length} foto(s) de referência).
                </p>
              </section>
            ) : null}

            <ComparisonTable
              title="Danos novos"
              issues={flatCmpIssues.filter((i) => i.comparison_status === "NOVO")}
              roomLabel={(i) => roomById(i.roomId)?.label ?? "—"}
              regionLabel={(i) => regionName(i.roomId, i.regionId)}
            />
            <ComparisonTable
              title="Danos agravados"
              issues={flatCmpIssues.filter((i) => i.comparison_status === "AGRAVADO")}
              roomLabel={(i) => roomById(i.roomId)?.label ?? "—"}
              regionLabel={(i) => regionName(i.roomId, i.regionId)}
            />

            <section className="break-inside-avoid">
              <SectionTitle>Base legal utilizada</SectionTitle>
              <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">
                <Scale className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="whitespace-pre-wrap">{legal.text}</p>
                  <p className="mt-2 text-xs italic">
                    A classificação é indicativa e não substitui avaliação
                    jurídica.
                  </p>
                </div>
              </div>
            </section>

            {comparisons.some((c) => c.recommended_actions.length) ? (
              <section>
                <SectionTitle>Recomendação de ação</SectionTitle>
                <ul className="list-inside list-disc text-sm text-muted-foreground">
                  {Array.from(
                    new Set(
                      comparisons.flatMap((c) => c.recommended_actions)
                    )
                  ).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}

        {/* Checklist by room — with photos */}
        <section className="print-break">
          <SectionTitle>Checklist por cômodo</SectionTitle>
          <div className="space-y-4">
            {property.rooms.map((room) => {
              const refPhotos = reference?.photos ?? [];
              return (
                <div key={room.id} className="rounded-lg border border-border">
                  <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2 break-after-avoid">
                    <p className="font-medium">{room.label}</p>
                    <Badge tone="neutral">{ROOM_TYPE_LABELS[room.type]}</Badge>
                  </div>
                  <div className="divide-y divide-border">
                    {room.regions.map((region) => {
                      const photo = inspection.photos.find(
                        (p) => p.roomId === room.id && p.regionId === region.id
                      );
                      const refPhoto = refPhotos.find(
                        (p) => p.roomId === room.id && p.regionId === region.id
                      );
                      const status = photo?.status ?? "PENDENTE";
                      const imgSrc = photo?.thumbnailUrl ?? photo?.dataUrl;
                      const refSrc = refPhoto?.thumbnailUrl ?? refPhoto?.dataUrl;
                      const cmpKey = `${room.id}:${region.id}`;
                      const cmp = inspection.comparisons?.[cmpKey];
                      const resp = cmp ? primaryResponsibility(cmp) : null;
                      return (
                        <div key={region.id} className="px-4 py-3 text-sm break-inside-avoid">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{region.name}</span>
                              <Badge tone={REGION_STATUS_TONE[status]}>
                                {REGION_STATUS_LABEL[status]}
                              </Badge>
                              {resp && (
                                <span className="rounded border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-orange-800">
                                  {RESPONSIBILITY_LABEL[resp.responsibility]}{resp.legal_basis ? ` — ${resp.legal_basis}` : ""}
                                </span>
                              )}
                            </div>
                          </div>
                          {(imgSrc || refSrc) && (
                            <div className={`grid gap-2 ${isFinal && refSrc ? "grid-cols-2" : "grid-cols-1"}`}>
                              {isFinal && refSrc && (
                                <figure className="overflow-hidden rounded-md border border-border">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={refSrc} alt={`${region.name} inicial`} className="block w-full h-auto max-h-56 object-contain" />
                                  <figcaption className="px-2 py-1 text-[10px] text-muted-foreground bg-secondary/40">Inicial (entrada)</figcaption>
                                </figure>
                              )}
                              {imgSrc && (
                                <figure className="overflow-hidden rounded-md border border-border">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={imgSrc} alt={region.name} className="block w-full h-auto max-h-56 object-contain" />
                                  <figcaption className="px-2 py-1 text-[10px] text-muted-foreground bg-secondary/40">
                                    {isFinal ? "Final (saída)" : "Registrada"}
                                  </figcaption>
                                </figure>
                              )}
                            </div>
                          )}

                          {/* AI comparison result for this region */}
                          {isFinal && cmp && (
                            <div className="mt-2 rounded-md border border-border bg-secondary/20 p-2.5 text-xs break-inside-avoid">
                              <p className="flex items-center gap-1.5 font-semibold text-foreground mb-1">
                                <GitCompareArrows className="h-3.5 w-3.5 text-primary" />
                                Comparação IA
                                <span className="font-normal text-muted-foreground ml-1">
                                  {cmp.overall_confidence}% confiança
                                </span>
                              </p>
                              <p className="text-muted-foreground leading-snug">{cmp.comparison_summary}</p>
                              {(cmp.issues ?? []).length > 0 && (
                                <div className="mt-1.5 space-y-1">
                                  {(cmp.issues ?? []).map((issue, idx) => (
                                    <div key={idx} className="flex flex-wrap items-baseline gap-1.5">
                                      <Badge tone={COMPARISON_TONE[issue.comparison_status] ?? "neutral"}>
                                        {COMPARISON_LABEL[issue.comparison_status] ?? issue.comparison_status}
                                      </Badge>
                                      <span className="font-medium">{issue.issue_type}</span>
                                      <span className="text-muted-foreground">{issue.description}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {(cmp.issues ?? []).length === 0 && (
                                <p className="mt-1 text-green-700 font-medium">Sem alterações detectadas.</p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Detected issues (initial-focused, but useful for both) */}
        {issues.length > 0 ? (
          <section>
            <SectionTitle>Defeitos detectados</SectionTitle>
            <Table>
              <THead>
                <TR>
                  <TH>Cômodo / Região</TH>
                  <TH>Defeito</TH>
                  <TH>Severidade</TH>
                  <TH>Conf.</TH>
                  {isFinal ? <TH>Comparação</TH> : null}
                  {isFinal ? <TH>Responsabilidade</TH> : null}
                  <TH>Revisão</TH>
                </TR>
              </THead>
              <tbody>
                {issues.map((i) => (
                  <TR key={i.id}>
                    <TD>
                      <span className="font-medium">
                        {roomById(i.roomId)?.label ?? "—"}
                      </span>
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {regionName(i.roomId, i.regionId)}
                      </span>
                    </TD>
                    <TD>{i.issue_type}</TD>
                    <TD>
                      <Badge tone={SEVERITY_TONE[i.severity]}>
                        {SEVERITY_LABEL[i.severity]}
                      </Badge>
                    </TD>
                    <TD>{i.confidence}%</TD>
                    {isFinal ? (
                      <TD>
                        {i.comparison_status ? (
                          <Badge tone={COMPARISON_TONE[i.comparison_status]}>
                            {COMPARISON_LABEL[i.comparison_status]}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TD>
                    ) : null}
                    {isFinal ? (
                      <TD>
                        {i.responsibility ? (
                          <Badge tone={RESPONSIBILITY_TONE[i.responsibility]}>
                            {RESPONSIBILITY_LABEL[i.responsibility]}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TD>
                    ) : null}
                    <TD>
                      <Badge
                        tone={
                          REVIEW_DECISION_TONE[i.review?.decision ?? "PENDENTE"]
                        }
                      >
                        {REVIEW_DECISION_LABEL[i.review?.decision ?? "PENDENTE"]}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          </section>
        ) : null}

        {/* AI justification for final */}
        {isFinal && issues.some((i) => i.responsibility_reason) ? (
          <section>
            <SectionTitle>Justificativa da IA</SectionTitle>
            <ul className="space-y-2 text-sm">
              {issues
                .filter((i) => i.responsibility_reason)
                .map((i) => (
                  <li
                    key={i.id}
                    className="rounded-md border border-border px-3 py-2 break-inside-avoid"
                  >
                    <span className="font-medium">{i.issue_type}:</span>{" "}
                    <span className="text-muted-foreground">
                      {i.responsibility_reason}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        {/* Rejected photos */}
        {rejected.length > 0 ? (
          <section>
            <SectionTitle>Fotos recusadas</SectionTitle>
            <ul className="space-y-1 text-sm text-muted-foreground">
              {rejected.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-500" />
                  {regionName(p.roomId, p.regionId)} —{" "}
                  {p.analysis?.retake_reason ?? "qualidade insuficiente"}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Observations */}
        {observations.length > 0 ? (
          <section>
            <SectionTitle>Observações do corretor / proprietário</SectionTitle>
            <ul className="space-y-1 text-sm text-muted-foreground">
              {observations.map((i) => (
                <li key={i.id}>
                  <span className="font-medium">{i.issue_type}:</span> “
                  {i.review?.note}”
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Contestations */}
        {contestations.length > 0 ? (
          <section>
            <SectionTitle>Contestações</SectionTitle>
            <ul className="space-y-1 text-sm">
              {contestations.map((i) => (
                <li key={i.id} className="flex items-center gap-2 text-red-600">
                  <XCircle className="h-4 w-4" /> {i.issue_type} —{" "}
                  {roomById(i.roomId)?.label}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Approval area */}
        <section className="print-break border-t border-border pt-6 break-inside-avoid">
          <SectionTitle>Aprovação</SectionTitle>
          {inspection.approvedBy ? (
            <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" />
              Vistoria aprovada por {inspection.approvedBy} em{" "}
              {formatDateTime(inspection.approvedAt!)}.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Vistoria ainda não finalizada.
            </p>
          )}
          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 print:grid-cols-2">
            <Signature label="Corretor / Imobiliária" name={property.agent} />
            <Signature label="Proprietário / Inquilino" name={property.owner} />
          </div>
        </section>

        <footer className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          Gerado por VistorIA • Documento indicativo, não substitui avaliação
          jurídica.
        </footer>
      </article>
    </div>
  );
}

function primaryResponsibility(cmp: import("@/types").ComparisonResult) {
  const actionable = (cmp.issues ?? []).filter(
    (i) =>
      (i.comparison_status === "NOVO" ||
        i.comparison_status === "AGRAVADO" ||
        i.comparison_status === "ALTERACAO_ESTETICA") &&
      i.responsibility !== "INDEFINIDO"
  );
  if (actionable.length === 0) return null;
  const order = ["INQUILINO", "PROPRIETARIO", "DESGASTE_NATURAL"];
  return actionable.sort(
    (a, b) => order.indexOf(a.responsibility) - order.indexOf(b.responsibility)
  )[0];
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 text-lg font-semibold tracking-tight">{children}</h2>
  );
}

function Meta({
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
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p>{children}</p>
      </div>
    </div>
  );
}

function Signature({ label, name }: { label: string; name: string }) {
  return (
    <div>
      <div className="h-12 border-b border-foreground/40" />
      <p className="mt-1 text-sm font-medium">{name || "—"}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function ComparisonTable({
  title,
  issues,
  roomLabel,
  regionLabel,
}: {
  title: string;
  issues: DetectedIssue[];
  roomLabel: (i: DetectedIssue) => string;
  regionLabel: (i: DetectedIssue) => string;
}) {
  return (
    <section className="break-inside-avoid">
      <SectionTitle>
        {title}{" "}
        <span className="text-sm font-normal text-muted-foreground">
          ({issues.length})
        </span>
      </SectionTitle>
      {issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum item nesta categoria.</p>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Cômodo / Região</TH>
              <TH>Defeito</TH>
              <TH>Severidade</TH>
              <TH>Responsabilidade</TH>
              <TH>Conf.</TH>
            </TR>
          </THead>
          <tbody>
            {issues.map((i) => (
              <TR key={i.id}>
                <TD>
                  <span className="font-medium">{roomLabel(i)}</span>
                  <br />
                  <span className="text-xs text-muted-foreground">
                    {regionLabel(i)}
                  </span>
                </TD>
                <TD>{i.issue_type}</TD>
                <TD>
                  <Badge tone={SEVERITY_TONE[i.severity]}>
                    {SEVERITY_LABEL[i.severity]}
                  </Badge>
                </TD>
                <TD>
                  {i.responsibility ? (
                    <Badge tone={RESPONSIBILITY_TONE[i.responsibility]}>
                      {RESPONSIBILITY_LABEL[i.responsibility]}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </TD>
                <TD>{i.confidence}%</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}
