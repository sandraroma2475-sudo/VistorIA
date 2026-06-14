"use client";

import { useState } from "react";
import { Scale, Save, RotateCcw, Info, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { useStore } from "@/lib/hooks";
import { getLegalRules, saveLegalRules } from "@/lib/storage";
import { DEFAULT_LEGAL_RULES } from "@/lib/mock-data";
import { formatDateTime } from "@/lib/utils";

export default function LegalRulesPage() {
  const rules = useStore(getLegalRules);
  const [text, setText] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const value = text ?? rules.text;

  const save = () => {
    const r = saveLegalRules(value);
    setSavedAt(r.updatedAt);
  };

  const restore = () => {
    setText(DEFAULT_LEGAL_RULES.text);
  };

  return (
    <AppShell>
      <PageHeader
        title="Regras legais"
        description="Defina o contexto jurídico usado pela IA nas comparações de responsabilidade."
        backHref="/dashboard"
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Scale className="h-5 w-5 text-primary" />
                Texto de legislação / regras internas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={value}
                onChange={(e) => setText(e.target.value)}
                className="min-h-[260px]"
                placeholder="Cole aqui o texto de legislação, cláusulas contratuais ou regras internas…"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={save}>
                  <Save /> Salvar regras
                </Button>
                <Button variant="outline" onClick={restore}>
                  <RotateCcw /> Restaurar texto padrão
                </Button>
                {savedAt ? (
                  <span className="flex items-center gap-1 text-sm text-green-600">
                    <CheckCircle2 className="h-4 w-4" /> Salvo às{" "}
                    {formatDateTime(savedAt)}
                  </span>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-amber-50/50">
            <CardContent className="flex items-start gap-3 pt-6">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <p className="text-sm text-amber-800">
                A classificação de responsabilidade é{" "}
                <strong>indicativa e não substitui avaliação jurídica</strong>.
                Use o resultado como apoio à decisão, sempre com revisão humana.
              </p>
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Regras salvas atualmente</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {rules.text}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                Atualizado em {formatDateTime(rules.updatedAt)}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
