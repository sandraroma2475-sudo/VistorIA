import Link from "next/link";
import { MapPin, BedDouble, Bath, Maximize, ArrowRight } from "lucide-react";
import { Property } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  INSPECTION_STATUS_LABEL,
  INSPECTION_STATUS_TONE,
} from "@/lib/report";
import { ROOM_TYPE_LABELS } from "@/lib/checklist";

const TYPE_LABEL: Record<string, string> = {
  APARTAMENTO: "Apartamento",
  CASA: "Casa",
  STUDIO: "Studio",
  KITNET: "Kitnet",
  COMERCIAL: "Comercial",
  TERRENO: "Terreno",
};

export function PropertyCard({ property }: { property: Property }) {
  return (
    <Link href={`/properties/${property.id}`}>
      <Card className="group h-full p-5 transition-all hover:border-primary/40 hover:shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {TYPE_LABEL[property.type] ?? property.type}
            </p>
            <h3 className="mt-0.5 text-base font-semibold leading-tight">
              {property.title}
            </h3>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {property.address}, {property.city}/{property.state}
          </span>
        </p>

        <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Maximize className="h-4 w-4" /> {property.areaM2} m²
          </span>
          <span className="flex items-center gap-1">
            <BedDouble className="h-4 w-4" /> {property.bedrooms}
          </span>
          <span className="flex items-center gap-1">
            <Bath className="h-4 w-4" /> {property.bathrooms}
          </span>
          <span className="text-muted-foreground/80">
            {property.rooms.length} cômodos
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs text-muted-foreground">Inicial:</span>
          <Badge tone={INSPECTION_STATUS_TONE[property.initialStatus]}>
            {INSPECTION_STATUS_LABEL[property.initialStatus]}
          </Badge>
          <span className="ml-1 text-xs text-muted-foreground">Final:</span>
          <Badge tone={INSPECTION_STATUS_TONE[property.finalStatus]}>
            {INSPECTION_STATUS_LABEL[property.finalStatus]}
          </Badge>
        </div>
      </Card>
    </Link>
  );
}

export { ROOM_TYPE_LABELS };
