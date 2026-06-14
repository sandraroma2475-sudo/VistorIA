import { Inspection, LegalRules, Organization, Property, User } from "@/types";
import { buildRoomsFromNames } from "./room-checklist";

// ============================================================================
// Organizations
// ============================================================================

export const ORG_SOLO: Organization = {
  id: "org_solo",
  name: "João Corretor Autônomo",
  type: "SOLO",
  plan: "PRO",
  createdAt: "2026-01-01T00:00:00.000Z",
};

export const ORG_ALFA: Organization = {
  id: "org_alfa",
  name: "Imobiliária Alfa",
  type: "AGENCY",
  plan: "PREMIUM",
  createdAt: "2025-06-01T00:00:00.000Z",
};

export const SEED_ORGANIZATIONS: Organization[] = [ORG_SOLO, ORG_ALFA];

// ============================================================================
// Users (all demo passwords = 123456)
// ============================================================================

export const USER_SOLO: User = {
  id: "user_solo",
  name: "João Corretor",
  email: "solo@vistoriaai.com",
  role: "SOLO_BROKER",
  organizationId: "org_solo",
  isPremium: true,
};

export const USER_ALFA_ADMIN: User = {
  id: "user_alfa_admin",
  name: "Carlos Administrador",
  email: "admin@imobiliariaalfa.com",
  role: "AGENCY_ADMIN",
  organizationId: "org_alfa",
  company: "Imobiliária Alfa",
  isPremium: true,
};

export const USER_ALFA_BROKER: User = {
  id: "user_alfa_broker",
  name: "Maria Santos",
  email: "corretor@imobiliariaalfa.com",
  role: "AGENCY_BROKER",
  organizationId: "org_alfa",
  company: "Imobiliária Alfa",
  isPremium: true,
};

// Mock brokers (appear in team management but not login-able)
export const USER_ALFA_BROKER2: User = {
  id: "user_alfa_broker2",
  name: "Pedro Lima",
  email: "pedro@imobiliariaalfa.com",
  role: "AGENCY_BROKER",
  organizationId: "org_alfa",
  company: "Imobiliária Alfa",
  isPremium: true,
};

export const USER_ALFA_BROKER3: User = {
  id: "user_alfa_broker3",
  name: "Ana Costa",
  email: "ana@imobiliariaalfa.com",
  role: "AGENCY_BROKER",
  organizationId: "org_alfa",
  company: "Imobiliária Alfa",
  isPremium: true,
};

// All users stored in localStorage for team lookups
export const SEED_USERS: User[] = [
  USER_SOLO,
  USER_ALFA_ADMIN,
  USER_ALFA_BROKER,
  USER_ALFA_BROKER2,
  USER_ALFA_BROKER3,
];

// Login credentials
export const ALL_CREDENTIALS: { email: string; password: string; user: User }[] = [
  { email: "solo@vistoriaai.com", password: "123456", user: USER_SOLO },
  { email: "admin@imobiliariaalfa.com", password: "123456", user: USER_ALFA_ADMIN },
  { email: "corretor@imobiliariaalfa.com", password: "123456", user: USER_ALFA_BROKER },
];

// Legacy exports kept for backward compatibility
export const DEMO_USER = USER_SOLO;
export const DEMO_CREDENTIALS = { email: "solo@vistoriaai.com", password: "123456" };
export const DEMO_IMOB_CORRETOR = USER_ALFA_BROKER;
export const DEMO_IMOB_CREDENTIALS = { email: "corretor@imobiliariaalfa.com", password: "123456" };

// ============================================================================
// Mock productivity data (historical, beyond current seed inspections)
// ============================================================================
export const MOCK_PRODUCTIVITY: Record<
  string,
  { properties: number; inspections: number; approved: number; contested: number }
> = {
  user_alfa_broker: { properties: 8, inspections: 15, approved: 12, contested: 2 },
  user_alfa_broker2: { properties: 6, inspections: 10, approved: 9, contested: 0 },
  user_alfa_broker3: { properties: 5, inspections: 7, approved: 6, contested: 1 },
};

// ============================================================================
// Default legal rules
// ============================================================================
export const DEFAULT_LEGAL_RULES: LegalRules = {
  text: "Defeitos causados por mau uso, impactos, furos excessivos, quebras de vidro, danos em portas, armários e tomadas tendem a ser responsabilidade do inquilino. Problemas estruturais, infiltrações antigas, vícios ocultos, falhas elétricas ou hidráulicas pré-existentes tendem a ser responsabilidade do proprietário. Desgastes compatíveis com uso normal e passagem do tempo devem ser tratados como desgaste natural.",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

// ============================================================================
// Seed properties
// ============================================================================
function prop(
  id: string,
  orgId: string,
  brokerId: string,
  data: Omit<Property, "id" | "organizationId" | "assignedBrokerId" | "rooms" | "createdAt">,
  roomNames: string[]
): Property {
  return {
    ...data,
    id,
    organizationId: orgId,
    assignedBrokerId: brokerId,
    agentUserId: brokerId,
    rooms: buildRoomsFromNames(roomNames),
    createdAt: "2026-01-15T10:00:00.000Z",
  };
}

// --- SOLO broker properties ---
export const SEED_PROPERTIES_SOLO: Property[] = [
  prop("prop_solo_1", "org_solo", "user_solo", {
    title: "Apartamento Vila Mariana",
    address: "Rua Sena Madureira, 320 — Apto 72",
    city: "São Paulo", state: "SP",
    type: "APARTAMENTO", areaM2: 68, bedrooms: 2, bathrooms: 1, parkingSpots: 1,
    description: "Apartamento de 2 dormitórios, próximo ao metrô, com varanda e área de serviço.",
    owner: "Maria Oliveira", ownerEmail: "maria@email.com",
    agent: "João Corretor",
    initialStatus: "APROVADA", finalStatus: "EM_REVISAO",
  }, ["Sala de estar", "Cozinha", "Quarto", "Quarto", "Banheiro social", "Área de serviço", "Varanda"]),

  prop("prop_solo_2", "org_solo", "user_solo", {
    title: "Casa Butantã",
    address: "Av. Vital Brasil, 1500",
    city: "São Paulo", state: "SP",
    type: "CASA", areaM2: 140, bedrooms: 3, bathrooms: 2, parkingSpots: 2,
    description: "Casa térrea com quintal, 3 quartos sendo 1 suíte, garagem para 2 carros.",
    owner: "Carlos Mendes",
    agent: "João Corretor",
    initialStatus: "EM_REVISAO", finalStatus: "NAO_INICIADA",
  }, ["Sala de estar", "Cozinha", "Suíte", "Quarto", "Quarto", "Banheiro suíte", "Banheiro social", "Área de serviço", "Garagem", "Quintal"]),

  prop("prop_solo_3", "org_solo", "user_solo", {
    title: "Studio Pinheiros",
    address: "Rua dos Pinheiros, 890 — Studio 14",
    city: "São Paulo", state: "SP",
    type: "STUDIO", areaM2: 32, bedrooms: 1, bathrooms: 1, parkingSpots: 0,
    description: "Studio compacto e moderno, ideal para solteiros, mobiliado.",
    owner: "Ana Souza", ownerEmail: "ana.souza@email.com",
    agent: "João Corretor",
    initialStatus: "APROVADA", finalStatus: "CONTESTADA",
  }, ["Sala de estar", "Cozinha americana", "Banheiro social"]),
];

// --- Imobiliária Alfa properties ---
export const SEED_PROPERTIES_ALFA: Property[] = [
  prop("prop_alfa_1", "org_alfa", "user_alfa_broker", {
    title: "Cobertura Jardins",
    address: "Rua Oscar Freire, 2100 — Cobertura",
    city: "São Paulo", state: "SP",
    type: "APARTAMENTO", areaM2: 220, bedrooms: 3, bathrooms: 3, parkingSpots: 2,
    description: "Cobertura com terraço, piscina privativa e área gourmet.",
    owner: "Grupo Invest Ltda",
    agent: "Maria Santos — Imobiliária Alfa",
    initialStatus: "EM_REVISAO", finalStatus: "NAO_INICIADA",
  }, ["Hall de entrada", "Sala de estar", "Sala de jantar", "Cozinha americana", "Suíte", "Suíte", "Quarto", "Banheiro suíte", "Banheiro suíte", "Banheiro social", "Área de serviço", "Varanda", "Terraço"]),

  prop("prop_alfa_2", "org_alfa", "user_alfa_broker", {
    title: "Apartamento Moema",
    address: "Alameda dos Arapanés, 850 — Apto 121",
    city: "São Paulo", state: "SP",
    type: "APARTAMENTO", areaM2: 120, bedrooms: 3, bathrooms: 3, parkingSpots: 2,
    description: "Apartamento de 3 dormitórios (2 suítes), varanda gourmet.",
    owner: "Fernanda Costa",
    agent: "Maria Santos — Imobiliária Alfa",
    initialStatus: "APROVADA", finalStatus: "CONTESTADA",
  }, ["Hall de entrada", "Sala integrada", "Cozinha", "Lavabo", "Suíte", "Suíte", "Quarto", "Banheiro suíte", "Banheiro suíte", "Banheiro social", "Área de serviço", "Varanda"]),

  prop("prop_alfa_3", "org_alfa", "user_alfa_broker2", {
    title: "Casa Alphaville",
    address: "Av. Alphaville, 350 — Condomínio Verde",
    city: "Barueri", state: "SP",
    type: "CASA", areaM2: 380, bedrooms: 4, bathrooms: 4, parkingSpots: 4,
    description: "Casa com 4 suítes, quintal, edícula e área gourmet.",
    owner: "Roberto Almeida",
    agent: "Pedro Lima — Imobiliária Alfa",
    initialStatus: "APROVADA", finalStatus: "PENDENTE",
  }, ["Hall de entrada", "Sala de estar", "Sala de jantar", "Cozinha social", "Suíte", "Suíte", "Suíte", "Suíte", "Banheiro suíte", "Banheiro suíte", "Banheiro suíte", "Banheiro suíte", "Área de serviço", "Garagem", "Quintal", "Área gourmet"]),

  prop("prop_alfa_4", "org_alfa", "user_alfa_broker2", {
    title: "Flat Itaim Bibi",
    address: "Rua Joaquim Floriano, 466 — Apto 304",
    city: "São Paulo", state: "SP",
    type: "STUDIO", areaM2: 45, bedrooms: 1, bathrooms: 1, parkingSpots: 1,
    description: "Flat corporativo totalmente mobiliado com serviços de hotel.",
    owner: "Holding RJ",
    agent: "Pedro Lima — Imobiliária Alfa",
    initialStatus: "EM_ANDAMENTO", finalStatus: "NAO_INICIADA",
  }, ["Sala de estar", "Cozinha americana", "Quarto", "Banheiro social"]),

  prop("prop_alfa_5", "org_alfa", "user_alfa_broker3", {
    title: "Loft Vila Madalena",
    address: "Rua Harmonia, 210",
    city: "São Paulo", state: "SP",
    type: "APARTAMENTO", areaM2: 85, bedrooms: 1, bathrooms: 1, parkingSpots: 1,
    description: "Loft industrial com pé direito alto, mezanino e varanda.",
    owner: "Startup Hub Ltda",
    agent: "Ana Costa — Imobiliária Alfa",
    initialStatus: "APROVADA", finalStatus: "NAO_INICIADA",
  }, ["Sala integrada", "Cozinha americana", "Banheiro social", "Varanda"]),

  prop("prop_alfa_6", "org_alfa", "user_alfa_broker3", {
    title: "Sobrado Perdizes",
    address: "Rua Cayowaá, 880",
    city: "São Paulo", state: "SP",
    type: "CASA", areaM2: 160, bedrooms: 3, bathrooms: 2, parkingSpots: 1,
    description: "Sobrado reformado com acabamento moderno e quintal.",
    owner: "Paulo Ramos",
    agent: "Ana Costa — Imobiliária Alfa",
    initialStatus: "NAO_INICIADA", finalStatus: "NAO_INICIADA",
  }, ["Sala de estar", "Sala de jantar", "Cozinha", "Quarto", "Quarto", "Quarto", "Banheiro social", "Banheiro social", "Área de serviço", "Quintal", "Garagem"]),
];

export const SEED_PROPERTIES: Property[] = [
  ...SEED_PROPERTIES_SOLO,
  ...SEED_PROPERTIES_ALFA,
];

// ============================================================================
// Seed inspections
// ============================================================================
function insp(
  id: string,
  propertyId: string,
  orgId: string,
  brokerId: string,
  kind: "INICIAL" | "FINAL",
  status: import("@/types").InspectionStatus,
  extra: Partial<Inspection> = {}
): Inspection {
  return {
    id,
    organizationId: orgId,
    assignedBrokerId: brokerId,
    propertyId,
    kind,
    status,
    photos: [],
    issues: [],
    createdAt: "2026-02-01T09:00:00.000Z",
    updatedAt: "2026-02-01T11:30:00.000Z",
    ...extra,
  };
}

export const SEED_INSPECTIONS: Inspection[] = [
  // SOLO properties
  insp("insp_solo_1_inicial", "prop_solo_1", "org_solo", "user_solo", "INICIAL", "APROVADA", {
    approvedBy: "João Corretor", approvedAt: "2026-02-01T11:30:00.000Z",
    completenessScore: 88, confidenceScore: 91,
  }),
  insp("insp_solo_1_final", "prop_solo_1", "org_solo", "user_solo", "FINAL", "EM_REVISAO", {
    referenceInspectionId: "insp_solo_1_inicial",
    completenessScore: 82, confidenceScore: 87,
  }),
  insp("insp_solo_2_inicial", "prop_solo_2", "org_solo", "user_solo", "INICIAL", "EM_REVISAO", {
    completenessScore: 74, confidenceScore: 79,
  }),
  insp("insp_solo_3_inicial", "prop_solo_3", "org_solo", "user_solo", "INICIAL", "APROVADA", {
    approvedBy: "João Corretor", approvedAt: "2026-01-05T12:00:00.000Z",
    completenessScore: 95, confidenceScore: 93,
  }),
  insp("insp_solo_3_final", "prop_solo_3", "org_solo", "user_solo", "FINAL", "CONTESTADA", {
    referenceInspectionId: "insp_solo_3_inicial",
    completenessScore: 80, confidenceScore: 72,
  }),

  // ALFA — broker (Maria Santos)
  insp("insp_alfa_1_inicial", "prop_alfa_1", "org_alfa", "user_alfa_broker", "INICIAL", "EM_REVISAO", {
    completenessScore: 76, confidenceScore: 82,
  }),
  insp("insp_alfa_2_inicial", "prop_alfa_2", "org_alfa", "user_alfa_broker", "INICIAL", "APROVADA", {
    approvedBy: "Carlos Administrador", approvedAt: "2026-03-10T14:00:00.000Z",
    completenessScore: 91, confidenceScore: 94,
  }),
  insp("insp_alfa_2_final", "prop_alfa_2", "org_alfa", "user_alfa_broker", "FINAL", "CONTESTADA", {
    referenceInspectionId: "insp_alfa_2_inicial",
    completenessScore: 78, confidenceScore: 68,
  }),

  // ALFA — broker2 (Pedro Lima)
  insp("insp_alfa_3_inicial", "prop_alfa_3", "org_alfa", "user_alfa_broker2", "INICIAL", "APROVADA", {
    approvedBy: "Carlos Administrador", approvedAt: "2026-03-01T14:00:00.000Z",
    completenessScore: 93, confidenceScore: 95,
  }),
  insp("insp_alfa_3_final", "prop_alfa_3", "org_alfa", "user_alfa_broker2", "FINAL", "PENDENTE", {
    referenceInspectionId: "insp_alfa_3_inicial",
    completenessScore: 85, confidenceScore: 88,
  }),
  insp("insp_alfa_4_inicial", "prop_alfa_4", "org_alfa", "user_alfa_broker2", "INICIAL", "EM_ANDAMENTO"),

  // ALFA — broker3 (Ana Costa)
  insp("insp_alfa_5_inicial", "prop_alfa_5", "org_alfa", "user_alfa_broker3", "INICIAL", "APROVADA", {
    approvedBy: "Carlos Administrador", approvedAt: "2026-04-01T12:00:00.000Z",
    completenessScore: 90, confidenceScore: 92,
  }),
];

export const COMMERCIAL_PHRASES = [
  "A vistoria só avança quando a imagem é confiável.",
  "A IA valida o processo, não apenas o defeito.",
  "Reduza conflitos entre inquilino, proprietário e imobiliária.",
  "Compare entrada e saída com evidências auditáveis.",
];
