# Documentação: Módulo de Dashboard e Consolidação de Dados

Esta seção documenta tecnicamente como o módulo de Dashboard (`GET /faturas/dashboard`) funciona por baixo dos panos na API. Ao invés de trafegar milhares de registros JSON não-tratados para o Frontend, o backend da BillLens aplica *Data Aggregation* (Agrupamentos) de alto nível diretamente pelo ORM.

## 1. O Problema Resolvido

Um Dashboard financeiro e de relatórios de energia nunca deve solicitar ao banco de dados "todas as faturas existentes" para fazer a conta (`reduce`) localmente na memória RAM do Node.js. Isso encheria a Heap do V8 Engine e faria o servidor explodir de lentidão conforme os dados de milhares de clientes aumentassem.

A abordagem utilizada resolve isso delegando **Somas e Cálculos para a Engine do Banco de Dados (PostgreSQL)** através do `Prisma`.

## 2. Visão do Código (O Controlador e o Serviço)

Quando a requisição chega no `InvoicesController.ts`, ele invoca o método estruturado no arquivo de serviço:

```typescript
// InvoicesController.ts
@Get('dashboard')
@ApiOperation({ summary: 'Painel Consolidado de Energia e Finanças' })
async getDashboard(
    @Query('clientNumber') clientNumber?: string,
) {
    return this.invoicesService.getDashboardData(clientNumber);
}
```

No **`InvoicesService.ts`**, nós invocamos a API interna `aggregate` do Prisma. Veja o núcleo didático:

```typescript
// O núcleo técnico - InvoicesService.ts
async getDashboardData(clientNumber?: string) {
    // 1. Prisma delega ao PostgreSQL a missão de SOMAR todos os registros
    //    em frações de milissegundos usando a função SQL nativa SUM().
    const aggregations = await this.prisma.invoice.aggregate({
        where: clientNumber ? { clientNumber: clientNumber.trim() } : undefined,
        _sum: {
            totalConsumptionKwh: true,
            totalCompensatedKwh: true,
            totalValueWithoutGd: true,
            gdEconomyValue: true,
        },
    });

    // 2. Extraímos o objeto de soma retornado
    const sum = aggregations._sum;

    // 3. Devolvemos um Payload organizado para abastecer os gráficos do Frontend
    return {
        energyMetrics: {
            totalConsumptionKwh: sum.totalConsumptionKwh || 0,
            totalCompensatedKwh: sum.totalCompensatedKwh || 0,
        },
        financialMetrics: {
            totalValueWithoutGd: sum.totalValueWithoutGd || 0,
            totalEconomyGd: sum.gdEconomyValue || 0,
        }
    };
}
```

## 3. O Retorno (O que o Frontend Recebe)

A rota devolve exatamente duas sub-árvores. Uma desenha gráficos de energia e a outra desenha gráficos financeiros:

```json
{
  "energyMetrics": {
    "totalConsumptionKwh": 1400.50,
    "totalCompensatedKwh": 850.10
  },
  "financialMetrics": {
    "totalValueWithoutGd": 890.30,
    "totalEconomyGd": 450.00
  }
}
```

### Explicação Didática dos Agregadores:

- **totalConsumptionKwh:** A quantidade de energia que foi realmente gasta no estabelecimento (Energia Elétrica Pura + Energia SCEE).
- **totalCompensatedKwh:** A quantidade de energia injetada na rede pela CEMIG (Geração Distribuída/Painel Solar) e que foi "perdoada" no consumo.
- **totalValueWithoutGd:** O valor bruto que seria pago se o cliente não tivesse usinas e placas próprias (Soma do valor da energia + SCEE + Iluminação).
- **totalEconomyGd:** O valor monetário real em R$ (Reais) que o cliente economizou.
