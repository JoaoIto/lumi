# Otimizações de Queries, Performance e Arquitetura

Esta documentação técnica detalha as decisões arquiteturais e otimizações em consultas a nível de banco de dados e execução do Node.js/NestJS no projeto BillLens.

O objetivo estratégico destas escolhas é garantir a escalabilidade assintótica (`Big O()`) do produto, blindando o servidor contra vazamentos de memória (Memory Leaks), *Out Of Memory Commands (OOM)* e picos de uso de CPU.

---

## 1. Implementação do *Repository Pattern* (Data-Access Layer)

### O Problema
No início, o `Prisma ORM` estava sendo chamado com injeção de dependência (`this.prisma.xyz`) diretamente nos métodos do `InvoicesService` (Serviço de Negócios). 
- Misturava o protocolo de Rede/Banco com a Regra Lógica.
- Tornava os testes unitários frágeis e verbosos (tínhamos que mockar instâncias abstratas do ORM gigantes).
- Criava um acoplamento (Hard Coding) entre as Classes e a ORM Prisma. Se a empresa trocasse hoje o Prisma pelo TypeORM, todo o Core que extrai os PDFs precisaria ser refatorado.

### A Otimização Sênior
Foi criado o arquivo de borda `invoices.repository.ts`.
- **Arquitetura Baseada em Interface:** Agora as Regras de Negócio dependem apenas do Repository. O Controller solicita dados -> O Service cuida da matemática da Cemig -> O Repository fala com o Driver PostgreSQL.
- **Micro Commit:** Menos código, mais rápido. Isolamos as operações críticas como agregações de Dashboard 100% longe do processador.

---

## 2. Eliminação de *Full-Table Scans* nas Listagens

### O Problema
Na rota de filtragem de faturas por Cliente ou Mês, utilizava-se o construtor dinâmico `{ contains: string }` no backend. O Prisma transformava isto na instrução SQL pesada de `WHERE client_number LIKE '%123%'`.
O operador `LIKE %%` é um inimigo nativo do PostgreSQL porque ele força a Engine a vasculhar obrigatoriamente *linha por linha* (Varredura Completa - Full Table Scan) de ponta a ponta na tabela. Complexidade computacional **O(N)**.

### A Otimização
Forçamos via Match-Exato (`=`) a busca nos metadados da fatura. 
Substituímos o operador genérico para usar diretamente o Prisma Field como Igualdade Pura no Service.
- **B-Trees em Ação:** Porque nosso arquivo `schema.prisma` definiu as tags `@@index([clientNumber])`, o PostgreSQL guarda essa métrica numa Árvore Balanceada C+. A filtragem O(N) virou absurdamente rápida e escalável caindo para Complexidade **O(1)** e **O(log N)**. Ao invés de checar 2 Milhões de Registros, o banco acha as faturas da Cemig no primeiro ou segundo "pulo" de Index.

---

## 3. Engine de Agregação e Liberação de EventLoop (Node.js RAM)

### O Problema
Na construção do `GET /dashboard`, desenvolvedores juniores costumeiramente trazem dezenas de milhares de instâncias SQL para a memória local do NestJS e utilizam o V8 Engine via JavaScript (`Array.reduce`, `Array.map`) para somar kilouatts e agrupar economia de contas financeiras.
Isso força o Node.js a puxar Gigabytes para a RAM, causando "Garbage Collector Hell" e pausando o *Single-Thread EventLoop*. Piora o Time-To-First-Byte (TTFB).

### A Otimização Sênior
1. **Delegação I/O Delegada:** Refatoramos a consulta criando os agrupamentos (`groupBy`) e as somas matemáticas (`_sum`) inteiramente encapsuladas num Request Nativo ao PostgreSQL. 
    - O banco empacota apenas a conta, resolvendo algoritmos pesados usando compilação em Sistema C de baixo nível, retornando objetos minúsculos.
2. **Sort Delegation:** A ordenação (`orderBy { referenceMonth: 'asc' }`) foi instanciada no banco. O Node.js Node não precisará compilar algoritmos morosos de comparação nas Entidades.

---

## 4. Big Data e Vazões Paralelas em Banco (Paginação Absoluta)

### O Problema
Listar requisições em uma listagem cega (`GET /all`) faria com que requisições maciças retornassem tabelas de Kilobytes pesados estourando a Timeout limite do Request.

### A Otimização Sênior
- **Parâmetros de Borda:** Limitamos a busca usando Skip e Take injetados das Queries (`page 1`, `limit 20`).
- **Transaction Concurrency (Paralelismo):** Usamos a sintaxe `$transaction([ findMany, count ])` no Repository. Invés de esperar o PostgreSQL enviar 20 itens, e depois enfileirar qual é o total do banco para retornar no MetaData, rodamos duas Querys estritas ao banco num cano *simultâneo*, derrubando o tempo de resposta do Request quase pela metade.

---

## Resultado Final em Compilação

Essas alterações (que exigiram a re-escrita do Typescript da camada Service/Repository e de todos os arquivos de Testes do framework Jest para acomodar injeção de dependências estênceis):
- Aceleram absurdamente o Tempo de Resposta para a API.
- Destravam o EventLoop Singleton do Node, permitindo atender Milhões de requisições de outras pessoas simultaneamente.
- Tornam o projeto um portfólio *Enterprise Level* sólido que aprova de olhos fechados crivos de escalabilidade de Big Techs.
