# LUME by Leroy Merlin

**Do problema ao produto certo.**

O LUME é um autoatendimento para lojas físicas da Leroy Merlin. O cliente descreve o problema em palavras simples, como "minha torneira está pingando", e recebe o kit de produtos para resolver e o caminho até cada item na loja.

Challenge FIAP 2026 · Engenharia de Software (2º ano) · empresa parceira Leroy Merlin.

## Links

- **Site publicado (Vercel):** https://lume-fiap.vercel.app
- **Vídeo pitch:** <LINK DO YOUTUBE>

## Time

- Cristian Rezende de Almeida
- Felipe Vieira Espindola
- Letícia Santana Peixoto Gaspari
- Lucas Leite Tegner
- Marina Araujo T. Muniz Trindade

## Duas versões

| | Vercel (demonstração) | Esta versão (integrada) |
|---|---|---|
| Onde roda | https://lume-fiap.vercel.app | `http://localhost:8080`, na sua máquina |
| Dados | Arquivos JSON de demonstração, dentro do próprio site | Banco Oracle, lidos pela API Java |
| Atendimentos | Ficam só no navegador | Também são gravados no banco (`POST /api/sessoes`) |
| Para que serve | Abrir o LUME em qualquer celular, sem instalar nada | Mostrar o sistema completo: site, API e banco |

As telas e a IA são as mesmas nas duas versões. Muda só a origem dos dados.

## Tecnologias

- **Front-end:** HTML, CSS e JavaScript (módulos ES, sem build), Bootstrap 5.3 e Bootstrap Icons.
- **IA (no navegador):** pré-processamento do texto, corretor ortográfico, TF-IDF com similaridade de cosseno, Naive Bayes e extração de entidades.
- **Back-end:** Java 17, Maven (via Maven Wrapper), Jersey 3 com Grizzly, JSON-B e JDBC.
- **Banco de dados:** Oracle (servidor da FIAP), driver `ojdbc8`.
- **Ferramentas:** Insomnia (coleção de testes da API) e Vercel (publicação da versão de demonstração).

## Estrutura de pastas

```
lume/
├── frontend/   site: páginas HTML, CSS, scripts e a IA
├── backend/    API Java que lê o Oracle e também serve o site
│   └── insomnia/   coleção de requisições da API
└── database/   scripts SQL (criação, carga e consultas) e diagrama ER
```

Detalhes de cada parte:

- [frontend/README.md](frontend/README.md): páginas, scripts e configuração do site.
- [backend/README.md](backend/README.md): endpoints, validações, pacotes e solução de problemas.
- [database/README.md](database/README.md): tabelas, contagens esperadas e decisões do modelo.

## Como rodar

Você vai precisar de Java 17 e de uma conta no Oracle. O Maven não precisa ser instalado, porque o wrapper baixa sozinho.

**1. Banco.** No SQL Developer, conectado à sua conta Oracle, rode cada script com F5, nesta ordem:

1. `database/01_create_tables.sql`
2. `database/02_inserts.sql`
3. `database/03_consultas.sql`

**2. Variáveis de ambiente.** Informe o usuário e a senha da sua conta Oracle. No PowerShell:

```powershell
$env:LUME_DB_USER="rm123456"
$env:LUME_DB_PASSWORD="suaSenha"
```

**3. API e site.** No mesmo terminal, dentro da pasta `backend/`:

```powershell
.\mvnw.cmd compile exec:java
```

No Linux ou Mac, use `./mvnw compile exec:java`.

**4. Abrir.** Acesse http://localhost:8080. Para conferir a conexão com o banco, abra http://localhost:8080/api/status. A resposta esperada é `{ "status": "ok", "banco": "ok" }`.

Para rodar pelo IntelliJ ou resolver um erro de download do Maven, veja o [README do backend](backend/README.md).
