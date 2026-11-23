package br.com.fiap.lume.bo;

import br.com.fiap.lume.dao.IntencaoDAO;
import br.com.fiap.lume.dto.IntencaoDTO;
import br.com.fiap.lume.factory.ConnectionFactory;
import br.com.fiap.lume.model.Intencao;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;

public class IntencaoBO {

    private static final int FORA_DO_ESCOPO = 0;

    public List<IntencaoDTO> listar() throws SQLException {
        try (Connection conexao = ConnectionFactory.getConnection()) {
            return new IntencaoDAO(conexao).listar().stream().map(IntencaoBO::paraDTO).toList();
        }
    }

    private static IntencaoDTO paraDTO(Intencao intencao) {
        IntencaoDTO dto = new IntencaoDTO();
        dto.setId(intencao.getId());
        dto.setProblemaId(intencao.getProblemaId() == null ? FORA_DO_ESCOPO : intencao.getProblemaId());
        dto.setFrase(intencao.getFrase());
        return dto;
    }
}
