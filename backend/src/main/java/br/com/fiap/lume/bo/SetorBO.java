package br.com.fiap.lume.bo;

import br.com.fiap.lume.dao.SetorDAO;
import br.com.fiap.lume.dto.SetorDTO;
import br.com.fiap.lume.factory.ConnectionFactory;
import br.com.fiap.lume.model.Setor;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;

public class SetorBO {

    public List<SetorDTO> listar() throws SQLException {
        try (Connection conexao = ConnectionFactory.getConnection()) {
            return new SetorDAO(conexao).listar().stream().map(SetorBO::paraDTO).toList();
        }
    }

    private static SetorDTO paraDTO(Setor setor) {
        SetorDTO dto = new SetorDTO();
        dto.setId(setor.getId());
        dto.setNome(setor.getNome());
        dto.setCorredor(setor.getCorredor());
        dto.setIcone(setor.getIcone());
        dto.setX(setor.getPosicaoX());
        dto.setY(setor.getPosicaoY());
        dto.setLargura(setor.getLargura());
        dto.setAltura(setor.getAltura());
        return dto;
    }
}
