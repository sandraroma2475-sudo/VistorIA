import {
  ComparisonResult,
  ComparisonStatus,
  PhotoAnalysis,
  PhotoScores,
  PhotoFitAnalysis,
  PhotoStatus,
  Responsibility,
  Severity,
} from "@/types";

// ============================================================================
// VistoriaAI — Mock AI engine v2
// ----------------------------------------------------------------------------
// Region-aware, topic-match-sensitive mock.
// The file name drives the result for demos — keywords steer the classification:
//
// QUALITY rejections (any region):
//   borrad / blur        → RECUSADA (imagem borrada)
//   escur / dark         → RECUSADA (muito escura)
//   errad / wrong        → RECUSADA (região incorreta)
//
// TOPIC-MISMATCH rejections (region-aware):
//   "Visão geral" + (perto|close|cortada|canto)          → RECUSADA
//   "Teto"        + (piso|chao|chão|rodape)              → RECUSADA
//   "Piso"        + (teto|parede)                        → RECUSADA
//   "Tomadas"|"Interruptores" + (geral|quarto_geral|ampla) → RECUSADA
//   "Armário"     + (geral|quarto_geral|ampla)           → RECUSADA
//
// PARTIAL issues (APROVADA_COM_ALERTA):
//   "Piso"        + rodape_close                         → APROVADA_COM_ALERTA
//   "Tomadas"     + (geral|ampla) when not fully rejected  → APROVADA_COM_ALERTA
//
// DEFECT keywords → APROVADA_COM_ALERTA + issue:
//   mancha / mofo / furo / rachadura / piso_danificado / tomada_mofo / etc.
//
// APPROVAL keywords → APROVADA:
//   ok / boa / aprov / geral / ampla / quarto_completo / good
//
// Else: hash-based fallback (70% approved, 15% alert, 15% refused)
// ============================================================================

export interface AnalyzePhotoInput {
  fileName: string;
  inspectionKind?: "INICIAL" | "FINAL";
  expectedRoom?: string;
  requestedRegion?: string;
  expectedRegion?: string; // legacy alias
  captureInstruction?: string;
  propertyType?: string;
  checklistContext?: string;
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

// Normalise the requested region into a canonical bucket
type RegionBucket =
  | "GERAL"
  | "TOMADA"
  | "INTERRUPTOR"
  | "ARMARIO"
  | "PAREDE"
  | "PISO"
  | "TETO"
  | "JANELA"
  | "PORTA"
  | "BANHEIRO"
  | "OTHER";

function regionBucket(r: string): RegionBucket {
  const s = r.toLowerCase();
  if (s.includes("geral") || s.includes("visão") || s.includes("visao") || s.includes("panoram")) return "GERAL";
  if (s.includes("tomada")) return "TOMADA";
  if (s.includes("interruptor")) return "INTERRUPTOR";
  if (s.includes("armário") || s.includes("armario") || s.includes("closet")) return "ARMARIO";
  if (s.includes("piso") || s.includes("chão") || s.includes("chao")) return "PISO";
  if (s.includes("teto") || s.includes("forro")) return "TETO";
  if (s.includes("janela") || s.includes("vidro")) return "JANELA";
  if (s.includes("porta")) return "PORTA";
  if (s.includes("parede")) return "PAREDE";
  if (
    s.includes("box") || s.includes("vaso") || s.includes("pia") ||
    s.includes("chuveiro") || s.includes("banheiro")
  ) return "BANHEIRO";
  return "OTHER";
}

const ISSUE_LIBRARY: Record<
  string,
  { issue_type: string; description: string; severity: Severity; evidence: string }
> = {
  mancha: {
    issue_type: "Mancha de umidade",
    description: "Mancha escura sugerindo infiltração ou umidade acumulada.",
    severity: "MEDIA",
    evidence: "Região com tonalidade irregular e bordas difusas.",
  },
  mofo: {
    issue_type: "Mofo/bolor",
    description: "Presença de mofo indicando umidade persistente.",
    severity: "ALTA",
    evidence: "Pontos escuros agrupados próximos ao canto.",
  },
  tomada_mofo: {
    issue_type: "Mofo ao redor da tomada",
    description: "Mofo ou mancha de umidade ao redor da tomada, indicando umidade interna.",
    severity: "ALTA",
    evidence: "Coloração escura na parede imediatamente ao redor do espelho da tomada.",
  },
  furo: {
    issue_type: "Furo na parede",
    description: "Furo aparente compatível com fixação de objetos.",
    severity: "BAIXA",
    evidence: "Pequena perfuração circular com sombra interna.",
  },
  rachadura: {
    issue_type: "Rachadura",
    description: "Trinca linear que pode indicar acomodação estrutural.",
    severity: "ALTA",
    evidence: "Linha contínua atravessando a superfície.",
  },
  piso_danificado: {
    issue_type: "Piso danificado",
    description: "Peça de piso trincada, solta ou com desgaste acentuado.",
    severity: "MEDIA",
    evidence: "Descontinuidade e fragmento deslocado no piso.",
  },
  tomada_quebrada: {
    issue_type: "Tomada danificada",
    description: "Espelho/tomada trincado com risco elétrico.",
    severity: "CRITICA",
    evidence: "Plástico fraturado expondo o interior da tomada.",
  },
};

// Build a scored, complete PhotoAnalysis result
function buildResult(
  status: PhotoStatus,
  scores: PhotoScores,
  quality: PhotoAnalysis["quality"],
  fit: PhotoFitAnalysis,
  region: string,
  detectedAs: string,
  issues: PhotoAnalysis["detected_issues"],
  retakeReason: string,
  retakeInstruction: string,
  friendlyMessage: string,
  h: number
): PhotoAnalysis {
  const needsRetake = status === "RECUSADA";
  return {
    photo_status: status,
    requested_region: region,
    detected_region: detectedAs,
    is_expected_room: true,
    is_expected_region: status !== "RECUSADA" || retakeReason.toLowerCase().includes("região"),
    scores,
    quality,
    fit_analysis: fit,
    authenticity: {
      risk: needsRetake ? "MEDIO" : "BAIXO",
      reasons: needsRetake && retakeReason ? [retakeReason] : [],
    },
    detected_issues: status === "RECUSADA" ? [] : issues,
    needs_retake: needsRetake,
    retake_reason: retakeReason,
    retake_instruction: retakeInstruction,
    user_friendly_message: friendlyMessage,
    summary: `${status === "APROVADA" ? "✔ Aprovada" : status === "APROVADA_COM_ALERTA" ? "⚠ Aprovada com ressalva" : "✘ Recusada"} — ${friendlyMessage}`,
  };
}

function goodScores(h: number): PhotoScores {
  return {
    topic_match: 80 + (h % 15),
    coverage: 80 + (h % 12),
    quality: 82 + (h % 13),
    defect_visibility: 78 + (h % 18),
    omission_risk: 10 + (h % 15),
    overall: 82 + (h % 12),
  };
}

function alertScores(topicOrCoverage: "topic" | "coverage", h: number): PhotoScores {
  const base = 55 + (h % 18);
  return {
    topic_match: topicOrCoverage === "topic" ? base : 80 + (h % 10),
    coverage: topicOrCoverage === "coverage" ? base : 80 + (h % 10),
    quality: 70 + (h % 15),
    defect_visibility: 55 + (h % 20),
    omission_risk: 35 + (h % 20),
    overall: 63 + (h % 12),
  };
}

function refuseScores(reason: "topic" | "coverage" | "quality", h: number): PhotoScores {
  return {
    topic_match: reason === "topic" ? 20 + (h % 25) : 82 + (h % 10),
    coverage: reason === "coverage" ? 18 + (h % 22) : 80 + (h % 10),
    quality: reason === "quality" ? 28 + (h % 15) : 75 + (h % 10),
    defect_visibility: reason === "quality" ? 20 + (h % 15) : 35 + (h % 20),
    omission_risk: 70 + (h % 25),
    overall: 22 + (h % 20),
  };
}

function goodQuality(): PhotoAnalysis["quality"] {
  return { blur: "BAIXA", lighting: "BOA", distance: "ADEQUADA", framing: "COMPLETA" };
}

function alertQuality(issue: "framing" | "lighting" | "distance"): PhotoAnalysis["quality"] {
  return {
    blur: "BAIXA",
    lighting: issue === "lighting" ? "MEDIA" : "BOA",
    distance: issue === "distance" ? "MUITO_PERTO" : "ADEQUADA",
    framing: issue === "framing" ? "PARCIAL" : "COMPLETA",
  };
}

function badQuality(issue: "blur" | "lighting" | "distance" | "wrong"): PhotoAnalysis["quality"] {
  return {
    blur: issue === "blur" ? "ALTA" : "BAIXA",
    lighting: issue === "lighting" ? "RUIM" : "MEDIA",
    distance: issue === "distance" ? "MUITO_PERTO" : "ADEQUADA",
    framing: issue === "wrong" ? "PARCIAL" : "CORTADA",
  };
}

// ---- Public mock entry point ----
export function analyzePhotoMock(input: AnalyzePhotoInput): PhotoAnalysis {
  const name = (input.fileName || "").toLowerCase().replace(/[\s-]/g, "_");
  const region = (input.requestedRegion || input.expectedRegion || "").trim();
  const h = hashString(name + region);
  const bucket = regionBucket(region);

  // ── 1. Quality rejection keywords (any region) ─────────────────────────
  if (/(borrad|blur)/.test(name)) {
    return buildResult(
      "RECUSADA",
      { ...refuseScores("quality", h), quality: 22 + (h % 15) },
      { blur: "ALTA", lighting: "MEDIA", distance: "ADEQUADA", framing: "PARCIAL" },
      { what_was_requested: region, what_image_shows: "Imagem borrada", missing_elements: ["Nitidez mínima para avaliação"], why_it_passed_or_failed: "Imagem borrada impossibilita qualquer análise." },
      region, "imagem borrada",
      [], "Imagem borrada",
      "Mantenha o celular firme, toque na tela para focar e aguarde o foco antes de capturar.",
      "Esta foto foi recusada porque a imagem está borrada e não permite análise.",
      h
    );
  }

  if (/(escur|dark)/.test(name)) {
    return buildResult(
      "RECUSADA",
      { ...refuseScores("quality", h), quality: 25 + (h % 12) },
      { blur: "BAIXA", lighting: "RUIM", distance: "ADEQUADA", framing: "PARCIAL" },
      { what_was_requested: region, what_image_shows: "Ambiente muito escuro", missing_elements: ["Iluminação adequada"], why_it_passed_or_failed: "Foto muito escura impossibilita identificar detalhes." },
      region, "ambiente muito escuro",
      [], "Iluminação insuficiente",
      "Acenda todas as luzes do ambiente, abra as cortinas e refaça a foto com mais claridade.",
      "Esta foto foi recusada porque o ambiente está escuro demais para análise.",
      h
    );
  }

  if (/(errad|wrong)/.test(name)) {
    return buildResult(
      "RECUSADA",
      refuseScores("topic", h),
      badQuality("wrong"),
      {
        what_was_requested: region,
        what_image_shows: "Outra região ou cômodo diferente do solicitado",
        missing_elements: [`A região "${region}" não está visível`],
        why_it_passed_or_failed: "A imagem não corresponde à região solicitada.",
      },
      region, "região incorreta",
      [], "Região incorreta",
      `Verifique o cômodo e a região solicitados e fotografe exatamente "${region}".`,
      `Esta foto foi recusada porque o conteúdo não corresponde a "${region}".`,
      h
    );
  }

  // ── 2. Topic-mismatch rejections (region-aware) ──────────────────────────

  // "Visão geral" + close/perto/canto/cortada
  if (bucket === "GERAL" && /(perto|close|cortada|canto|detalhe)/.test(name)) {
    return buildResult(
      "RECUSADA",
      refuseScores("topic", h),
      badQuality("distance"),
      {
        what_was_requested: `Visão geral do cômodo: "${region}"`,
        what_image_shows: "Fragmento ou detalhe de parte do cômodo",
        missing_elements: ["Visão do piso", "Pelo menos 2 paredes", "Teto ou parte superior", "Profundidade do ambiente"],
        why_it_passed_or_failed: "A imagem está muito próxima e mostra apenas parte do ambiente.",
      },
      region, "fragmento do cômodo",
      [], "Foto muito próxima para visão geral",
      "Afaste-se até a entrada ou canto oposto do cômodo e fotografe na horizontal, mostrando piso, duas paredes, janela e parte do teto.",
      "Esta foto foi recusada porque mostra apenas parte do ambiente. Para visão geral, é necessário mostrar piso, duas paredes, profundidade e, se possível, janela ou porta.",
      h
    );
  }

  // "Teto" + piso/chão/rodapé
  if (bucket === "TETO" && /(piso|chao|chão|rodape|rodapé|floor)/.test(name)) {
    return buildResult(
      "RECUSADA",
      refuseScores("topic", h),
      { blur: "BAIXA", lighting: "MEDIA", distance: "MUITO_LONGE", framing: "PARCIAL" },
      {
        what_was_requested: "Teto do cômodo",
        what_image_shows: "Piso ou rodapé",
        missing_elements: ["O teto deve ser o elemento principal", "Cantos superiores", "Luminária (se existir)"],
        why_it_passed_or_failed: "A imagem mostra o piso, mas o teto foi solicitado.",
      },
      region, "piso",
      [], "Região incorreta — piso fotografado em vez de teto",
      "Aponte a câmera para CIMA e fotografe o teto do cômodo, mostrando a maior área possível.",
      "Esta foto foi recusada porque mostra o piso — a solicitação era o teto. Aponte a câmera para cima.",
      h
    );
  }

  // "Piso" + teto/parede
  if (bucket === "PISO" && /(teto|parede|ceiling|wall)/.test(name)) {
    return buildResult(
      "RECUSADA",
      refuseScores("topic", h),
      { blur: "BAIXA", lighting: "MEDIA", distance: "MUITO_LONGE", framing: "PARCIAL" },
      {
        what_was_requested: "Piso do cômodo",
        what_image_shows: "Parede ou teto",
        missing_elements: ["Área ampla do piso", "Continuidade do material", "Rodapés como referência"],
        why_it_passed_or_failed: "A imagem não mostra o piso solicitado.",
      },
      region, "parede ou teto",
      [], "Região incorreta — parede/teto fotografado em vez do piso",
      "Aponte a câmera para BAIXO e fotografe uma área ampla do piso, mostrando a continuidade do material e os rodapés.",
      "Esta foto foi recusada porque não mostra o piso. Aponte a câmera para baixo e fotografe o chão do cômodo.",
      h
    );
  }

  // "Piso" + close de rodapé → APROVADA_COM_ALERTA
  if (bucket === "PISO" && /(rodape_close|rodapé_close|close_rodape)/.test(name)) {
    return buildResult(
      "APROVADA_COM_ALERTA",
      alertScores("coverage", h),
      alertQuality("framing"),
      {
        what_was_requested: "Piso — área ampla com continuidade do material",
        what_image_shows: "Pequena área próxima ao rodapé",
        missing_elements: ["Continuidade do piso", "Área ampla suficiente para avaliação"],
        why_it_passed_or_failed: "A imagem mostra apenas a região próxima ao rodapé, cobertura insuficiente.",
      },
      region, "área parcial do piso — próximo ao rodapé",
      [], "",
      "Afaste-se e fotografe uma área maior do piso, mostrando continuidade do material e pelo menos dois cantos do rodapé como referência.",
      "Foto aceita parcialmente — mostra apenas uma pequena região próxima ao rodapé. Para avaliação completa, mostre uma área maior do piso.",
      h
    );
  }

  // "Tomada/Interruptor" + visão geral → RECUSADA ou ALERT
  if ((bucket === "TOMADA" || bucket === "INTERRUPTOR") && /(geral|quarto_geral|sala_geral|ampla|panoram)/.test(name)) {
    const isFullRefuse = /(quarto_geral|sala_geral|geral_quarto)/.test(name);
    const status: PhotoStatus = isFullRefuse ? "RECUSADA" : "APROVADA_COM_ALERTA";
    const itemName = bucket === "TOMADA" ? "tomadas" : "interruptores";
    return buildResult(
      status,
      isFullRefuse ? refuseScores("coverage", h) : alertScores("topic", h),
      isFullRefuse ? badQuality("distance") : alertQuality("distance"),
      {
        what_was_requested: `${bucket === "TOMADA" ? "Tomadas" : "Interruptores"} — item claramente visível`,
        what_image_shows: "Visão geral do cômodo sem foco nas tomadas/interruptores",
        missing_elements: [`${bucket === "TOMADA" ? "Tomada" : "Interruptor"} claramente visível`, "Estado físico avaliável (placa, queima, encaixe)"],
        why_it_passed_or_failed: `A imagem mostra o cômodo em geral, mas não permite avaliar ${itemName} claramente.`,
      },
      region, "visão geral sem foco no item",
      [],
      isFullRefuse ? `Imagem geral sem detalhe de ${itemName}` : "",
      `Aproxime-se e fotografe diretamente a(s) ${itemName}, com o item ocupando a maior parte da imagem. Mostre a placa completa e a parede ao redor.`,
      `${isFullRefuse ? "Esta foto foi recusada porque" : "Foto aceita com ressalva:"} a imagem mostra o cômodo, mas não permite avaliar claramente ${itemName}.`,
      h
    );
  }

  // "Armário" + visão geral → RECUSADA
  if (bucket === "ARMARIO" && /(geral|quarto_geral|ampla|panoram)/.test(name)) {
    return buildResult(
      "RECUSADA",
      refuseScores("coverage", h),
      badQuality("distance"),
      {
        what_was_requested: "Armário — portas, puxadores e estado geral",
        what_image_shows: "Visão geral do cômodo sem foco no armário",
        missing_elements: ["Armário visível como elemento principal", "Portas e puxadores avaliáveis"],
        why_it_passed_or_failed: "A imagem mostra o cômodo em geral sem destaque para o armário.",
      },
      region, "visão geral sem foco no armário",
      [], "Armário não é o elemento principal",
      "Aproxime-se e fotografe diretamente o armário, mostrando todas as portas, puxadores e seu estado geral.",
      "Esta foto foi recusada porque mostra o cômodo em geral e não permite avaliar o armário. Fotografe diretamente o armário.",
      h
    );
  }

  // ── 3. Defect keywords → APROVADA_COM_ALERTA + issue ───────────────────
  for (const [key, info] of Object.entries(ISSUE_LIBRARY)) {
    if (name.includes(key)) {
      return buildResult(
        "APROVADA_COM_ALERTA",
        { ...goodScores(h), omission_risk: 35 + (h % 20) },
        goodQuality(),
        {
          what_was_requested: region,
          what_image_shows: `${region} com defeito visível: ${info.issue_type.toLowerCase()}`,
          missing_elements: [],
          why_it_passed_or_failed: `Foto válida para vistoria. Defeito detectado: ${info.issue_type.toLowerCase()}.`,
        },
        region, region,
        [
          {
            issue_type: info.issue_type,
            description: info.description,
            severity: info.severity,
            confidence: 70 + (h % 25),
            location_in_image: ["canto superior", "centro", "rodapé", "lateral"][h % 4],
            evidence: info.evidence,
            possible_responsibility_initial: "PRE_EXISTENTE_NA_VISTORIA_INICIAL",
          },
        ],
        "", "",
        `Foto aceita. Defeito registrado: ${info.issue_type.toLowerCase()} (severidade ${info.severity.toLowerCase()}).`,
        h
      );
    }
  }

  // ── 4. Explicit approval keywords ──────────────────────────────────────
  if (/(^|_)(ok|boa|aprov|good|geral|ampla|quarto_completo|completa|aprovada)(_|$)/.test(name)) {
    return buildResult(
      "APROVADA",
      goodScores(h),
      goodQuality(),
      {
        what_was_requested: region,
        what_image_shows: `${region} — visão adequada para vistoria`,
        missing_elements: [],
        why_it_passed_or_failed: "Foto com boa cobertura, nitidez e iluminação adequada.",
      },
      region, region,
      [], "", "",
      `A foto mostra a região "${region}" com boa cobertura e qualidade adequada para vistoria.`,
      h
    );
  }

  // ── 5. Hash-based fallback ──────────────────────────────────────────────
  const bucket10 = h % 10;

  if (bucket10 < 7) {
    // 70% APROVADA
    return buildResult(
      "APROVADA",
      goodScores(h),
      goodQuality(),
      {
        what_was_requested: region,
        what_image_shows: `${region} — imagem válida`,
        missing_elements: [],
        why_it_passed_or_failed: "Boa cobertura, nitidez e iluminação adequadas.",
      },
      region, region,
      [], "", "",
      `A imagem é válida para vistoria de "${region}". Nenhum defeito detectado.`,
      h
    );
  }

  if (bucket10 < 9) {
    // 20% APROVADA_COM_ALERTA
    return buildResult(
      "APROVADA_COM_ALERTA",
      alertScores("coverage", h),
      alertQuality("framing"),
      {
        what_was_requested: region,
        what_image_shows: `${region} — parcialmente enquadrado`,
        missing_elements: ["Enquadramento mais completo seria ideal"],
        why_it_passed_or_failed: "Enquadramento parcial limita a avaliação, mas a região está visível.",
      },
      region, region,
      [], "",
      "Afaste-se um pouco e reencadre para mostrar a região completa, sem cortar as bordas.",
      `Foto aceita com ressalva — enquadramento parcial de "${region}". Uma foto mais aberta seria ideal.`,
      h
    );
  }

  // 10% RECUSADA genérico
  return buildResult(
    "RECUSADA",
    refuseScores("quality", h),
    { blur: "MEDIA", lighting: "RUIM", distance: "MUITO_LONGE", framing: "PARCIAL" },
    {
      what_was_requested: region,
      what_image_shows: "Imagem com qualidade insuficiente",
      missing_elements: ["Iluminação adequada", "Distância correta", "Nitidez mínima"],
      why_it_passed_or_failed: "Qualidade insuficiente (iluminação ruim + distância inadequada).",
    },
    region, "imagem com baixa qualidade",
    [], "Qualidade insuficiente",
    "Melhore a iluminação do ambiente, ajuste a distância para enquadrar a região completa e fotografe na horizontal.",
    `Esta foto foi recusada por qualidade insuficiente. Ajuste a iluminação e a distância antes de tirar outra foto de "${region}".`,
    h
  );
}

// ============================================================================
// Comparison mock (final vs initial) — /api/compare-inspection
// ============================================================================
export interface CompareInput {
  initialFileName?: string;
  finalFileName?: string;
  initialIssues: { issue_type: string; severity: Severity }[];
  room: string;
  region: string;
  legalContext: string;
}

const NEW_DAMAGE_LIBRARY = [
  {
    issue_type: "Furo na parede",
    description: "Novo furo identificado na parede, ausente na vistoria inicial.",
    severity: "BAIXA" as Severity,
    responsibility: "INQUILINO" as Responsibility,
    responsibility_reason:
      "Furos de fixação são compatíveis com uso e instalação de objetos pelo inquilino.",
  },
  {
    issue_type: "Vidro quebrado",
    description: "Vidro da janela trincado, não presente na entrada.",
    severity: "ALTA" as Severity,
    responsibility: "INQUILINO" as Responsibility,
    responsibility_reason:
      "Quebra de vidro normalmente decorre de impacto durante o uso do imóvel.",
  },
  {
    issue_type: "Infiltração agravada",
    description: "Mancha de infiltração agravada em relação à vistoria inicial.",
    severity: "ALTA" as Severity,
    responsibility: "PROPRIETARIO" as Responsibility,
    responsibility_reason:
      "Infiltrações e vícios estruturais tendem a ser de responsabilidade do proprietário.",
  },
];

export function compareInspectionMock(input: CompareInput): ComparisonResult {
  const h = hashString((input.finalFileName || "") + input.region);
  const finalName = (input.finalFileName || "").toLowerCase();

  const finalProblems: string[] = [];
  let finalAcceptable = true;
  if (finalName.includes("borrad") || finalName.includes("escur")) {
    finalAcceptable = false;
    finalProblems.push("Qualidade da foto final insuficiente para comparação.");
  }

  const sameRegionConfidence = finalName.includes("errad") ? 35 : 80 + (h % 18);

  const issues: ComparisonResult["issues"] = [];

  for (const init of input.initialIssues) {
    const status: ComparisonStatus = h % 3 === 0 ? "AGRAVADO" : "PRE_EXISTENTE";
    issues.push({
      issue_type: init.issue_type,
      comparison_status: status,
      description:
        status === "AGRAVADO"
          ? `${init.issue_type} já existia na entrada e apresenta agravamento.`
          : `${init.issue_type} já constava na vistoria inicial (pré-existente).`,
      severity: init.severity,
      visual_evidence: "Comparação lado a lado das imagens inicial e final.",
      responsibility: status === "AGRAVADO" ? "INQUILINO" : "PROPRIETARIO",
      responsibility_reason:
        status === "AGRAVADO"
          ? "Agravamento durante a locação sugere responsabilidade do inquilino."
          : "Defeito pré-existente registrado na entrada — não atribuível ao inquilino.",
      legal_basis: deriveLegalBasis(input.legalContext, status),
      confidence: 72 + (h % 22),
    });
  }

  const introducesNew =
    finalName.includes("dano") ||
    finalName.includes("furo") ||
    finalName.includes("rachadura") ||
    finalName.includes("vidro") ||
    h % 2 === 0;

  if (introducesNew && finalAcceptable) {
    const dmg = NEW_DAMAGE_LIBRARY[h % NEW_DAMAGE_LIBRARY.length];
    issues.push({
      issue_type: dmg.issue_type,
      comparison_status: dmg.responsibility === "PROPRIETARIO" ? "AGRAVADO" : "NOVO",
      description: dmg.description,
      severity: dmg.severity,
      visual_evidence: "Elemento presente na foto final e ausente na inicial.",
      responsibility: dmg.responsibility,
      responsibility_reason: dmg.responsibility_reason,
      legal_basis: deriveLegalBasis(input.legalContext, "NOVO"),
      confidence: 68 + (h % 25),
    });
  }

  const overall = finalAcceptable ? Math.min(98, 70 + (h % 25)) : 45 + (h % 10);
  const hasCritical = issues.some((i) => i.severity === "CRITICA" && i.confidence < 70);
  const lowConfidence = overall < 80 || sameRegionConfidence < 80;
  const canSkip = finalAcceptable && !lowConfidence && !hasCritical;

  return {
    same_region_confidence: sameRegionConfidence,
    final_photo_quality: { is_acceptable: finalAcceptable, problems: finalProblems },
    comparison_summary: finalAcceptable
      ? `Comparação concluída para ${input.region} (${input.room}). ${issues.length} item(ns) avaliado(s).`
      : `Não foi possível comparar com segurança ${input.region}: qualidade da foto final insuficiente.`,
    issues,
    overall_confidence: overall,
    can_skip_presential_visit: canSkip,
    presential_visit_reason: canSkip
      ? "Alta confiança na comparação e nas evidências; visita presencial dispensável."
      : "Confiança insuficiente ou pendências detectadas; recomenda-se conferência presencial.",
    recommended_actions: finalAcceptable
      ? ["Validar classificação de responsabilidade com as partes.", "Anexar comparativo ao relatório final."]
      : ["Solicitar nova foto final da região com melhor qualidade."],
  };
}

function deriveLegalBasis(context: string, status: ComparisonStatus): string {
  const ctx = (context || "").trim();
  if (!ctx) return "Lei 8.245/1991 (Lei do Inquilinato), arts. 22 e 23.";
  if (status === "PRE_EXISTENTE")
    return "Defeitos pré-existentes não são atribuíveis ao inquilino (art. 22, Lei 8.245/1991).";
  return "Regras aplicadas conforme contexto legal configurado nas Configurações.";
}
