# LUME - Front-end

Site em HTML, CSS, Bootstrap e JavaScript (módulos ES, sem build). Os dados vêm todos da API em [`../backend`](../backend/README.md).

## Como abrir

Suba o back-end e abra http://localhost:8080, que já serve esta pasta. Também dá para abrir pelo Live Server do VS Code: nesse caso o site chama a API em `http://localhost:8080`.

Se a API estiver fora do ar, as páginas mostram um aviso com o botão "Tentar de novo".

## Configuração

Em `assets/js/config.js`:

- `API_BASE_URL`: vazio quando o site é servido pelo Java; `http://localhost:8080` nos outros casos.
- `TIMEOUT_MS`: tempo de espera pela API (5 s).
- `IA_MODO`: `completo` (Naive Bayes + TF-IDF) ou `conservador` (TF-IDF + palavras-chave).

## Arquivos

```
frontend/
├── *.html             uma página por tela
└── assets/
    ├── css/lume.css
    └── js/
        ├── config.js
        ├── data.js        chamadas à API
        ├── session.js     sessões e buscas recentes (localStorage + POST /api/sessoes)
        ├── components.js  cabeçalho, rodapé, cards e aviso de sem conexão
        ├── map.js         mapa da loja em SVG
        ├── search.js      busca por palavras-chave, usada se a IA falhar
        ├── ia/            IA (pré-processamento, corretor, TF-IDF, Naive Bayes, entidades)
        └── pages/         script de cada página
```
