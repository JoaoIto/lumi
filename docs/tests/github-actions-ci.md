# Automação de Integração Contínua (CI) com GitHub Actions

Além da suíte de testes unitários isolados rodando localmente via Jest, este projeto implementa um pipeline profissional de integração contínua (CI/CD) gerido pelos servidores da Microsoft no GitHub Actons.

## Arquitetura do Pipeline

O arquivo responsável por orquestrar esta mágica é o `.github/workflows/main.yml`. Toda vez que ocorre um `git push` ou um `Pull Request` na branch principal (`main` ou `master`), o GitHub intercepta a subida de código e dispara o pipeline.

## Benefícios (Por que isso é um diferencial de Master/Sênior?)

No ecossistema corporativo real, um código nunca deve ir para o servidor de Produção sem ser validado. A automação CI impede que Código Quebrado seja mergeado:
1. **Ambiente Limpo:** A Action levanta instâncias zeras de `ubuntu-latest`. Sem os "vícios" da máquina do desenvolvedor.
2. **Matrizes de Compatibilidade:** Testamos o código simultaneamente nas versões LTS ativas do Node.js (`18.x` e `20.x`).
3. **Instalação Canônica:** Usa `npm ci` ao invés de `npm install` garantindo a obediência rigorosa ao `package-lock.json`.
4. **Proteção da Produção:** Se alguém introduzir um bug na Controller de Faturas futuramente, a action falhará, cancelando o Pull Request antes que ele chegue no banco de dados da empresa.

## Como o Workflow funciona por baixo dos panos

```yaml
steps:
  - Checkout Repository # Clona a base de código na nuvem
  - Use Node.js # Instala a versão X do Node na nuvem
  - Install Dependencies # Baixa Prisma, NestJS, Jest, etc usando o lockfile
  - Generate Prisma Client # Compila a Engine relacional do Banco
  - Run Build # Confere se o TypeScript transpila sem dar erros bizarros (tipagem)
  - Run Unit Tests # O Grande Final: Executa a suíte de Mocks do LLM confirmando as regras de negócio sem gastar API local
```

Tudo isso dura cerca de `10 a 20 segundos`, e se for validado, adiciona uma insígnia de segurança na página inicial do painel.
