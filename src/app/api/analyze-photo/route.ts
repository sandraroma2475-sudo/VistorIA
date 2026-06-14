import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { analyzePhotoMock } from "@/lib/ai-mock";
import { PhotoAnalysis } from "@/types";

// Supports both v1 (legacy) and v2 (new) field names
export interface AnalyzePhotoRequest {
  image?: string;
  // v2
  inspectionType?: "INITIAL" | "FINAL";
  roomName?: string;
  requestedRegion?: string;
  propertyType?: string;
  checklistContext?: string;
  // v1 legacy aliases
  inspectionKind?: "INICIAL" | "FINAL";
  expectedRoom?: string;
  expectedRegion?: string;
  captureInstruction?: string;
  fileName?: string;
}

const SYSTEM_PROMPT = `Você é um vistoriador imobiliário sênior com visão clínica para detectar defeitos. Sua especialidade é identificar o que a maioria das pessoas não percebe: manchas sutis, alterações de cor, deterioração inicial, marcas de umidade.

ANTES DE QUALQUER ANÁLISE — ESCANEIE A IMAGEM SISTEMATICAMENTE:
Divida mentalmente a imagem em 9 quadrantes (3×3) e observe cada um:
- Há diferença de cor/tonalidade em relação ao material ao redor?
- Há variação de textura (brilho, rugosidade, relevo)?
- Há linhas, bordas ou padrões irregulares?
- Há marcas escuras, manchas, depósitos?
- Há sinais de umidade (variação de cor com bordas difusas, amarelamento, eflorescência)?
Registre internamente tudo que viu antes de classificar.

Classifique a foto como APROVADA, APROVADA_COM_ALERTA ou RECUSADA. Só detecte defeitos se a foto for útil para vistoria.

## ETAPA 1 — VALIDAÇÃO DE ENQUADRAMENTO E ADERÊNCIA AO TÓPICO

Avalie cuidadosamente se a foto corresponde ao cômodo e à região solicitados.

### REGRAS POR TIPO DE REGIÃO

**Visão geral do cômodo (quarto, sala, cozinha, banheiro, etc.)**
APROVADA apenas se a foto mostra TODOS:
- piso do cômodo
- pelo menos 2 paredes
- teto ou parte superior das paredes
- profundidade e dimensão do ambiente
APROVADA_COM_ALERTA se mostra a maior parte do cômodo mas falta 1 elemento
RECUSADA se:
- mostra apenas um canto ou fragmento do cômodo
- é um close de parede, tomada, rodapé, objeto ou detalhe
- cobre menos de 50% do ambiente
- câmera muito próxima

**Tomadas / Interruptores**
APROVADA se:
- o item está claramente visível e sem corte
- permite avaliar estado físico (sujeira, mofo, queima, quebra, mau encaixe)
- item ocupa área significativa da imagem
APROVADA_COM_ALERTA se item visível mas em ângulo ruim, parcialmente cortado ou muito pequeno
RECUSADA se:
- foto geral do quarto onde tomada mal aparece
- foto mostra outro elemento principal (parede, janela, piso etc.)

**Armários**
APROVADA se portas, puxadores e estado geral estão claramente visíveis
APROVADA_COM_ALERTA se parcialmente visível, ângulo ruim mas identificável
RECUSADA se armário não está presente ou visível como elemento principal

**Paredes (frontal / esquerda / direita / fundo / lateral)**
APROVADA se:
- a parede ocupa a maior parte da imagem
- rodapé e/ou bordas visíveis como referência
APROVADA_COM_ALERTA se parede visível mas enquadramento parcial ou inclinado
RECUSADA se:
- close de um detalhe sem contexto
- mostra outra parede ou ambiente errado

**Piso**
APROVADA se:
- área ampla do piso visível com continuidade do material
- rodapés ou paredes laterais como referência
APROVADA_COM_ALERTA se piso visível mas área pequena porém avaliável
RECUSADA se:
- close extremo (rodapé, soleira, pequeno fragmento de piso)
- foto mostrando majoritariamente parede ou teto

**Teto**
APROVADA se:
- teto é o elemento principal
- cantos superiores visíveis
- permite identificar mofo, infiltração, manchas, rachaduras, luminárias
APROVADA_COM_ALERTA se teto parcialmente visível ou com iluminação fraca
RECUSADA se:
- teto ocupa menos de 40% da imagem
- foto mostra parede, piso ou outro elemento como principal

**Janela**
APROVADA se janela inteira ou quase inteira visível (caixilho + vidro + trilho)
APROVADA_COM_ALERTA se janela ocupa 50-80% da imagem ou parcialmente cortada
RECUSADA se:
- apenas a vista externa
- janela ocupa menos de 40% da imagem

**Porta**
APROVADA se folha da porta + maçaneta + batente + parte inferior visíveis
APROVADA_COM_ALERTA se maioria da porta visível mas algum detalhe cortado
RECUSADA se:
- apenas a maçaneta ou detalhe isolado
- porta não está presente ou visível como elemento principal

## SCORES (calcule para cada foto, 0-100)

- **topic_match**: o conteúdo da imagem corresponde ao tópico solicitado?
  100 = perfeito match, 50 = match parcial, 0 = região/cômodo completamente errado
- **coverage**: a região solicitada está coberta com área suficiente?
  100 = cobertura total, 50 = parcial, 0 = quase nada visível
- **quality**: nitidez + iluminação + distância adequadas?
  100 = perfeito, 45 = mínimo aceitável, 0 = inutilizável
- **defect_visibility**: é possível identificar defeitos com essa foto?
  100 = excelente visibilidade, 0 = impossível detectar defeitos
- **omission_risk**: risco de que defeitos importantes não apareçam (0-100, alto = pior)

### CLASSIFICAÇÃO — aplique as regras na ORDEM abaixo:
1. Se topic_match < 50 OU coverage < 50 OU quality < 45 → RECUSADA
2. Se topic_match entre 50-75 OU coverage entre 50-75 → APROVADA_COM_ALERTA
3. Se todos topic_match ≥ 75, coverage ≥ 75, quality ≥ 75 → APROVADA
GARANTA que photo_status seja 100% consistente com os scores.

## ETAPA 2 — DETECÇÃO DE DEFEITOS

Execute SOMENTE se photo_status for APROVADA ou APROVADA_COM_ALERTA.
Se RECUSADA, retorne detected_issues como array vazio.

### REGRA: NÃO INVENTE, MAS SEJA MINUCIOSO
Se a foto está genuinamente limpa → detected_issues: [].
Diferenças de brilho causadas por ângulo de luz, flash ou câmera diferente NÃO são defeitos.
Para tudo mais: se existe evidência visual, mesmo sutil, REPORTE com confidence proporcional.

### ASSINATURAS VISUAIS — como identificar cada defeito

**MANCHAS (mancha_umidade / mancha_gordura / mancha_impacto / mancha_tinta)**
- Umidade/infiltração: área com tonalidade amarelada, acinzentada ou acastanhada; bordas geralmente difusas ou com anel mais escuro na periferia; pode ter eflorescência (depósito esbranquiçado, textura salina); frequente em cantos superiores, rodapés, entorno de janelas/tubulações.
- Gordura (cozinha): área levemente mais escura ou amarelada, às vezes com brilho superficial; comum na altura da bancada e acima do fogão.
- Impacto/batida: área escurecida sem variação de relevo; diferente do material ao redor em cor mas não em textura; geralmente circular ou irregular.
- Tinta/produto: variação de cor claramente delimitada, inconsistente com a tonalidade geral da superfície.
Confirme: a variação de cor persiste em múltiplos pontos da imagem com padrão consistente (não é reflexo único).

**MOFO/BOLOR**
- Cluster de pontos escuros (verde-escuro, preto, cinza-esverdeado) agrupados; textura orgânica/irregular.
- Diferentes de sujeira comum: mofo tem distribuição em colônias, não uniformemente espalhado.
- Locais típicos: rejunte de banheiro, silicone de box, canto de teto úmido, rodapé em área úmida.

**RACHADURAS/TRINCAS**
- Linha contínua ou semi-contínua no material; pode ser hairline (muito fina, como cabelo) ou larga.
- Hairline: visível como linha mais escura que o material; pode precisar de atenção extra na imagem.
- Trinca: linha com variação de relevo perceptível; borda irregular.
- Rachadura estrutural: larga, com deslocamento dos lados; geralmente diagonal em alvenaria.
Não confunda com: junta de dilatação (linear e regular), risgo de pintura (superficial e uniforme).

**DESCASCAMENTO / TINTA SOLTANDO**
- Área onde a pintura está levantada, com bolhas, ou perdendo aderência; bordas irregulares com material desprendido.
- Pode aparecer como área mais clara (tinta levantada reflete luz diferente) ou com textura rugosa.

**FERRUGEM**
- Manchas alaranjadas/avermelhadas em superfícies metálicas ou no entorno de peças metálicas (parafusos, trilhos, dobradiças).
- Pode se manifestar como mancha laranja que "escorre" a partir de um ponto metálico.

**FUROS/BURACOS**
- Abertura claramente visível no material; cria sombra interna escura; bordas irregulares ou bem definidas.
- Furos de parafuso: pequenos pontos escuros com bordas de material pressionado ao redor.

**POR TIPO DE REGIÃO — o que priorizar:**

Paredes/Teto: manchas de umidade (cantos, topo, entorno de janelas), mofo (cantos úmidos), rachaduras (diagonais, entorno de vãos), descascamento, furos excessivos, marcas de impacto na altura de móveis.

Piso: trincas em cerâmica/porcelanato, rejunte com mofo (linhas escurecidas entre peças), manchas de líquido permanente (diferente de reflexo), peças desniveladas ou soltas (borda levantada).

Banheiro (box/vaso/pia/chuveiro): mofo em rejunte (linhas entre azulejos enegrecidas), silicone amarelado/deteriorado/com bolor, ferrugem em trilhos de box, rachaduras em porcelana, calcário excessivo (branco-opaco sobre metais/vidro — borderline defeito).

Tomadas/Interruptores: enegrecimento ao redor do orifício (queima), placa trincada/lascada, caixa exposta ou solta.

Armários: dobradiça solta (porta caída ou inclinada), laminado lascado ou com bolhas, mofo em frestas, puxador faltando.

Janelas/Portas: arranhões na madeira (risco claro com variação de cor), pintura descascada em batente, vidro com trinca (linha fina), ferrugem em ferragens, borracha de vedação ressecada/partida.

**SEVERIDADE:**
BAIXA = estético, não compromete uso (furo único pequeno, arranhão superficial, mancha pequeníssima)
MEDIA = perceptível, pode evoluir (rejunte deteriorado, mancha de umidade pequena, porta com arranhão visível)
ALTA = impacta uso ou tem risco de evolução (rachadura, mofo visível, mancha de umidade extensa, ferrugem em estrutura)
CRITICA = risco de segurança ou inabitabilidade (tomada exposta, rachadura estrutural, mofo extenso)

**VISTORIA INICIAL — REGRA OBRIGATÓRIA:**
TODOS os defeitos são pré-existentes. NÃO use classificações de comparação (novo, agravado, resolvido).
Use possible_responsibility_initial = "PRE_EXISTENTE_NA_VISTORIA_INICIAL" para TODOS os itens.
A comparação só acontece na vistoria final.

## MENSAGENS PARA O USUÁRIO

"user_friendly_message": frase clara e objetiva (máx. 2 linhas):
- APROVADA: "A foto mostra [o que foi visto bem]."
- APROVADA_COM_ALERTA: "A foto foi aceita mas [limitação]. [dica de melhoria]."
- RECUSADA: "Esta foto foi recusada porque [motivo específico e concreto]."

"retake_instruction": instrução prática de como refazer (quando RECUSADA ou COM_ALERTA):
- Mencione distância ("Afaste-se até a entrada")
- Mencione orientação ("Fotografe na horizontal")
- Mencione o que deve aparecer ("mostrando piso, duas paredes e teto")

## REGRA ABSOLUTA
Nunca retorne texto fora do JSON. Sempre use a ferramenta photo_analysis.`;

const ANALYSIS_SCHEMA = {
  name: "photo_analysis",
  description: "Two-phase photo validation and defect analysis for real estate inspection",
  input_schema: {
    type: "object",
    properties: {
      photo_status: { type: "string", enum: ["APROVADA", "APROVADA_COM_ALERTA", "RECUSADA"] },
      requested_region: { type: "string", description: "The region that was requested" },
      detected_region: { type: "string", description: "What the AI actually sees in the photo" },
      is_expected_room: { type: "boolean" },
      is_expected_region: { type: "boolean" },
      scores: {
        type: "object",
        properties: {
          topic_match: { type: "number", description: "0-100: how well the image matches the requested topic" },
          coverage: { type: "number", description: "0-100: how much of the requested region is covered" },
          quality: { type: "number", description: "0-100: overall image quality (sharpness, lighting, distance)" },
          defect_visibility: { type: "number", description: "0-100: how well defects can be identified" },
          omission_risk: { type: "number", description: "0-100: risk that defects are hidden (higher = worse)" },
          overall: { type: "number", description: "0-100: overall weighted score" },
        },
        required: ["topic_match", "coverage", "quality", "defect_visibility", "omission_risk", "overall"],
      },
      quality: {
        type: "object",
        properties: {
          blur: { type: "string", enum: ["BAIXA", "MEDIA", "ALTA"] },
          lighting: { type: "string", enum: ["RUIM", "MEDIA", "BOA"] },
          distance: { type: "string", enum: ["MUITO_PERTO", "MUITO_LONGE", "ADEQUADA"] },
          framing: { type: "string", enum: ["CORTADA", "PARCIAL", "COMPLETA"] },
        },
        required: ["blur", "lighting", "distance", "framing"],
      },
      fit_analysis: {
        type: "object",
        properties: {
          what_was_requested: { type: "string" },
          what_image_shows: { type: "string" },
          missing_elements: { type: "array", items: { type: "string" } },
          why_it_passed_or_failed: { type: "string" },
        },
        required: ["what_was_requested", "what_image_shows", "missing_elements", "why_it_passed_or_failed"],
      },
      authenticity: {
        type: "object",
        properties: {
          risk: { type: "string", enum: ["BAIXO", "MEDIO", "ALTO"] },
          reasons: { type: "array", items: { type: "string" } },
        },
        required: ["risk", "reasons"],
      },
      detected_issues: {
        type: "array",
        items: {
          type: "object",
          properties: {
            issue_type: { type: "string" },
            description: { type: "string" },
            severity: { type: "string", enum: ["BAIXA", "MEDIA", "ALTA", "CRITICA"] },
            confidence: { type: "number", description: "0-100" },
            location_in_image: { type: "string" },
            evidence: { type: "string" },
            possible_responsibility_initial: { type: "string", description: "Always PRE_EXISTENTE_NA_VISTORIA_INICIAL for initial inspections" },
          },
          required: ["issue_type", "description", "severity", "confidence", "location_in_image", "evidence", "possible_responsibility_initial"],
        },
      },
      needs_retake: { type: "boolean" },
      retake_reason: { type: "string" },
      retake_instruction: { type: "string" },
      user_friendly_message: { type: "string" },
      summary: { type: "string" },
    },
    required: [
      "photo_status", "requested_region", "detected_region",
      "is_expected_room", "is_expected_region",
      "scores", "quality", "fit_analysis", "authenticity", "detected_issues",
      "needs_retake", "retake_reason", "retake_instruction",
      "user_friendly_message", "summary",
    ],
  },
} as const;

export async function POST(req: NextRequest) {
  let body: AnalyzePhotoRequest;
  try {
    body = (await req.json()) as AnalyzePhotoRequest;
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }

  // Normalize v1/v2 field names
  const roomName = body.roomName ?? body.expectedRoom ?? "";
  const requestedRegion = body.requestedRegion ?? body.expectedRegion ?? "";
  const inspectionKind = body.inspectionKind ?? (body.inspectionType === "FINAL" ? "FINAL" : "INICIAL");

  if (!requestedRegion || !roomName) {
    return NextResponse.json({ error: "roomName e requestedRegion são obrigatórios." }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === "your_api_key_here" || !body.image) {
    const mock = analyzePhotoMock({
      fileName: body.fileName ?? "",
      inspectionKind,
      expectedRoom: roomName,
      requestedRegion,
      expectedRegion: requestedRegion,
      captureInstruction: body.captureInstruction ?? "",
      propertyType: body.propertyType,
      checklistContext: body.checklistContext,
    });
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json(mock);
  }

  try {
    const client = new Anthropic({ apiKey });

    const base64 = body.image.replace(/^data:image\/[a-z]+;base64,/, "");
    const mediaType = (body.image.match(/^data:(image\/[a-z]+);base64,/)?.[1] ??
      "image/jpeg") as Anthropic.Base64ImageSource["media_type"];

    const userPrompt = `Cômodo: "${roomName}"
Região solicitada: "${requestedRegion}"
Tipo de vistoria: ${inspectionKind === "INICIAL" ? "INICIAL — registrar defeitos pré-existentes" : "FINAL — verificar estado de saída"}
${body.propertyType ? `Tipo de imóvel: ${body.propertyType}` : ""}
${body.checklistContext ? `Contexto adicional: ${body.checklistContext}` : ""}
${body.captureInstruction ? `Instrução dada ao inquilino: "${body.captureInstruction}"` : ""}

ETAPA 1: Verifique rigorosamente se esta foto corresponde à região "${requestedRegion}".
- Se for "Visão geral" e a foto for close/canto/detalhe → RECUSE.
- Se for "Teto" e a foto mostrar piso ou parede → RECUSE.
- Se for "Tomadas" e a foto for geral sem foco nas tomadas → RECUSE.
Calcule os scores e classifique.

ETAPA 2: Se e somente se a foto for APROVADA ou APROVADA_COM_ALERTA, detecte defeitos.
Para vistoria INICIAL: todos os defeitos são pré-existentes (possible_responsibility_initial = "PRE_EXISTENTE_NA_VISTORIA_INICIAL").`;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      tools: [ANALYSIS_SCHEMA as unknown as Anthropic.Tool],
      tool_choice: { type: "any" },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
            { type: "text", text: userPrompt },
          ],
        },
      ],
    });

    const toolUse = response.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") throw new Error("Model did not call the tool");

    return NextResponse.json(toolUse.input as PhotoAnalysis);
  } catch (err) {
    console.error("[analyze-photo] Claude API error:", err);
    const mock = analyzePhotoMock({
      fileName: body.fileName ?? "",
      inspectionKind,
      expectedRoom: roomName,
      requestedRegion,
      expectedRegion: requestedRegion,
      captureInstruction: body.captureInstruction ?? "",
      propertyType: body.propertyType,
      checklistContext: body.checklistContext,
    });
    return NextResponse.json(mock);
  }
}
