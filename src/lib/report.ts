import {
  ComparisonStatus,
  DetectedIssue,
  Inspection,
  InspectionStatus,
  PhotoStatus,
  RegionInspectionStatus,
  Responsibility,
  ReviewDecision,
  Severity,
} from "@/types";

// ============================================================================
// Display labels & badge variants (shared by reports, lists and badges)
// ============================================================================

export type BadgeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "purple";

export const INSPECTION_STATUS_LABEL: Record<InspectionStatus, string> = {
  NAO_INICIADA: "Não iniciada",
  EM_ANDAMENTO: "Em andamento",
  EM_REVISAO: "Em revisão",
  APROVADA: "Aprovada",
  CONTESTADA: "Contestada",
  PENDENTE: "Pendente",
};

export const INSPECTION_STATUS_TONE: Record<InspectionStatus, BadgeTone> = {
  NAO_INICIADA: "neutral",
  EM_ANDAMENTO: "info",
  EM_REVISAO: "warning",
  APROVADA: "success",
  CONTESTADA: "danger",
  PENDENTE: "warning",
};

export const REGION_STATUS_LABEL: Record<RegionInspectionStatus, string> = {
  PENDENTE: "Pendente",
  APROVADA: "Aprovada",
  APROVADA_COM_ALERTA: "Aprovada com alerta",
  RECUSADA: "Recusada",
};

export const REGION_STATUS_TONE: Record<RegionInspectionStatus, BadgeTone> = {
  PENDENTE: "neutral",
  APROVADA: "success",
  APROVADA_COM_ALERTA: "warning",
  RECUSADA: "danger",
};

export const PHOTO_STATUS_TONE: Record<PhotoStatus, BadgeTone> = {
  APROVADA: "success",
  APROVADA_COM_ALERTA: "warning",
  RECUSADA: "danger",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
  CRITICA: "Crítica",
};

export const SEVERITY_TONE: Record<Severity, BadgeTone> = {
  BAIXA: "neutral",
  MEDIA: "info",
  ALTA: "warning",
  CRITICA: "danger",
};

export const COMPARISON_LABEL: Record<ComparisonStatus, string> = {
  PRE_EXISTENTE: "Pré-existente",
  NOVO: "Novo",
  AGRAVADO: "Agravado",
  RESOLVIDO: "Resolvido",
  INDEFINIDO: "Indefinido",
  ALTERACAO_ESTETICA: "Alteração estética",
};

export const COMPARISON_TONE: Record<ComparisonStatus, BadgeTone> = {
  PRE_EXISTENTE: "info",
  NOVO: "danger",
  AGRAVADO: "warning",
  RESOLVIDO: "success",
  INDEFINIDO: "neutral",
  ALTERACAO_ESTETICA: "neutral",
};

export const RESPONSIBILITY_LABEL: Record<Responsibility, string> = {
  INQUILINO: "Inquilino",
  PROPRIETARIO: "Proprietário",
  DESGASTE_NATURAL: "Desgaste natural",
  INDEFINIDO: "Indefinido",
};

export const RESPONSIBILITY_TONE: Record<Responsibility, BadgeTone> = {
  INQUILINO: "danger",
  PROPRIETARIO: "info",
  DESGASTE_NATURAL: "neutral",
  INDEFINIDO: "warning",
};

export const REVIEW_DECISION_LABEL: Record<ReviewDecision, string> = {
  PENDENTE: "Aguardando revisão",
  APROVADO: "Defeito aprovado",
  CONTESTADO: "Contestado",
  OBSERVACAO: "Com observação",
  NOVA_FOTO_SOLICITADA: "Nova foto solicitada",
};

export const REVIEW_DECISION_TONE: Record<ReviewDecision, BadgeTone> = {
  PENDENTE: "neutral",
  APROVADO: "success",
  CONTESTADO: "danger",
  OBSERVACAO: "info",
  NOVA_FOTO_SOLICITADA: "warning",
};

// ----------------------------------------------------------------------------
// Aggregations used by reports
// ----------------------------------------------------------------------------
export function collectIssues(inspection: Inspection): DetectedIssue[] {
  return inspection.issues ?? [];
}

export function rejectedPhotos(inspection: Inspection) {
  return inspection.photos.filter((p) => p.status === "RECUSADA");
}

export function issuesByComparison(
  issues: DetectedIssue[],
  status: ComparisonStatus
): DetectedIssue[] {
  return issues.filter((i) => i.comparison_status === status);
}

export function pendingReviews(issues: DetectedIssue[]): DetectedIssue[] {
  return issues.filter(
    (i) => !i.review || i.review.decision === "PENDENTE"
  );
}

export function hasContestation(issues: DetectedIssue[]): boolean {
  return issues.some((i) => i.review?.decision === "CONTESTADO");
}
