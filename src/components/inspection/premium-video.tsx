"use client";

import * as React from "react";
import {
  Crown,
  Upload,
  Loader2,
  Video,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress, scoreColor } from "@/components/ui/progress";
import { VideoAnalysis } from "@/types";

const VIDEO_INSTRUCTION =
  "Envie um vídeo panorâmico de 10 a 30 segundos mostrando o cômodo inteiro. Gire lentamente, mostre piso, paredes e teto, evite cortes bruscos e mantenha boa iluminação.";

// Mocked result, per spec
const MOCK_RESULT: VideoAnalysis = {
  fileName: "",
  coverageEstimate: 87,
  detectedRegions: ["Parede frontal", "Parede esquerda", "Piso"],
  missingRegions: ["Teto", "Janela"],
  possibleIssues: ["Possível mancha de umidade no canto superior"],
  recommendation:
    "Enviar foto complementar do teto e da janela para completar a cobertura.",
  frames: ["Frame 00:03", "Frame 00:11", "Frame 00:19", "Frame 00:27"],
  analyzedAt: "",
};

const STAGES = [
  "Extraindo frames do vídeo…",
  "Estimando cobertura do cômodo…",
  "Detectando regiões e possíveis defeitos…",
  "Gerando recomendações…",
];

export function PremiumVideo({
  initial,
  onSave,
}: {
  initial?: VideoAnalysis;
  onSave: (analysis: VideoAnalysis) => void;
}) {
  const [fileName, setFileName] = React.useState(initial?.fileName ?? "");
  const [processing, setProcessing] = React.useState(false);
  const [stage, setStage] = React.useState(0);
  const [result, setResult] = React.useState<VideoAnalysis | null>(
    initial ?? null
  );
  const inputRef = React.useRef<HTMLInputElement>(null);

  const analyze = () => {
    setProcessing(true);
    setStage(0);
    setResult(null);
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      if (i >= STAGES.length) {
        clearInterval(timer);
        const res: VideoAnalysis = {
          ...MOCK_RESULT,
          fileName: fileName || "video-panoramico.mp4",
          analyzedAt: new Date().toISOString(),
        };
        setResult(res);
        onSave(res);
        setProcessing(false);
      } else {
        setStage(i);
      }
    }, 750);
  };

  return (
    <div className="space-y-4">
      <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-transparent p-5">
        <div className="flex items-center gap-2">
          <Badge tone="warning">
            <Crown className="h-3 w-3" /> Plano Premium
          </Badge>
          <span className="text-sm font-medium">Análise por vídeo panorâmico</span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{VIDEO_INSTRUCTION}</p>
      </Card>

      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFileName(f.name);
        }}
      />

      <Card className="p-5">
        {!result && !processing ? (
          <div className="space-y-3">
            <button
              onClick={() => inputRef.current?.click()}
              className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-secondary/40 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <Upload className="h-8 w-8" />
              <span className="text-sm font-medium">
                {fileName || "Clique para enviar o vídeo panorâmico"}
              </span>
            </button>
            <Button onClick={analyze} className="w-full" disabled={!fileName}>
              <Video /> Analisar vídeo
            </Button>
          </div>
        ) : null}

        {processing ? (
          <div className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium">{STAGES[stage]}</p>
            <Progress value={((stage + 1) / STAGES.length) * 100} className="w-64" />
            <p className="text-xs text-muted-foreground">
              Processamento simulado — pronto para integração real de visão
              computacional.
            </p>
          </div>
        ) : null}

        {result && !processing ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Video className="h-4 w-4 text-primary" /> {result.fileName}
              </p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setResult(null);
                  setFileName("");
                }}
              >
                Enviar outro
              </Button>
            </div>

            {/* Coverage */}
            <div>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium">Cobertura estimada</span>
                <span className="font-semibold">{result.coverageEstimate}%</span>
              </div>
              <Progress
                value={result.coverageEstimate}
                indicatorClassName={scoreColor(result.coverageEstimate)}
              />
            </div>

            {/* Frames */}
            <div>
              <p className="mb-2 text-sm font-medium">Frames extraídos</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {result.frames.map((f) => (
                  <div
                    key={f}
                    className="flex h-20 flex-col items-center justify-center rounded-lg border border-border bg-secondary/50 text-xs text-muted-foreground"
                  >
                    <Camera className="mb-1 h-4 w-4" />
                    {f}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <RegionList
                title="Regiões identificadas"
                items={result.detectedRegions}
                tone="success"
              />
              <RegionList
                title="Regiões ausentes"
                items={result.missingRegions}
                tone="danger"
              />
            </div>

            {result.possibleIssues.length > 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <p className="flex items-center gap-2 text-sm font-medium text-amber-800">
                  <AlertTriangle className="h-4 w-4" /> Possíveis defeitos
                </p>
                <ul className="mt-1 list-inside list-disc text-sm text-amber-800/90">
                  {result.possibleIssues.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-lg border border-blue-200 bg-accent p-3 text-sm">
              <p className="font-medium text-accent-foreground">
                Recomendação de fotos complementares
              </p>
              <p className="mt-1 text-accent-foreground/90">
                {result.recommendation}
              </p>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function RegionList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "success" | "danger";
}) {
  const Icon = tone === "success" ? CheckCircle2 : XCircle;
  const color = tone === "success" ? "text-green-600" : "text-red-500";
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-2 text-sm font-medium">{title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-1">
          {items.map((i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <Icon className={`h-4 w-4 ${color}`} /> {i}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
