-- Consulta 1 - Setores ordenados de acordo os IDs
SELECT s.ID_SETOR    AS id,
       s.NM_SETOR    AS nome,
       s.NR_CORREDOR AS corredor,
       s.DS_ICONE    AS icone,
       s.NR_POS_X    AS x,
       s.NR_POS_Y    AS y,
       s.NR_LARGURA  AS largura,
       s.NR_ALTURA   AS altura
  FROM LUME_SETOR s
 ORDER BY s.ID_SETOR;

-- Consulta 2 - Produto e suas informações (categoria, setor, corredor, descrição, etc...)
SELECT p.ID_PRODUTO              AS id,
       p.NM_PRODUTO              AS nome,
       c.NM_CATEGORIA            AS categoria,
       p.DS_ICONE                AS icone,
       p.DS_SIMPLES              AS descricao_simples,
       p.DS_TECNICA              AS descricao_tecnica,
       p.VL_PRECO                AS preco,
       p.DS_URL_IMAGEM           AS imagem,
       p.ST_DISPONIVEL           AS disponivel,
       p.ID_PRODUTO_ALTERNATIVO  AS alternativa_id,
       p.NR_RENDIMENTO_M2_LITRO  AS rendimento_m2_por_litro,
       p.NR_VOLUME_LITROS        AS volume_litros,
       s.ID_SETOR                AS setor_id,
       s.NM_SETOR                AS setor,
       s.NR_CORREDOR             AS corredor,
       p.DS_PRATELEIRA           AS prateleira,
       p.NR_NIVEL                AS nivel,
       p.DS_REFERENCIA           AS referencia
  FROM LUME_PRODUTO p
  JOIN LUME_CATEGORIA c ON c.ID_CATEGORIA = p.ID_CATEGORIA
  JOIN LUME_SETOR     s ON s.ID_SETOR     = p.ID_SETOR
 ORDER BY p.ID_PRODUTO;

-- Consulta 3 - Prooduto por ID e suas informações (Buscando apenas o ID 4)
SELECT p.ID_PRODUTO              AS id,
       p.NM_PRODUTO              AS nome,
       c.NM_CATEGORIA            AS categoria,
       p.DS_ICONE                AS icone,
       p.DS_SIMPLES              AS descricao_simples,
       p.DS_TECNICA              AS descricao_tecnica,
       p.VL_PRECO                AS preco,
       p.DS_URL_IMAGEM           AS imagem,
       p.ST_DISPONIVEL           AS disponivel,
       p.ID_PRODUTO_ALTERNATIVO  AS alternativa_id,
       p.NR_RENDIMENTO_M2_LITRO  AS rendimento_m2_por_litro,
       p.NR_VOLUME_LITROS        AS volume_litros,
       s.ID_SETOR                AS setor_id,
       s.NM_SETOR                AS setor,
       s.NR_CORREDOR             AS corredor,
       p.DS_PRATELEIRA           AS prateleira,
       p.NR_NIVEL                AS nivel,
       p.DS_REFERENCIA           AS referencia
  FROM LUME_PRODUTO p
  JOIN LUME_CATEGORIA c ON c.ID_CATEGORIA = p.ID_CATEGORIA
  JOIN LUME_SETOR     s ON s.ID_SETOR     = p.ID_SETOR
 WHERE p.ID_PRODUTO = 4;

-- Consulta 4 - Problemas e as palavras chaves e as palavras chaves
SELECT pr.ID_PROBLEMA  AS id,
       pr.DS_TITULO    AS titulo,
       pr.DS_FRASE     AS frase,
       pr.DS_DESCRICAO AS descricao,
       pr.DS_ICONE     AS icone,
       pc.DS_PALAVRA   AS palavra_chave,
       pc.NR_ORDEM     AS ordem
  FROM LUME_PROBLEMA pr
  JOIN LUME_PALAVRA_CHAVE pc ON pc.ID_PROBLEMA = pr.ID_PROBLEMA
 ORDER BY pr.ID_PROBLEMA, pc.NR_ORDEM;

-- Consulta 5 - A consulta busca os produtos necessários para resolver um problema
SELECT ik.NR_ORDEM               AS ordem,
       ik.TP_ITEM                AS tipo,
       ik.DS_MOTIVO              AS motivo,
       p.ID_PRODUTO              AS produto_id,
       p.NM_PRODUTO              AS nome,
       c.NM_CATEGORIA            AS categoria,
       p.DS_ICONE                AS icone,
       p.DS_SIMPLES              AS descricao_simples,
       p.DS_TECNICA              AS descricao_tecnica,
       p.VL_PRECO                AS preco,
       p.DS_URL_IMAGEM           AS imagem,
       p.ST_DISPONIVEL           AS disponivel,
       p.ID_PRODUTO_ALTERNATIVO  AS alternativa_id,
       p.NR_RENDIMENTO_M2_LITRO  AS rendimento_m2_por_litro,
       p.NR_VOLUME_LITROS        AS volume_litros,
       s.ID_SETOR                AS setor_id,
       s.NM_SETOR                AS setor,
       s.NR_CORREDOR             AS corredor,
       p.DS_PRATELEIRA           AS prateleira,
       p.NR_NIVEL                AS nivel,
       p.DS_REFERENCIA           AS referencia
  FROM LUME_ITEM_KIT ik
  JOIN LUME_PROBLEMA  pr ON pr.ID_PROBLEMA  = ik.ID_PROBLEMA
  JOIN LUME_PRODUTO   p  ON p.ID_PRODUTO    = ik.ID_PRODUTO
  JOIN LUME_CATEGORIA c  ON c.ID_CATEGORIA  = p.ID_CATEGORIA
  JOIN LUME_SETOR     s  ON s.ID_SETOR      = p.ID_SETOR
 WHERE pr.ID_PROBLEMA = 2
 ORDER BY ik.NR_ORDEM;

-- Consulta 6 - Frases de treino, se aparecer alguma frase fora do escopo retorna NULL
SELECT i.ID_INTENCAO               AS id,
       NVL(i.ID_PROBLEMA, 0)       AS problema_id,
       i.DS_FRASE                  AS frase
  FROM LUME_INTENCAO_EXEMPLO i
 ORDER BY i.ID_INTENCAO;

-- Consulta 7 - Uma sessão de teste é feita, retorna com um SELECT e no final a inserção é desfeita
INSERT INTO LUME_SESSAO_ATENDIMENTO
  (ID_SESSAO, DT_HORA, DS_TEXTO_DIGITADO, ID_PROBLEMA_IDENTIFICADO, ID_PRODUTO, ID_SETOR,
   ST_CHAMOU_VENDEDOR, DS_MOTIVO, DS_OBSERVACAO, TP_EVENTO,
   ID_IA_HIPOTESE, TP_IA_DECISAO, NR_IA_PROBABILIDADE, TP_IA_MODO, ID_ESCOLHA_PROBLEMA, ST_ESCOLHEU_OUTRA)
VALUES
  ('11111111-2222-3333-4444-555555555555', SYSTIMESTAMP, 'minha torneira esta pingando', 1, NULL, 4,
   'N', NULL, NULL, 'escolha',
   1, 'confiante', 0.92, 'completo', NULL, NULL);

SELECT * FROM LUME_SESSAO_ATENDIMENTO;

ROLLBACK;

-- Consulta 8 - Quantas buscas foram feitas para cada problema
SELECT pr.ID_PROBLEMA          AS id_problema,
       pr.DS_TITULO            AS problema,
       COUNT(s.ID_SESSAO)      AS qtd_buscas
  FROM LUME_PROBLEMA pr
  LEFT JOIN LUME_SESSAO_ATENDIMENTO s ON s.ID_PROBLEMA_IDENTIFICADO = pr.ID_PROBLEMA
 GROUP BY pr.ID_PROBLEMA, pr.DS_TITULO
 ORDER BY qtd_buscas DESC, pr.ID_PROBLEMA;

-- Consulta 9 - Buscas não reconhecidas pela IA
SELECT s.ID_SESSAO, s.DT_HORA, s.DS_TEXTO_DIGITADO, s.NR_IA_PROBABILIDADE
  FROM LUME_SESSAO_ATENDIMENTO s
 WHERE s.TP_IA_DECISAO = 'nao_reconhecido'
 ORDER BY s.DT_HORA DESC;

-- Consulta 10 - Atendimentos de vendedor por setor e por dia
SELECT st.NM_SETOR               AS setor,
       TRUNC(s.DT_HORA)          AS dia,
       COUNT(*)                  AS qtd_chamadas
  FROM LUME_SESSAO_ATENDIMENTO s
  JOIN LUME_SETOR st ON st.ID_SETOR = s.ID_SETOR
 WHERE s.ST_CHAMOU_VENDEDOR = 'S'
 GROUP BY st.NM_SETOR, TRUNC(s.DT_HORA)
 ORDER BY dia DESC, st.NM_SETOR;

-- Consulta 11 - Problemas com menos de 3 itens listados ou sem um item principal
SELECT pr.ID_PROBLEMA, pr.DS_TITULO
  FROM LUME_PROBLEMA pr
 WHERE pr.ID_PROBLEMA IN (
         SELECT ik.ID_PROBLEMA
           FROM LUME_ITEM_KIT ik
          GROUP BY ik.ID_PROBLEMA
         HAVING COUNT(*) < 3
             OR SUM(CASE WHEN ik.TP_ITEM = 'principal' THEN 1 ELSE 0 END) <> 1
       )
    OR NOT EXISTS (
         SELECT 1 FROM LUME_ITEM_KIT ik WHERE ik.ID_PROBLEMA = pr.ID_PROBLEMA
       );

-- Consulta 12 - Apresenta o valor total de cada kit e a quantidade de setores a visitar
SELECT pr.ID_PROBLEMA               AS id_problema,
       pr.DS_TITULO                 AS kit,
       COUNT(*)                     AS qtd_itens,
       SUM(p.VL_PRECO)              AS valor_total,
       COUNT(DISTINCT p.ID_SETOR)   AS qtd_setores
  FROM LUME_PROBLEMA pr
  JOIN LUME_ITEM_KIT ik ON ik.ID_PROBLEMA = pr.ID_PROBLEMA
  JOIN LUME_PRODUTO  p  ON p.ID_PRODUTO   = ik.ID_PRODUTO
 GROUP BY pr.ID_PROBLEMA, pr.DS_TITULO
 ORDER BY pr.ID_PROBLEMA;
