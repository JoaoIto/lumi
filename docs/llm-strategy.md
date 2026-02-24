# Estratégia de Extração e Análise via LLM (Faturas Cemig)

Este documento documenta as regras de negócio de extração e o comportamento esperado da Inteligência Artificial visando a precisão absoluta (Zero Alucinações) na leitura das faturas de energia elétrica.

## 1. O Desafio do OCR Tradicional x Visão Computacional (LLM)
Faturas da Cemig sofrem alterações frequentes de layout (quebra de linha, reposicionamento de blocos de energia compensada). O OCR clássico (via coordenadas XY ou Regex) quebra facilmente. O uso de IA com suporte a leitura de imagem nativa (GPT-4o, Gemini 1.5 Pro/Flash) compreende o *contexto semântico* da tabela, entregando resiliência.

## 2. Engenharia de Prompt & JSON Mode (Structured Output)

A API do LLM será configurada em modo **JSON Schema Estrito**. O prompt instruirá o modelo a se comportar como um extrator de contabilidade sênior.

### 2.1 Campos Alvo (Target Schema)

A IA deve extrair EXATAMENTE as seguintes chaves. Todos os números devem ser formatados como Float válido (ex: 1.534,45 -> 1534.45).

```typescript
type LlmInvoiceExtraction = {
  clientNumber: string; // Ex: "7202210726" (ignorar pontos e traços)
  referenceMonth: string; // Ex: "SET/2024" (padronizar sempre em MES/ANO)
  
  // Energia Consumida
  electricalEnergyKwh: number;
  electricalEnergyValue: number;
  
  // Energia SCEE (Sem ICMS)
  sceeEnergyKwh: number;
  sceeEnergyValue: number;
  
  // Energia Compensada (Desconto Geração Distribuída / Solar)
  compensatedEnergyKwh: number;
  compensatedEnergyValue: number; // Deve vir positivo mesmo se na fatura tiver sinal de negativo
  
  // Impostos
  municipalLightingValue: number; // Contribuição de Iluminação Pública
}
```

### 2.2 Regras do Prompt:
- **Zero Inferência Oculta:** Se um campo (como SCEE) não existir na fatura, a IA não deve tentar advinhar ou interpolar; deve retornar `0`. Faturas sem GD (Geração Distribuída) terão `compensatedEnergy* = 0`.
- **Limpeza de Símbolos:** O LLM precisa ser instruído a remover `R$`, `,`, e espaços ao gerar os valores de `/Value` e `/Kwh`.

---

## 3. Pós-Processamento Matemático (Node.js)

A Inteligência Artificial NÃO DEVE calcular nada. LLMs são modelos de linguagem, não calculadoras. A IA deve apenas **EXTRAIR**. Toda a matemática será feita nativamente e testada via Jest no `InvoicesService`.

As variáveis calculadas a serem criadas após receber o JSON da IA e antes de salvar no Prisma DB:

1. **consumoTotalKwh (Consumo de Energia Elétrica):**
   `electricalEnergyKwh + sceeEnergyKwh`
   *Ex(Abril/24): 50 kWh + 476 kWh = 526 kWh*

2. **energiaCompensadaKwh:**
   `compensatedEnergyKwh` (cópia direta do campo extraído para unificação de nomenclatura do negócio).

3. **valorTotalSemGd (Valor Total Sem Desconto de GD):**
   `electricalEnergyValue + sceeEnergyValue + municipalLightingValue`
   *(É o valor que o cliente pagaria se não tivesse painel solar)*.

4. **economiaGd (Economia com GD):**
   `compensatedEnergyValue` (garantindo que o valor seja positivo, aplicando `Math.abs()`).

## 4. Estrutura do Endpoint
O Controller chamará o Service de LLM enviando o MimeType `application/pdf` via `Base64` ou `File URI`. Se o Schema Zod falhar na validação do JSON da IA (ex: veio `undefined` no clientNumber), faremos 1 Retry explícito. Fatores de falha retornaram `HTTP 422 - Unprocessable Entity` pro cliente.
