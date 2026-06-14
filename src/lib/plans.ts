import { Organization } from "@/types";

// ============================================================================
// Plan definitions
// ============================================================================

export interface PlanFeature {
  text: string;
  included: boolean;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price: string;
  priceNote?: string;
  period: string;
  recommended?: boolean;
  features: PlanFeature[];
  ctaLabel: string;
  ctaVariant: "primary" | "outline" | "ghost";
  orgPlan: "FREE" | "PRO" | "PREMIUM"; // maps to Organization.plan
}

export const SOLO_PLANS: Plan[] = [
  {
    id: "solo_essencial",
    name: "Essencial Individual",
    description: "Para corretor autônomo que faz poucas vistorias por mês.",
    price: "R$ 59",
    period: "/mês",
    orgPlan: "FREE",
    ctaLabel: "Escolher plano",
    ctaVariant: "outline",
    features: [
      { text: "Até 5 imóveis ativos", included: true },
      { text: "Até 10 vistorias/mês", included: true },
      { text: "Vistoria inicial por fotos", included: true },
      { text: "Vistoria final por fotos", included: true },
      { text: "Checklist guiado por cômodo", included: true },
      { text: "Validação de qualidade de foto", included: true },
      { text: "Relatório PDF simples", included: true },
      { text: "Histórico das vistorias", included: true },
      { text: "Análise por vídeo", included: false },
      { text: "Comparação avançada", included: false },
      { text: "Personalização com marca", included: false },
    ],
  },
  {
    id: "solo_profissional",
    name: "Profissional Individual",
    description: "Para corretor que usa vistoria como diferencial comercial.",
    price: "R$ 149",
    period: "/mês",
    recommended: true,
    orgPlan: "PRO",
    ctaLabel: "Escolher plano",
    ctaVariant: "primary",
    features: [
      { text: "Até 25 imóveis ativos", included: true },
      { text: "Até 50 vistorias/mês", included: true },
      { text: "Comparação inicial × final", included: true },
      { text: "Classificação de responsabilidade", included: true },
      { text: "Regras legais customizadas", included: true },
      { text: "Relatório PDF completo", included: true },
      { text: "Aprovação/contestação pelo proprietário", included: true },
      { text: "Score de completude e confiabilidade", included: true },
      { text: "Armazenamento de fotos e relatórios", included: true },
      { text: "Análise por vídeo", included: false },
      { text: "Marca personalizada", included: false },
    ],
  },
  {
    id: "solo_premium",
    name: "Premium Individual",
    description: "Para corretor autônomo de alto volume ou imóveis de alto padrão.",
    price: "R$ 349",
    period: "/mês",
    orgPlan: "PREMIUM",
    ctaLabel: "Escolher plano",
    ctaVariant: "outline",
    features: [
      { text: "Imóveis ativos ilimitados", included: true },
      { text: "Até 150 vistorias/mês", included: true },
      { text: "Análise premium por vídeo", included: true },
      { text: "Validação de coerência vídeo × fotos", included: true },
      { text: "Relatório premium com evidências lado a lado", included: true },
      { text: "Marca personalizada do corretor", included: true },
      { text: "Prioridade no processamento", included: true },
      { text: "Exportação completa do histórico", included: true },
    ],
  },
];

export const AGENCY_PLANS: Plan[] = [
  {
    id: "agency_start",
    name: "Imobiliária Start",
    description: "Para imobiliárias pequenas, com poucos corretores.",
    price: "R$ 399",
    period: "/mês",
    orgPlan: "FREE",
    ctaLabel: "Escolher plano",
    ctaVariant: "outline",
    features: [
      { text: "Até 3 corretores", included: true },
      { text: "Até 50 imóveis ativos", included: true },
      { text: "Até 100 vistorias/mês", included: true },
      { text: "Dashboard da imobiliária", included: true },
      { text: "Corretor vê só seus imóveis", included: true },
      { text: "Administrador vê todos os imóveis", included: true },
      { text: "Vistoria inicial e final por fotos", included: true },
      { text: "Relatórios PDF", included: true },
      { text: "Score de completude", included: true },
      { text: "Aprovação/contestação pelo gestor", included: true },
    ],
  },
  {
    id: "agency_pro",
    name: "Imobiliária Pro",
    description: "Para imobiliárias médias que querem padronizar a operação.",
    price: "R$ 999",
    period: "/mês",
    recommended: true,
    orgPlan: "PRO",
    ctaLabel: "Escolher plano",
    ctaVariant: "primary",
    features: [
      { text: "Até 15 corretores", included: true },
      { text: "Até 300 imóveis ativos", included: true },
      { text: "Até 600 vistorias/mês", included: true },
      { text: "Gestão e produtividade por corretor", included: true },
      { text: "Transferência de imóvel entre corretores", included: true },
      { text: "Revisão e aprovação pelo gestor", included: true },
      { text: "Regras legais personalizadas", included: true },
      { text: "Comparação inicial × final", included: true },
      { text: "Classificação de responsabilidade", included: true },
      { text: "Relatórios com identidade visual", included: true },
      { text: "Controle de vistorias contestadas", included: true },
    ],
  },
  {
    id: "agency_enterprise",
    name: "Imobiliária Enterprise",
    description: "Para administradoras grandes ou redes imobiliárias.",
    price: "A partir de R$ 2.999",
    period: "/mês",
    priceNote: "ou sob consulta",
    orgPlan: "PREMIUM",
    ctaLabel: "Falar com vendas",
    ctaVariant: "outline",
    features: [
      { text: "Corretores ilimitados", included: true },
      { text: "Imóveis ativos ilimitados", included: true },
      { text: "Vistorias em alto volume", included: true },
      { text: "Análise premium por vídeo", included: true },
      { text: "Validação vídeo × fotos", included: true },
      { text: "Trilha de auditoria avançada", included: true },
      { text: "Múltiplas filiais", included: true },
      { text: "Permissões por equipe", included: true },
      { text: "Relatórios gerenciais", included: true },
      { text: "Exportação de dados", included: true },
      { text: "Integração futura com CRM/ERP", included: true },
      { text: "Suporte prioritário + onboarding", included: true },
    ],
  },
];

// ============================================================================
// Helpers
// ============================================================================

export function getPlanName(org: Organization): string {
  if (org.type === "SOLO") {
    return (
      { FREE: "Essencial Individual", PRO: "Profissional Individual", PREMIUM: "Premium Individual" }[org.plan] ?? org.plan
    );
  }
  return (
    { FREE: "Imobiliária Start", PRO: "Imobiliária Pro", PREMIUM: "Imobiliária Enterprise" }[org.plan] ?? org.plan
  );
}

export function getBrokerLimit(org: Organization): number {
  if (org.type === "SOLO") return 0;
  return { FREE: 3, PRO: 15, PREMIUM: 999 }[org.plan] ?? 3;
}

export function getPlanPrice(org: Organization): string {
  if (org.type === "SOLO") {
    return { FREE: "R$ 59/mês", PRO: "R$ 149/mês", PREMIUM: "R$ 349/mês" }[org.plan] ?? "";
  }
  return { FREE: "R$ 399/mês", PRO: "R$ 999/mês", PREMIUM: "A partir de R$ 2.999/mês" }[org.plan] ?? "";
}
