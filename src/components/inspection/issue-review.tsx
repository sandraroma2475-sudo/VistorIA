"use client";

import * as React from "react";
import {
  ThumbsUp,
  ThumbsDown,
  MessageSquarePlus,
  CameraIcon,
  Bot,
  Pencil,
  Trash2,
  Save,
  X,
} from "lucide-react";
import { DetectedIssue, ReviewDecision, Severity, Responsibility } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Field, Textarea } from "@/components/ui/input";
import {
  COMPARISON_LABEL,
  COMPARISON_TONE,
  RESPONSIBILITY_LABEL,
  RESPONSIBILITY_TONE,
  REVIEW_DECISION_LABEL,
  REVIEW_DECISION_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
} from "@/lib/report";

const SEVERITIES: Severity[] = ["BAIXA", "MEDIA", "ALTA", "CRITICA"];
const RESPONSIBILITIES: { value: Responsibility; label: string }[] = [
  { value: "INQUILINO", label: "Inquilino" },
  { value: "PROPRIETARIO", label: "Proprietário" },
  { value: "DESGASTE_NATURAL", label: "Desgaste natural" },
  { value: "INDEFINIDO", label: "Indefinido" },
];

export function IssueReview({
  issue,
  roomLabel,
  regionName,
  reviewer,
  onReview,
  onUpdate,
  onDelete,
  readOnly,
}: {
  issue: DetectedIssue;
  roomLabel: string;
  regionName: string;
  reviewer: string;
  onReview: (decision: ReviewDecision, note?: string) => void;
  onUpdate?: (patch: Partial<DetectedIssue>) => void;
  onDelete?: () => void;
  readOnly?: boolean;
}) {
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [note, setNote] = React.useState(issue.review?.note ?? "");
  const [editing, setEditing] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [draft, setDraft] = React.useState({
    issue_type: issue.issue_type,
    description: issue.description,
    severity: issue.severity,
    responsibility: issue.responsibility as Responsibility | undefined,
    responsibility_reason: issue.responsibility_reason ?? "",
  });

  // Keep draft in sync when parent saves
  React.useEffect(() => {
    setDraft({
      issue_type: issue.issue_type,
      description: issue.description,
      severity: issue.severity,
      responsibility: issue.responsibility as Responsibility | undefined,
      responsibility_reason: issue.responsibility_reason ?? "",
    });
  }, [issue.issue_type, issue.description, issue.severity, issue.responsibility, issue.responsibility_reason]);

  const decision = issue.review?.decision ?? "PENDENTE";

  const act = (d: ReviewDecision) => {
    if (d === "OBSERVACAO") {
      onReview(d, note);
      setNoteOpen(false);
    } else {
      onReview(d, note || undefined);
    }
  };

  const saveEdit = () => {
    if (!onUpdate) return;
    onUpdate({
      issue_type: draft.issue_type.trim() || issue.issue_type,
      description: draft.description.trim(),
      severity: draft.severity,
      ...(draft.responsibility !== undefined && { responsibility: draft.responsibility }),
      responsibility_reason: draft.responsibility_reason.trim() || undefined,
    });
    setEditing(false);
  };

  return (
    <div className="rounded-lg border border-border p-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold">{issue.issue_type}</p>
            {issue.source === "IA" ? (
              <Badge tone="purple">
                <Bot className="h-3 w-3" /> IA
              </Badge>
            ) : (
              <Badge tone="neutral">
                <Pencil className="h-3 w-3" /> Manual
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {roomLabel} • {regionName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={SEVERITY_TONE[issue.severity]}>
            {SEVERITY_LABEL[issue.severity]}
          </Badge>
          <Badge tone="neutral">{issue.confidence}% conf.</Badge>
          {issue.comparison_status ? (
            <Badge tone={COMPARISON_TONE[issue.comparison_status]}>
              {COMPARISON_LABEL[issue.comparison_status]}
            </Badge>
          ) : null}
        </div>
      </div>

      <p className="mt-2 text-sm text-muted-foreground">{issue.description}</p>

      {issue.responsibility ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-secondary/60 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Responsabilidade:</span>
          <Badge tone={RESPONSIBILITY_TONE[issue.responsibility]}>
            {RESPONSIBILITY_LABEL[issue.responsibility]}
          </Badge>
          {issue.responsibility_reason ? (
            <span className="text-xs text-muted-foreground">
              {issue.responsibility_reason}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <Badge tone={REVIEW_DECISION_TONE[decision]}>
          {REVIEW_DECISION_LABEL[decision]}
        </Badge>
        {issue.review?.note ? (
          <span className="text-xs italic text-muted-foreground">
            "{issue.review.note}"
          </span>
        ) : null}
      </div>

      {/* ── Inline edit form ── */}
      {editing ? (
        <div className="mt-3 space-y-3 rounded-lg border border-primary/20 bg-accent/30 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Editar defeito
          </p>
          <Field label="Tipo de defeito">
            <Input
              value={draft.issue_type}
              onChange={(e) =>
                setDraft((d) => ({ ...d, issue_type: e.target.value }))
              }
            />
          </Field>
          <Field label="Descrição">
            <Textarea
              value={draft.description}
              onChange={(e) =>
                setDraft((d) => ({ ...d, description: e.target.value }))
              }
              className="min-h-[60px]"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Severidade">
              <Select
                value={draft.severity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    severity: e.target.value as Severity,
                  }))
                }
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            {draft.responsibility !== undefined ? (
              <Field label="Responsabilidade">
                <Select
                  value={draft.responsibility ?? "INDEFINIDO"}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      responsibility: e.target.value as Responsibility,
                    }))
                  }
                >
                  {RESPONSIBILITIES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </div>
          {(draft.responsibility === "INQUILINO" ||
            draft.responsibility === "PROPRIETARIO") ? (
            <Field label="Justificativa">
              <Input
                value={draft.responsibility_reason}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    responsibility_reason: e.target.value,
                  }))
                }
                placeholder="Por que é responsabilidade de quem?"
              />
            </Field>
          ) : null}
          <div className="flex gap-2">
            <Button size="sm" onClick={saveEdit}>
              <Save className="h-3.5 w-3.5" /> Salvar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(false)}
            >
              <X className="h-3.5 w-3.5" /> Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {/* ── Review actions ── */}
      {!readOnly ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="success" onClick={() => act("APROVADO")}>
              <ThumbsUp /> Aprovar
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => act("CONTESTADO")}
            >
              <ThumbsDown /> Contestar
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNoteOpen((v) => !v)}
            >
              <MessageSquarePlus /> Observação
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => act("NOVA_FOTO_SOLICITADA")}
            >
              <CameraIcon /> Nova foto
            </Button>
            {onUpdate && !editing ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(true)}
              >
                <Pencil /> Editar
              </Button>
            ) : null}
            {onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-1">
                  <span className="text-xs text-red-600">Confirmar exclusão?</span>
                  <Button size="sm" variant="destructive" onClick={onDelete}>
                    Sim
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Não
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </Button>
              )
            ) : null}
          </div>

          {noteOpen ? (
            <div className="mt-3 space-y-2">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Adicione uma observação para o relatório…"
                className="min-h-[70px]"
              />
              <Button size="sm" onClick={() => act("OBSERVACAO")}>
                Salvar observação
              </Button>
            </div>
          ) : null}

          <p className="mt-2 text-xs text-muted-foreground">
            Revisor: {reviewer}
          </p>
        </>
      ) : null}
    </div>
  );
}
