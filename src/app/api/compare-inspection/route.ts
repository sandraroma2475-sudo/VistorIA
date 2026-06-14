import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { compareInspectionMock } from "@/lib/ai-mock";
import { ComparisonResult, Severity } from "@/types";

export interface CompareInspectionRequest {
  initialPhoto?: { fileName?: string; dataUrl?: string };
  finalPhoto?: { fileName?: string; dataUrl?: string };
  /** Broker-annotated issues for this region in the initial inspection */
  initialIssues: { issue_type: string; severity: Severity; description: string }[];
  /** Broker-annotated issues for this region in the final inspection */
  finalIssues?: { issue_type: string; severity: Severity; description: string }[];
  /** Issues detected by AI in the initial photo analysis */
  initialPhotoIssues?: { issue_type: string; severity: Severity; description: string }[];
  /** Issues detected by AI in the final photo analysis */
  finalPhotoIssues?: { issue_type: string; severity: Severity; description: string }[];
  room: string;
  region: string;
  legalContext: string;
}

const SYSTEM_PROMPT = `Você é um perito de vistorias imobiliárias com visão clínica para mudanças sutis. Analisa fotos INICIAL × FINAL de uma região e classifica o que mudou.

ANTES DE COMPARAR — ESCANEIE CADA FOTO INDIVIDUALMENTE:
Para a foto INICIAL: percorra mentalmente toda a superfície. Identifique cor base, textura, pontos de variação, manchas, marcas, rachaduras existentes.
Para a foto FINAL: repita o mesmo escaneamento. Compare ponto a ponto com o que você memorizou da inicial.
Pergunte-se: "O que está diferente? Algo ficou mais escuro? Apareceu uma linha? Há uma mancha que antes não existia?"
Só depois classifique.

## REGRA DE ESCRITA — OBRIGATÓRIA

**description**: descreva O QUE se vê na foto final — localização e aparência do item. Máx 12 palavras. NUNCA use as palavras: novo, agravado, intensificado, piorou, resolvido, reparado, corrigido, pré-existente, mantido, melhorou. Essas palavras são reservadas para o campo comparison_status. Exemplo correto: "Rachadura diagonal visível no canto superior da parede." Exemplo errado: "Rachadura nova surgiu no canto superior da parede."

**visual_evidence**: uma frase objetiva sobre o que a foto mostra que justifica a classificação. Máx 10 palavras. Sem repetir description.

**comparison_summary**: uma frase curta sobre o estado geral da região. Máx 15 palavras. Sem citar defeitos individuais, sem usar palavras de status.

## REGRA FUNDAMENTAL — NÃO INVENTE PROBLEMAS
Se as fotos mostram a região em bom estado, retorne issues: [].
Só reporte o que é visualmente evidente.

## IGNORE DIFERENÇAS DE ILUMINAÇÃO
Brilho, sombra, temperatura de cor entre fotos NÃO são defeitos.
Se a diferença é explicável por iluminação ou ângulo, IGNORE.

## CLASSIFICAÇÃO DE STATUS (vai no campo comparison_status — não no texto)

**PRE_EXISTENTE**: defeito visível em AMBAS as fotos, sem piora.
**AGRAVADO**: defeito existia e está visivelmente pior na final (área maior, mais profundo).
**NOVO**: ausente na inicial, presente na final. Exija certeza visual.
**RESOLVIDO**: existia na inicial, não aparece na final.
**ALTERACAO_ESTETICA**: mudança cosmética intencional (cor, chuveiro, luminária). Severity sempre BAIXA.
**INDEFINIDO**: qualidade insuficiente para classificar.

## RESPONSABILIDADE

INQUILINO: furos, arranhões, quebras por uso inadequado; manchas; vidros quebrados; agravamento; alterações estéticas não autorizadas.
PROPRIETARIO: infiltração estrutural, problemas elétricos/hidráulicos pré-existentes, rachaduras estruturais naturais.
DESGASTE_NATURAL: pintura desbotada, borracha endurecida, desgaste de piso em área de passagem.
INDEFINIDO: impossível determinar.

## CONFIANÇA
85–99: evidência inequívoca. 60–84: indicações claras com ambiguidade. 40–59: qualidade de imagem difícil. ≤50 quando falta foto → INDEFINIDO.

## FUNDAMENTO LEGAL
Use o contexto fornecido. Sem contexto: Lei 8.245/1991, art. 23 e 22.
ALTERACAO_ESTETICA: art. 23, IV.

## OUTPUT
Responda APENAS com JSON válido no schema especificado.`;

const COMPARE_SCHEMA = {
  name: "comparison_result",
  description: "Structured comparison between initial and final inspection photos",
  input_schema: {
    type: "object",
    properties: {
      same_region_confidence: { type: "number", description: "0-100: confidence both photos show the same region" },
      final_photo_quality: {
        type: "object",
        properties: {
          is_acceptable: { type: "boolean" },
          problems: { type: "array", items: { type: "string" } },
        },
        required: ["is_acceptable", "problems"],
      },
      comparison_summary: { type: "string", description: "Estado geral da região em 1 frase curta (máx 15 palavras). Sem citar defeitos individuais, sem palavras de status." },
      issues: {
        type: "array",
        items: {
          type: "object",
          properties: {
            issue_type: { type: "string", description: "Nome curto do defeito ou alteração (2-4 palavras)" },
            comparison_status: { type: "string", enum: ["PRE_EXISTENTE", "NOVO", "AGRAVADO", "RESOLVIDO", "INDEFINIDO", "ALTERACAO_ESTETICA"] },
            description: { type: "string", description: "O que se vê na foto final. Máx 12 palavras. SEM usar: novo, agravado, resolvido, pré-existente, piorou, melhorou." },
            severity: { type: "string", enum: ["BAIXA", "MEDIA", "ALTA", "CRITICA"] },
            visual_evidence: { type: "string", description: "Evidência visual objetiva. Máx 10 palavras." },
            responsibility: { type: "string", enum: ["INQUILINO", "PROPRIETARIO", "DESGASTE_NATURAL", "INDEFINIDO"] },
            responsibility_reason: { type: "string", description: "Motivo da responsabilidade em 1 frase curta." },
            legal_basis: { type: "string", description: "Artigo de lei aplicável, em no máximo 10 palavras." },
            confidence: { type: "number" },
          },
          required: ["issue_type", "comparison_status", "description", "severity", "visual_evidence", "responsibility", "responsibility_reason", "legal_basis", "confidence"],
        },
      },
      overall_confidence: { type: "number" },
      can_skip_presential_visit: { type: "boolean" },
      presential_visit_reason: { type: "string" },
      recommended_actions: { type: "array", items: { type: "string" } },
    },
    required: ["same_region_confidence", "final_photo_quality", "comparison_summary", "issues", "overall_confidence", "can_skip_presential_visit", "presential_visit_reason", "recommended_actions"],
  },
} as const;

export async function POST(req: NextRequest) {
  let body: CompareInspectionRequest;
  try {
    body = (await req.json()) as CompareInspectionRequest;
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  if (!body.region || !body.room) {
    return NextResponse.json({ error: "room e region são obrigatórios." }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const hasImages = body.initialPhoto?.dataUrl || body.finalPhoto?.dataUrl;

  if (!apiKey || apiKey === "your_api_key_here" || !hasImages) {
    const mock = compareInspectionMock({
      initialFileName: body.initialPhoto?.fileName,
      finalFileName: body.finalPhoto?.fileName,
      initialIssues: body.initialIssues ?? [],
      room: body.room,
      region: body.region,
      legalContext: body.legalContext ?? "",
    });
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json(mock);
  }

  try {
    const client = new Anthropic({ apiKey });

    const imageContent: Anthropic.ImageBlockParam[] = [];

    if (body.initialPhoto?.dataUrl) {
      const base64 = body.initialPhoto.dataUrl.replace(/^data:image\/[a-z]+;base64,/, "");
      const mt = (body.initialPhoto.dataUrl.match(/^data:(image\/[a-z]+);base64,/)?.[1] ?? "image/jpeg") as Anthropic.Base64ImageSource["media_type"];
      imageContent.push({
        type: "image",
        source: { type: "base64", media_type: mt, data: base64 },
      });
    }

    if (body.finalPhoto?.dataUrl) {
      const base64 = body.finalPhoto.dataUrl.replace(/^data:image\/[a-z]+;base64,/, "");
      const mt = (body.finalPhoto.dataUrl.match(/^data:(image\/[a-z]+);base64,/)?.[1] ?? "image/jpeg") as Anthropic.Base64ImageSource["media_type"];
      imageContent.push({
        type: "image",
        source: { type: "base64", media_type: mt, data: base64 },
      });
    }

    const fmt = (items: { issue_type: string; severity: Severity; description: string }[]) =>
      items.length > 0
        ? items.map((i) => `- ${i.issue_type} (${i.severity}): ${i.description}`).join("\n")
        : "Nenhum.";

    const userPrompt = `Região: "${body.region}" — Cômodo: "${body.room}"
${imageContent.length === 2 ? "Primeira imagem = INICIAL (entrada). Segunda imagem = FINAL (saída)." : imageContent.length === 1 ? "Apenas uma foto disponível (final)." : "Nenhuma imagem disponível."}

=== DEFEITOS APONTADOS PELO CORRETOR — VISTORIA INICIAL ===
${fmt(body.initialIssues)}

=== DEFEITOS APONTADOS PELO CORRETOR — VISTORIA FINAL ===
${fmt(body.finalIssues ?? [])}

=== DEFEITOS DETECTADOS PELA IA — FOTO INICIAL ===
${fmt(body.initialPhotoIssues ?? [])}

=== DEFEITOS DETECTADOS PELA IA — FOTO FINAL ===
${fmt(body.finalPhotoIssues ?? [])}

INSTRUÇÕES:
1. Considere TODOS os defeitos acima (corretor + IA) como contexto prioritário, não apenas as fotos.
2. Um defeito presente nas listas da INICIAL mas ausente nas listas da FINAL → RESOLVIDO.
3. Um defeito ausente nas listas da INICIAL mas presente nas listas da FINAL → NOVO.
4. Presente em ambas → compare visualmente para decidir PRE_EXISTENTE ou AGRAVADO.
5. Nunca descarte um defeito já registrado pelo corretor sem justificativa visual clara.
6. Ignore diferenças de iluminação ou ângulo.
7. Mudança cosmética intencional → ALTERACAO_ESTETICA.
8. Se nenhum defeito ativo → issues: [].

Contexto legal: ${body.legalContext || "Lei 8.245/1991, art. 22–23."}

Atribua responsabilidade com fundamento legal apenas quando houver defeito ativo (NOVO, AGRAVADO ou ALTERACAO_ESTETICA).`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      tools: [COMPARE_SCHEMA as unknown as Anthropic.Tool],
      tool_choice: { type: "any" },
      messages: [
        {
          role: "user",
          content: [
            ...imageContent,
            { type: "text", text: userPrompt },
          ],
        },
      ],
    });

    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      throw new Error("Model did not call the tool");
    }

    return NextResponse.json(toolUse.input as ComparisonResult);
  } catch (err) {
    console.error("[compare-inspection] Claude API error:", err);
    const mock = compareInspectionMock({
      initialFileName: body.initialPhoto?.fileName,
      finalFileName: body.finalPhoto?.fileName,
      initialIssues: body.initialIssues ?? [],
      room: body.room,
      region: body.region,
      legalContext: body.legalContext ?? "",
    });
    return NextResponse.json(mock);
  }
}
