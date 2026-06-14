"use client";

import { Inspection, InspectionKind, Property } from "@/types";
import { uid } from "./utils";
import {
  findInspection,
  getInspectionsByProperty,
  saveInspection,
  updateProperty,
} from "./storage";

/**
 * Returns the existing inspection of the given kind for a property, or creates
 * a new one. Final inspections automatically reference the approved initial
 * inspection (if any) for side-by-side comparison.
 */
export function startInspection(
  property: Property,
  kind: InspectionKind
): Inspection {
  const existing = findInspection(property.id, kind);
  if (existing) return existing;

  let referenceInspectionId: string | undefined;
  if (kind === "FINAL") {
    const initial = findInspection(property.id, "INICIAL");
    referenceInspectionId = initial?.id;
  }

  const now = new Date().toISOString();
  const inspection: Inspection = {
    id: uid(`insp_${kind.toLowerCase()}`),
    organizationId: property.organizationId,
    assignedBrokerId: property.assignedBrokerId,
    propertyId: property.id,
    kind,
    status: "EM_ANDAMENTO",
    referenceInspectionId,
    photos: [],
    issues: [],
    comparisons: {},
    createdAt: now,
    updatedAt: now,
  };
  saveInspection(inspection);

  // reflect on property snapshot
  updateProperty(property.id, {
    [kind === "INICIAL" ? "initialStatus" : "finalStatus"]: "EM_ANDAMENTO",
  });

  return inspection;
}

export function getReferenceInspection(
  inspection: Inspection
): Inspection | undefined {
  if (!inspection.referenceInspectionId) {
    // fall back to any initial inspection of the property
    const all = getInspectionsByProperty(inspection.propertyId);
    return all.find((i) => i.kind === "INICIAL");
  }
  const all = getInspectionsByProperty(inspection.propertyId);
  return all.find((i) => i.id === inspection.referenceInspectionId);
}
