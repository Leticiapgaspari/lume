package br.com.fiap.lume.dao;

import br.com.fiap.lume.model.Setor;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

public class SetorDAO {

    private static final String SQL_LISTAR = "SELECT ID_SETOR, NM_SETOR, DS_CORREDOR, DS_ICONE, NR_POSICAO_X, NR_POSICAO_Y, "
            + "NR_LARGURA, NR_ALTURA FROM T_LUME_SETOR ORDER BY ID_SETOR";
    private static final String SQL_EXISTE = "SELECT 1 FROM T_LUME_SETOR WHERE ID_SETOR = ?";

    private final Connection conexao;

    public SetorDAO(Connection conexao) {
        this.conexao = conexao;
    }

    public List<Setor> listar() throws SQLException {
        List<Setor> setores = new ArrayList<>();
        try (PreparedStatement ps = conexao.prepareStatement(SQL_LISTAR);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Setor setor = new Setor();
                setor.setId(rs.getInt("ID_SETOR"));
                setor.setNome(rs.getString("NM_SETOR"));
                setor.setCorredor(rs.getString("DS_CORREDOR"));
                setor.setIcone(rs.getString("DS_ICONE"));
                setor.setPosicaoX(rs.getInt("NR_POSICAO_X"));
                setor.setPosicaoY(rs.getInt("NR_POSICAO_Y"));
                setor.setLargura(rs.getInt("NR_LARGURA"));
                setor.setAltura(rs.getInt("NR_ALTURA"));
                setores.add(setor);
            }
        }
        return setores;
    }

    public boolean existe(int id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_EXISTE)) {
            ps.setInt(1, id);
            return Colunas.existe(ps);
        }
    }
}
