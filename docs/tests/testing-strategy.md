# Documentação: Testes Automatizados (Jest)

Esta seção técnica documenta a arquitetura de **Testes Unitários** implementada na API BillLens. O objetivo dos testes é garantir que a lógica isolada da aplicação (Controladores e Serviços) não quebre com novas implementações e cumpra perfeitamente os cenários exigidos, sem depender de integrações lentas ou pagas (como consumo de tokens da IA).

## 1. Ferramenta de Teste: Jest e NestJS Testing Module

A aplicação utiliza o `Jest` integrado nativamente à suíte do Node.js/NestJS.
Em vez de levantar um servidor HTTP de verdade e sujar o banco de dados de produção a cada teste, nós utilizamos a técnica de **Injeção de Dependência Mockada** através do `TestingModule`.

Isso tem 3 vantagens imensuráveis:
- **Zero Custos Financeiros:** Os testes rodam 1000 vezes por dia sem chamar o Google Gemini 1 única vez.
- **Velocidade (Milisegundos):** O banco de dados nunca é consultado, todas as respostas do `Prisma` são mockadas e resolvidas na CPU.
- **Isolamento Total:** A camada de `Controllers` é testada perfeitamente na interceptação HTTP (exclui o que entra), e a camada de `Services` é testada isoladamente nos cálculos matemáticos.

## 2. Visão Geral dos Arquivos Testados (`.spec.ts`)

### 2.1. `invoices.service.spec.ts` (O Núcleo de Domínio)

Este é o arquivo mais denso de testes do sistema, cobrindo as Regras de Negócio e o Tratamento de Erro. 

Ele injeta o objeto de IA `LlmService` falso (Mock) para devolver os campos extraídos previsíveis:
```typescript
const mockExtractedData = {
    clientNumber: '1234567890',
    referenceMonth: 'SET/2024',
    electricalEnergyKwh: 50,
    electricalEnergyValue: 50.00,
    sceeEnergyKwh: 100,
    // ...
};

// Simulamos que a extração deu 100% certa na API externa
mockLlmService.extractInvoiceData.mockResolvedValue(mockExtractedData);
```

#### O Que o `invoices.service.spec` Garante?
1. **Validação do Cálculo de Variáveis**: Conferimos através do Matcher de Objeto do Jest se o nosso script gerou `totalConsumptionKwh: 150` somando os objetos `50 + 100` retornados pelo Mock.
2. **Duplicidade Controlada**: Simulamos um `findFirst` do Prisma com retorno positivo e checamos se a API estoira o erro nativo `ConflictException` antes mesmo da IA ser gasta.
3. **Cenário do LLM Quebrado**: Usamos o comando `mockRejectedValue(new Error(...))` para fazer o LLM falhar miseravelmente dentro da cascata e validar se o sistema não quebra feio, mas devolve o esperado `UnprocessableEntityException`.

### 2.2. `invoices.controller.spec.ts` (O Semáforo HTTP)

A camada Controller (*A Porta de Entrada*) não realiza contas. Ela apenas intercepta uploads (Buffer) e envia aos cálculos e ao banco de dados interno.

#### O Que o `invoices.controller.spec` Garante?
1. **Roteamento Autêntico**: Testa se chamar a função controladora HTTP `controller.uploadInvoice(mockFile)` vai disparar o espião interno `service.processInvoiceUpload`.
2. **Repasse Dinâmico**: Valida se nas consultas `GET /faturas`, os Query Parameters originários do Axios/FrontEnd (`?numero_cliente=123`) chegam perfeitos nos parâmetros opcionais da Service interna.

### 2.3. Interceptores e Validações Nativas (`MaxFileSizeValidator`)

Como bônus, os PDFs são interceptados ainda no FileInterceptor do NestJS (comportamento atemporal).
O Node joga erro nativo (StatusCode 422 - Unprocessable Entity) se o tamanho do Buffer ultrapassar 5 Megabytes ou se o `MimeType` for diferente de `application/pdf`, blindando o sistema de fotos brutas em JPEG ou DOCS que a LLM demoraria processando.

## 3. Rodando os Testes e Lendo o Relatório (Terminal)

Para invocar a suíte paralela global do Jest em ambiente Node e observar o verde unificando as validações, rode no terminal interno da aplicação (CWD local):

```bash
npm run test
```

A saída consolida blocos de testes unitários isolados:

```
> nest start
 PASS  src/invoices/invoices.controller.spec.ts
 PASS  src/invoices/invoices.service.spec.ts
 PASS  src/app.controller.spec.ts

Test Suites: 3 passed, 3 total
Tests:       12 passed, 12 total
Snapshots:   0 total
Time:        1.052 s
```
Isso carimba a homologação do processo antes de aceitar e aplicar merges na branch master/main do projeto.
