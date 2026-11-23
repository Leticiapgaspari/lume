# LUME – API Java

API REST do LUME (Challenge FIAP 2026 – Leroy Merlin). Entrega ao front os setores, produtos, kits e frases de treino da IA guardados no Oracle e registra cada busca e chamada de vendedor.

O mesmo programa serve o site (pasta `../frontend`) e a API. Basta abrir **http://localhost:8080**.

## Tecnologias

- Java 17+ e Maven
- Jersey (JAX-RS) com servidor Grizzly
- JSON-B (`jersey-media-json-binding`)
- JDBC com `ojdbc8` (Oracle da FIAP)

## Como rodar

### 1. Criar as tabelas no Oracle

No SQL Developer, conectado ao schema do grupo, execute em ordem (F5, "Executar script"):

1. `sql/01_tabelas.sql`: cria as 8 tabelas `T_LUME_*`. Se elas já existirem, o script apaga e recria.
2. `sql/02_dados.sql`: insere os mesmos dados de `frontend/data/*.json`: 5 setores, 24 produtos, 5 kits e 106 frases.

### 2. Configurar as variáveis de ambiente

O RM e a senha nunca ficam no código. A `ConnectionFactory` lê:

| Variável | Valor | Obrigatória |
|---|---|---|
| `LUME_DB_USER` | RM do dono do schema (ex.: `rm123456`) | Sim |
| `LUME_DB_PASSWORD` | Senha do Oracle | Sim |
| `LUME_DB_URL` | Padrão: `jdbc:oracle:thin:@oracle.fiap.com.br:1521:orcl` | Não |

No IntelliJ, o caminho é **Run → Edit Configurations → (Main) → Environment variables**:

```
LUME_DB_USER=rm123456;LUME_DB_PASSWORD=suaSenha
```

Se `LUME_DB_USER` ou `LUME_DB_PASSWORD` faltarem, o programa não sobe e mostra qual delas falta.

### 3. Iniciar

- **IntelliJ:** abra a pasta `backend` como projeto Maven e rode a classe `br.com.fiap.lume.Main`.
- **Terminal:** dentro de `backend`, rode `mvn compile exec:java`.

Depois abra:

- Site: http://localhost:8080
- Teste rápido: http://localhost:8080/api/status, que deve responder `{ "status": "ok", "banco": "ok" }`

O site é procurado em `../frontend` (rodando da pasta `backend`) ou em `frontend` (rodando da raiz do repositório). Para usar outra pasta, defina `LUME_FRONTEND_DIR`.

## Endpoints

Todos usam o prefixo `/api` e respondem em `application/json; charset=UTF-8`. As listas vêm ordenadas por ID.

| Método | Endpoint | Sucesso | Erros |
|---|---|---|---|
| GET | `/api/setores` | 200 + 5 setores | – |
| GET | `/api/produtos` | 200 + 24 produtos | – |
| GET | `/api/produtos/{id}` | 200 + um produto | 400 id não numérico, 404 inexistente |
| GET | `/api/problemas` | 200 + 5 problemas com os itens completos | – |
| GET | `/api/problemas/{id}` | 200 + um problema | 400, 404 |
| GET | `/api/intencoes` | 200 + 106 frases de treino | – |
| POST | `/api/sessoes` | 201 + a sessão gravada | 400 dado inválido, 409 id repetido |
| GET | `/api/status` | 200 `{ "status": "ok", "banco": "ok" }` | 503 se o banco não responder |

Todo erro tem o mesmo formato: `{ "status": 404, "erro": "Produto 99 não encontrado" }`. Erros inesperados viram 500 com `"Erro interno"`. O detalhe só aparece no console do servidor.

### Exemplo de `POST /api/sessoes`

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

Regras validadas no `SessaoBO`:

- **Obrigatórios:**
  - `id`, com até 36 caracteres e ainda não gravado
  - `dataHora`, em ISO 8601
  - `chamouVendedor`
- **Tamanhos:** `problemaDigitado` até 150 caracteres e `observacao` até 120.
- **Valores aceitos:**
  - `motivo` ∈ "Não encontrei o produto", "Dúvida sobre qual comprar", "Preciso de medida/quantidade" ou "Outro"
  - `iaDecisao` ∈ `confiante`, `duvida`, `nao_reconhecido`
  - `iaModo` ∈ `completo`, `conservador`
  - `evento` ∈ `cancelamento`, `escolha`
  - `iaProbabilidade` entre 0 e 1
- **IDs que precisam existir no banco:** `problemaIdentificadoId`, `produtoId`, `setor`, `iaHipoteseId` e `escolhaProblemaId`.

## Testar no Insomnia

Importe `insomnia/lume-api.json` (**Application → Import**). A coleção tem uma requisição para cada endpoint e para os principais erros.

## Estrutura

```
backend/
├── pom.xml
├── sql/                     scripts do banco (tabelas + dados)
├── insomnia/                coleção de testes
└── src/main/java/br/com/fiap/lume/
    ├── Main.java            sobe o Grizzly: API em /api e site em /
    ├── SiteEstatico.java    serve a pasta frontend (com 404.html e URLs sem .html)
    ├── factory/             ConnectionFactory (variáveis de ambiente)
    ├── model/               espelham as tabelas + enums TipoItem, DecisaoIA, ModoIA, EventoSessao
    ├── dto/                 formato exato do JSON trocado com o front
    ├── dao/                 SQL com PreparedStatement
    ├── bo/                  regras, validações e montagem dos DTOs
    ├── resource/            endpoints REST
    ├── exception/           exceções + ExceptionMapper (400, 404, 409, 500)
    ├── filter/              CorsFilter
    └── config/              JSON-B escrevendo campos nulos
```

## Ligação com o front

O front é o mesmo da Vercel. O `frontend/assets/js/config.js` liga a API sozinho quando o site roda em `localhost`:

| Onde o site roda | `USE_API` | `API_BASE_URL` |
|---|---|---|
| Vercel | `false` (usa os JSON de `/data`) | – |
| Java, em http://localhost:8080 | `true` | `""` |
| Live Server (porta 5500) | `true` | `http://localhost:8080` |

Se a API falhar, o `data.js` volta para os JSON locais e as telas continuam funcionando. O `session.js` grava cada sessão no navegador e também envia `POST /api/sessoes`. Se o envio falhar, o usuário não percebe nada.
