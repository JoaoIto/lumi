# Lumi API - Leitor de Faturas com IA

Este projeto é uma API RESTful desenvolvida em Node.js com NestJS para processar faturas de energia elétrica em PDF (padrão Cemig). O grande diferencial desta aplicação é a utilização de modelos avançados de IA (Large Language Models - LLMs) com suporte multimodal para extrair dados estruturados diretamente da imagem do documento, dispensando o uso de ferramentas clássicas de OCR (Optical Character Recognition) que costumam falhar diante de variações de layout.

## O Desafio e o Fluxo de Dados

O objetivo central é:
1. **Upload:** Receber um arquivo PDF da fatura via endpoint `POST /faturas/upload`.
2. **Processamento (LLM):** Enviar o PDF para uma API de IA capaz de retornar os dados lidos em um formato JSON restrito e previsível (Structured Output).
3. **Regra de Negócio:** Calcular novas variáveis a partir dos dados extraídos (ex.: consumo total, economia com energia injetada GD).
4. **Persistência e Consulta:** Armazenar os resultados em um banco MongoDB usando Prisma e disponibilizá-los em endpoints de listagem e de agregações para o frontend (Dashboard).

## Stack Tecnológico Utilizado e Justificativas

A escolha da stack foi voltada para garantir um código limpo, tipado, testável e escalável, refletindo um ambiente de produção moderno.

*   **Framework:** `NestJS` (Node.js)
    *   *Por que?* Ao contrário do Express (que é não-opinativo), o NestJS impõe uma arquitetura baseada em Clean Architecture e Angular. A separação nativa em Módulos, Controllers, Services e a Injeção de Dependência nativa facilitam imensamente a criação de testes unitários isolando dependências externas (mockando a API do LLM e o Banco de Dados).
*   **Banco de Dados & ORM:** `PostgreSQL` + `Prisma`
    *   *Por que?* O PostgreSQL é o padrão de mercado para banco relacional. O Prisma ORM é adotado pela sua tipagem fenomenal (*type-safety*) que se integra perfeitamente ao TypeScript. Ele permite consultar agregações de forma performática para o dashboard sem escrever SQL cru.
*   **Testes:** `Jest`
    *   *Por que?* Padrão do NestJS, veloz e com as melhores ferramentas de Mock do ecossistema JS.
*   **Integração IA:** SDK do `@google/genai` para o Gemini

## Estrutura da Aplicação

O ecossistema é dividido em módulos para isolamento de contexto dinâmico:
- `AppModule`: Inicialização do roteamento.
- `LlmModule`: Um wrapper de infraestrutura em torno da API de IA para isolar os SDKs terceiros e centralizar validação do Output da IA (com schema estrito via Zod/etc) e lógicas de "retry on failure".
- `InvoicesModule`: Coração das regras de contabilidade e endpoints de upload e leitura.

## Como iniciar o projeto

### 1. Pré-requisitos
- Node.js (v18+)
- MongoDB (pode rodar via Docker `docker run --name lumi-mongo -p 27017:27017 -d mongo` ou usar MongoDB Atlas)
- Chave de API da Google Gen AI (Gemini)

### 2. Passo a Passo

```bash
# Clone o repositório
git clone https://github.com/JoaoIto/lumi.git

# Entre na pasta do projeto
cd lumi-api

# Instale as dependências
npm install

# Crie e configure o arquivo .env
cp .env.example .env

# Gere os artefatos do banco de dados (Prisma Client) e envie ao DB (MongoDB usa push em vez de dev migrate)
npx prisma db push

# Inicie o servidor
npm run start:dev
```

### 3. Testes
A aplicação usa o Jest. Pode validar tudo com:
```bash
npm run test
```
