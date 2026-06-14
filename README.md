# VistorIA

**Vistorias imobiliárias guiadas, auditáveis e comparáveis com IA.**

Plataforma B2B para imobiliárias e corretores realizarem vistorias **iniciais**
e **finais** com apoio de IA: captura guiada por cômodo, validação de
qualidade/veracidade das imagens, detecção de defeitos, comparação entrada ×
saída, indicação de responsabilidade provável e geração de relatório em PDF.

> _"A vistoria só avança quando a imagem é confiável."_

**Demo ao vivo →** https://vistoria-ai.netlify.app

---

## 🚀 Como rodar o projeto

Pré-requisitos: **Node.js 18+** e **npm**.

```bash
npm install
cp .env.example .env.local   # opcional — sem a chave a IA usa mock
npm run dev
# Abrir http://localhost:3000
```

Build de produção:

```bash
npm run build
npm start
```

---

## 🔑 Contas de demonstração

Os dados são semeados automaticamente no primeiro acesso (localStorage) —
nenhuma conta ou banco de dados externo necessário.

| Perfil | E-mail | Senha |
| ------ | ------ | ----- |
| Corretor da Imobiliária (DEMO) | corretor@imobiliariaalfa.com | 123456 |
| Admin da Imobiliária (DEMO) | admin@imobiliariaalfa.com | 123456 |
| Corretor Independente | solo@vistoriaai.com | 123456 |

O login é **client-side**: a sessão é salva em `localStorage`. Não há backend
de autenticação.

---

## 🧭 Fluxo de vistoria (ponta a ponta)

```
Login → Dashboard → Cadastrar imóvel (gerar checklist padrão)
      → Página do imóvel → Iniciar vistoria INICIAL
      → Capturar fotos por região → Análise da IA (qualidade + defeitos)
      → Relatório inicial
      → Iniciar vistoria FINAL (usa a inicial como referência)
      → Capturar foto final → Comparação inicial × final
      → Responsabilidade provável + recomendação de visita presencial
      → Relatório final → Exportar PDF
      → (Opcional) Premium Vídeo: análise panorâmica simulada
```

### Telas / rotas

| Rota | Descrição |
| ---- | --------- |
| `/login` | Login fake da imobiliária/corretor |
| `/dashboard` | Indicadores + lista de imóveis |
| `/properties/new` | Cadastro de imóvel + checklist padrão |
| `/properties/[id]` | Detalhe do imóvel + vistorias + histórico |
| `/inspections/[id]` | Execução da vistoria (checklist, defeitos, vídeo) |
| `/reports/[id]` | Relatório inicial/final (exportável em PDF) |
| `/settings/legal-rules` | Regras legais usadas na comparação |

---

## 🤖 Como funciona a análise por IA

A captura é **guiada**: cada região tem instruções e a foto só é aprovada
quando a IA valida a imagem. A análise avalia nitidez, iluminação, distância,
enquadramento, correspondência de cômodo/região, risco de veracidade e danos
aparentes, retornando um de três status:

- **APROVADA**
- **APROVADA_COM_ALERTA** (geralmente com defeito detectado)
- **RECUSADA** (com instrução de como refazer)

### Score de completude

```
50%  regiões obrigatórias fotografadas e aprovadas
20%  qualidade média das imagens
20%  cobertura dos cômodos
10%  baixo risco de omissão
```

| Faixa | Classificação |
| ----- | ------------- |
| 90–100 | Vistoria altamente confiável |
| 75–89  | Vistoria aceitável |
| 60–74  | Vistoria com ressalvas |
| < 60   | Vistoria insuficiente |

### Comparação final × inicial

A vistoria final reaproveita o checklist e as fotos da inicial como referência,
mostra as imagens lado a lado e classifica cada item como
`PRE_EXISTENTE | NOVO | AGRAVADO | RESOLVIDO | INDEFINIDO`, indicando a
responsabilidade provável (`INQUILINO | PROPRIETARIO | DESGASTE_NATURAL |
INDEFINIDO`) com base nas **regras legais** configuradas.

A plataforma tenta **dispensar a visita presencial** quando há alta confiança e
recomenda a visita apenas quando: score < 75, confiança < 80, fotos que não
correspondem, defeito crítico com baixa confiança, contestação, suspeita de
omissão ou muitos itens indefinidos.

> A classificação de responsabilidade é **indicativa e não substitui avaliação
> jurídica.**

---

## 🧩 Quais partes são mockadas

Tudo funciona localmente, **sem dependências externas**:

- **Autenticação** → fake, validada contra credenciais fixas (`localStorage`).
- **Persistência** → `localStorage` (sem banco de dados). Dados de exemplo são
  semeados no primeiro acesso.
- **Análise de foto** (`/api/analyze-photo`) → mock determinístico em
  `src/lib/ai-mock.ts`. O resultado é guiado por **palavras-chave no nome do
  arquivo** para a demo:
  - `borrada`, `perto`, `escura`, `errada` → **RECUSADA**
  - `mancha`, `mofo`, `furo`, `rachadura`, `piso`, `tomada` → **defeito detectado**
  - `ok`, `boa`, `aprovada` → **APROVADA**
  - qualquer outro nome → resultado pseudoaleatório controlado (≈60% aprovada,
    20% com alerta, 20% recusada)
- **Comparação** (`/api/compare-inspection`) → mock estruturado em
  `compareInspectionMock`.
- **Premium Vídeo** → processamento e frames **simulados** (sem processamento
  real de vídeo).

---

## 🔌 Onde integrar IA real

As rotas de API já têm o **formato de contrato pronto** para um modelo
multimodal:

- `src/app/api/analyze-photo/route.ts` — bloco marcado
  `// ----- BEGIN: replace with real multimodal model call -----`.
  Envie a imagem (base64) + o contexto da região e mapeie a resposta no tipo
  `PhotoAnalysis`.
- `src/app/api/compare-inspection/route.ts` — envie as duas imagens + o
  contexto legal e mapeie no tipo `ComparisonResult`.

Sugestão: usar um modelo multimodal (ex.: Claude com entrada de imagem) com
saída estruturada (JSON Schema) batendo exatamente nos tipos de `src/types`.

---

## 🗂️ Estrutura de pastas

```
src/
  app/
    login/                 # login fake
    dashboard/             # painel com indicadores
    properties/
      new/                 # cadastro + checklist padrão
      [id]/                # detalhe do imóvel
    inspections/[id]/      # execução da vistoria
    reports/[id]/          # relatório (PDF via window.print)
    settings/legal-rules/  # contexto legal
    api/
      analyze-photo/       # análise de foto (mock multimodal)
      compare-inspection/  # comparação inicial × final (mock)
  components/
    layout/                # app shell, sidebar, logo, page header
    property/              # cards de imóvel
    inspection/            # score, dupla verificação, premium vídeo
    ai/                    # modal de captura + resultado da análise
    ui/                    # primitivos (button, card, badge, dialog, …)
  lib/
    mock-data.ts           # seeds (usuário, imóveis, regras legais)
    checklist.ts           # templates de cômodos/regiões
    scoring.ts             # score de completude + visita presencial
    storage.ts             # camada de persistência (localStorage)
    ai-mock.ts             # motor de IA mockado
    report.ts              # labels e helpers de relatório
    inspection-actions.ts  # criar/iniciar vistorias
    hooks.ts               # reatividade com o store
    utils.ts               # cn(), datas, ids
  types/
    index.ts               # todos os tipos do domínio
```

---

## 🚢 Deploy (Netlify)

O projeto está configurado para Netlify com `@netlify/plugin-nextjs` (suporte
a API Routes / App Router). As variáveis de ambiente devem ser configuradas no
painel do Netlify:

| Variável | Descrição |
| -------- | --------- |
| `ANTHROPIC_API_KEY` | Chave da API Anthropic (opcional — mock ativo sem ela) |

---

## 🛠️ Stack

- **Next.js 15** (App Router) + **React 19**
- **TypeScript**
- **Tailwind CSS** (design system B2B com tokens via CSS variables)
- **Anthropic Claude** (claude-sonnet-4-6) para análise de fotos e comparação
- Componentes próprios no estilo **shadcn/ui** + **lucide-react** (ícones)
- **Netlify** (deploy) + `@netlify/plugin-nextjs`

---

## 💡 Dica para a demo

Ao subir fotos, **renomeie os arquivos** com palavras como `mancha`,
`rachadura`, `borrada` ou `tomada` para forçar resultados específicos da IA e
mostrar todos os caminhos do fluxo (aprovação, alerta, recusa e detecção de
defeito). Use o botão **"Resetar dados"** não é necessário — limpar o
`localStorage` do navegador recria os dados de exemplo.
