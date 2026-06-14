"use client";

import { Inspection, LegalRules, Organization, Property, User } from "@/types";
import { storePhotos } from "./photo-db";
import {
  ALL_CREDENTIALS,
  DEFAULT_LEGAL_RULES,
  DEMO_USER,
  SEED_INSPECTIONS,
  SEED_ORGANIZATIONS,
  SEED_PROPERTIES,
  SEED_USERS,
} from "./mock-data";

// ============================================================================
// localStorage-backed persistence layer
// ============================================================================

const KEYS = {
  auth: "vistoria.auth",
  properties: "vistoria.properties",
  inspections: "vistoria.inspections",
  legal: "vistoria.legalRules",
  organizations: "vistoria.organizations",
  users: "vistoria.users",
  credentials: "vistoria.credentials", // Record<userId, password> for dynamic users
  seeded: "vistoria.seeded.v4", // bumped — split Tomadas/Interruptores/Armários
} as const;

const isBrowser = () => typeof window !== "undefined";

function read<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("vistoria:update", { detail: { key } }));
}

// ----------------------------------------------------------------------------
// Seeding
// ----------------------------------------------------------------------------
export function ensureSeeded(): void {
  if (!isBrowser()) return;
  if (window.localStorage.getItem(KEYS.seeded)) return;
  window.localStorage.setItem(KEYS.properties, JSON.stringify(SEED_PROPERTIES));
  window.localStorage.setItem(KEYS.inspections, JSON.stringify(SEED_INSPECTIONS));
  window.localStorage.setItem(KEYS.legal, JSON.stringify(DEFAULT_LEGAL_RULES));
  window.localStorage.setItem(KEYS.organizations, JSON.stringify(SEED_ORGANIZATIONS));
  window.localStorage.setItem(KEYS.users, JSON.stringify(SEED_USERS));
  window.localStorage.setItem(KEYS.seeded, "true");
}

export function resetData(): void {
  if (!isBrowser()) return;
  [KEYS.properties, KEYS.inspections, KEYS.legal, KEYS.organizations, KEYS.users, KEYS.seeded].forEach((k) =>
    window.localStorage.removeItem(k)
  );
  ensureSeeded();
  window.dispatchEvent(new CustomEvent("vistoria:update", { detail: {} }));
}

// ----------------------------------------------------------------------------
// Auth
// ----------------------------------------------------------------------------
export function getAuth(): User | null {
  return read<User | null>(KEYS.auth, null);
}

export function login(user: User = DEMO_USER): User {
  write(KEYS.auth, user);
  return user;
}

export function loginWithCredentials(
  email: string,
  password: string
): User | null {
  // Check static demo credentials first
  const match = ALL_CREDENTIALS.find(
    (c) => c.email.toLowerCase() === email.toLowerCase() && c.password === password
  );
  if (match) {
    write(KEYS.auth, match.user);
    return match.user;
  }
  // Check dynamically invited users
  const users = getUsers();
  const dynUser = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (dynUser) {
    const creds = read<Record<string, string>>(KEYS.credentials, {});
    if (creds[dynUser.id] === password) {
      write(KEYS.auth, dynUser);
      return dynUser;
    }
  }
  return null;
}

export function inviteBroker(
  name: string,
  email: string,
  organizationId: string,
  orgName: string
): { user: User; password: string } | { error: string } {
  const existing = getUsers().find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
  if (existing) return { error: "Já existe um usuário com esse e-mail." };

  const { uid } = require("./utils") as { uid: (prefix: string) => string };
  const newUser: User = {
    id: uid("user"),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: "AGENCY_BROKER",
    organizationId,
    company: orgName,
    isPremium: true,
  };
  const password = "123456";

  // Save user
  const all = getUsers();
  all.push(newUser);
  write(KEYS.users, all);

  // Save credentials
  const creds = read<Record<string, string>>(KEYS.credentials, {});
  creds[newUser.id] = password;
  write(KEYS.credentials, creds);

  return { user: newUser, password };
}

export function updateAuthUser(patch: Partial<User>): User | null {
  const current = getAuth();
  if (!current) return null;
  const updated = { ...current, ...patch };
  write(KEYS.auth, updated);
  // also update in the users list
  const all = getUsers();
  const idx = all.findIndex((u) => u.id === current.id);
  if (idx >= 0) {
    all[idx] = updated;
    write(KEYS.users, all);
  }
  return updated;
}

export function logout(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEYS.auth);
  window.dispatchEvent(new CustomEvent("vistoria:update", { detail: {} }));
}

// ----------------------------------------------------------------------------
// Organizations
// ----------------------------------------------------------------------------
export function getOrganizations(): Organization[] {
  ensureSeeded();
  return read<Organization[]>(KEYS.organizations, []);
}

export function getOrganization(id: string): Organization | undefined {
  return getOrganizations().find((o) => o.id === id);
}

// ----------------------------------------------------------------------------
// Users (team management)
// ----------------------------------------------------------------------------
export function getUsers(): User[] {
  ensureSeeded();
  return read<User[]>(KEYS.users, []);
}

export function getUsersByOrganization(organizationId: string): User[] {
  return getUsers().filter((u) => u.organizationId === organizationId);
}

export function getBrokersByOrganization(organizationId: string): User[] {
  return getUsersByOrganization(organizationId).filter(
    (u) => u.role === "AGENCY_BROKER"
  );
}

// ----------------------------------------------------------------------------
// Properties
// ----------------------------------------------------------------------------
export function getProperties(): Property[] {
  ensureSeeded();
  return read<Property[]>(KEYS.properties, []);
}

export function getProperty(id: string): Property | undefined {
  return getProperties().find((p) => p.id === id);
}

export function getPropertiesForUser(user: User): Property[] {
  const all = getProperties().filter((p) => !p.archived);
  switch (user.role) {
    case "SOLO_BROKER":
    case "AGENCY_BROKER":
      return all.filter((p) => p.assignedBrokerId === user.id);
    case "AGENCY_ADMIN":
      return all.filter((p) => p.organizationId === user.organizationId);
    // legacy roles
    case "CORRETOR_INDEPENDENTE":
      return all.filter(
        (p) => p.assignedBrokerId === user.id || p.agentUserId === user.id
      );
    case "CORRETOR_IMOBILIARIA":
      return all.filter(
        (p) =>
          p.assignedBrokerId === user.id ||
          p.imobiliariaId === user.imobiliariaId
      );
    default:
      return all;
  }
}

export function getArchivedPropertiesForUser(user: User): Property[] {
  const all = getProperties().filter((p) => p.archived);
  switch (user.role) {
    case "SOLO_BROKER":
    case "AGENCY_BROKER":
      return all.filter((p) => p.assignedBrokerId === user.id);
    case "AGENCY_ADMIN":
      return all.filter((p) => p.organizationId === user.organizationId);
    default:
      return all;
  }
}

export function saveProperty(property: Property): void {
  const all = getProperties();
  const idx = all.findIndex((p) => p.id === property.id);
  if (idx >= 0) all[idx] = property;
  else all.unshift(property);
  write(KEYS.properties, all);
}

export function updateProperty(
  id: string,
  patch: Partial<Property>
): Property | undefined {
  const all = getProperties();
  const idx = all.findIndex((p) => p.id === id);
  if (idx < 0) return undefined;
  all[idx] = { ...all[idx], ...patch };
  write(KEYS.properties, all);
  return all[idx];
}

export function archiveProperty(id: string): Property | undefined {
  return updateProperty(id, {
    archived: true,
    archivedAt: new Date().toISOString(),
    archiveReason: "CONTRATO_ENCERRADO",
  });
}

export function deleteProperty(id: string): void {
  const all = getProperties().filter((p) => p.id !== id);
  write(KEYS.properties, all);
}

// ----------------------------------------------------------------------------
// Inspections
// ----------------------------------------------------------------------------
export function getInspections(): Inspection[] {
  ensureSeeded();
  return read<Inspection[]>(KEYS.inspections, []);
}

export function getInspection(id: string): Inspection | undefined {
  return getInspections().find((i) => i.id === id);
}

export function getInspectionsByProperty(propertyId: string): Inspection[] {
  return getInspections().filter((i) => i.propertyId === propertyId);
}

export function findInspection(
  propertyId: string,
  kind: "INICIAL" | "FINAL"
): Inspection | undefined {
  return getInspections().find(
    (i) => i.propertyId === propertyId && i.kind === kind
  );
}

export function saveInspection(inspection: Inspection): void {
  const all = getInspections();
  const idx = all.findIndex((i) => i.id === inspection.id);

  // Persist dataUrls to IndexedDB before stripping from localStorage.
  // IndexedDB supports hundreds of MB; localStorage caps at ~5 MB.
  if (isBrowser() && inspection.photos.some((p) => p.dataUrl)) {
    storePhotos(inspection.photos).catch(console.error);
  }

  // Strip raw base64 dataUrls before persisting — they blow the 5 MB localStorage quota.
  // All analysis metadata, issues, and status fields are preserved.
  const lean: Inspection = {
    ...inspection,
    photos: inspection.photos.map(({ dataUrl: _drop, ...rest }) => rest),
  };
  if (idx >= 0) all[idx] = lean;
  else all.unshift(lean);
  write(KEYS.inspections, all);
}

export function updateInspection(
  id: string,
  patch: Partial<Inspection>
): Inspection | undefined {
  const all = getInspections();
  const idx = all.findIndex((i) => i.id === id);
  if (idx < 0) return undefined;
  all[idx] = { ...all[idx], ...patch, updatedAt: new Date().toISOString() };
  write(KEYS.inspections, all);
  return all[idx];
}

// ----------------------------------------------------------------------------
// Premium
// ----------------------------------------------------------------------------
export function getIsPremium(): boolean {
  const user = getAuth();
  return user?.isPremium ?? false;
}

// ----------------------------------------------------------------------------
// Legal rules
// ----------------------------------------------------------------------------
export function getLegalRules(): LegalRules {
  ensureSeeded();
  return read<LegalRules>(KEYS.legal, DEFAULT_LEGAL_RULES);
}

export function saveLegalRules(text: string): LegalRules {
  const rules: LegalRules = { text, updatedAt: new Date().toISOString() };
  write(KEYS.legal, rules);
  return rules;
}
