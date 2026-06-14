"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ListChecks,
  Bug,
  Crown,
  FileText,
  Building2,
  GitCompareArrows,
  Loader2,
  ImageOff,
  Plus,
  Clock,
  UserCheck,
  Trash2,
  RotateCcw,
  Send,
  CheckSquare,
  MessageCircle,
  Copy,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs } from "@/components/ui/tabs";
import { Input, Select, Field } from "@/components/ui/input";
import { ScoreCard } from "@/components/inspection/score-card";
import { IssueReview } from "@/components/inspection/issue-review";
import { PremiumVideo } from "@/components/inspection/premium-video";
import { ShareLinkButton } from "@/components/inspection/share-link";
import { useStore } from "@/lib/hooks";
import {
  getInspection,
  getProperty,
  saveInspection,
  updateProperty,
  getLegalRules,
  getAuth,
} from "@/lib/storage";
import { getReferenceInspection } from "@/lib/inspection-actions";
import { loadPhoto } from "@/lib/photo-db";
import { computeScore, decidePresentialVisit } from "@/lib/scoring";
import {
  REGION_STATUS_LABEL,
  REGION_STATUS_TONE,
  COMPARISON_LABEL,
  COMPARISON_TONE,
  RESPONSIBILITY_LABEL,
} from "@/lib/report";
import { uid, formatDate } from "@/lib/utils";
import {
  ComparisonResult,
  DetectedIssue,
  Inspection,
  InspectionPhoto,
  RegionInspectionStatus,
  ReviewDecision,
  Severity,
} from "@/types";
import { ComparisonResult as CR } from "@/types";
import { Toast } from "@/components/ui/toast";

const regionKey = (roomId: string, regionId: string) => `${roomId}:${regionId}`;

export default function InspectionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const inspection = useStore(() => getInspection(id));
  const property = useStore(() =>
    inspection ? getProperty(inspection.propertyId) : undefined
  );
  const reference = useStore(() =>
    inspection ? getReferenceInspection(inspection) : undefined
  );
  const legal = useStore(() => getLegalRules());
  const reviewer = getAuth()?.name ?? "Corretor";

  const [tab, setTab] = useState("checklist");
  const [comparing, setComparing] = useState<string | null>(null);
  const [compareAllProgress, setCompareAllProgress] = useState<{ done: number; total: number } | null>(null);
  const [showSendReport, setShowSendReport] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [collapsedRooms, setCollapsedRooms] = useState<Set<string>>(new Set());

  // Auto-switch to "Defeitos" tab when tenant submits — only from the default checklist tab
  useEffect(() => {
    if (inspection?.tenantSubmitted && inspection?.status === "EM_REVISAO") {
      setTab((cur) => (cur === "checklist" ? "issues" : cur));
    }
  }, [inspection?.tenantSubmitted, inspection?.status]);

  // Track active room via IntersectionObserver for the room navbar
  useEffect(() => {
    if (tab !== "checklist") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveRoomId(entry.target.getAttribute("data-room-id"));
            break;
          }
        }
      },
      { threshold: 0.15, rootMargin: "-80px 0px -50% 0px" }
    );
    const els = document.querySelectorAll("[data-room-id]");
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tab]);

  const score = useMemo(
    () => (inspection && property ? computeScore(inspection, property) : null),
    [inspection, property]
  );

  if (!inspection || !property) {
    return (
      <AppShell>
        <PageHeader title="Vistoria não encontrada" backHref="/dashboard" />
        <Card className="p-8 text-center text-muted-foreground">
          A vistoria solicitada não existe.
        </Card>
      </AppShell>
    );
  }

  const isFinal = inspection.kind === "FINAL";
  const excluded = new Set(inspection.excludedRegions ?? []);
  const totalRegions = property.rooms.reduce(
    (a, r) => a + r.regions.filter((reg) => !excluded.has(reg.id)).length,
    0
  );
  const completedRegions = inspection.photos.filter(
    (p) => p.status !== "RECUSADA" && !excluded.has(p.regionId)
  ).length;
  const progress = totalRegions
    ? Math.round((completedRegions / totalRegions) * 100)
    : 0;

  const photoFor = (roomId: string, regionId: string) =>
    inspection.photos.find(
      (p) => p.roomId === roomId && p.regionId === regionId
    );
  const refPhotoFor = (roomId: string, regionId: string) =>
    reference?.photos.find(
      (p) => p.roomId === roomId && p.regionId === regionId
    );
  const comparisonFor = (roomId: string, regionId: string) =>
    inspection.comparisons?.[regionKey(roomId, regionId)];

  // --------------------------------------------------------------------------
  // Persist helper
  // --------------------------------------------------------------------------
  const persist = (next: Inspection) => {
    next.updatedAt = new Date().toISOString();
    saveInspection(next);
  };

  // --------------------------------------------------------------------------
  // AI comparison (final inspection only)
  // --------------------------------------------------------------------------
  const compareRegion = async (roomId: string, regionId: string) => {
    const key = regionKey(roomId, regionId);
    setComparing(key);
    try {
      const current = getInspection(id)!;
      const ref = getReferenceInspection(current);
      const refPhoto = ref?.photos.find((p) => p.roomId === roomId && p.regionId === regionId);
      const finalPhoto = current.photos.find((p) => p.roomId === roomId && p.regionId === regionId);
      const room = property.rooms.find((r) => r.id === roomId);
      const region = room?.regions.find((r) => r.id === regionId);

      // Use thumbnailUrl for quick API calls; fall back to IndexedDB full image
      let initialDataUrl = refPhoto?.thumbnailUrl ?? refPhoto?.dataUrl;
      let finalDataUrl = finalPhoto?.thumbnailUrl ?? finalPhoto?.dataUrl;
      if (!initialDataUrl && refPhoto?.id) {
        initialDataUrl = (await loadPhoto(refPhoto.id)) ?? undefined;
      }
      if (!finalDataUrl && finalPhoto?.id) {
        finalDataUrl = (await loadPhoto(finalPhoto.id)) ?? undefined;
      }

      // Filter broker issues to this room+region only
      const forRegion = (issues: typeof current.issues) =>
        issues.filter(
          (i) =>
            (!i.roomId || i.roomId === roomId) &&
            (!i.regionId || i.regionId === regionId)
        );

      const res = await fetch("/api/compare-inspection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initialPhoto: { fileName: refPhoto?.fileName, dataUrl: initialDataUrl },
          finalPhoto: { fileName: finalPhoto?.fileName, dataUrl: finalDataUrl },
          initialIssues: forRegion(ref?.issues ?? []).map((i) => ({
            issue_type: i.issue_type,
            severity: i.severity,
            description: i.description,
          })),
          finalIssues: forRegion(current.issues).map((i) => ({
            issue_type: i.issue_type,
            severity: i.severity,
            description: i.description,
          })),
          initialPhotoIssues: (refPhoto?.analysis?.detected_issues ?? []).map((i) => ({
            issue_type: i.issue_type,
            severity: i.severity,
            description: i.description,
          })),
          finalPhotoIssues: (finalPhoto?.analysis?.detected_issues ?? []).map((i) => ({
            issue_type: i.issue_type,
            severity: i.severity,
            description: i.description,
          })),
          room: room?.label ?? roomId,
          region: region?.name ?? regionId,
          legalContext: legal.text,
        }),
      });
      const result = await res.json();
      const updated = getInspection(id)!;
      persist({ ...updated, comparisons: { ...(updated.comparisons ?? {}), [key]: result } });
    } catch (err) {
      console.error("[compareRegion]", err);
    } finally {
      setComparing(null);
    }
  };

  const compareAll = async () => {
    const regions: { roomId: string; regionId: string }[] = [];
    for (const room of property.rooms) {
      for (const region of room.regions) {
        if (!excluded.has(region.id) && photoFor(room.id, region.id)) {
          regions.push({ roomId: room.id, regionId: region.id });
        }
      }
    }
    if (regions.length === 0) return;
    setCompareAllProgress({ done: 0, total: regions.length });
    for (let i = 0; i < regions.length; i++) {
      await compareRegion(regions[i].roomId, regions[i].regionId);
      setCompareAllProgress({ done: i + 1, total: regions.length });
    }
    setCompareAllProgress(null);
  };

  // --------------------------------------------------------------------------
  // Review / manual issue handlers
  // --------------------------------------------------------------------------
  const reviewIssue = (
    issueId: string,
    decision: ReviewDecision,
    note?: string
  ) => {
    const current = getInspection(id)!;
    const next: Inspection = {
      ...current,
      issues: current.issues.map((iss) =>
        iss.id === issueId
          ? {
              ...iss,
              review: {
                decision,
                note,
                reviewer,
                reviewedAt: new Date().toISOString(),
              },
            }
          : iss
      ),
    };
    persist(next);
  };

  const addManualIssue = (issue: DetectedIssue) => {
    const current = getInspection(id)!;
    persist({ ...current, issues: [...current.issues, issue] });
  };

  const updateIssue = (issueId: string, patch: Partial<DetectedIssue>) => {
    const current = getInspection(id)!;
    persist({
      ...current,
      issues: current.issues.map((iss) =>
        iss.id === issueId ? { ...iss, ...patch } : iss
      ),
    });
  };

  const deleteIssue = (issueId: string) => {
    const current = getInspection(id)!;
    persist({ ...current, issues: current.issues.filter((iss) => iss.id !== issueId) });
  };

  const saveVideo = (analysis: import("@/types").VideoAnalysis) => {
    const current = getInspection(id)!;
    persist({ ...current, videoAnalysis: analysis });
  };

  const excludeRegion = (regionId: string) => {
    const current = getInspection(id)!;
    const next = new Set(current.excludedRegions ?? []);
    next.add(regionId);
    persist({ ...current, excludedRegions: Array.from(next) });
  };

  const restoreRegion = (regionId: string) => {
    const current = getInspection(id)!;
    const next = (current.excludedRegions ?? []).filter((r) => r !== regionId);
    persist({ ...current, excludedRegions: next });
  };

  // --------------------------------------------------------------------------
  // Approve / finalize inspection
  // --------------------------------------------------------------------------
  const finalize = () => {
    const current = getInspection(id)!;
    const hasContestation = current.issues.some(
      (i) => i.review?.decision === "CONTESTADO"
    );

    const comparisons = Object.values(current.comparisons ?? {});
    const overallConfidence =
      comparisons.length > 0
        ? Math.round(
            comparisons.reduce((a, c) => a + c.overall_confidence, 0) /
              comparisons.length
          )
        : 100;
    const sameRegionMismatch = comparisons.some(
      (c) => c.same_region_confidence < 70
    );
    const criticalLowConfidence = current.issues.some(
      (i) => i.severity === "CRITICA" && i.confidence < 70
    );
    const manyUndefined =
      current.issues.filter((i) => i.comparison_status === "INDEFINIDO")
        .length >= 3;

    const decision = decidePresentialVisit({
      completeness: score?.total ?? 0,
      overallConfidence,
      sameRegionMismatch,
      criticalLowConfidence,
      hasContestation,
      omissionSuspicion: (score?.total ?? 0) < 60,
      manyUndefined,
    });

    const status = hasContestation ? "CONTESTADA" : "APROVADA";
    const next: Inspection = {
      ...current,
      status,
      approvedBy: reviewer,
      approvedAt: new Date().toISOString(),
      presentialVisitRecommended: decision.recommended,
      presentialVisitReason: decision.reasons.join(" "),
    };
    persist(next);
    updateProperty(property.id, {
      [isFinal ? "finalStatus" : "initialStatus"]: status,
    });
    if (status === "APROVADA") {
      setToast({ message: "Vistoria aprovada com sucesso!", type: "success" });
    } else {
      setToast({ message: "Vistoria aprovada com contestações — visita presencial recomendada.", type: "info" });
    }
  };

  const rejectInspection = (reason: string) => {
    const current = getInspection(id)!;
    const next: Inspection = {
      ...current,
      status: "CONTESTADA",
      approvedBy: reviewer,
      approvedAt: new Date().toISOString(),
      presentialVisitRecommended: true,
      presentialVisitReason: reason.trim()
        ? reason.trim()
        : "Vistoria reprovada pelo corretor — necessária visita presencial.",
    };
    persist(next);
    updateProperty(property.id, {
      [isFinal ? "finalStatus" : "initialStatus"]: "CONTESTADA",
    });
    setShowRejectModal(false);
    setRejectReason("");
    setToast({ message: "Vistoria reprovada — visita presencial registrada.", type: "error" });
  };

  const revertStatus = () => {
    const current = getInspection(id)!;
    persist({ ...current, status: "EM_REVISAO" });
    updateProperty(property.id, {
      [isFinal ? "finalStatus" : "initialStatus"]: "EM_REVISAO",
    });
    setToast({ message: "Status revertido. Selecione a nova ação.", type: "info" });
  };

  const allIssues = inspection.issues;

  return (
    <AppShell>
      <PageHeader
        title={`Vistoria ${isFinal ? "Final" : "Inicial"}`}
        description={
          isFinal
            ? "Compara entrada × saída e indica responsabilidade provável."
            : "Mapeia defeitos pré-existentes na entrada."
        }
        backHref={`/properties/${property.id}`}
        backLabel="Voltar ao imóvel"
        actions={
          <>
            <ShareLinkButton inspection={inspection} property={property} />
            <Button variant="outline" onClick={() => setShowSendReport(true)}>
              <MessageCircle /> Enviar ao proprietário
            </Button>
            <Link href={`/reports/${inspection.id}`}>
              <Button variant="outline">
                <FileText /> Ver relatório
              </Button>
            </Link>
            {isFinal && (
              <Button
                variant="outline"
                onClick={compareAll}
                disabled={compareAllProgress !== null || comparing !== null}
              >
                {compareAllProgress ? (
                  <>
                    <Loader2 className="animate-spin" />
                    {compareAllProgress.done}/{compareAllProgress.total} comparações…
                  </>
                ) : (
                  <>
                    <GitCompareArrows /> Comparar tudo com IA
                  </>
                )}
              </Button>
            )}
            {inspection.status === "APROVADA" ? (
              <button
                onClick={revertStatus}
                title="Clique para alterar o status"
                className="group inline-flex items-center gap-1.5 rounded-lg border-2 border-green-500 bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-700 transition-colors hover:border-green-600 hover:bg-green-100 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" /> Aprovada
                <span className="ml-1 hidden text-xs font-normal opacity-60 group-hover:inline">· alterar</span>
              </button>
            ) : inspection.status === "CONTESTADA" ? (
              <button
                onClick={revertStatus}
                title="Clique para alterar o status"
                className="group inline-flex items-center gap-1.5 rounded-lg border-2 border-red-400 bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700 transition-colors hover:border-red-500 hover:bg-red-100 cursor-pointer"
              >
                <AlertTriangle className="h-4 w-4" /> Contestada
                <span className="ml-1 hidden text-xs font-normal opacity-60 group-hover:inline">· alterar</span>
              </button>
            ) : (
              <>
                <Button variant="destructive" onClick={() => setShowRejectModal(true)}>
                  <X /> Reprovar vistoria
                </Button>
                <Button onClick={finalize} variant="success">
                  <CheckCircle2 /> Aprovar vistoria
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Tenant status banner */}
      {!inspection.tenantSubmitted && inspection.tenantLinkSentAt ? (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <Clock className="h-5 w-5 shrink-0 text-amber-600" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">
              Aguardando o inquilino enviar as fotos
            </p>
            <p className="text-xs text-amber-700">
              O link foi enviado. Assim que o inquilino concluir, a vistoria
              aparecerá aqui para revisão.
            </p>
          </div>
          <ShareLinkButton inspection={inspection} property={property} />
        </div>
      ) : null}

      {inspection.tenantSubmitted && inspection.status === "EM_REVISAO" ? (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
          <UserCheck className="h-5 w-5 shrink-0 text-green-600" />
          <div className="flex-1">
            <p className="text-sm font-medium text-green-800">
              Fotos enviadas pelo inquilino — aguardando revisão humana
            </p>
            <p className="text-xs text-green-700">
              Revise os defeitos detectados na aba "Defeitos" e clique em
              "Aprovar vistoria" quando concluído.
            </p>
          </div>
        </div>
      ) : null}

      {inspection.tenantNote ? (
        <div className="mb-4 rounded-lg border border-border bg-secondary/50 px-4 py-3 text-sm">
          <p className="font-medium">Observação do inquilino:</p>
          <p className="mt-0.5 text-muted-foreground">{inspection.tenantNote}</p>
        </div>
      ) : null}

      {/* Top summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <Link
              href={`/properties/${property.id}`}
              className="flex items-center gap-2 font-medium hover:text-primary"
            >
              <Building2 className="h-4 w-4 text-primary" /> {property.title}
            </Link>
            <Badge tone={isFinal ? "purple" : "info"}>
              {isFinal ? "VISTORIA FINAL" : "VISTORIA INICIAL"}
            </Badge>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium">Progresso geral</span>
              <span className="text-muted-foreground">
                {completedRegions}/{totalRegions} regiões
              </span>
            </div>
            <Progress value={progress} />
          </div>
          {isFinal && !reference ? (
            <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Nenhuma vistoria inicial encontrada como referência. A comparação
              terá menor confiança.
            </p>
          ) : null}
        </Card>
        {score ? <ScoreCard score={score} /> : null}
      </div>

      {/* Tabs */}
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        tabs={[
          {
            value: "checklist",
            label: (
              <>
                <ListChecks className="h-4 w-4" /> Checklist
              </>
            ),
          },
          {
            value: "issues",
            label: (
              <>
                <Bug className="h-4 w-4" /> Defeitos ({allIssues.length})
              </>
            ),
          },
          {
            value: "video",
            label: (
              <>
                <Crown className="h-4 w-4" /> Premium Vídeo
              </>
            ),
          },
        ]}
      />

      {tab === "checklist" ? (
        <div className="space-y-4">
          {/* Compare-all progress banner */}
          {compareAllProgress && (
            <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-primary">
                  Comparando tópicos com IA… {compareAllProgress.done}/{compareAllProgress.total}
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-primary/20">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${Math.round((compareAllProgress.done / compareAllProgress.total) * 100)}%` }}
                  />
                </div>
              </div>
              <span className="text-sm font-semibold tabular-nums text-primary">
                {Math.round((compareAllProgress.done / compareAllProgress.total) * 100)}%
              </span>
            </div>
          )}

          {/* Hint banner */}
          <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
            <Send className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div className="text-sm text-blue-800">
              <p className="font-medium">O que o inquilino precisará fotografar</p>
              <p className="text-xs text-blue-700 mt-0.5">
                Desmarque regiões que não existem ou não se aplicam a este imóvel.
                As fotos serão solicitadas ao inquilino pelo link abaixo.
              </p>
            </div>
            <div className="ml-auto shrink-0">
              <ShareLinkButton inspection={inspection} property={property} />
            </div>
          </div>

          {/* Room navbar — sticky pill nav for quick jump */}
          {property.rooms.length > 1 && (
            <div className="sticky top-16 z-20 -mx-4 px-4 pb-2 pt-1.5 bg-background/95 backdrop-blur border-b border-border">
              <div
                className="flex gap-1.5 overflow-x-auto"
                style={{ scrollbarWidth: "none" }}
              >
                {property.rooms.map((room) => {
                  const activeRs = room.regions.filter((r) => !excluded.has(r.id));
                  const done = activeRs.filter((r) => photoFor(room.id, r.id)).length;
                  const isActive = activeRoomId === room.id || (!activeRoomId && property.rooms[0].id === room.id);
                  return (
                    <button
                      key={room.id}
                      onClick={() => {
                        // Expand if collapsed, then scroll
                        setCollapsedRooms((prev) => {
                          if (prev.has(room.id)) {
                            const next = new Set(prev);
                            next.delete(room.id);
                            return next;
                          }
                          return prev;
                        });
                        setTimeout(
                          () =>
                            document
                              .getElementById(`room-${room.id}`)
                              ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                          50
                        );
                      }}
                      className={[
                        "flex-shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
                      ].join(" ")}
                    >
                      {room.label}
                      {activeRs.length > 0 && (
                        <span className={["ml-1.5 tabular-nums", isActive ? "text-primary-foreground/70" : "text-muted-foreground/70"].join(" ")}>
                          {done}/{activeRs.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {property.rooms.map((room) => {
            const activeRegions = room.regions.filter(
              (r) => !excluded.has(r.id)
            );
            const removedRegions = room.regions.filter((r) =>
              excluded.has(r.id)
            );
            const doneCount = activeRegions.filter((r) => photoFor(room.id, r.id)).length;
            const isCollapsed = collapsedRooms.has(room.id);
            const toggleCollapse = () =>
              setCollapsedRooms((prev) => {
                const next = new Set(prev);
                if (next.has(room.id)) next.delete(room.id);
                else next.add(room.id);
                return next;
              });

            return (
              <Card key={room.id} id={`room-${room.id}`} data-room-id={room.id}>
                <CardHeader className="pb-3">
                  <button
                    onClick={toggleCollapse}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <CardTitle className="text-base">{room.label}</CardTitle>
                    <div className="flex items-center gap-2">
                      {doneCount > 0 && (
                        <span className="text-xs text-green-600 font-medium">
                          {doneCount}/{activeRegions.length} enviadas
                        </span>
                      )}
                      {removedRegions.length > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {removedRegions.length} removida{removedRegions.length > 1 ? "s" : ""}
                        </span>
                      ) : null}
                      {isCollapsed
                        ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        : <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      }
                    </div>
                  </button>
                </CardHeader>
                {!isCollapsed && <CardContent className="space-y-2">
                  {activeRegions.map((region) => {
                    const photo = photoFor(room.id, region.id);
                    const refPhoto = refPhotoFor(room.id, region.id);
                    const cmp = comparisonFor(room.id, region.id);
                    const status: RegionInspectionStatus =
                      photo?.status ?? "PENDENTE";
                    const isComparingThis =
                      comparing === regionKey(room.id, region.id);
                    const resp = cmp ? primaryResponsibility(cmp) : null;

                    return (
                      <div
                        key={region.id}
                        className="rounded-lg border border-border p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <CheckSquare className="h-4 w-4 shrink-0 text-primary" />
                            <span className="text-sm font-medium">
                              {region.name}
                            </span>
                            <Badge tone={REGION_STATUS_TONE[status]}>
                              {REGION_STATUS_LABEL[status]}
                            </Badge>
                            {resp && (
                              <span className="rounded border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[10px] font-medium text-orange-800">
                                {RESPONSIBILITY_LABEL[resp.responsibility]}{resp.legal_basis ? ` — ${resp.legal_basis}` : ""}
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => excludeRegion(region.id)}
                            title="Remover desta vistoria"
                            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Photo display (tenant-submitted) */}
                        {isFinal ? (
                          <div className="mt-3 grid grid-cols-2 gap-3">
                            <PhotoSlot
                              label="Inicial (referência)"
                              photo={refPhoto}
                            />
                            <PhotoSlot label="Final (inquilino)" photo={photo} />
                          </div>
                        ) : photo ? (
                          <div className="mt-3">
                            <PhotoSlot label={region.name} photo={photo} tall />
                          </div>
                        ) : null}

                        {/* Contested issues from tenant analysis */}
                        {photo?.analysis?.detected_issues?.some((i) => i.tenantContested) && (
                          <div className="mt-2 rounded-lg border border-purple-200 bg-purple-50/40 p-2.5 space-y-1.5">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-purple-800">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Contestações do inquilino — aguardando validação
                            </p>
                            {photo.analysis.detected_issues
                              .filter((i) => i.tenantContested)
                              .map((issue, ci) => (
                                <div key={ci} className="text-xs text-purple-700">
                                  <span className="font-medium">{issue.issue_type}</span>
                                  {issue.tenantContestedNote && (
                                    <span className="text-purple-600"> — &ldquo;{issue.tenantContestedNote}&rdquo;</span>
                                  )}
                                </div>
                              ))}
                          </div>
                        )}

                        {/* Comparison trigger / result */}
                        {isFinal && isComparingThis ? (
                          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Comparando entrada × saída…
                          </p>
                        ) : isFinal && cmp ? (
                          <div className="mt-2">
                            <ComparisonSummary cmp={cmp} />
                            <button
                              onClick={() => compareRegion(room.id, region.id)}
                              className="mt-1 text-xs text-primary hover:underline"
                            >
                              Refazer comparação
                            </button>
                          </div>
                        ) : isFinal && photo ? (
                          <button
                            onClick={() => compareRegion(room.id, region.id)}
                            disabled={compareAllProgress !== null}
                            className="mt-2 flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 transition-colors disabled:pointer-events-none disabled:opacity-40"
                          >
                            <GitCompareArrows className="h-3.5 w-3.5" />
                            Comparar com IA
                          </button>
                        ) : null}
                      </div>
                    );
                  })}

                  {/* Removed regions section */}
                  {removedRegions.length > 0 ? (
                    <div className="mt-1 rounded-lg border border-dashed border-border bg-secondary/30 p-3">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">
                        Regiões removidas desta vistoria
                      </p>
                      <div className="space-y-1.5">
                        {removedRegions.map((region) => (
                          <div
                            key={region.id}
                            className="flex items-center justify-between rounded-md px-2 py-1 text-sm text-muted-foreground"
                          >
                            <span className="line-through">{region.name}</span>
                            <button
                              onClick={() => restoreRegion(region.id)}
                              className="flex items-center gap-1 text-xs text-primary hover:underline"
                            >
                              <RotateCcw className="h-3 w-3" /> Restaurar
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </CardContent>}
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === "issues" ? (
        <IssuesTab
          inspection={inspection}
          property={property}
          reviewer={reviewer}
          onReview={reviewIssue}
          onAddManual={addManualIssue}
          onUpdate={updateIssue}
          onDelete={deleteIssue}
        />
      ) : null}

      {tab === "video" ? (
        <PremiumVideo initial={inspection.videoAnalysis} onSave={saveVideo} />
      ) : null}

      {/* ── Send report modal ── */}
      {showSendReport ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Enviar relatório ao proprietário</h3>
              <button
                onClick={() => setShowSendReport(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* PDF flow — primary */}
            <div className="mb-4 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Enviar como PDF (recomendado)</p>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                1. Abra o relatório completo → clique em <strong>Exportar PDF</strong> → salve o arquivo.<br />
                2. Compartilhe o arquivo salvo via WhatsApp, e-mail ou outro canal.
              </p>
              <Link href={`/reports/${inspection.id}`} className="block mt-3">
                <Button className="w-full" onClick={() => setShowSendReport(false)}>
                  <FileText className="h-4 w-4" /> Abrir relatório para exportar PDF
                </Button>
              </Link>
            </div>

            <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">Ou envie um resumo por texto</p>
            <div className="space-y-2">
              <a
                href={buildWhatsAppUrl(inspection, property, score)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 font-medium text-white transition-colors hover:bg-[#1ebe5d]"
              >
                <MessageCircle className="h-4 w-4" /> Enviar resumo via WhatsApp
              </a>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  navigator.clipboard.writeText(buildReportText(inspection, property, score));
                  setReportCopied(true);
                  setTimeout(() => setReportCopied(false), 2000);
                }}
              >
                <Copy className="h-4 w-4" /> {reportCopied ? "Copiado!" : "Copiar texto do resumo"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ── Reject inspection modal ── */}
      {showRejectModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Reprovar vistoria</h3>
              <button
                onClick={() => setShowRejectModal(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
                <AlertTriangle className="h-4 w-4" /> Vistoria será marcada para visita presencial
              </p>
              <p className="mt-1 text-xs text-red-700 leading-relaxed">
                A vistoria ficará com status <strong>Contestada</strong> e será registrada a necessidade de visita presencial para validação física do imóvel.
              </p>
            </div>

            <div className="mb-5 space-y-1.5">
              <label className="text-sm font-medium">Motivo da reprovação (opcional)</label>
              <textarea
                rows={3}
                placeholder="Ex: Fotos com baixa qualidade, defeito crítico não documentado, inconsistência nas imagens..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => { setShowRejectModal(false); setRejectReason(""); }}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={() => rejectInspection(rejectReason)}
              >
                <X className="h-4 w-4" /> Confirmar reprovação
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </AppShell>
  );
}

// ============================================================================
// Report sharing helpers
// ============================================================================
function buildReportText(
  inspection: Inspection,
  property: import("@/types").Property,
  score: ReturnType<typeof computeScore> | null
): string {
  const kind = inspection.kind === "INICIAL" ? "Inicial" : "Final";
  const date = formatDate(inspection.createdAt);
  const issues = inspection.issues;
  const criticals = issues.filter((i) => i.severity === "CRITICA");
  const highs = issues.filter((i) => i.severity === "ALTA");

  let text = `RELATÓRIO DE VISTORIA ${kind.toUpperCase()} — VistorIA\n\n`;
  text += `Imóvel: ${property.title}\n`;
  text += `Endereço: ${property.address}, ${property.city}/${property.state}\n`;
  text += `Data: ${date}\n`;
  if (score) text += `Score de completude: ${score.total}/100 (${score.classification})\n`;
  text += `Total de defeitos detectados: ${issues.length}\n\n`;

  if (criticals.length > 0) {
    text += `CRÍTICOS (${criticals.length}):\n`;
    criticals.forEach((i) => { text += `• ${i.issue_type} — ${i.description}\n`; });
    text += "\n";
  }
  if (highs.length > 0) {
    text += `ALTA SEVERIDADE (${highs.length}):\n`;
    highs.forEach((i) => { text += `• ${i.issue_type} — ${i.description}\n`; });
    text += "\n";
  }

  const pendentes = issues.filter((i) => !i.review || i.review.decision === "PENDENTE");
  if (pendentes.length > 0) {
    text += `${pendentes.length} item(ns) pendente(s) de revisão do corretor.\n\n`;
  }

  text += `Relatório gerado por VistorIA.\nDocumento indicativo — não substitui avaliação jurídica.`;
  return text;
}

function buildWhatsAppUrl(
  inspection: Inspection,
  property: import("@/types").Property,
  score: ReturnType<typeof computeScore> | null
): string {
  return `https://wa.me/?text=${encodeURIComponent(buildReportText(inspection, property, score))}`;
}

// ============================================================================
// Sub-components
// ============================================================================
function PhotoSlot({
  label,
  photo,
  tall: _tall = false,
}: {
  label: string;
  photo?: InspectionPhoto;
  /** @deprecated — no longer used; photos render at natural ratio */
  tall?: boolean;
}) {
  // thumbnailUrl is stored in localStorage — available immediately.
  // Fallback to IndexedDB (full-size) when thumbnail is absent.
  const [url, setUrl] = useState<string | null>(
    photo?.thumbnailUrl ?? photo?.dataUrl ?? null
  );
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!photo?.id || url) return;
    loadPhoto(photo.id)
      .then((dataUrl) => { if (dataUrl) setUrl(dataUrl); })
      .catch(console.error);
  }, [photo?.id, url]);

  const openLightbox = () => {
    setLightboxOpen(true);
    // Show thumbnail instantly; upgrade to full-size from IndexedDB in background
    setLightboxUrl(url);
    if (photo?.id) {
      loadPhoto(photo.id)
        .then((full) => { if (full) setLightboxUrl(full); })
        .catch(console.error);
    }
  };

  return (
    <>
      <div>
        {label ? <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p> : null}
        {url ? (
          <button
            type="button"
            onClick={openLightbox}
            className="w-full overflow-hidden rounded-md border border-border focus:outline-none focus:ring-2 focus:ring-primary"
            title="Clique para ampliar"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={label}
              className="block w-full h-auto max-h-72 object-contain transition-opacity hover:opacity-90"
            />
          </button>
        ) : (
          <div className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border bg-secondary/40 text-xs text-muted-foreground">
            <ImageOff className="h-5 w-5" />
            Sem imagem
          </div>
        )}
      </div>

      {lightboxOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            onClick={() => setLightboxOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
          {lightboxUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={lightboxUrl}
              alt={label}
              className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <Loader2 className="h-8 w-8 animate-spin text-white" />
          )}
          {label ? (
            <p className="absolute bottom-4 left-0 right-0 text-center text-sm font-medium text-white/80">
              {label}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function primaryResponsibility(cmp: CR) {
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

function ComparisonSummary({ cmp }: { cmp: CR }) {
  return (
    <div className="mt-3 rounded-lg border border-border bg-secondary/30 p-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <GitCompareArrows className="h-4 w-4 text-primary" /> Comparação
        <Badge tone="neutral">{cmp.overall_confidence}% confiança</Badge>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {cmp.comparison_summary}
      </p>
      {(cmp.issues ?? []).length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(cmp.issues ?? []).map((i, idx) => (
            <Badge key={idx} tone={COMPARISON_TONE[i.comparison_status] ?? "neutral"}>
              {i.issue_type}: {COMPARISON_LABEL[i.comparison_status] ?? i.comparison_status}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Issues tab (double verification + manual add)
// ----------------------------------------------------------------------------
const SEVERITIES: Severity[] = ["BAIXA", "MEDIA", "ALTA", "CRITICA"];

function IssuesTab({
  inspection,
  property,
  reviewer,
  onReview,
  onAddManual,
  onUpdate,
  onDelete,
}: {
  inspection: Inspection;
  property: import("@/types").Property;
  reviewer: string;
  onReview: (id: string, d: ReviewDecision, note?: string) => void;
  onAddManual: (issue: DetectedIssue) => void;
  onUpdate: (id: string, patch: Partial<DetectedIssue>) => void;
  onDelete: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    roomId: property.rooms[0]?.id ?? "",
    issue_type: "",
    description: "",
    severity: "MEDIA" as Severity,
  });

  const roomById = (rid?: string) =>
    property.rooms.find((r) => r.id === rid);
  const regionName = (rid?: string, regId?: string) =>
    roomById(rid)?.regions.find((r) => r.id === regId)?.name ?? "—";

  const submit = () => {
    if (!form.issue_type.trim()) return;
    const room = roomById(form.roomId);
    onAddManual({
      id: uid("issue"),
      issue_type: form.issue_type.trim(),
      description: form.description.trim(),
      severity: form.severity,
      confidence: 100,
      location_in_image: "",
      evidence: "Adicionado manualmente pelo revisor.",
      source: "MANUAL",
      roomId: form.roomId,
      regionId: room?.regions[0]?.id,
    });
    setForm((f) => ({ ...f, issue_type: "", description: "" }));
    setAdding(false);
  };

  return (
    <div className="space-y-4">
      <Card className="border-blue-200 bg-accent/50 p-4">
        <p className="text-sm text-accent-foreground">
          A IA valida o processo, não apenas o defeito. Revise cada item:
          aprove, conteste, observe ou solicite nova foto.
        </p>
      </Card>

      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={() => setAdding((v) => !v)}>
          <Plus /> Adicionar defeito manualmente
        </Button>
      </div>

      {adding ? (
        <Card>
          <CardContent className="grid grid-cols-1 gap-3 pt-6 sm:grid-cols-2">
            <Field label="Cômodo">
              <Select
                value={form.roomId}
                onChange={(e) => setForm((f) => ({ ...f, roomId: e.target.value }))}
              >
                {property.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Severidade">
              <Select
                value={form.severity}
                onChange={(e) =>
                  setForm((f) => ({ ...f, severity: e.target.value as Severity }))
                }
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tipo de defeito" className="sm:col-span-2">
              <Input
                value={form.issue_type}
                onChange={(e) =>
                  setForm((f) => ({ ...f, issue_type: e.target.value }))
                }
                placeholder="Ex: Rachadura no teto"
              />
            </Field>
            <Field label="Descrição" className="sm:col-span-2">
              <Input
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Detalhe o defeito observado"
              />
            </Field>
            <div className="sm:col-span-2">
              <Button onClick={submit}>Salvar defeito</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {inspection.issues.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">
          Nenhum defeito registrado ainda. Os defeitos aparecerão aqui após o
          inquilino enviar as fotos pelo link.
        </Card>
      ) : (
        <div className="space-y-3">
          {inspection.issues.map((issue) => (
            <IssueReview
              key={issue.id}
              issue={issue}
              roomLabel={roomById(issue.roomId)?.label ?? "—"}
              regionName={regionName(issue.roomId, issue.regionId)}
              reviewer={reviewer}
              onReview={(d, note) => onReview(issue.id, d, note)}
              onUpdate={(patch) => onUpdate(issue.id, patch)}
              onDelete={() => onDelete(issue.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
