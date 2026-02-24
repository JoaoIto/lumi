# Documentação: Engenharia de Prompt Integrada

Esta seção documenta a essência técnica por trás do **Prompt Engineering** usado para interagir com o modelo Gemini no backend desta API (`LlmService.ts`). 

O foco central deste prompt **não é bater papo** com a IA, mas configurá-la como uma engrenagem de extração de dados brutos (Data Extractor) rígida e imune a falhas de formatação (Zero-Shot).

## 1. O Problema da IA Generativa (Alucinação e Formatação)

A natureza dos LLMs (Large Language Models) é gerar linguagem natural baseada em probabilidade. Quando você envia um PDF de fatura de energia e pergunta: *"Quais são os dados?"*, o modelo pode responder várias coisas diferentes:
- "Aqui estão os dados da fatura que você pediu:"
- "Cliente: 1234. Consumo: 50kWh."
- [```json { "cliente": 1234 } ```]

Essas variações **quebram a API**, pois o Node.js espera um JSON absoluto que possa ser processado com um simples `JSON.parse()`. O papel da engenharia de prompt aqui é **engessar o LLM** para o JSON Mode.

## 2. O Prompt Lapidado (Código Fonte)

No `LlmService`, o prompt que acompanha cada Buffer PDF em Base64 é o seguinte:

```typescript
const prompt = "Você é um extrator de dados de contabilidade. Extraia da fatura as chaves a seguir em formato estrito JSON (SEM MARKDOWN, SEM BACKTICKS, NENHUM OUTRO TEXTO NA RESPOSTA). Retorne a string json puramente do começo ao fim:\n\n{\"clientNumber\": \"string\", \"referenceMonth\": \"string\", \"electricalEnergyKwh\": 0.0, \"electricalEnergyValue\": 0.0, \"sceeEnergyKwh\": 0.0, \"sceeEnergyValue\": 0.0, \"compensatedEnergyKwh\": 0.0, \"compensatedEnergyValue\": 0.0, \"municipalLightingValue\": 0.0}.\n\nSubstitua vírgulas por pontos nos valores numéricos. Valores negativos devolva em positivo na conversão numérico. Use 0 se não encontrar algo tributável.";
```

## 3. Dissecando a Técnica de Engenharia

O prompt acima possui **4 gatilhos psicológicos matemáticos** orientados à máquina:

### 3.1. Assunção de Persona *(Role Prompting)*
> *"Você é um extrator de dados de contabilidade."*

Definir um papel profissional força os pesos da rede neural do LLM a ativar matrizes focadas em rigor numérico, reduzindo a chance de alucinação de texto informal (chatting).

### 3.2. Restrição Absoluta de Output *(Output Constraint)*
> *"Extraia [...] em formato estrito JSON (SEM MARKDOWN, SEM BACKTICKS, NENHUM OUTRO TEXTO NA RESPOSTA). Retorne a string json puramente do começo ao fim"*

Impede que a IA adicione saudações ou explicações. O banimento explícito de "Markdown" e "Backticks" evita que a resposta venha no formato de bloco de código (\`\`\`json), o que causaria um erro fatal no `JSON.parse`.

### 3.3. Interface Mockada *(Few-Shot / Schema Injection)*
> `{"clientNumber": "string", "referenceMonth": "string", "electricalEnergyKwh": 0.0...}`

A IA não precisa adivinhar quais chaves o nosso banco de dados PostgreSQL espera. O prompt injeta a interface exata contendo os nomes das variáveis e seus tipos primários (`0.0` demonstra que esperamos float, `"string"` demonstra que esperamos texto puro).

### 3.4. Auto-Sanitização e Regras de Negócio *(Zero-Shot Instruction)*
> *"Substitua vírgulas por pontos nos valores numéricos. Valores negativos devolva em positivo na conversão numérico. Use 0 se não encontrar algo tributável."*

Um paradigma clássico na engenharia de dados do Brasil são os números flutuantes com vírgula (`123,45`), que quebram o parser numérico americano no Node.js (`123.45`). O prompt exige que a própria Visão Computacional da IA faça o *replace* dos caracteres antes de devolver a resposta final. Além disso, garante que descontos (valores negativos na via da folha) venham sempre absolutos (`Math.abs()`), delegando o tratamento matemático já mastigado para o back-end e fixando `0` como Fallback de nulos.
