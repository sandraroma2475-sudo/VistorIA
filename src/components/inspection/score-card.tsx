import { Gauge } from "lucide-react";
import { CompletenessScore } from "@/types";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress, scoreColor } from "@/components/ui/progress";
import { BadgeTone } from "@/lib/report";

const LEVEL_TONE: Record<CompletenessScore["classificationLevel"], BadgeTone> = {
  ALTA: "success",
  ACEITAVEL: "info",
  RESSALVAS: "warning",
  INSUFICIENTE: "danger",
};

export function ScoreCard({ score }: { score: CompletenessScore }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-primary" />
          <h3 className="font-semibold">Score de completude</h3>
        </div>
        <Badge tone={LEVEL_TONE[score.classificationLevel]}>
          {score.classification}
        </Badge>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <span className="text-4xl font-bold leading-none">{score.total}</span>
        <span className="mb-1 text-sm text-muted-foreground">/ 100</span>
      </div>
      <Progress
        className="mt-2"
        value={score.total}
        indicatorClassName={scoreColor(score.total)}
      />

      <dl className="mt-4 space-y-2 text-sm">
        <Line label="Regiões aprovadas (50%)" value={score.approvedRegionsPct} />
        <Line label="Qualidade média (20%)" value={score.avgQuality} />
        <Line label="Cobertura de cômodos (20%)" value={score.roomCoverage} />
        <Line label="Baixo risco de omissão (10%)" value={score.lowOmissionRisk} />
      </dl>
    </Card>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex w-32 items-center gap-2">
        <Progress
          value={value}
          indicatorClassName={scoreColor(value)}
          className="h-1.5"
        />
        <span className="w-9 text-right font-medium">{value}%</span>
      </dd>
    </div>
  );
}
