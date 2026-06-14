"use client";

import * as React from "react";
import {
  Upload,
  Camera,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AnalysisResult } from "./analysis-result";
import { PhotoAnalysis, RegionInspectionStatus } from "@/types";

export interface CaptureContext {
  roomLabel: string;
  regionName: string;
  inspectionKind: "INICIAL" | "FINAL";
  instruction: string;
}

const DEFAULT_INSTRUCTION =
  "Afaste-se o suficiente para enquadrar a região inteira. Evite cortar cantos, use boa iluminação e tire a foto na horizontal.";

function statusFromAnalysis(a: PhotoAnalysis): RegionInspectionStatus {
  if (a.photo_status === "APROVADA") return "APROVADA";
  if (a.photo_status === "APROVADA_COM_ALERTA") return "APROVADA_COM_ALERTA";
  return "RECUSADA";
}

export function PhotoCaptureModal({
  open,
  onClose,
  context,
  onApprove,
}: {
  open: boolean;
  onClose: () => void;
  context: CaptureContext | null;
  onApprove: (data: {
    fileName: string;
    dataUrl: string;
    analysis: PhotoAnalysis;
    status: RegionInspectionStatus;
  }) => void;
}) {
  const [fileName, setFileName] = React.useState("");
  const [dataUrl, setDataUrl] = React.useState("");
  const [analysis, setAnalysis] = React.useState<PhotoAnalysis | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const reset = React.useCallback(() => {
    setFileName("");
    setDataUrl("");
    setAnalysis(null);
    setAnalyzing(false);
  }, []);

  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  if (!context) return null;
  const instruction = context.instruction || DEFAULT_INSTRUCTION;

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
          inspectionKind: context.inspectionKind,
          expectedRoom: context.roomLabel,
          expectedRegion: context.regionName,
          captureInstruction: instruction,
        }),
      });
      const data = (await res.json()) as PhotoAnalysis;
      setAnalysis(data);
    } catch {
      // graceful fallback could go here
    } finally {
      setAnalyzing(false);
    }
  };

  const retake = () => {
    setAnalysis(null);
    setFileName("");
    setDataUrl("");
    inputRef.current?.click();
  };

  const approve = () => {
    if (!analysis) return;
    onApprove({
      fileName,
      dataUrl,
      analysis,
      status: statusFromAnalysis(analysis),
    });
    onClose();
  };

  const canApprove =
    analysis && analysis.photo_status !== "RECUSADA" && !analyzing;

  return (
    <Dialog open={open} onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title={`${context.roomLabel} — ${context.regionName}`}
        description={`Vistoria ${context.inspectionKind.toLowerCase()} • captura guiada por IA`}
      />

      {/* Instruction */}
      <div className="mb-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-accent p-3 text-sm">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-accent-foreground">{instruction}</p>
      </div>

      {/* Upload / preview */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {!dataUrl ? (
        <button
          onClick={() => inputRef.current?.click()}
          className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-secondary/40 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Upload className="h-8 w-8" />
          <span className="text-sm font-medium">
            Clique para enviar a foto
          </span>
          <span className="text-xs">
            Dica: nomeie o arquivo com “mancha”, “rachadura”, “borrada” etc.
            para simular resultados
          </span>
        </button>
      ) : (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={dataUrl}
            alt="Pré-visualização"
            className="max-h-64 w-full rounded-lg border border-border object-contain bg-secondary"
          />
          <div className="flex items-center justify-between">
            <Badge tone="neutral">
              <Camera className="h-3 w-3" /> {fileName}
            </Badge>
            {!analysis ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => inputRef.current?.click()}
              >
                Trocar imagem
              </Button>
            ) : null}
          </div>

          {!analysis ? (
            <Button onClick={analyze} disabled={analyzing} className="w-full">
              {analyzing ? (
                <>
                  <Loader2 className="animate-spin" /> Analisando com IA…
                </>
              ) : (
                <>
                  <Camera /> Analisar com IA
                </>
              )}
            </Button>
          ) : null}
        </div>
      )}

      {/* Result */}
      {analysis ? (
        <div className="mt-4">
          <AnalysisResult analysis={analysis} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={retake} className="flex-1">
              <RefreshCw /> Refazer foto
            </Button>
            <Button
              onClick={approve}
              disabled={!canApprove}
              variant="success"
              className="flex-1"
            >
              <CheckCircle2 /> Aprovar e continuar
            </Button>
          </div>
          {!canApprove && analysis.photo_status === "RECUSADA" ? (
            <p className="mt-2 text-center text-xs text-red-600">
              A vistoria só avança quando a imagem é confiável. Refaça a foto
              seguindo as instruções.
            </p>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
