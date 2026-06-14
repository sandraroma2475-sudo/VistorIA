"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  ClipboardCheck,
  Scale,
  LogOut,
  PlusCircle,
  Menu,
  Users,
  CreditCard,
  ChevronRight,
  Phone,
  Mail,
  Lock,
  X,
  Check,
  UserCircle,
  Archive,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { getAuth, logout, updateAuthUser, getOrganization } from "@/lib/storage";
import { useMounted } from "@/lib/hooks";
import { getPlanName, getPlanPrice } from "@/lib/plans";
import { User } from "@/types";

type NavItem = { href: string; label: string; icon: React.ElementType };

function getNav(user: User): NavItem[] {
  switch (user.role) {
    case "SOLO_BROKER":
    case "CORRETOR_INDEPENDENTE":
      return [
        { href: "/dashboard", label: "Meu Painel", icon: LayoutDashboard },
        { href: "/properties/new", label: "Cadastrar imóvel", icon: PlusCircle },
        { href: "/properties/archived", label: "Arquivados", icon: Archive },
        { href: "/settings/legal-rules", label: "Regras legais", icon: Scale },
        { href: "/settings/billing", label: "Planos", icon: CreditCard },
      ];
    case "AGENCY_ADMIN":
      return [
        { href: "/dashboard", label: "Painel Administrativo", icon: LayoutDashboard },
        { href: "/properties/new", label: "Cadastrar imóvel", icon: PlusCircle },
        { href: "/properties/archived", label: "Arquivados", icon: Archive },
        { href: "/team", label: "Equipe", icon: Users },
        { href: "/settings/legal-rules", label: "Regras legais", icon: Scale },
        { href: "/settings/billing", label: "Planos", icon: CreditCard },
      ];
    case "AGENCY_BROKER":
    case "CORRETOR_IMOBILIARIA":
      return [
        { href: "/dashboard", label: "Meu Painel", icon: LayoutDashboard },
        { href: "/properties/new", label: "Cadastrar imóvel", icon: PlusCircle },
        { href: "/properties/archived", label: "Arquivados", icon: Archive },
        { href: "/settings/legal-rules", label: "Regras legais", icon: Scale },
      ];
    default:
      return [
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/settings/legal-rules", label: "Regras legais", icon: Scale },
      ];
  }
}

function getRoleLabel(user: User): string {
  switch (user.role) {
    case "SOLO_BROKER": return "Corretor independente";
    case "AGENCY_ADMIN": return `Admin · ${user.company ?? "Imobiliária"}`;
    case "AGENCY_BROKER": return `Corretor · ${user.company ?? "Imobiliária"}`;
    case "CORRETOR_INDEPENDENTE": return "Corretor independente";
    case "CORRETOR_IMOBILIARIA": return user.company ?? "Corretor";
    default: return user.role;
  }
}

function getPrivacyNote(user: User): string {
  switch (user.role) {
    case "SOLO_BROKER":
    case "CORRETOR_INDEPENDENTE":
      return "Apenas você pode ver seus imóveis e vistorias. Nenhuma imobiliária ou terceiro tem acesso à sua carteira.";
    case "AGENCY_BROKER":
    case "CORRETOR_IMOBILIARIA":
      return `Seus imóveis são visíveis para você e para o administrador da ${user.company ?? "imobiliária"}. Outros corretores não veem sua carteira.`;
    case "AGENCY_ADMIN":
      return "Como administrador, você visualiza toda a carteira da imobiliária e os relatórios de todos os corretores da equipe.";
    default:
      return "Seus dados são privados e gerenciados pela sua organização.";
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();
  const [user, setUser] = React.useState<User | null>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [showProfile, setShowProfile] = React.useState(false);

  // Profile edit state
  const [editEmail, setEditEmail] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    const current = getAuth();
    if (!current) {
      router.replace("/login");
      return;
    }
    setUser(current);
  }, [router]);

  const openProfile = () => {
    if (!user) return;
    setEditEmail(user.email);
    setEditPhone(user.phone ?? "");
    setSaved(false);
    setShowProfile(true);
  };

  const saveProfile = () => {
    const updated = updateAuthUser({ email: editEmail.trim(), phone: editPhone.trim() });
    if (updated) setUser(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const NAV = user ? getNav(user) : [];

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  if (!mounted) return null;

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        Carregando…
      </div>
    );
  }

  const org = getOrganization(user.organizationId);
  const planName = org ? getPlanName(org) : null;

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar — dark navy brand */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col transition-transform lg:translate-x-0",
          "bg-[#1a1725] border-r border-white/8",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center border-b border-white/8 px-5">
          <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
            <Logo inverted />
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-primary/90 text-white shadow-sm shadow-primary/30"
                    : "text-white/55 hover:bg-white/8 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Bottom: profile + plan */}
        <div className="border-t border-white/8 p-3 space-y-0.5">
          {/* Clickable profile block */}
          <button
            type="button"
            onClick={openProfile}
            className="flex w-full items-center gap-3 rounded-lg bg-white/8 px-3 py-2.5 text-left transition-all hover:bg-white/12 group"
          >
            <UserCircle className="h-8 w-8 shrink-0 text-white/60" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-white/50">
                {getRoleLabel(user)}
              </p>
            </div>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/30 group-hover:text-white/60 transition-colors" />
          </button>

          {/* Plan indicator */}
          {planName && (
            <p className="px-3 py-1 text-[11px] text-white/35 leading-snug">
              {planName}
              {user.role === "AGENCY_BROKER" && " · pago pela imobiliária"}
            </p>
          )}

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/50 transition-all hover:bg-white/8 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Main */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-md lg:px-8">
          <button
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ClipboardCheck className="h-4 w-4 text-primary" />
            <span className="hidden sm:inline font-medium">
              Vistorias mais inteligentes. Decisões mais seguras.
            </span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <Building2 className="h-4 w-4" />
              {user.company ?? user.name}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 lg:p-8">{children}</main>
      </div>

      {/* Profile modal */}
      {showProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <div className="flex items-center gap-3">
                <UserCircle className="h-8 w-8 text-primary" />
                <div>
                  <p className="font-semibold">{user.name}</p>
                  <p className="text-xs text-muted-foreground">{getRoleLabel(user)}</p>
                </div>
              </div>
              <button
                onClick={() => setShowProfile(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              {/* Editable fields */}
              <div className="space-y-3">
                <ProfileField
                  icon={Mail}
                  label="E-mail"
                  value={editEmail}
                  onChange={setEditEmail}
                  type="email"
                  placeholder="seu@email.com"
                />
                <ProfileField
                  icon={Phone}
                  label="Telefone"
                  value={editPhone}
                  onChange={setEditPhone}
                  type="tel"
                  placeholder="(11) 99999-9999"
                />
              </div>

              {/* Plan info */}
              {planName && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Plano
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-foreground">{planName}</p>
                      {org && (
                        <p className="text-xs text-muted-foreground">{getPlanPrice(org)}</p>
                      )}
                    </div>
                    {user.role !== "AGENCY_BROKER" && (
                      <Link
                        href="/settings/billing"
                        onClick={() => setShowProfile(false)}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Ver planos
                      </Link>
                    )}
                  </div>
                  {user.role === "AGENCY_BROKER" && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Pago pela {user.company ?? "imobiliária"} · você não é cobrado individualmente.
                    </p>
                  )}
                </div>
              )}

              {/* Privacy note */}
              <div className="rounded-lg border border-border bg-secondary/40 px-4 py-3">
                <div className="flex items-start gap-2">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Visibilidade dos seus imóveis
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      {getPrivacyNote(user)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => setShowProfile(false)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveProfile}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
                  saved
                    ? "bg-green-500 text-white"
                    : "bg-primary text-primary-foreground hover:bg-primary/90"
                )}
              >
                {saved ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Salvo!
                  </>
                ) : (
                  "Salvar"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileField({
  icon: Icon,
  label,
  value,
  onChange,
  type,
  placeholder,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type: string;
  placeholder: string;
}) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
      />
    </div>
  );
}
