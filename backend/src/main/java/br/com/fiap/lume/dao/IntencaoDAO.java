package br.com.fiap.lume.dao;

import br.com.fiap.lume.model.Intencao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

public class IntencaoDAO {

    private static final String SQL_LISTAR = "SELECT ID_INTENCAO, ID_PROBLEMA, DS_FRASE FROM LUME_INTENCAO_EXEMPLO ORDER BY ID_INTENCAO";

    private final Connection conexao;

    public IntencaoDAO(Connection conexao) {
        this.conexao = conexao;
    }

    public List<Intencao> listar() throws SQLException {
        List<Intencao> intencoes = new ArrayList<>();
        try (PreparedStatement ps = conexao.prepareStatement(SQL_LISTAR);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Intencao intencao = new Intencao();
                intencao.setId(rs.getInt("ID_INTENCAO"));
                intencao.setProblemaId(Colunas.inteiro(rs, "ID_PROBLEMA"));
                intencao.setFrase(rs.getString("DS_FRASE"));
                intencoes.add(intencao);
            }
        }
        return intencoes;
    }
}
