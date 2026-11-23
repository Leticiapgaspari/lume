package br.com.fiap.lume.dao;

import br.com.fiap.lume.model.ItemKit;
import br.com.fiap.lume.model.Problema;
import br.com.fiap.lume.model.TipoItem;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ProblemaDAO {

    private static final String SQL_PROBLEMAS = "SELECT ID_PROBLEMA, DS_TITULO, DS_FRASE, DS_DESCRICAO, DS_ICONE FROM T_LUME_PROBLEMA";
    private static final String SQL_PALAVRAS = "SELECT ID_PROBLEMA, DS_PALAVRA FROM T_LUME_PALAVRA_CHAVE";
    private static final String SQL_ITENS = "SELECT ID_PROBLEMA, NR_ORDEM, ID_PRODUTO, TP_ITEM, DS_MOTIVO FROM T_LUME_ITEM_KIT";
    private static final String FILTRO_ID = " WHERE ID_PROBLEMA = ?";
    private static final String ORDEM_PROBLEMAS = " ORDER BY ID_PROBLEMA";
    private static final String ORDEM_FILHOS = " ORDER BY ID_PROBLEMA, NR_ORDEM";
    private static final String SQL_EXISTE = "SELECT 1 FROM T_LUME_PROBLEMA WHERE ID_PROBLEMA = ?";

    private final Connection conexao;

    public ProblemaDAO(Connection conexao) {
        this.conexao = conexao;
    }

    public List<Problema> listar() throws SQLException {
        return consultar(null);
    }

    public Problema buscarPorId(int id) throws SQLException {
        List<Problema> problemas = consultar(id);
        return problemas.isEmpty() ? null : problemas.get(0);
    }

    public boolean existe(int id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_EXISTE)) {
            ps.setInt(1, id);
            return Colunas.existe(ps);
        }
    }

    private List<Problema> consultar(Integer id) throws SQLException {
        String filtro = id == null ? "" : FILTRO_ID;
        Map<Integer, Problema> problemas = new LinkedHashMap<>();

        try (PreparedStatement ps = preparar(SQL_PROBLEMAS + filtro + ORDEM_PROBLEMAS, id);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Problema problema = new Problema();
                problema.setId(rs.getInt("ID_PROBLEMA"));
                problema.setTitulo(rs.getString("DS_TITULO"));
                problema.setFrase(rs.getString("DS_FRASE"));
                problema.setDescricao(rs.getString("DS_DESCRICAO"));
                problema.setIcone(rs.getString("DS_ICONE"));
                problemas.put(problema.getId(), problema);
            }
        }
        if (problemas.isEmpty()) {
            return new ArrayList<>();
        }

        try (PreparedStatement ps = preparar(SQL_PALAVRAS + filtro + ORDEM_FILHOS, id);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Problema problema = problemas.get(rs.getInt("ID_PROBLEMA"));
                if (problema != null) {
                    problema.getPalavrasChave().add(rs.getString("DS_PALAVRA"));
                }
            }
        }

        try (PreparedStatement ps = preparar(SQL_ITENS + filtro + ORDEM_FILHOS, id);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Problema problema = problemas.get(rs.getInt("ID_PROBLEMA"));
                if (problema != null) {
                    ItemKit item = new ItemKit();
                    item.setProblemaId(problema.getId());
                    item.setOrdem(rs.getInt("NR_ORDEM"));
                    item.setProdutoId(rs.getInt("ID_PRODUTO"));
                    item.setTipo(TipoItem.deValor(rs.getString("TP_ITEM")));
                    item.setMotivo(rs.getString("DS_MOTIVO"));
                    problema.getItens().add(item);
                }
            }
        }

        return new ArrayList<>(problemas.values());
    }

    private PreparedStatement preparar(String sql, Integer id) throws SQLException {
        PreparedStatement ps = conexao.prepareStatement(sql);
        if (id != null) {
            ps.setInt(1, id);
        }
        return ps;
    }
}
