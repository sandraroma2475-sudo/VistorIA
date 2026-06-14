import { CompletenessScore, Inspection, Property } from "@/types";
import { countRegions } from "./checklist";

// ============================================================================
// Completeness score
// ----------------------------------------------------------------------------
// 50% required regions photographed AND approved
// 20% average image quality
// 20% room coverage (rooms with at least one approved photo)
// 10% low omission risk (low authenticity risk)
// ============================================================================

export function classify(total: number): CompletenessScore["classification"] {
  if (total >= 90) return "Vistoria altamente confiável";
  if (total >= 75) return "Vistoria aceitável";
  if (total >= 60) return "Vistoria com ressalvas";
  return "Vistoria insuficiente";
}

export function classificationLevel(
  total: number
): CompletenessScore["classificationLevel"] {
  if (total >= 90) return "ALTA";
  if (total >= 75) return "ACEITAVEL";
  if (total >= 60) return "RESSALVAS";
  return "INSUFICIENTE";
}

export function computeScore(
  inspection: Inspection,
  property: Property
): CompletenessScore {
  const excluded = new Set(inspection.excludedRegions ?? []);
  // Excluded regions don't count toward the required total
  const totalRegions =
    Math.max(
      1,
      property.rooms.reduce(
        (a, r) =>
          a + r.regions.filter((reg) => !excluded.has(reg.id)).length,
        0
      )
    );
  const photos = inspection.photos.filter(
    (p) => !excluded.has(p.regionId)
  );

  // 1) approved required regions (50)
  const approvedRegions = photos.filter(
    (p) => p.status === "APROVADA" || p.status === "APROVADA_COM_ALERTA"
  ).length;
  const approvedRegionsPct = Math.min(1, approvedRegions / totalRegions);

  // 2) average quality (20) — prefer scores.quality (v2), fall back to scores.overall, then deprecated overall_score
  const qualityScores = photos
    .map((p) => p.analysis?.scores?.quality ?? p.analysis?.scores?.overall ?? p.analysis?.quality.overall_score)
    .filter((n): n is number => typeof n === "number");
  const avgQuality =
    qualityScores.length > 0
      ? qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length / 100
      : 0;

  // 3) room coverage (20)
  const roomsWithApproved = new Set(
    photos
      .filter((p) => p.status !== "RECUSADA")
      .map((p) => p.roomId)
  ).size;
  const roomCoverage =
    property.rooms.length > 0
      ? Math.min(1, roomsWithApproved / property.rooms.length)
      : 0;

  // 4) low omission risk (10)
  const riskScores = photos
    .map((p) => p.analysis?.authenticity.risk)
    .filter(Boolean) as string[];
  const lowRiskCount = riskScores.filter((r) => r === "BAIXO").length;
  const lowOmissionRisk =
    riskScores.length > 0 ? lowRiskCount / riskScores.length : 0;

  const total = Math.round(
    approvedRegionsPct * 50 +
      avgQuality * 20 +
      roomCoverage * 20 +
      lowOmissionRisk * 10
  );

  return {
    total,
    approvedRegionsPct: Math.round(approvedRegionsPct * 100),
    avgQuality: Math.round(avgQuality * 100),
    roomCoverage: Math.round(roomCoverage * 100),
    lowOmissionRisk: Math.round(lowOmissionRisk * 100),
    classification: classify(total),
    classificationLevel: classificationLevel(total),
  };
}

// ----------------------------------------------------------------------------
// Presential visit recommendation
// ----------------------------------------------------------------------------
export interface PresentialVisitDecision {
  recommended: boolean;
  reasons: string[];
  label: "Visita presencial recomendada" | "Visita presencial não recomendada";
}

export function decidePresentialVisit(params: {
  completeness: number; // 0-100
  overallConfidence: number; // 0-100
  sameRegionMismatch: boolean;
  criticalLowConfidence: boolean;
  hasContestation: boolean;
  omissionSuspicion: boolean;
  manyUndefined: boolean;
}): PresentialVisitDecision {
  const reasons: string[] = [];

  if (params.completeness < 75)
    reasons.push("Score de completude abaixo de 75.");
  if (params.overallConfidence < 80)
    reasons.push("Confiança geral abaixo de 80.");
  if (params.sameRegionMismatch)
    reasons.push("Foto final não corresponde à inicial em alguma região.");
  if (params.criticalLowConfidence)
    reasons.push("Defeito crítico com baixa confiança da IA.");
  if (params.hasContestation)
    reasons.push("Houve contestação de defeito por uma das partes.");
  if (params.omissionSuspicion)
    reasons.push("Há suspeita de omissão de regiões.");
  if (params.manyUndefined)
    reasons.push("Muitos itens ficaram com status indefinido.");

  const recommended = reasons.length > 0;
  return {
    recommended,
    reasons: recommended
      ? reasons
      : [
          "Alta confiança nas evidências e na comparação. Documentação suficiente para decisão remota.",
        ],
    label: recommended
      ? "Visita presencial recomendada"
      : "Visita presencial não recomendada",
  };
}
