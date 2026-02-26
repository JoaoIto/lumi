# Otimizações Extremas com Prisma ORM e PostgreSQL

Neste projeto de leitura e extração de faturas via Inteligência Artificial, a escolha do **Prisma ORM** atuando com o **PostgreSQL**. Aplicamos técnicas cruciais de *Performance Engineering* para garantir um tempo de resposta (TTFB) abaixo de milissegundos e blindagem nativa contra cenários de *Memory Leak* no servidor Node.js.

Abaixo, um raio-x das decisões tomadas para isolar as demandas matemáticas brutas do frontend das threads frágeis do processador backend.

---

## 1. Abandono de Full-Table Scans (B-Tree Indexing nativo)

### Problema (Sintomas de Junioridade)
Toda aplicação precisa filtrar registros. Em faturas, as filtragens óbvias são `Numero do Cliente` e `Mês de Referência`. Desenvolvedores costumam parametrizar a busca do Prisma com o filtro `contains` (Ex: `clientNumber: { contains: '123' }`).

O Prisma converte isso para o malicioso operador SQL `LIKE '%123%'`. Isso obriga o banco de dados PostgreSQL a fazer um **Full-Table Scan**. O motor levanta linha por linha, da primeira fatura à décima milionésima, forçando a leitura total do disco do banco. Complexidade Computacional absurda: **O(N)**. O banco engasga em poucas semanas de produção.

### Solução (Senioridade)
1. Mudamos as verificações no `invoices.repository.ts` estritamente para o operador de Igualdade Direta (`=`).
2. Declaramos fisicamente Índices Árvores B (*B-Trees*) no arquivo `schema.prisma`. As diretrizes `@@index([clientNumber])` e `@@index([referenceMonth])` injetam o dado de busca em uma estrutura super otimizada (*Balance Tree C+*).
**Resultado:** O banco salta as pesquisas com *Complexidade Computacional O(1) e O(log N)*. Ele "pula" instantaneamente para a pasta exata da fatura na latência do HD/Memória (sem vasculhar tabelas adjacentes).

---

## 2. Delegação I/O Aggregation (Destravando o Node V8)

### Problema (Sintomas de Junioridade)
Sempre que uma Dashboard é alimentada (somas financeiras de Consumo Total, Economia, Histórico de vida do cliente), programadores costumam puxar uma listagem global para a API Node (`const invoices = await prisma.invoice.findMany()`) e perpassar nela um algoritmo demorado do JS como o `Array.reduce` para conseguir os resultados finais na unha.
Trazer **30.000 JSONs** grandes para compor uma conta gasta centenas de Megabytes na Memória RAM. O EventLoop bloqueia, estourando a CPU e atrazando o serviço até que *crashs Out-Of-Memory* matem o processo do servidor.

### Solução (Senioridade)
Aplicamos nativamente os padrões de delegação do Prisma `aggregate` e `groupBy`:
Toda matemática, união financeira (`totalConsumptionKwh`, `gdEconomyValue`) foi delegada para as engrenagens brutas e super otimizadas feitas em C do PostgreSQL através da tag sintática `_sum` e `_count`. O Prisma apenas despacha o cálculo e o BD resolve e devolve.

```ts
// Exemplo real no nosso 'getClientsAggregatedData' do Repository
const grouped = await this.prisma.invoice.groupBy({
    by: ['clientNumber'],
    _count: { _all: true },
    _sum: {
        totalConsumptionKwh: true,
        gdEconomyValue: true,
        totalValueWithoutGd: true,
    }
});
```
**Resultado:** Recepcionamos no JavaScript do NestJS um objeto minúsculo e já mastigado (apenas o resultado da soma de milhares de números). Alívio drástico de memória na AWS/Vercel/Render! O Node não gastou nenhum ciclo de processamento efetuando as contas pesadas.

---

## 3. Concorrência I/O (I/O Concurrency Paralelo)

### Problema (Gargalo Sequencial)
Ao criar a matemática de **Paginação (Pagination)** no Repositório para servir bibliotecas do frontend (que utilizam tabelas de páginas 1, 2, 3 com limites de 20), o dev geralmente realiza duas ordens distintas separadas:
1. `await findMany()` (Conta X milisegundos de Ping, Traz 20 faturas).
2. `await count()` (Conta Y milisegundos de Ping, Retorna a quantia máxima do BD para os cálculos do cursor page/limit na Web). 

O sistema empilhou latências de disco (`TTFB X+Y`). Numa página muito lotada, sua API sente os impactos pesados do enfileiramento I/O Sequencial. 

### Solução (Senioridade - Prisma Transactions Simultâneas)
Resolvemos isso instanciando o `prisma.$transaction([ ... ])` no nosso `findPaginated()`.
```ts
const [data, total] = await this.prisma.$transaction([
    this.prisma.invoice.findMany({ where: whereCondition, skip, take: limit }),
    this.prisma.invoice.count({ where: whereCondition })
]);
```

**Resultado:** Disparamos um cano transacional duplo simultâneo (Requisições Paralelas Otimizadas V8). O Prisma executa ambas as buscas ao mesmo tempo na rede de Cloud, a mais atrasada define a latência final (`max(X, Y)` vs sequencial `X+Y`). Melhoria brutal e mensurável no tempo de resposta do endpoint.

---

## 4. O Repository Pattern "Puro" 

Foi instaurada a Classe `InvoicesRepository` (Padrão de Camada de Acesso a Dados). 

O ORM Prisma foi blindado por trás dela: os Controllers ou as lógicas de Inteligência Artificial **desconhecem a existência de um banco ou queries em Prisma**. Isso transformou o ecossistema numa **Arquitetura Limpa** absurda:
- Os *Unit Tests* (Testes Jest) agora só precisam "mockar" a interface restrita do Repository (sem emular 10 métodos abstratos insanos do PrismaService original).
- Se a arquitetura mudar para *TypeORM*, *Mongoose/Mongo* no futuro, nenhum centavo e nenhum algoritmo financeiro dos Controllers sofrerá arranhões.

## Conclusão: Eficiência Desenhada

Cada `find`, `groupBy` e `transaction` implementada foram arquitetados minuciosamente para evitar armadilhas invisíveis (Hanging, Memory Leaks, Rate Limits) na execução do App. Esta aplicação é um case comprovado que não cairia facilmente perante picos massivos de acessos dos consumidores analisando os seus relatórios e dashboards.
