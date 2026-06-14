"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Sparkles,
  GitCompareArrows,
  ScanSearch,
  Building2,
  User2,
  Crown,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { loginWithCredentials } from "@/lib/storage";
import { COMMERCIAL_PHRASES } from "@/lib/mock-data";

const DEMO_ACCOUNTS = [
  {
    icon: Building2,
    title: "Corretor da Imobiliária (DEMO)",
    badge: "PREMIUM",
    description: "Imobiliária Alfa — imóveis atribuídos pela empresa",
    email: "corretor@imobiliariaalfa.com",
    password: "123456",
  },
  {
    icon: Crown,
    title: "Admin da Imobiliária (DEMO)",
    badge: "PREMIUM",
    description: "Imobiliária Alfa — visão geral da equipe e carteira",
    email: "admin@imobiliariaalfa.com",
    password: "123456",
  },
  {
    icon: User2,
    title: "Corretor Independente",
    badge: "PRO",
    description: "João Corretor Autônomo — gerencia os próprios imóveis",
    email: "solo@vistoriaai.com",
    password: "123456",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const user = loginWithCredentials(email.trim(), password);
    if (user) {
      setLoading(true);
      router.replace("/dashboard");
    } else {
      setError("Credenciais inválidas. Use uma das contas de demonstração abaixo.");
    }
  };

  const fillDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError("");
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Brand side */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-violet-950 via-purple-900 to-slate-900 p-12 text-white lg:flex lg:w-1/2">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <Logo textClassName="text-white" />
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-bold leading-tight">
            Vistorias imobiliárias guiadas, auditáveis e comparáveis com IA
          </h1>
          <ul className="space-y-3 text-blue-100">
            <Feature icon={ScanSearch}>
              Captura guiada por cômodo com validação de qualidade da imagem.
            </Feature>
            <Feature icon={ShieldCheck}>
              Detecção de defeitos e verificação de veracidade.
            </Feature>
            <Feature icon={GitCompareArrows}>
              Comparação entrada × saída com responsabilidade provável.
            </Feature>
            <Feature icon={Sparkles}>
              Relatórios formais prontos para exportar em PDF.
            </Feature>
          </ul>
        </div>
        <p className="relative z-10 text-sm text-blue-200">
          "{COMMERCIAL_PHRASES[0]}"
        </p>
      </div>

      {/* Form side */}
      <div className="flex flex-1 items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Entrar</h2>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">
            Acesse o painel da sua imobiliária ou corretor.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="E-mail">
              <Input
                type="email"
                placeholder="voce@imobiliaria.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </Field>
            <Field label="Senha">
              <Input
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>

            {error ? (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Entrando…" : "Entrar"}
            </Button>
          </form>

          {/* Demo accounts */}
          <div className="mt-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Contas de demonstração
            </p>
            {DEMO_ACCOUNTS.map((acc) => (
              <DemoCard key={acc.email} {...acc} onFill={() => fillDemo(acc)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/15">
        <Icon className="h-4 w-4" />
      </span>
      <span>{children}</span>
    </li>
  );
}

function DemoCard({
  icon: Icon,
  title,
  badge,
  description,
  email,
  password,
  onFill,
}: {
  icon: React.ElementType;
  title: string;
  badge: string;
  description: string;
  email: string;
  password: string;
  onFill: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-secondary/50 p-3 text-sm">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary shrink-0" />
        <p className="font-medium text-foreground">{title}</p>
        <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
          {badge}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      <p className="mt-2 text-muted-foreground">
        <span className="font-mono">{email}</span> /{" "}
        <span className="font-mono">{password}</span>
      </p>
      <button
        type="button"
        onClick={onFill}
        className="mt-1.5 text-xs font-medium text-primary hover:underline"
      >
        Preencher automaticamente
      </button>
    </div>
  );
}
