// ============================================================================
// VistoriaAI — Domain Types
// ============================================================================

export type ID = string;

// ----------------------------------------------------------------------------
// Organization (multi-tenant)
// ----------------------------------------------------------------------------
export interface Organization {
  id: ID;
  name: string;
  type: "SOLO" | "AGENCY";
  plan: "FREE" | "PRO" | "PREMIUM";
  createdAt: string;
}

// ----------------------------------------------------------------------------
// User / Auth
// ----------------------------------------------------------------------------
export interface User {
  id: ID;
  name: string;
  email: string;
  role:
    | "SOLO_BROKER"
    | "AGENCY_ADMIN"
    | "AGENCY_BROKER"
    // legacy roles kept for compatibility
    | "CORRETOR"
    | "CORRETOR_INDEPENDENTE"
    | "CORRETOR_IMOBILIARIA"
    | "IMOBILIARIA"
    | "PROPRIETARIO";
  organizationId: string;
  avatarUrl?: string;
  phone?: string;
  isPremium?: boolean;
  // legacy fields
  company?: string;
  imobiliariaId?: string;
}

// ----------------------------------------------------------------------------
// Property
// ----------------------------------------------------------------------------
export type PropertyType =
  | "APARTAMENTO"
  | "CASA"
  | "STUDIO"
  | "KITNET"
  | "COMERCIAL"
  | "TERRENO";

export interface Property {
  id: ID;
  organizationId: string;
  assignedBrokerId: string;
  title: string;
  address: string;
  city: string;
  state: string;
  type: PropertyType;
  areaM2: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  description: string;
  owner: string; // ownerName
  ownerEmail?: string;
  agent: string;
  rooms: Room[];
  createdAt: string;
  initialStatus: InspectionStatus;
  finalStatus: InspectionStatus;
  // archiving
  archived?: boolean;
  archivedAt?: string;
  archiveReason?: "CONTRATO_ENCERRADO";
  // legacy fields
  agentUserId?: string;
  imobiliariaId?: string;
}

// ----------------------------------------------------------------------------
// Rooms & Regions (checklist)
// ----------------------------------------------------------------------------
// String-keyed room type — supports both legacy enum keys and new checklist names
export type RoomType = string;

export interface RoomRegion {
  id: ID;
  name: string; // ex: "Parede frontal"
  required: boolean;
  custom?: boolean; // added manually by the corretor
}

export interface Room {
  id: ID;
  type: RoomType;
  label: string; // ex: "Quarto 1"
  regions: RoomRegion[];
  videoRequested?: boolean; // premium: request video from tenant for this room
}

// ----------------------------------------------------------------------------
// Inspection
// ----------------------------------------------------------------------------
export type InspectionKind = "INICIAL" | "FINAL";

export type InspectionStatus =
  | "NAO_INICIADA"
  | "EM_ANDAMENTO"
  | "EM_REVISAO"
  | "APROVADA"
  | "CONTESTADA"
  | "PENDENTE";

export type RegionInspectionStatus =
  | "PENDENTE"
  | "APROVADA"
  | "APROVADA_COM_ALERTA"
  | "RECUSADA";

export type PhotoStatus = "APROVADA" | "APROVADA_COM_ALERTA" | "RECUSADA";

// Severity / confidence shared scales
export type Severity = "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";

export interface PhotoQuality {
  blur: "BAIXA" | "MEDIA" | "ALTA";
  lighting: "RUIM" | "MEDIA" | "BOA";
  distance: "MUITO_PERTO" | "MUITO_LONGE" | "ADEQUADA";
  framing: "CORTADA" | "PARCIAL" | "COMPLETA";
  overall_score?: number; // deprecated — use PhotoScores.quality
}

export interface PhotoScores {
  topic_match: number;       // 0-100: image matches the requested topic
  coverage: number;          // 0-100: how much of the region is covered
  quality: number;           // 0-100: sharpness + lighting + distance
  defect_visibility: number; // 0-100: how identifiable defects are
  omission_risk: number;     // 0-100: risk defects are hidden (higher = worse)
  overall: number;           // 0-100
}

export interface PhotoFitAnalysis {
  what_was_requested: string;
  what_image_shows: string;
  missing_elements: string[];
  why_it_passed_or_failed: string;
}

export interface PhotoAuthenticity {
  risk: "BAIXO" | "MEDIO" | "ALTO";
  reasons: string[];
}

export interface DetectedIssue {
  id: ID;
  issue_type: string; // ex: "mancha", "rachadura"
  description: string;
  severity: Severity;
  confidence: number; // 0-100
  location_in_image: string;
  evidence: string;
  // human review
  review?: ReviewComment;
  // comparison (final inspection only)
  comparison_status?: ComparisonStatus;
  responsibility?: Responsibility;
  responsibility_reason?: string;
  legal_basis?: string;
  // tenant contestation
  tenantContested?: boolean;
  tenantContestedNote?: string;
  // origin
  source: "IA" | "MANUAL";
  roomId?: ID;
  regionId?: ID;
}

// AI photo-analysis response (matches /api/analyze-photo)
export interface PhotoAnalysis {
  photo_status: PhotoStatus;
  // v2 fields (may be absent in legacy data)
  requested_region?: string;
  detected_region?: string;
  scores?: PhotoScores;
  fit_analysis?: PhotoFitAnalysis;
  user_friendly_message?: string;
  // core
  is_expected_room: boolean;
  is_expected_region: boolean;
  quality: PhotoQuality;
  authenticity: PhotoAuthenticity;
  detected_issues: (Omit<DetectedIssue, "id" | "source" | "review"> & {
    possible_responsibility_initial?: string;
  })[];
  needs_retake: boolean;
  retake_reason: string;
  retake_instruction: string;
  summary: string;
}

export interface InspectionPhoto {
  id: ID;
  roomId: ID;
  regionId: ID;
  fileName: string;
  dataUrl?: string;      // full-size base64 — stripped before localStorage persist
  thumbnailUrl?: string; // compressed JPEG ~30 KB — kept in localStorage for display
  status: RegionInspectionStatus;
  analysis?: PhotoAnalysis;
  capturedAt: string;
}

export type ReviewDecision =
  | "PENDENTE"
  | "APROVADO"
  | "CONTESTADO"
  | "OBSERVACAO"
  | "NOVA_FOTO_SOLICITADA";

export interface ReviewComment {
  decision: ReviewDecision;
  note?: string;
  reviewer: string;
  reviewedAt: string;
}

// ----------------------------------------------------------------------------
// Comparison (final vs initial)
// ----------------------------------------------------------------------------
export type ComparisonStatus =
  | "PRE_EXISTENTE"
  | "NOVO"
  | "AGRAVADO"
  | "RESOLVIDO"
  | "INDEFINIDO"
  | "ALTERACAO_ESTETICA";

export type Responsibility =
  | "INQUILINO"
  | "PROPRIETARIO"
  | "DESGASTE_NATURAL"
  | "INDEFINIDO";

export interface ComparisonResult {
  same_region_confidence: number;
  final_photo_quality: {
    is_acceptable: boolean;
    problems: string[];
  };
  comparison_summary: string;
  issues: {
    issue_type: string;
    comparison_status: ComparisonStatus;
    description: string;
    severity: Severity;
    visual_evidence: string;
    responsibility: Responsibility;
    responsibility_reason: string;
    legal_basis: string;
    confidence: number;
  }[];
  overall_confidence: number;
  can_skip_presential_visit: boolean;
  presential_visit_reason: string;
  recommended_actions: string[];
}

// ----------------------------------------------------------------------------
// Score
// ----------------------------------------------------------------------------
export interface CompletenessScore {
  total: number; // 0-100
  approvedRegionsPct: number;
  avgQuality: number;
  roomCoverage: number;
  lowOmissionRisk: number;
  classification: string;
  classificationLevel: "ALTA" | "ACEITAVEL" | "RESSALVAS" | "INSUFICIENTE";
}

// ----------------------------------------------------------------------------
// Inspection aggregate
// ----------------------------------------------------------------------------
export interface Inspection {
  id: ID;
  organizationId?: string;
  assignedBrokerId?: string;
  propertyId: ID;
  kind: InspectionKind;
  status: InspectionStatus;
  completenessScore?: number;
  confidenceScore?: number;
  referenceInspectionId?: ID; // initial inspection used as reference (final only)
  photos: InspectionPhoto[];
  issues: DetectedIssue[];
  comparisons?: Record<string, ComparisonResult>; // key: `${roomId}:${regionId}`
  videoAnalysis?: VideoAnalysis;
  // Room-level videos captured by tenant (premium)
  roomVideos?: Record<string, VideoAnalysis>; // key: roomId
  createdAt: string;
  updatedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  presentialVisitRecommended?: boolean;
  presentialVisitReason?: string;
  // Corretor-excluded region IDs (not required for this inspection)
  excludedRegions?: string[];
  // Tenant link flow
  tenantLinkSentAt?: string;
  tenantDeadline?: string; // ISO datetime — deadline for tenant to submit photos
  tenantSubmitted?: boolean;
  tenantSubmittedAt?: string;
  tenantNote?: string;
}

// ----------------------------------------------------------------------------
// Legal rules (settings)
// ----------------------------------------------------------------------------
export interface LegalRules {
  text: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------------
// Premium video analysis
// ----------------------------------------------------------------------------
export interface VideoAnalysis {
  fileName: string;
  coverageEstimate: number; // %
  detectedRegions: string[];
  missingRegions: string[];
  possibleIssues: string[];
  recommendation: string;
  frames: string[]; // mocked frame labels / data urls
  analyzedAt: string;
}
