package br.com.fiap.lume.bo;

import br.com.fiap.lume.dao.ProdutoDAO;
import br.com.fiap.lume.dto.LocalizacaoDTO;
import br.com.fiap.lume.dto.ProdutoDTO;
import br.com.fiap.lume.exception.NaoEncontradoException;
import br.com.fiap.lume.factory.ConnectionFactory;
import br.com.fiap.lume.model.Produto;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;

public class ProdutoBO {

    public List<ProdutoDTO> listar() throws SQLException {
        try (Connection conexao = ConnectionFactory.getConnection()) {
            return new ProdutoDAO(conexao).listar().stream().map(ProdutoBO::paraDTO).toList();
        }
    }

    public ProdutoDTO buscarPorId(String id) throws SQLException {
        int numero = Identificador.converter(id);
        try (Connection conexao = ConnectionFactory.getConnection()) {
            Produto produto = new ProdutoDAO(conexao).buscarPorId(numero);
            if (produto == null) {
                throw new NaoEncontradoException("Produto " + numero + " não encontrado");
            }
            return paraDTO(produto);
        }
    }

    static ProdutoDTO paraDTO(Produto produto) {
        LocalizacaoDTO localizacao = new LocalizacaoDTO();
        localizacao.setSetorId(produto.getSetor().getId());
        localizacao.setSetor(produto.getSetor().getNome());
        localizacao.setCorredor(produto.getSetor().getCorredor());
        localizacao.setPrateleira(produto.getPrateleira());
        localizacao.setNivel(produto.getNivel());
        localizacao.setReferencia(produto.getReferencia());

        ProdutoDTO dto = new ProdutoDTO();
        dto.setId(produto.getId());
        dto.setNome(produto.getNome());
        dto.setCategoria(produto.getCategoria().getNome());
        dto.setIcone(produto.getIcone());
        dto.setDescricaoSimples(produto.getDescricaoSimples());
        dto.setDescricaoTecnica(produto.getDescricaoTecnica());
        dto.setPreco(produto.getPreco());
        dto.setImagem(produto.getImagem());
        dto.setDisponivel("S".equalsIgnoreCase(produto.getDisponivel()));
        dto.setAlternativaId(produto.getAlternativaId());
        dto.setRendimentoM2PorLitro(produto.getRendimentoM2PorLitro());
        dto.setVolumeLitros(produto.getVolumeLitros());
        dto.setLocalizacao(localizacao);
        return dto;
    }
}
