"use client";

import { use, useState, useCallback, useRef } from "react";
import {
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  Upload,
  Loader2,
  RefreshCw,
  Send,
  Crown,
  Video,
  Lightbulb,
  ScanLine,
  ClipboardList,
  MessageSquare,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/input";
import { useStore, useMounted } from "@/lib/hooks";
import {
  getInspection,
  getProperty,
  saveInspection,
  updateProperty,
} from "@/lib/storage";
import { storePhotos } from "@/lib/photo-db";
import { PhotoAnalysis, RegionInspectionStatus, Room, RoomRegion, VideoAnalysis } from "@/types";
import { uid, cn } from "@/lib/utils";

// ============================================================================
// Tenant inspection page
// ----------------------------------------------------------------------------
// Accessed via shared link (no auth required).
// Guides the tenant through room-by-room photo capture with AI analysis.
// Premium tenants also submit a panoramic video per room.
// ============================================================================

type CapturedPhoto = {
  id: string;
  fileName: string;
  dataUrl: string;
  thumbnailUrl: string; // compressed ~30 KB — stored in localStorage
  analysis: PhotoAnalysis;
  status: RegionInspectionStatus;
};

/** Resize + compress to JPEG ~30 KB for localStorage storage */
async function compressImage(dataUrl: string, maxPx = 640, quality = 0.65): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl); // fallback: keep original
    img.src = dataUrl;
  });
}

type TenantStep = "welcome" | number | "review" | "done";
// number = room index (0-based)

const CAPTURE_INSTRUCTION =
  "Afaste-se o suficiente para enquadrar a região inteira. Evite cortar os cantos, use boa iluminação e tire a foto na horizontal.";

const VIDEO_INSTRUCTION =
  "Grave um vídeo panorâmico de até 30 segundos mostrando todo o cômodo. Gire lentamente, mostre piso, paredes e teto, evite movimentos bruscos e mantenha boa iluminação.";

// Simple hash-based seeded random for deterministic video mock
function seededRandom(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h << 5) - h + seed.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h) / 2147483647;
}

export default function TenantInspectionPage({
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

  const [step, setStep] = useState<TenantStep>("welcome");
  const [captured, setCaptured] = useState<Record<string, CapturedPhoto[]>>({});
  const [roomVideos, setRoomVideos] = useState<Record<string, string>>({}); // roomId -> fileName
  const [tenantNote, setTenantNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false); // local lock — prevents re-submit in same session
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Current region being captured
  const [activeCapture, setActiveCapture] = useState<{
    room: Room;
    region: RoomRegion;
  } | null>(null);

  // regionKey must be defined before useCallback (and before early returns)
  const regionKey = (roomId: string, regionId: string) =>
    `${roomId}:${regionId}`;

  // ----- capture handler (hook — must be unconditional, before any early return) -----
  const handleCaptureApprove = useCallback(
    (data: {
      fileName: string;
      dataUrl: string;
      analysis: PhotoAnalysis;
      status: RegionInspectionStatus;
    }) => {
      if (!activeCapture) return;
      const photoId = uid("photo");
      const captureRef = activeCapture; // capture before async gap
      // Compress to thumbnail (~30 KB) for localStorage persistence
      compressImage(data.dataUrl).then((thumbnailUrl) => {
        // Also store full-size in IndexedDB for comparison quality
        storePhotos([{ id: photoId, dataUrl: data.dataUrl }]).catch(console.error);
        const key = regionKey(captureRef.room.id, captureRef.region.id);
        setCaptured((prev) => ({
          ...prev,
          [key]: [...(prev[key] ?? []), { id: photoId, thumbnailUrl, ...data }],
        }));
      });
      // Do NOT close the overlay here — it handles the "add more?" flow itself.
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCapture]
  );

  const handleCaptureDone = useCallback(() => {
    setActiveCapture(null);
  }, []);

  // ----- guards -----
  // Wait for client mount so localStorage is available (avoids hydration mismatch)
  if (!mounted) return null;

  if (!inspection || !property) {
    return <ErrorScreen message="Vistoria não encontrada ou link inválido." />;
  }

  // Show success screen first — `tenantSubmitted` becomes true in the same
  // React batch as setStep("done"), so we must check step before the guard.
  if (step === "done" || submitted) {
    return (
      <TenantShell progress={100}>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold">Vistoria enviada!</h2>
          <p className="mt-3 text-muted-foreground">
            Suas fotos foram enviadas com sucesso ao corretor. Ele irá revisar e
            entrará em contato com os próximos passos.
          </p>
          <p className="mt-6 text-sm font-medium text-muted-foreground">
            Obrigado por usar o VistorIA.
          </p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <ScanLine className="h-5 w-5 text-primary" />
            <span className="font-bold">
              Vistor<span className="text-primary">IA</span>
            </span>
          </div>
        </div>
      </TenantShell>
    );
  }

  if (inspection.tenantSubmitted) {
    return (
      <ErrorScreen
        message="Esta vistoria já foi enviada. Obrigado pela sua colaboração!"
        success
      />
    );
  }

  // Only show regions the corretor marked as required AND not excluded for this inspection
  const excluded = new Set(inspection.excludedRegions ?? []);
  const rooms = property.rooms
    .map((r) => ({
      ...r,
      regions: r.regions.filter(
        (reg) => reg.required !== false && !excluded.has(reg.id)
      ),
    }))
    .filter((r) => r.regions.length > 0);
  const totalRooms = rooms.length;
  const currentRoomObj =
    typeof step === "number" ? rooms[step] : null;

  const regionDone = (room: Room, r: { id: string }) => {
    const photos = captured[regionKey(room.id, r.id)] ?? [];
    return photos.some((c) => c.status !== "RECUSADA");
  };

  const capturedForRoom = (room: Room) =>
    room.regions.filter((r) => regionDone(room, r)).length;

  const allRegionsDone = (room: Room) =>
    room.regions.every((r) => regionDone(room, r));

  const totalCaptured = Object.values(captured).filter(
    (photos) => photos.some((c) => c.status !== "RECUSADA")
  ).length;
  const totalRegions = rooms.reduce((a, r) => a + r.regions.length, 0);
  const overallProgress = totalRegions
    ? Math.round((totalCaptured / totalRegions) * 100)
    : 0;

  // ----- submit -----
  const handleSubmit = () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const photos = Object.entries(captured).flatMap(([key, dataArray]) => {
        const [roomId, regionId] = key.split(":");
        return dataArray.map((data) => ({
          id: data.id,  // ID was assigned (and saved to IndexedDB) at capture time
          roomId,
          regionId,
          fileName: data.fileName,
          dataUrl: data.dataUrl,
          thumbnailUrl: data.thumbnailUrl, // compressed — kept in localStorage
          status: data.status,
          analysis: data.analysis,
          capturedAt: new Date().toISOString(),
        }));
      });

      const issues = photos.flatMap((p) =>
        (p.analysis.detected_issues ?? []).map((i) => ({
          ...i,
          id: uid("issue"),
          source: "IA" as const,
          roomId: p.roomId,
          regionId: p.regionId,
        }))
      );

      const current = getInspection(id)!;
      saveInspection({
        ...current,
        status: "EM_REVISAO",
        tenantSubmitted: true,
        tenantSubmittedAt: new Date().toISOString(),
        tenantNote: tenantNote.trim() || undefined,
        updatedAt: new Date().toISOString(),
        photos: [...current.photos.filter((p) => !photos.some((np) => np.roomId === p.roomId && np.regionId === p.regionId)), ...photos],
        issues: [...current.issues.filter((i) => i.source !== "IA"), ...issues],
      });

      updateProperty(property.id, {
        [current.kind === "INICIAL" ? "initialStatus" : "finalStatus"]:
          "EM_REVISAO",
      });

      setSubmitted(true);
      setStep("done");
    } catch (err) {
      console.error("[handleSubmit]", err);
      const msg = err instanceof Error ? err.message : "";
      setSubmitError(
        msg.toLowerCase().includes("quota")
          ? "Armazenamento insuficiente no navegador. Tente liberar espaço ou reduza o número de fotos."
          : "Erro ao salvar a vistoria. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  // Welcome screen
  if (step === "welcome") {
    return (
      <TenantShell progress={0}>
        <div className="mx-auto max-w-lg px-4 py-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
              <ClipboardList className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold">Vistoria fotográfica</h1>
            <p className="mt-1 text-muted-foreground">{property.title}</p>
            <Badge tone={inspection.kind === "INICIAL" ? "info" : "purple"} className="mt-2">
              Vistoria {inspection.kind === "INICIAL" ? "inicial" : "final"}
            </Badge>
          </div>

          {inspection.tenantDeadline && (() => {
            const dl = new Date(inspection.tenantDeadline);
            const isExpired = dl < new Date();
            const label = dl.toLocaleString("pt-BR", {
              weekday: "long",
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <div className={[
                "mb-4 flex items-start gap-3 rounded-lg border p-3",
                isExpired
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-amber-300 bg-amber-50 text-amber-800",
              ].join(" ")}>
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">
                    {isExpired ? "Prazo expirado" : "Prazo para envio das fotos"}
                  </p>
                  <p className="text-sm capitalize">{label}</p>
                  {isExpired && (
                    <p className="mt-0.5 text-xs">Entre em contato com o corretor para verificar se ainda é possível enviar.</p>
                  )}
                </div>
              </div>
            );
          })()}

          <Card className="mb-4 p-5">
            <h2 className="mb-3 font-semibold">Como funciona</h2>
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  1
                </span>
                Você vai fotografar cada cômodo e região indicados.
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  2
                </span>
                A IA analisa cada foto e pede para tirar outra se necessário.
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  3
                </span>
                Ao final, você revisa tudo e envia para o corretor.
              </li>
            </ol>
          </Card>

          <Card className="mb-6 p-4">
            <h2 className="mb-2 font-semibold text-sm">
              Cômodos a fotografar ({totalRooms})
            </h2>
            <ul className="space-y-1.5">
              {rooms.map((room, idx) => (
                <li
                  key={room.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span>
                    {idx + 1}. {room.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {room.regions.length} regiões
                    {room.videoRequested ? " + vídeo" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </Card>


          <Button className="w-full" size="lg" onClick={() => setStep(0)}>
            Começar vistoria <ChevronRight />
          </Button>
        </div>
      </TenantShell>
    );
  }

  // Room capture screen
  if (typeof step === "number" && currentRoomObj) {
    const room = currentRoomObj;
    const done = capturedForRoom(room);
    const total = room.regions.length;
    const isLastRoom = step === totalRooms - 1;

    return (
      <TenantShell progress={overallProgress}>
        {/* Active capture overlay */}
        {activeCapture ? (
          <TenantCaptureOverlay
            room={activeCapture.room}
            region={activeCapture.region}
            inspectionKind={inspection.kind}
            onApprove={handleCaptureApprove}
            onDone={handleCaptureDone}
            onClose={handleCaptureDone}
          />
        ) : null}

        <div className="mx-auto max-w-lg px-4 py-6">
          {/* Room header */}
          <div className="mb-2 flex items-center justify-between">
            <button
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setStep(step > 0 ? step - 1 : "welcome")}
            >
              <ChevronLeft className="inline h-4 w-4" /> Voltar
            </button>
            <span className="text-sm text-muted-foreground">
              Cômodo {step + 1} de {totalRooms}
            </span>
          </div>

          <h2 className="mb-1 text-xl font-bold">{room.label}</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            {done}/{total} regiões fotografadas
          </p>
          <Progress value={total ? (done / total) * 100 : 0} className="mb-4" />

          {/* Video section — only when broker enabled it for this room */}
          {room.videoRequested ? (
            <RoomVideoSection
              roomId={room.id}
              roomLabel={room.label}
              fileName={roomVideos[room.id]}
              onCapture={(fileName) =>
                setRoomVideos((prev) => ({ ...prev, [room.id]: fileName }))
              }
            />
          ) : null}

          {/* Regions */}
          <div className="space-y-3">
            {room.regions.map((region) => {
              const key = regionKey(room.id, region.id);
              const caps = captured[key] ?? [];
              return (
                <RegionCaptureCard
                  key={region.id}
                  region={region}
                  captured={caps}
                  onCapture={() => setActiveCapture({ room, region })}
                />
              );
            })}
          </div>

          {/* Next button */}
          <div className="mt-6">
            <Button
              className="w-full"
              size="lg"
              disabled={!allRegionsDone(room)}
              onClick={() =>
                isLastRoom ? setStep("review") : setStep(step + 1)
              }
            >
              {isLastRoom ? (
                <>
                  Revisar e enviar <ClipboardList />
                </>
              ) : (
                <>
                  Próximo cômodo <ChevronRight />
                </>
              )}
            </Button>
            {!allRegionsDone(room) ? (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Fotografe todas as regiões para avançar.
              </p>
            ) : null}
          </div>
        </div>
      </TenantShell>
    );
  }

  // Review screen
  if (step === "review") {
    return (
      <TenantShell progress={100}>
        <div className="mx-auto max-w-lg px-4 py-6">
          <div className="mb-6 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-12 w-12 text-green-500" />
            <h2 className="text-xl font-bold">Fotos concluídas!</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Revise abaixo e adicione uma observação se desejar.
            </p>
          </div>

          {/* Photos grid by room */}
          <div className="space-y-4">
            {rooms.map((room) => {
              const regionPhotos = room.regions.flatMap((r) =>
                (captured[regionKey(room.id, r.id)] ?? []).map((cap, idx) => ({
                  region: r,
                  cap,
                  idx,
                }))
              );
              if (regionPhotos.length === 0) return null;
              return (
                <Card key={room.id} className="p-4">
                  <p className="mb-2 font-semibold">{room.label}</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {regionPhotos.map(({ region, cap, idx }) => (
                      <div
                        key={`${region.id}-${idx}`}
                        className="overflow-hidden rounded-lg border border-border"
                      >
                        {cap.dataUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={cap.dataUrl}
                            alt={region.name}
                            className="h-24 w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-24 items-center justify-center bg-secondary/50 text-xs text-muted-foreground">
                            Foto enviada
                          </div>
                        )}
                        <div className="flex items-center justify-between p-1.5 text-xs">
                          <span className="truncate">{region.name}</span>
                          <StatusIcon status={cap.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                  {roomVideos[room.id] ? (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Video className="h-3.5 w-3.5 text-amber-500" />
                      Vídeo: {roomVideos[room.id]}
                    </p>
                  ) : null}
                </Card>
              );
            })}
          </div>

          {/* Note */}
          <Card className="mt-4 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
              Observação para o corretor (opcional)
            </p>
            <Textarea
              value={tenantNote}
              onChange={(e) => setTenantNote(e.target.value)}
              placeholder="Alguma observação sobre o estado do imóvel?"
              className="min-h-[80px]"
            />
          </Card>

          {submitError ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {submitError}
            </div>
          ) : null}

          <div className="mt-6 flex gap-3">
            <Button
              variant="outline"
              onClick={() => setStep(totalRooms - 1)}
              disabled={submitting || submitted}
            >
              <ChevronLeft /> Voltar
            </Button>
            <Button
              className="flex-1"
              size="lg"
              onClick={() => setShowConfirm(true)}
              disabled={submitting || submitted}
            >
              {submitting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Send />
              )}
              Enviar vistoria
            </Button>
          </div>

          {/* Confirmation dialog */}
          {showConfirm ? (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
                <h3 className="text-lg font-semibold">Confirmar envio</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Após o envio não é possível alterar ou reenviar as fotos desta vistoria. Tem certeza que deseja confirmar?
                </p>
                <div className="mt-5 flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setShowConfirm(false)}
                    disabled={submitting}
                  >
                    Cancelar
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => { setShowConfirm(false); handleSubmit(); }}
                    disabled={submitting}
                  >
                    {submitting ? <Loader2 className="animate-spin" /> : <Send />}
                    Confirmar
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </TenantShell>
    );
  }

  return null;
}

// ============================================================================
// Sub-components
// ============================================================================

function TenantShell({
  children,
  progress,
}: {
  children: React.ReactNode;
  progress: number;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-primary" />
            <span className="text-sm font-bold">
              Vistoria<span className="text-primary">AI</span>
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {progress}% concluído
          </span>
        </div>
        <div className="h-1 bg-secondary">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>
      {children}
    </div>
  );
}

function ErrorScreen({
  message,
  success,
}: {
  message: string;
  success?: boolean;
}) {
  return (
    <TenantShell progress={success ? 100 : 0}>
      <div className="mx-auto max-w-sm px-4 py-16 text-center">
        {success ? (
          <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-green-500" />
        ) : (
          <XCircle className="mx-auto mb-4 h-12 w-12 text-red-500" />
        )}
        <p className="text-lg font-semibold">{message}</p>
      </div>
    </TenantShell>
  );
}

function RegionCaptureCard({
  region,
  captured,
  onCapture,
}: {
  region: RoomRegion;
  captured: CapturedPhoto[];
  onCapture: () => void;
}) {
  const approved = captured.filter((c) => c.status !== "RECUSADA");
  const hasApproved = approved.length > 0;
  const lastRefused = captured.length > 0 && captured[captured.length - 1].status === "RECUSADA";

  return (
    <div className="rounded-lg border border-border bg-card p-3 space-y-2">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="truncate text-sm font-medium">{region.name}</p>
          {hasApproved ? (
            <span className="flex items-center gap-1 text-xs text-green-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {approved.length} foto{approved.length > 1 ? "s" : ""} enviada{approved.length > 1 ? "s" : ""}
            </span>
          ) : lastRefused ? (
            <span className="flex items-center gap-1 text-xs text-red-600">
              <XCircle className="h-3.5 w-3.5" /> Recusada — tente novamente
            </span>
          ) : (
            <p className="text-xs text-muted-foreground">Aguardando foto</p>
          )}
        </div>

        <Button
          size="sm"
          variant={hasApproved ? "outline" : "default"}
          onClick={onCapture}
        >
          <Camera />
          {hasApproved ? "+ Foto" : "Foto"}
        </Button>
      </div>

      {/* Thumbnails of approved photos */}
      {approved.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {approved.map((cap, idx) => (
            <div
              key={idx}
              className="h-14 w-14 overflow-hidden rounded-md border border-border bg-secondary shrink-0"
            >
              {cap.dataUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={cap.dataUrl}
                  alt={`${region.name} ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: RegionInspectionStatus }) {
  if (status === "APROVADA")
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-500" />;
  if (status === "APROVADA_COM_ALERTA")
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
  return <XCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />;
}

// ============================================================================
// Tenant capture overlay (full-screen, mobile-first)
// ============================================================================
function TenantCaptureOverlay({
  room,
  region,
  inspectionKind,
  onApprove,
  onDone,
  onClose,
}: {
  room: Room;
  region: RoomRegion;
  inspectionKind: "INICIAL" | "FINAL";
  onApprove: (data: {
    fileName: string;
    dataUrl: string;
    analysis: PhotoAnalysis;
    status: RegionInspectionStatus;
  }) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [dataUrl, setDataUrl] = useState("");
  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [savedCount, setSavedCount] = useState(0);

  const reset = () => {
    setFileName("");
    setDataUrl("");
    setAnalysis(null);
    setAnalyzing(false);
  };

  const handleFile = (file: File) => {
    setFileName(file.name);
    setAnalysis(null);
    const reader = new FileReader();
    reader.onload = () => setDataUrl(reader.result as string);
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/analyze-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: dataUrl,
          fileName,
          // v2 fields
          inspectionType: inspectionKind === "INICIAL" ? "INITIAL" : "FINAL",
          roomName: room.label,
          requestedRegion: region.name,
          // v1 legacy aliases (keep for mock compatibility)
          inspectionKind,
          expectedRoom: room.label,
          expectedRegion: region.name,
          captureInstruction: CAPTURE_INSTRUCTION,
        }),
      });
      setAnalysis(await res.json());
    } catch {
      // ignore
    } finally {
      setAnalyzing(false);
    }
  };

  const statusFromAnalysis = (a: PhotoAnalysis): RegionInspectionStatus => {
    if (a.photo_status === "APROVADA") return "APROVADA";
    if (a.photo_status === "APROVADA_COM_ALERTA") return "APROVADA_COM_ALERTA";
    return "RECUSADA";
  };

  const canConfirm = analysis && analysis.photo_status !== "RECUSADA";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
        <div>
          <p className="text-xs text-muted-foreground">{room.label}</p>
          <p className="font-semibold">{region.name}</p>
        </div>
        <button
          onClick={onClose}
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
        >
          Cancelar
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Instruction */}
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-accent p-3 text-sm">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>{CAPTURE_INSTRUCTION}</p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        {/* Post-save: offer to add more or finish */}
        {savedCount > 0 && !dataUrl ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <div>
              <p className="text-lg font-semibold">
                {savedCount === 1 ? "Foto salva!" : `${savedCount} fotos salvas!`}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Deseja adicionar mais uma foto para <strong>{region.name}</strong>?
              </p>
            </div>
            <div className="flex w-full gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={onDone}
              >
                Concluir região
              </Button>
              <Button
                className="flex-1"
                onClick={() => { reset(); inputRef.current?.click(); }}
              >
                <Camera /> Adicionar outra
              </Button>
            </div>
          </div>
        ) : !dataUrl ? (
          <button
            onClick={() => inputRef.current?.click()}
            className="flex h-52 w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-secondary/40 text-muted-foreground"
          >
            <Upload className="h-10 w-10" />
            <span className="text-sm font-medium">Toque para tirar ou enviar foto</span>
            <span className="px-6 text-center text-xs">
              Demo: nomeie o arquivo com "borrada", "escura", "perto", "canto", "geral", "mofo", "rachadura", "tomada_mofo" etc. para simular cenários
            </span>
          </button>
        ) : (
          <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt="Preview"
              className="max-h-64 w-full rounded-xl border border-border object-contain bg-secondary"
            />

            {!analysis ? (
              <Button
                className="w-full"
                size="lg"
                onClick={analyze}
                disabled={analyzing}
              >
                {analyzing ? (
                  <>
                    <Loader2 className="animate-spin" /> Analisando…
                  </>
                ) : (
                  <>
                    <Camera /> Analisar foto
                  </>
                )}
              </Button>
            ) : null}

            {/* Simplified result for tenant */}
            {analysis ? (
              <TenantAnalysisResult
                analysis={analysis}
                onAnalysisChange={(updated) => setAnalysis(updated)}
              />
            ) : null}
          </div>
        )}
      </div>

      {/* Footer actions */}
      {analysis ? (
        <div className="border-t border-border bg-card p-4">
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                reset();
                inputRef.current?.click();
              }}
            >
              <RefreshCw /> Tirar outra
            </Button>
            <Button
              className="flex-1"
              variant="success"
              disabled={!canConfirm}
              onClick={() => {
                if (!analysis) return;
                onApprove({
                  fileName,
                  dataUrl,
                  analysis,
                  status: statusFromAnalysis(analysis),
                });
                setSavedCount((n) => n + 1);
                reset();
              }}
            >
              <CheckCircle2 /> Confirmar foto
            </Button>
          </div>
          {!canConfirm && (
            <p className="mt-2 text-center text-xs text-red-600">
              Por favor, tire outra foto seguindo as instruções.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function TenantAnalysisResult({
  analysis,
  onAnalysisChange,
}: {
  analysis: PhotoAnalysis;
  onAnalysisChange?: (updated: PhotoAnalysis) => void;
}) {
  const isApproved = analysis.photo_status === "APROVADA";
  const isWarning = analysis.photo_status === "APROVADA_COM_ALERTA";
  const isRefused = analysis.photo_status === "RECUSADA";

  // Local draft notes — synced to analysis on blur
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    (analysis.detected_issues ?? []).forEach((issue, i) => {
      if (issue.tenantContestedNote) init[i] = issue.tenantContestedNote;
    });
    return init;
  });

  const toggleContest = (idx: number) => {
    const issues = analysis.detected_issues ?? [];
    const wasContested = !!issues[idx]?.tenantContested;
    onAnalysisChange?.({
      ...analysis,
      detected_issues: issues.map((issue, i) =>
        i === idx
          ? {
              ...issue,
              tenantContested: !wasContested,
              tenantContestedNote: !wasContested ? (draftNotes[idx] ?? "") : undefined,
            }
          : issue
      ),
    });
  };

  const commitNote = (idx: number) => {
    const issues = analysis.detected_issues ?? [];
    if (!issues[idx]?.tenantContested) return;
    onAnalysisChange?.({
      ...analysis,
      detected_issues: issues.map((issue, i) =>
        i === idx ? { ...issue, tenantContestedNote: draftNotes[idx] ?? "" } : issue
      ),
    });
  };

  const message =
    analysis.user_friendly_message ||
    analysis.fit_analysis?.why_it_passed_or_failed ||
    (isApproved
      ? "Ótima foto. Clique em Confirmar para continuar."
      : isWarning
      ? "Foto aceita com ressalva. Você pode confirmar assim mesmo ou tirar outra."
      : analysis.retake_reason);

  return (
    <div className="space-y-3">
      {/* ── Status header ── */}
      <div
        className={cn(
          "flex items-start gap-3 rounded-xl border p-4",
          isApproved && "border-green-200 bg-green-50",
          isWarning && "border-amber-200 bg-amber-50",
          isRefused && "border-red-200 bg-red-50"
        )}
      >
        {isApproved ? (
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" />
        ) : isWarning ? (
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
        ) : (
          <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
        )}
        <div className="min-w-0">
          <p
            className={cn(
              "font-semibold",
              isApproved && "text-green-800",
              isWarning && "text-amber-800",
              isRefused && "text-red-800"
            )}
          >
            {isApproved ? "Foto aprovada!" : isWarning ? "Foto aceita com ressalva" : "Foto recusada"}
          </p>
          <p
            className={cn(
              "mt-0.5 text-sm",
              isApproved && "text-green-700",
              isWarning && "text-amber-700",
              isRefused && "text-red-700"
            )}
          >
            {message}
          </p>
        </div>
      </div>

      {/* ── Score bars ── */}
      {analysis.scores && (
        <div className="rounded-xl border border-border bg-card p-3 space-y-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Avaliação da IA
          </p>
          <AnalysisScoreBar label="Aderência ao tópico" value={analysis.scores.topic_match} />
          <AnalysisScoreBar label="Cobertura da região" value={analysis.scores.coverage} />
          <AnalysisScoreBar label="Qualidade da imagem" value={analysis.scores.quality} />
          {!isRefused && (
            <AnalysisScoreBar
              label="Visibilidade de defeitos"
              value={analysis.scores.defect_visibility}
            />
          )}
          <AnalysisScoreBar
            label="Risco de omissão"
            value={analysis.scores.omission_risk}
            invert
          />
        </div>
      )}

      {/* ── Missing elements + retake instruction ── */}
      {isRefused && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-1.5">
          <p className="text-xs font-semibold text-blue-800">Como corrigir:</p>
          {analysis.fit_analysis?.missing_elements &&
            analysis.fit_analysis.missing_elements.length > 0 && (
              <ul className="text-xs text-blue-700 list-disc pl-4 space-y-0.5">
                {analysis.fit_analysis.missing_elements.map((el, i) => (
                  <li key={i}>{el}</li>
                ))}
              </ul>
            )}
          {analysis.retake_instruction && (
            <p className="text-xs text-blue-800 font-medium">{analysis.retake_instruction}</p>
          )}
        </div>
      )}

      {isWarning && analysis.retake_instruction && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
          <span className="font-semibold">Dica: </span>
          {analysis.retake_instruction}
        </div>
      )}

      {/* ── Detected issues (only when not refused) ── */}
      {!isRefused && (analysis.detected_issues ?? []).length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            {(analysis.detected_issues ?? []).length} defeito
            {(analysis.detected_issues ?? []).length > 1 ? "s" : ""} registrado
            {(analysis.detected_issues ?? []).length > 1 ? "s" : ""}
          </p>
          {(analysis.detected_issues ?? []).map((issue, i) => (
            <div
              key={i}
              className={cn(
                "rounded-lg border px-3 py-2.5 space-y-1.5",
                issue.tenantContested
                  ? "border-purple-200 bg-purple-50/50"
                  : "border-amber-200 bg-amber-50/50"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium leading-tight">{issue.issue_type}</p>
                <div className="flex items-center gap-1.5 shrink-0">
                  {issue.tenantContested && (
                    <span className="rounded border border-purple-200 bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-700">
                      Contestado
                    </span>
                  )}
                  <IssueSeverityChip severity={issue.severity} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{issue.description}</p>
              {issue.evidence && (
                <p className="text-xs text-amber-700 italic">{issue.evidence}</p>
              )}

              {/* Contestation controls */}
              {onAnalysisChange && (
                issue.tenantContested ? (
                  <div className="space-y-1.5 pt-1 border-t border-purple-200">
                    <textarea
                      rows={2}
                      placeholder="Explique por que não faz sentido (opcional)"
                      value={draftNotes[i] ?? ""}
                      onChange={(e) => setDraftNotes((prev) => ({ ...prev, [i]: e.target.value }))}
                      onBlur={() => commitNote(i)}
                      className="w-full resize-none rounded-md border border-purple-200 bg-white px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-400"
                    />
                    <button
                      onClick={() => toggleContest(i)}
                      className="text-xs text-purple-600 hover:underline"
                    >
                      Remover contestação
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => toggleContest(i)}
                    className="mt-0.5 text-xs text-muted-foreground hover:text-purple-700 hover:underline"
                  >
                    Isso não faz sentido?
                  </button>
                )
              )}
            </div>
          ))}
          {onAnalysisChange && (analysis.detected_issues ?? []).some((i) => i.tenantContested) && (
            <p className="text-[11px] text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2">
              Itens contestados serão avaliados pelo corretor após o envio.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function AnalysisScoreBar({
  label,
  value,
  invert,
}: {
  label: string;
  value: number;
  invert?: boolean;
}) {
  const display = invert ? Math.max(0, 100 - value) : Math.min(100, value);
  const barColor =
    display >= 75 ? "bg-green-500" : display >= 50 ? "bg-amber-500" : "bg-red-500";
  const textColor =
    display >= 75 ? "text-green-700" : display >= 50 ? "text-amber-700" : "text-red-600";
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-semibold tabular-nums w-7 text-right", textColor)}>
          {display}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full transition-all duration-500", barColor)}
          style={{ width: `${display}%` }}
        />
      </div>
    </div>
  );
}

function IssueSeverityChip({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    BAIXA: "bg-blue-100 text-blue-700 border-blue-200",
    MEDIA: "bg-amber-100 text-amber-700 border-amber-200",
    ALTA: "bg-orange-100 text-orange-700 border-orange-200",
    CRITICA: "bg-red-100 text-red-700 border-red-200",
  };
  return (
    <span
      className={cn(
        "shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase",
        map[severity] ?? "bg-gray-100 text-gray-600 border-gray-200"
      )}
    >
      {severity}
    </span>
  );
}

// ============================================================================
// Premium room video section
// ============================================================================
function RoomVideoSection({
  roomId,
  roomLabel,
  fileName,
  onCapture,
}: {
  roomId: string;
  roomLabel: string;
  fileName?: string;
  onCapture: (fileName: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(!!fileName);

  const handleFile = (file: File) => {
    setProcessing(true);
    setTimeout(() => {
      onCapture(file.name);
      setDone(true);
      setProcessing(false);
    }, 1800);
  };

  return (
    <Card className="mb-4 border-amber-200 bg-amber-50/40 p-4">
      <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-amber-800">
        <Crown className="h-4 w-4" /> Vídeo panorâmico
      </p>
      <p className="mb-3 text-xs text-amber-700">{VIDEO_INSTRUCTION}</p>

      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {done ? (
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <span className="text-xs text-green-700">
            {fileName ?? "Vídeo enviado"}
          </span>
          <button
            className="ml-auto text-xs text-muted-foreground hover:underline"
            onClick={() => {
              setDone(false);
              inputRef.current?.click();
            }}
          >
            Trocar
          </button>
        </div>
      ) : processing ? (
        <div className="flex items-center gap-2 text-sm text-amber-700">
          <Loader2 className="h-4 w-4 animate-spin" /> Processando vídeo…
        </div>
      ) : (
        <Button
          size="sm"
          variant="outline"
          className="w-full border-amber-300 text-amber-800 hover:bg-amber-100"
          onClick={() => inputRef.current?.click()}
        >
          <Video /> Gravar / enviar vídeo
        </Button>
      )}
    </Card>
  );
}
