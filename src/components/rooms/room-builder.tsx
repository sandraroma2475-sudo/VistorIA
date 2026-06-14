"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Minus,
  Sparkles,
  Check,
  PenLine,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ROOM_PHOTO_CHECKLIST,
  DEFAULT_ROOM_NAMES,
  ALL_ROOM_NAMES,
  buildRoomFromChecklist,
} from "@/lib/room-checklist";
import { Room, RoomRegion } from "@/types";
import { uid } from "@/lib/utils";

interface RoomBuilderProps {
  rooms: Room[];
  onChange: (rooms: Room[]) => void;
  /** When true, the room list is fixed (imobiliária). Only region toggles are shown. */
  readonlyRooms?: boolean;
  /** Hint text shown above the component */
  sourceHint?: string;
  /** Whether the current user has premium access (enables video request toggle) */
  isPremium?: boolean;
}

export function RoomBuilder({
  rooms,
  onChange,
  readonlyRooms = false,
  sourceHint,
  isPremium = false,
}: RoomBuilderProps) {
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);
  const [showOptional, setShowOptional] = useState(false);
  // per-room custom photo input state
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});

  // Count active rooms per type for the +/- UI
  const roomCounts: Record<string, number> = {};
  for (const r of rooms) {
    roomCounts[r.type] = (roomCounts[r.type] ?? 0) + 1;
  }

  const addRoom = (name: string) => {
    if (readonlyRooms) return;
    const count = (roomCounts[name] ?? 0) + 1;
    const label = count === 1 ? name : `${name} ${count}`;
    onChange([...rooms, buildRoomFromChecklist(name, label, `${name}_${count}`)]);
  };

  const removeLastOfType = (name: string) => {
    if (readonlyRooms) return;
    const lastIdx = rooms.map((r) => r.type).lastIndexOf(name);
    if (lastIdx < 0) return;
    onChange(rooms.filter((_, i) => i !== lastIdx));
  };

  const toggleRegion = (roomId: string, regionId: string) => {
    onChange(
      rooms.map((room) => {
        if (room.id !== roomId) return room;
        return {
          ...room,
          regions: room.regions.map((reg) =>
            reg.id === regionId ? { ...reg, required: !reg.required } : reg
          ),
        };
      })
    );
  };

  const removeCustomRegion = (roomId: string, regionId: string) => {
    onChange(
      rooms.map((room) => {
        if (room.id !== roomId) return room;
        return {
          ...room,
          regions: room.regions.filter((reg) => reg.id !== regionId),
        };
      })
    );
  };

  const addCustomRegion = (roomId: string) => {
    const text = (customInputs[roomId] ?? "").trim();
    if (!text) return;
    const region: RoomRegion = {
      id: uid("reg_custom"),
      name: text,
      required: true,
      custom: true,
    };
    onChange(
      rooms.map((room) => {
        if (room.id !== roomId) return room;
        return { ...room, regions: [...room.regions, region] };
      })
    );
    setCustomInputs((prev) => ({ ...prev, [roomId]: "" }));
  };

  const removeRoom = (roomId: string) => {
    onChange(rooms.filter((r) => r.id !== roomId));
  };

  const toggleVideoRequested = (roomId: string) => {
    onChange(
      rooms.map((room) => {
        if (room.id !== roomId) return room;
        return { ...room, videoRequested: !room.videoRequested };
      })
    );
  };

  const suggestedSet = new Set(DEFAULT_ROOM_NAMES);
  const optionalNames = ALL_ROOM_NAMES.filter((n) => !suggestedSet.has(n));

  const activeRegions = (room: Room) => room.regions.filter((r) => r.required !== false);

  // total video analyses that would be used
  const videoCount = rooms.filter((r) => r.videoRequested).length;

  return (
    <div className="space-y-5">
      {sourceHint ? (
        <p className="rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-700">
          {sourceHint} Para remover um cômodo inteiro, clique no <X className="inline h-3 w-3 align-[-1px]" /> ao lado do nome.
        </p>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* Room selector — only for independent corretor                       */}
      {/* ------------------------------------------------------------------ */}
      {!readonlyRooms && (
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            Cômodos sugeridos
          </p>
          <div className="flex flex-wrap gap-2">
            {DEFAULT_ROOM_NAMES.map((name) => {
              const count = roomCounts[name] ?? 0;
              return (
                <RoomCounter
                  key={name}
                  name={name}
                  count={count}
                  onAdd={() => addRoom(name)}
                  onRemove={() => removeLastOfType(name)}
                />
              );
            })}
          </div>

          {/* Optional rooms */}
          <div>
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              {showOptional ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              Adicionar outros cômodos
            </button>
            {showOptional && (
              <div className="mt-2 flex flex-wrap gap-2 rounded-lg border border-dashed border-border p-3">
                {optionalNames.map((name) => {
                  const count = roomCounts[name] ?? 0;
                  return (
                    <RoomCounter
                      key={name}
                      name={name}
                      count={count}
                      onAdd={() => addRoom(name)}
                      onRemove={() => removeLastOfType(name)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Region checklist per room                                           */}
      {/* ------------------------------------------------------------------ */}
      {rooms.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">
              {readonlyRooms
                ? "Desmarque fotos que não se aplicam"
                : "Fotos obrigatórias por cômodo"}
            </p>
            {isPremium && videoCount > 0 && (
              <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                {videoCount} análise{videoCount > 1 ? "s" : ""} de vídeo
              </span>
            )}
          </div>

          {rooms.map((room) => {
            const isOpen = expandedRoomId === room.id;
            const active = activeRegions(room);
            const total = room.regions.length;
            const customVal = customInputs[room.id] ?? "";

            return (
              <div
                key={room.id}
                className="overflow-hidden rounded-lg border border-border"
              >
                {/* Room header row */}
                <div className="flex w-full items-center hover:bg-secondary/50">
                  <button
                    type="button"
                    onClick={() => setExpandedRoomId(isOpen ? null : room.id)}
                    className="flex flex-1 items-center justify-between px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className="text-sm font-medium">{room.label}</span>
                      {room.videoRequested && (
                        <span className="flex items-center gap-0.5 rounded-full bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
                          <Video className="h-2.5 w-2.5" />
                          vídeo
                        </span>
                      )}
                    </div>
                    <span
                      className={cn(
                        "text-xs",
                        active.length === total
                          ? "text-muted-foreground"
                          : "font-medium text-amber-600"
                      )}
                    >
                      {active.length}/{total} fotos
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRoom(room.id)}
                    title="Remover cômodo"
                    className="mr-2 flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-red-50 hover:text-red-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-border bg-secondary/20 px-4 py-3 space-y-4">

                    {/* Region toggles */}
                    <div>
                      <p className="mb-2 text-xs text-muted-foreground">
                        Desmarque o que não existe ou não se aplica a este imóvel.
                      </p>
                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                        {room.regions.map((region) => {
                          const checked = region.required !== false;
                          return (
                            <div key={region.id} className="flex items-center gap-1">
                              <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md p-1.5 hover:bg-secondary">
                                <span
                                  className={cn(
                                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border text-white transition-colors",
                                    checked
                                      ? "border-primary bg-primary"
                                      : "border-border bg-card"
                                  )}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={checked}
                                  onChange={() => toggleRegion(room.id, region.id)}
                                />
                                <span
                                  className={cn(
                                    "text-xs",
                                    checked
                                      ? "text-foreground"
                                      : "text-muted-foreground line-through",
                                    region.custom && "italic"
                                  )}
                                >
                                  {region.name}
                                  {region.custom && (
                                    <span className="ml-1 text-[10px] text-primary/70">(custom)</span>
                                  )}
                                </span>
                              </label>
                              {/* Remove button for custom regions */}
                              {region.custom && (
                                <button
                                  type="button"
                                  onClick={() => removeCustomRegion(room.id, region.id)}
                                  className="shrink-0 rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-500"
                                  aria-label="Remover"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Add custom photo region */}
                    <div>
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <PenLine className="h-3.5 w-3.5 text-primary" />
                        Adicionar foto personalizada
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customVal}
                          onChange={(e) =>
                            setCustomInputs((prev) => ({
                              ...prev,
                              [room.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomRegion(room.id);
                            }
                          }}
                          placeholder="Ex: Rachadura acima da janela"
                          className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomRegion(room.id)}
                          disabled={!customVal.trim()}
                          className="flex items-center gap-1 rounded-lg border border-primary bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                          Adicionar
                        </button>
                      </div>
                    </div>

                    {/* Premium: video request toggle */}
                    {isPremium && (
                      <label className="flex cursor-pointer items-center justify-between rounded-lg border border-purple-200 bg-purple-50 px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {room.videoRequested ? (
                            <Video className="h-4 w-4 text-purple-600" />
                          ) : (
                            <VideoOff className="h-4 w-4 text-muted-foreground" />
                          )}
                          <div>
                            <p className="text-xs font-medium text-foreground">
                              Solicitar vídeo neste cômodo
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {room.videoRequested
                                ? "O inquilino deverá enviar um vídeo. Consome 1 análise de IA."
                                : "Ativar para imóveis de maior risco ou valor."}
                            </p>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={!!room.videoRequested}
                          onChange={() => toggleVideoRequested(room.id)}
                          className="sr-only"
                        />
                        <div
                          className={cn(
                            "flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors",
                            room.videoRequested ? "bg-purple-600" : "bg-gray-300"
                          )}
                        >
                          <span
                            className={cn(
                              "h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
                              room.videoRequested ? "translate-x-5" : "translate-x-0"
                            )}
                          />
                        </div>
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rooms.length === 0 && !readonlyRooms && (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhum cômodo selecionado ainda. Adicione acima.
        </div>
      )}
    </div>
  );
}

// Small +/- counter chip per room type
function RoomCounter({
  name,
  count,
  onAdd,
  onRemove,
}: {
  name: string;
  count: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-full border text-xs transition-colors",
        count > 0
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground"
      )}
    >
      {count > 0 && (
        <button
          type="button"
          onClick={onRemove}
          className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-red-50 hover:text-red-600"
          aria-label={`Remover ${name}`}
        >
          <Minus className="h-3 w-3" />
        </button>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="flex items-center gap-1 px-2 py-1"
        aria-label={`Adicionar ${name}`}
      >
        {count === 0 && <Plus className="h-3 w-3" />}
        {name}
        {count > 0 && (
          <span className="font-bold">&nbsp;×{count}</span>
        )}
      </button>
    </div>
  );
}
