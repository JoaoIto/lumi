# Lumi API - Leitor de Faturas com IA

Este projeto é uma API RESTful desenvolvida em Node.js com NestJS para processar faturas de energia elétrica em PDF (padrão Cemig). O grande diferencial desta aplicação é a utilização de modelos avançados de IA (Large Language Models - LLMs) com suporte multimodal para extrair dados estruturados diretamente da imagem do documento, dispensando o uso de ferramentas clássicas de OCR (Optical Character Recognition) que costumam falhar diante de variações de layout.

## O Desafio e o Fluxo de Dados

O objetivo central é:
1. **Upload:** Receber um arquivo PDF da fatura via endpoint `POST /faturas/upload`.
2. **Processamento (LLM):** Enviar o PDF para uma API de IA capaz de retornar os dados lidos em um formato JSON restrito e previsível (Structured Output).
3. **Regra de Negócio:** Calcular novas variáveis a partir dos dados extraídos (ex.: consumo total, economia com energia injetada GD).
4. **Persistência e Consulta:** Armazenar os resultados em um banco PostgreSQL usando Prisma e disponibilizá-los em endpoints de listagem e de agregações para o frontend (Dashboard).

## Stack Tecnológico Utilizado e Justificativas

A escolha da stack foi voltada para garantir um código limpo, tipado, testável e escalável, refletindo um ambiente de produção moderno.

*   **Linguagem:** `TypeScript`
    *   *Por que?* A tipagem estática previne dezenas de bugs em tempo de desenvolvimento. É indispensável para definir com clareza a "forma" do JSON que esperamos da Inteligência Artificial.
*   **Framework:** `NestJS` (Node.js)
    *   *Por que?* Ao contrário do Express (que é não-opinativo), o NestJS impõe uma arquitetura baseada em Clean Architecture e Angular. A separação nativa em Módulos, Controllers, Services e a Injeção de Dependência nativa facilitam imensamente a criação de testes unitários isolando dependências externas (mockando a API do LLM e o Banco de Dados).
*   **Banco de Dados & ORM:** `PostgreSQL` + `Prisma`
    *   *Por que?* O PostgreSQL é o padrão ouro de mercado para banco relacional. O Prisma ORM é adotado pela sua tipagem fenomenal (*type-safety*) que se integra perfeitamente ao TypeScript. Ele permite consultar agregações de forma performática para o dashboard sem escrever SQL cru.
*   **Testes:** `Jest`
    *   *Por que?* Padrão do NestJS, veloz e com as melhores ferramentas de Mock do ecossistema JS.
*   **Integração IA:** A ser definida (ex: SDK do `@google/genai` para o Gemini ou `openai` para o GPT-4o-mini).
    *   *Por que?* O uso de IA multimodal evita que qualquer mudança mínima de quebra de linha no layout da Cemig quebre a extração dos dados de negócio.

## Estrutura da Aplicação

O ecossistema é dividido em módulos para isolamento de contexto dinâmico:
- `AppModule`: Inicialização do roteamento.
- `LlmModule`: Um wrapper de infraestrutura em torno da API de IA para isolar os SDKs terceiros e centralizar validação do Output da IA (com schema estrito via Zod/etc) e lógicas de "retry on failure".
- `InvoicesModule`: Coração das regras de contabilidade e endpoints de upload e leitura.

## Como iniciar o projeto

Em breve...
