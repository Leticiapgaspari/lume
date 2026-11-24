# lume
LUME by Leroy Merlin – autoatendimento inteligente para lojas físicas: do problema ao produto certo. Challenge FIAP 2026.

## Estrutura

- `frontend/`: site, publicado na Vercel com os dados de `frontend/data/*.json`.
- `backend/`: API Java (Jersey + Grizzly + JDBC/Oracle), que serve o mesmo site com os dados do banco em http://localhost:8080.
- `database/`: estrutura do banco de dados Oracle, scripts de criação das tabelas, inserção dos dados, consultas SQL e diagrama entidade-relacionamento.

Para rodar a versão integrada (criar as tabelas, configurar as variáveis de ambiente e iniciar), veja [backend/README.md](backend/README.md).

Para conhecer a estrutura do banco de dados, executar os scripts SQL e consultar os resultados esperados, veja [database/README.md](database/README.md).
