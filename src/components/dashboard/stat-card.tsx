import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  hint,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  tone: string;
  hint?: string;
}) {
  return (
    <Card className="flex flex-col p-5">
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 text-3xl font-bold leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{label}</p>
      {hint ? (
        <p className="mt-1 text-xs leading-tight text-muted-foreground">{hint}</p>
      ) : null}
    </Card>
  );
}
