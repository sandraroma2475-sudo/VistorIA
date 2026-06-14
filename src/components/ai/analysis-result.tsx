import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from "lucide-react";
import { PhotoAnalysis } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Progress, scoreColor } from "@/components/ui/progress";
import { PHOTO_STATUS_TONE, SEVERITY_LABEL, SEVERITY_TONE } from "@/lib/report";
import { cn } from "@/lib/utils";

const STATUS_META = {
  APROVADA: {
    label: "APROVADA",
    icon: CheckCircle2,
    cls: "text-green-700 bg-green-50 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-900/50",
  },
  APROVADA_COM_ALERTA: {
    label: "APROVADA COM ALERTA",
    icon: AlertTriangle,
    cls: "text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50",
  },
  RECUSADA: {
    label: "RECUSADA",
    icon: XCircle,
    cls: "text-red-700 bg-red-50 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50",
  },
} as const;

const QUALITY_LABELS: Record<string, string> = {
  blur: "Nitidez",
  lighting: "Iluminação",
  distance: "Distância",
  framing: "Enquadramento",
};

const VALUE_LABELS: Record<string, string> = {
  BAIXA: "Boa",
  MEDIA: "Média",
  ALTA: "Ruim",
  RUIM: "Ruim",
  BOA: "Boa",
  MUITO_PERTO: "Muito perto",
  MUITO_LONGE: "Muito longe",
  ADEQUADA: "Adequada",
  CORTADA: "Cortada",
  PARCIAL: "Parcial",
  COMPLETA: "Completa",
};

export function AnalysisResult({ analysis }: { analysis: PhotoAnalysis }) {
  const meta = STATUS_META[analysis.photo_status];
  const Icon = meta.icon;

  return (
    <div className="space-y-4">
      {/* Status banner */}
      <div className={cn("flex items-start gap-3 rounded-lg border p-3", meta.cls)}>
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">{meta.label}</p>
          <p className="text-sm opacity-90">{analysis.summary}</p>
        </div>
      </div>

      {/* Quality score */}
      <div>
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="font-medium">Qualidade geral</span>
          <span className="font-semibold">{analysis.quality.overall_score ?? analysis.scores?.overall ?? 0}/100</span>
        </div>
        <Progress
          value={analysis.quality.overall_score ?? analysis.scores?.overall ?? 0}
          indicatorClassName={scoreColor(analysis.quality.overall_score ?? analysis.scores?.overall ?? 0)}
        />
      </div>

      {/* Quality grid */}
      <div className="grid grid-cols-2 gap-2 text-sm">
        {(["blur", "lighting", "distance", "framing"] as const).map((k) => (
          <div
            key={k}
            className="flex items-center justify-between rounded-md border border-border px-3 py-2"
          >
            <span className="text-muted-foreground">{QUALITY_LABELS[k]}</span>
            <span className="font-medium">
              {VALUE_LABELS[analysis.quality[k] as string] ??
                analysis.quality[k]}
            </span>
          </div>
        ))}
      </div>

      {/* Room / region match */}
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge tone={analysis.is_expected_room ? "success" : "danger"}>
          {analysis.is_expected_room
            ? "Cômodo confere"
            : "Cômodo não confere"}
        </Badge>
        <Badge tone={analysis.is_expected_region ? "success" : "danger"}>
          {analysis.is_expected_region
            ? "Região confere"
            : "Região não confere"}
        </Badge>
        <Badge
          tone={
            analysis.authenticity.risk === "BAIXO"
              ? "success"
              : analysis.authenticity.risk === "MEDIO"
                ? "warning"
                : "danger"
          }
        >
          <ShieldAlert className="h-3 w-3" /> Risco de veracidade:{" "}
          {analysis.authenticity.risk}
        </Badge>
      </div>

      {/* Detected issues */}
      {analysis.detected_issues.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">Defeitos detectados</p>
          {analysis.detected_issues.map((issue, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/30"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{issue.issue_type}</p>
                <div className="flex items-center gap-1.5">
                  <Badge tone={SEVERITY_TONE[issue.severity]}>
                    {SEVERITY_LABEL[issue.severity]}
                  </Badge>
                  <Badge tone="neutral">{issue.confidence}%</Badge>
                </div>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {issue.description}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Local: {issue.location_in_image} • {issue.evidence}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Retake guidance */}
      {analysis.needs_retake ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900/50 dark:bg-red-950/40">
          <p className="font-medium text-red-700 dark:text-red-400">
            Motivo da recusa: {analysis.retake_reason}
          </p>
          <p className="mt-1 text-red-700/90 dark:text-red-400/80">
            Como refazer: {analysis.retake_instruction}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export { PHOTO_STATUS_TONE };
