package br.com.fiap.lume.dao;

import br.com.fiap.lume.model.Categoria;
import br.com.fiap.lume.model.Produto;
import br.com.fiap.lume.model.Setor;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

public class ProdutoDAO {

    private static final String SQL_SELECT = "SELECT p.ID_PRODUTO, p.NM_PRODUTO, p.DS_ICONE, p.DS_SIMPLES, p.DS_TECNICA, p.VL_PRECO, "
            + "p.DS_URL_IMAGEM, p.ST_DISPONIVEL, p.ID_PRODUTO_ALTERNATIVO, p.NR_RENDIMENTO_M2_LITRO, p.NR_VOLUME_LITROS, "
            + "p.DS_PRATELEIRA, p.NR_NIVEL, p.DS_REFERENCIA, c.ID_CATEGORIA, c.NM_CATEGORIA, s.ID_SETOR, s.NM_SETOR, s.NR_CORREDOR "
            + "FROM LUME_PRODUTO p "
            + "JOIN LUME_CATEGORIA c ON c.ID_CATEGORIA = p.ID_CATEGORIA "
            + "JOIN LUME_SETOR s ON s.ID_SETOR = p.ID_SETOR";
    private static final String SQL_LISTAR = SQL_SELECT + " ORDER BY p.ID_PRODUTO";
    private static final String SQL_BUSCAR = SQL_SELECT + " WHERE p.ID_PRODUTO = ?";
    private static final String SQL_EXISTE = "SELECT 1 FROM LUME_PRODUTO WHERE ID_PRODUTO = ?";

    private final Connection conexao;

    public ProdutoDAO(Connection conexao) {
        this.conexao = conexao;
    }

    public List<Produto> listar() throws SQLException {
        List<Produto> produtos = new ArrayList<>();
        try (PreparedStatement ps = conexao.prepareStatement(SQL_LISTAR);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                produtos.add(montar(rs));
            }
        }
        return produtos;
    }

    public Produto buscarPorId(int id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_BUSCAR)) {
            ps.setInt(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? montar(rs) : null;
            }
        }
    }

    public boolean existe(int id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_EXISTE)) {
            ps.setInt(1, id);
            return Colunas.existe(ps);
        }
    }

    private Produto montar(ResultSet rs) throws SQLException {
        Categoria categoria = new Categoria();
        categoria.setId(rs.getInt("ID_CATEGORIA"));
        categoria.setNome(rs.getString("NM_CATEGORIA"));

        Setor setor = new Setor();
        setor.setId(rs.getInt("ID_SETOR"));
        setor.setNome(rs.getString("NM_SETOR"));
        setor.setCorredor(rs.getString("NR_CORREDOR"));

        Produto produto = new Produto();
        produto.setId(rs.getInt("ID_PRODUTO"));
        produto.setNome(rs.getString("NM_PRODUTO"));
        produto.setCategoria(categoria);
        produto.setSetor(setor);
        produto.setIcone(rs.getString("DS_ICONE"));
        produto.setDescricaoSimples(rs.getString("DS_SIMPLES"));
        produto.setDescricaoTecnica(rs.getString("DS_TECNICA"));
        produto.setPreco(Colunas.decimal(rs, "VL_PRECO"));
        produto.setImagem(rs.getString("DS_URL_IMAGEM"));
        produto.setDisponivel(rs.getString("ST_DISPONIVEL"));
        produto.setAlternativaId(Colunas.inteiro(rs, "ID_PRODUTO_ALTERNATIVO"));
        produto.setRendimentoM2PorLitro(Colunas.decimal(rs, "NR_RENDIMENTO_M2_LITRO"));
        produto.setVolumeLitros(Colunas.decimal(rs, "NR_VOLUME_LITROS"));
        produto.setPrateleira(rs.getString("DS_PRATELEIRA"));
        produto.setNivel(Colunas.inteiro(rs, "NR_NIVEL"));
        produto.setReferencia(rs.getString("DS_REFERENCIA"));
        return produto;
    }
}
