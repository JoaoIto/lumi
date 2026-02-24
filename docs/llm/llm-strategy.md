# Estratégia de Integração com LLM (Google Gemini)

Este documento detalha o papel do Modelo de Linguagem de Grande Escala (LLM) nesta aplicação, como ele funciona sob o capô, e a estratégia utilizada para extrair dados estruturados a partir de faturas de energia elétrica (CEMIG) em formato PDF.

## 1. O Papel da LLM na Aplicação

O ecossistema tradicional de extração de dados em PDFs documentais (como o famoso campo a campo com OCR - Optical Character Recognition) tem como limitação a **rigidez visual**. Se a CEMIG mudar o layout da fatura amanhã, o OCR vai quebrar pois estará buscando o texto na coordenada "X=10, Y=20".

O papel da LLM (Google Gemini, neste projeto) soluciona exatamente isso. Através da **visão computacional nativa** aliada à **compreensão real da linguagem e de negócios**, o Gemini atua como um "Auditor Contábil Virtual".

A LLM nesta API não está servindo como um "chatbot" para bate-papo, mas sim como um **Poderoso Motor de Extração de Dados Não Estruturados**.

## 2. Como o Processo Funciona (O Fluxo de Dados)

1. **Upload via API (`InvoicesController`)**: O cliente final faz um `POST` enviando um arquivo `.pdf` (fatura real da CEMIG).
2. **Interceptação e Validação Buffer**: O NodeJS (com `Multer`) aloca o PDF em memória (Buffer) sem a necessidade de gravar o documento temporariamente no disco, protegendo a privacidade dos dados temporariamente.
3. **Ponte com a IA (`LlmService`)**: O Buffer do PDF é convertido em uma string de bytes no formato `Base64` injetável por API Http. 
4. **Chamada Externa (Google)**: A API do Gemini recebe 2 coisas fundamentais:
   - A fatura enviada codificada (`inlineData` do tipo MimeType).
   - O **Prompt de Instrução** (O que fazer com o anexo).
5. **Esforço de Entendimento Multimodal**: O Gemini lê os pixels/textos do PDF e processa a lógica de buscar os identificadores e números fiscais que queremos, ignorando completamente publicidades informativas (como propagandas de economia de energia na fatura da Cemig).
6. **Retorno Formato JSON**: O LLM gera a resposta e o NodeJS captura via Promise, e o converte para Object (`JSON.parse`). A lógica de negócio processa cálculos extras e salva os dados no Banco Prisma (PostgreSQL).

## 3. O Design do Prompt (Engenharia de Prompt)

Para garantir que o modelo nunca alucine ou traga conversas aleatórias (por exemplo: "Olá, aqui estão os dados da sua fatura!"), o **prompt foi lapidado como uma ordem sistêmica estrita**.

No código do NodeJS (`LlmService.ts`), nosso Prompt atende a regras de ouro de IA aplicada à Automação: 

> *"Você é um extrator de dados de contabilidade. Extraia da fatura as chaves a seguir em formato estrito JSON (SEM MARKDOWN, SEM BACKTICKS, NENHUM OUTRO TEXTO NA RESPOSTA). Retorne a string json puramente do começo ao fim:*
>
> *{"clientNumber": "string", "referenceMonth": "string", "electricalEnergyKwh": 0.0, "electricalEnergyValue": 0.0, "sceeEnergyKwh": 0.0, "sceeEnergyValue": 0.0, "compensatedEnergyKwh": 0.0, "compensatedEnergyValue": 0.0, "municipalLightingValue": 0.0}.*
>
> *Substitua vírgulas por pontos nos valores numéricos. Valores negativos devolva em positivo na conversão numérico. Use 0 se não encontrar algo tributável."*

### O Que Esse Prompt Faz:
1. **Atribuição de Persona**: ("Você é um extrator contábil") Aumenta o rigor analítico do modelo para dados e cálculos.
2. **Definição Clara de Formato (Structured Output)**: Ele mostra uma representação real (Mock) da interface que o NodeJS está esperando para desenhar o JSON perfeitamente.
3. **Controle de Fallback / Ausência de Dados**: Ele ensina para a IA o que deve ser feito caso um cliente de Baixa Renda não tenha iluminação pública, por exemplo ("Use 0 se não encontrar algo tributável").
4. **Sanitização Nativa (Zero-Shot formatting)**: Remove pontos decimais brasileiros (vírgula) e converte valores brutos. Negativos viram positivos para o NodeJS aplicar o módulo numérico próprio a seguir.

## 4. O Fallback em Cascata de Modelos

Serviços de inteligência artificial podem estar indisponíveis ou um projeto recém-criado pode não ter acesso autorizado (cota) para as versões mais sofisticadas (ex: `gemini-1.5-pro`).

Para resolver esse problema crítico de produção, foi desenvolvido um algoritmo de **Fallback em Cascata** no arquivo `llm.service.ts`:

```typescript
const modelsFallbacks = [
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-1.5-flash-latest',
    'gemini-1.5-pro-latest',
    'gemini-pro-vision',
    'gemini-pro'
];
```

O `For Loop` do Node tentará a conexão de geração de documento no primeiro modelo mais poderoso, rápido e barato da ordem (`2.5-flash`).
Caso o pacote NodeJS receba os famigerados erros HTTP `[404 Not Found]` ou `[403 Forbidden]` alegando limitações de uso da cota, a rota do `try/catch` bloqueia a quebra do servidor interno e automaticamente avança a tentativa usando o próximo modelo em loop, até a IA devolver 200 OK. 

Esse mecanismo entrega resiliência alta contra timeouts ou falhas de provedores.

## 5. Cuidados Adicionais (Pós-Extração)

Embora o LLM extraia JSON de alta consistência, uma IA generativa pode devolver artefatos Markdown invisíveis em sua resposta (ex: ````json { ... } ````). O código faz essa faxina limpando as tags antes do `JSON.parse`. 
Adicionalmente, na camada `InvoicesService`, o TypeScript obriga um re-parse final (ex: `typeof val === 'number' ? val : parseFloat(...)`) para impedir que qualquer flutuação ou aspas gerem **Tipagem Inválida (Type Errors)** na injeção para o PostgreSQL.
