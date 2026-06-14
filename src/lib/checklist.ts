import { Room, RoomRegion, RoomType } from "@/types";
import { uid } from "./utils";

// ----------------------------------------------------------------------------
// Standard checklist templates per room type
// ----------------------------------------------------------------------------
export const ROOM_REGION_TEMPLATES: Record<RoomType, string[]> = {
  SALA: [
    "Parede frontal",
    "Parede esquerda",
    "Parede direita",
    "Parede do fundo",
    "Piso",
    "Teto",
    "Janela",
    "Tomadas",
    "Porta",
  ],
  QUARTO: [
    "Parede frontal",
    "Parede esquerda",
    "Parede direita",
    "Parede do fundo",
    "Piso",
    "Teto",
    "Janela",
    "Tomadas",
    "Porta",
    "Armário",
  ],
  COZINHA: [
    "Pia",
    "Bancada",
    "Armários",
    "Parede hidráulica",
    "Piso",
    "Teto",
    "Tomadas",
    "Torneira",
    "Ralo",
  ],
  BANHEIRO: [
    "Box",
    "Vaso sanitário",
    "Pia",
    "Espelho",
    "Rejunte",
    "Piso",
    "Teto",
    "Ralo",
    "Torneiras",
    "Ventilação",
  ],
  AREA_DE_SERVICO: [
    "Tanque",
    "Registros",
    "Piso",
    "Teto",
    "Parede hidráulica",
    "Tomadas",
    "Ventilação",
  ],
  VARANDA: [
    "Piso",
    "Guarda-corpo",
    "Parede",
    "Teto",
    "Ralo",
    "Porta de acesso",
  ],
};

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  SALA: "Sala",
  QUARTO: "Quarto",
  COZINHA: "Cozinha",
  BANHEIRO: "Banheiro",
  AREA_DE_SERVICO: "Área de Serviço",
  VARANDA: "Varanda",
};

export function buildRegions(type: RoomType): RoomRegion[] {
  return ROOM_REGION_TEMPLATES[type].map((name) => ({
    id: uid("region"),
    name,
    required: true,
  }));
}

export function buildRoom(type: RoomType, label?: string): Room {
  return {
    id: uid("room"),
    type,
    label: label ?? ROOM_TYPE_LABELS[type],
    regions: buildRegions(type),
  };
}

/**
 * Generates a default standard checklist for a property based on its size.
 * Used by the "Gerar checklist padrão" button.
 */
export function generateStandardChecklist(opts: {
  bedrooms: number;
  bathrooms: number;
  type: string;
}): Room[] {
  const rooms: Room[] = [];

  rooms.push(buildRoom("SALA"));

  const bedrooms = Math.max(1, opts.bedrooms || 1);
  for (let i = 0; i < bedrooms; i++) {
    rooms.push(buildRoom("QUARTO", `Quarto ${i + 1}`));
  }

  rooms.push(buildRoom("COZINHA"));

  const bathrooms = Math.max(1, opts.bathrooms || 1);
  for (let i = 0; i < bathrooms; i++) {
    rooms.push(
      buildRoom("BANHEIRO", bathrooms > 1 ? `Banheiro ${i + 1}` : "Banheiro")
    );
  }

  rooms.push(buildRoom("AREA_DE_SERVICO"));

  // Apartments & studios commonly have a varanda
  if (opts.type === "APARTAMENTO" || opts.type === "STUDIO") {
    rooms.push(buildRoom("VARANDA"));
  }

  return rooms;
}

export const ALL_ROOM_TYPES: RoomType[] = [
  "SALA",
  "QUARTO",
  "COZINHA",
  "BANHEIRO",
  "AREA_DE_SERVICO",
  "VARANDA",
];

/** Total number of required regions across all rooms. */
export function countRegions(rooms: Room[]): number {
  return rooms.reduce((acc, r) => acc + r.regions.length, 0);
}
