# LUME - API Java

API REST que entrega ao site os setores, produtos, kits e frases de treino da IA guardados no Oracle, e grava cada atendimento. O mesmo programa serve o site em http://localhost:8080.

Usa Java 17, Maven 3.9 (via Maven Wrapper), Jersey com Grizzly, JSON-B e JDBC (`ojdbc8`).

## Como rodar

### 1. Banco

No SQL Developer, conectado à sua conta Oracle, rode como script (F5), nesta ordem:

1. `database/01_create_tables.sql` (apaga e recria as tabelas `LUME_*`)
2. `database/02_inserts.sql`
3. `database/03_consultas.sql`

### 2. Variáveis de ambiente

| Variável | Valor |
|---|---|
| `LUME_DB_USER` | RM dono do schema (ex.: `rm123456`) |
| `LUME_DB_PASSWORD` | senha do Oracle |
| `LUME_DB_URL` | opcional; padrão `jdbc:oracle:thin:@oracle.fiap.com.br:1521:orcl` |

No IntelliJ: Run > Edit Configurations > Main > Environment variables:

```
LUME_DB_USER=rm123456;LUME_DB_PASSWORD=suaSenha
```

### 3. Iniciar

- IntelliJ: abra a pasta `backend` como projeto Maven e rode `br.com.fiap.lume.Main`.
- Terminal, dentro de `backend`:
  - Windows: `.\mvnw.cmd compile exec:java`
  - Linux/Mac: `./mvnw compile exec:java`

Na primeira vez o wrapper baixa o Maven 3.9.16 para `~/.m2/wrapper`. Se o download falhar no Windows com `PKIX path building failed`, rode antes no PowerShell:

```
$env:MAVEN_OPTS="-Djavax.net.ssl.trustStoreType=Windows-ROOT"
```

Para conferir, abra http://localhost:8080/api/status. A resposta esperada é `{ "status": "ok", "banco": "ok" }`.

O site é procurado em `../frontend` ou em `frontend`, dependendo de onde o programa foi iniciado. Para usar outra pasta, defina `LUME_FRONTEND_DIR`.

## Endpoints

| Método | Endpoint | Resposta |
|---|---|---|
| GET | `/api/setores` | 5 setores |
| GET | `/api/produtos` | 24 produtos |
| GET | `/api/produtos/{id}` | um produto (400 se o id não for número, 404 se não existir) |
| GET | `/api/problemas` | 5 problemas com os itens do kit |
| GET | `/api/problemas/{id}` | um problema (400, 404) |
| GET | `/api/intencoes` | 106 frases de treino |
| POST | `/api/sessoes` | 201 com a sessão gravada (400 dado inválido, 409 id repetido) |
| GET | `/api/status` | situação da API e do banco (503 se o banco não responder) |

Os erros seguem o formato `{ "status": 404, "erro": "Produto 99 não encontrado" }`.

Exemplo de `POST /api/sessoes`:

```json
{
  "id": "3f6c2a1e-8b4d-4c2a-9e1f-0a7b5c6d8e90",
  "dataHora": "2026-11-25T14:32:10.000Z",
  "problemaDigitado": "tornera pingando na cozinha",
  "problemaIdentificadoId": 1,
  "produtoId": null,
  "chamouVendedor": false,
  "iaHipoteseId": 1,
  "iaDecisao": "confiante",
  "iaProbabilidade": 0.81,
  "iaModo": "completo"
}
```

O `SessaoBO` valida:

- `id`, `dataHora` (ISO 8601) e `chamouVendedor` são obrigatórios.
- `problemaDigitado` tem até 150 caracteres e `observacao` até 120.
- `iaDecisao` aceita `confiante`, `duvida` ou `nao_reconhecido`; `iaModo` aceita `completo` ou `conservador`; `evento` aceita `cancelamento` ou `escolha`.
- `motivo` aceita "Não encontrei o produto", "Dúvida sobre qual comprar", "Preciso de medida/quantidade" ou "Outro".
- `iaProbabilidade` fica entre 0 e 1.
- Os ids de problema, produto e setor precisam existir no banco.

## Insomnia

A coleção `insomnia/lume-api.json` tem uma requisição para cada endpoint e para os principais erros (Application > Import).

## Pacotes

```
src/main/java/br/com/fiap/lume/
├── Main.java          sobe o servidor: API em /api e site em /
├── SiteEstatico.java  serve a pasta frontend
├── factory/           conexão com o Oracle
├── model/             classes das tabelas e enums
├── dto/               formato do JSON
├── dao/               SQL
├── bo/                regras e validações
├── resource/          endpoints
├── exception/         exceções e tratamento dos erros HTTP
├── filter/            CORS
└── config/            configuração do JSON-B
```
