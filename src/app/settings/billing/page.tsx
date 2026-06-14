"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  X,
  Sparkles,
  Building2,
  User2,
  ArrowRight,
  Star,
  MessageCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/hooks";
import { getAuth, getOrganization } from "@/lib/storage";
import { SOLO_PLANS, AGENCY_PLANS, getPlanName, getPlanPrice, Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

type Tab = "solo" | "agency";

export default function BillingPage() {
  const user = useStore(getAuth);
  const org = useStore(() => (user ? getOrganization(user.organizationId) : undefined));

  const defaultTab: Tab =
    user?.role === "AGENCY_ADMIN" || user?.role === "AGENCY_BROKER" || org?.type === "AGENCY"
      ? "agency"
      : "solo";

  const [tab, setTab] = useState<Tab>(defaultTab);

  const currentPlanName = org ? getPlanName(org) : null;
  const currentPlanPrice = org ? getPlanPrice(org) : null;

  const plans = tab === "solo" ? SOLO_PLANS : AGENCY_PLANS;

  return (
    <AppShell>
      <PageHeader
        title="Planos & Faturamento"
        description="Escolha o modelo ideal para sua operação"
        backHref="/dashboard"
      />

      {/* Current plan banner */}
      {org && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-primary/20 bg-gradient-to-r from-primary/5 to-transparent p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">
              {org.type === "AGENCY"
                ? `Plano da organização: ${currentPlanName}`
                : `Plano atual: ${currentPlanName}`}
            </p>
            <p className="text-xs text-muted-foreground">
              {currentPlanPrice}
              {user?.role === "AGENCY_BROKER" && " · pago pela imobiliária"}
            </p>
          </div>
          {user?.role !== "AGENCY_BROKER" && (
            <Button size="sm" variant="outline">
              Gerenciar assinatura
            </Button>
          )}
        </div>
      )}

      {/* Intro block */}
      <div className="mb-8 rounded-xl bg-secondary/60 p-6 text-center">
        <h2 className="text-xl font-bold text-foreground">
          Escolha o modelo ideal para sua operação
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground">
          Corretores independentes podem usar a VistorIA para gerenciar sua própria carteira.
          Imobiliárias podem contratar uma base compartilhada, adicionar corretores,
          acompanhar produtividade e revisar relatórios de toda a equipe.
        </p>

        {/* Comparison chips */}
        <div className="mt-5 flex flex-wrap justify-center gap-4">
          <ComparisonBlock
            title="Corretor independente"
            icon={User2}
            items={["Base privada", "Uso individual", "Gestão dos próprios imóveis", "Cobrança individual"]}
            color="blue"
          />
          <ComparisonBlock
            title="Imobiliária"
            icon={Building2}
            items={["Base compartilhada", "Múltiplos corretores", "Painel administrativo", "Controle de produtividade", "Cobrança centralizada"]}
            color="purple"
          />
        </div>
      </div>

      {/* Tab switcher */}
      <div className="mb-6 flex rounded-xl border border-border bg-secondary/40 p-1">
        <TabButton
          active={tab === "solo"}
          onClick={() => setTab("solo")}
          icon={User2}
          label="Corretor independente"
        />
        <TabButton
          active={tab === "agency"}
          onClick={() => setTab("agency")}
          icon={Building2}
          label="Imobiliária"
        />
      </div>

      {/* Plans grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = org?.plan === plan.orgPlan && (
            (tab === "solo" && org.type === "SOLO") ||
            (tab === "agency" && org.type === "AGENCY")
          );
          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              isCurrent={isCurrent}
            />
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-10 rounded-xl border border-border bg-secondary/30 p-5 text-center text-sm text-muted-foreground">
        <p>
          Todos os planos incluem período de teste de 14 dias sem compromisso.
          Dados seguros e armazenados localmente durante o período de demonstração.
        </p>
        <p className="mt-1">
          Dúvidas?{" "}
          <a href="#" className="text-primary hover:underline">
            Fale com nosso time
          </a>
        </p>
      </div>
    </AppShell>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function TabButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-all",
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function PlanCard({ plan, isCurrent }: { plan: Plan; isCurrent: boolean }) {
  const isEnterprise = plan.id === "agency_enterprise";

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border transition-shadow",
        plan.recommended
          ? "border-primary shadow-lg shadow-primary/10 ring-1 ring-primary/30"
          : "border-border",
        isCurrent && "border-green-500 ring-1 ring-green-400/30"
      )}
    >
      {/* Recommended badge */}
      {plan.recommended && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
          <span className="flex items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow">
            <Star className="h-3 w-3 fill-current" />
            Mais recomendado
          </span>
        </div>
      )}
      {isCurrent && (
        <div className="absolute -top-3.5 right-4">
          <span className="flex items-center gap-1 rounded-full bg-green-500 px-3 py-1 text-xs font-semibold text-white shadow">
            <Check className="h-3 w-3" />
            Plano atual
          </span>
        </div>
      )}

      <CardHeader
        className={cn(
          "rounded-t-2xl p-6",
          plan.recommended
            ? "bg-gradient-to-br from-primary/10 to-primary/5"
            : "bg-secondary/40"
        )}
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {plan.name}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
        <div className="mt-4 flex items-end gap-1">
          <span className="text-3xl font-extrabold text-foreground">{plan.price}</span>
          <span className="mb-0.5 text-sm text-muted-foreground">{plan.period}</span>
        </div>
        {plan.priceNote && (
          <p className="mt-0.5 text-xs text-muted-foreground">{plan.priceNote}</p>
        )}
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4 p-6">
        {/* Feature list */}
        <ul className="flex-1 space-y-2.5">
          {plan.features.map((feat) => (
            <li key={feat.text} className="flex items-start gap-2.5">
              {feat.included ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
              ) : (
                <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
              )}
              <span
                className={cn(
                  "text-sm",
                  feat.included ? "text-foreground" : "text-muted-foreground/60 line-through"
                )}
              >
                {feat.text}
              </span>
            </li>
          ))}
        </ul>

        {/* CTA */}
        <button
          type="button"
          className={cn(
            "mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors",
            plan.ctaVariant === "primary"
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "border border-border bg-background text-foreground hover:bg-secondary",
            isCurrent && "cursor-default opacity-60"
          )}
          disabled={isCurrent}
        >
          {isEnterprise ? (
            <>
              <MessageCircle className="h-4 w-4" />
              {plan.ctaLabel}
            </>
          ) : (
            <>
              {plan.ctaLabel}
              {!isCurrent && <ArrowRight className="h-4 w-4" />}
            </>
          )}
        </button>
      </CardContent>
    </div>
  );
}

function ComparisonBlock({
  title,
  icon: Icon,
  items,
  color,
}: {
  title: string;
  icon: React.ElementType;
  items: string[];
  color: "blue" | "purple";
}) {
  const cls = {
    blue: {
      wrap: "border-blue-200 bg-blue-50",
      icon: "text-blue-600",
      title: "text-blue-900",
      dot: "bg-blue-400",
      item: "text-blue-800",
    },
    purple: {
      wrap: "border-purple-200 bg-purple-50",
      icon: "text-purple-600",
      title: "text-purple-900",
      dot: "bg-purple-400",
      item: "text-purple-800",
    },
  }[color];

  return (
    <div
      className={cn(
        "flex min-w-[200px] flex-col items-start rounded-xl border px-5 py-4 text-left",
        cls.wrap
      )}
    >
      <div className={cn("mb-2 flex items-center gap-2 font-semibold text-sm", cls.title)}>
        <Icon className={cn("h-4 w-4", cls.icon)} />
        {title}
      </div>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item} className={cn("flex items-center gap-2 text-xs", cls.item)}>
            <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", cls.dot)} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
