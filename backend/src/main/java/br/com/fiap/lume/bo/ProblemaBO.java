package br.com.fiap.lume.bo;

import br.com.fiap.lume.dao.ProblemaDAO;
import br.com.fiap.lume.dao.ProdutoDAO;
import br.com.fiap.lume.dto.ItemKitDTO;
import br.com.fiap.lume.dto.ProblemaDTO;
import br.com.fiap.lume.dto.ProdutoDTO;
import br.com.fiap.lume.exception.NaoEncontradoException;
import br.com.fiap.lume.factory.ConnectionFactory;
import br.com.fiap.lume.model.ItemKit;
import br.com.fiap.lume.model.Problema;
import br.com.fiap.lume.model.Produto;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class ProblemaBO {

    public List<ProblemaDTO> listar() throws SQLException {
        try (Connection conexao = ConnectionFactory.getConnection()) {
            List<Problema> problemas = new ProblemaDAO(conexao).listar();
            Map<Integer, ProdutoDTO> produtos = produtosPorId(conexao);
            return problemas.stream().map(problema -> paraDTO(problema, produtos)).toList();
        }
    }

    public ProblemaDTO buscarPorId(String id) throws SQLException {
        int numero = Identificador.converter(id);
        try (Connection conexao = ConnectionFactory.getConnection()) {
            Problema problema = new ProblemaDAO(conexao).buscarPorId(numero);
            if (problema == null) {
                throw new NaoEncontradoException("Problema " + numero + " não encontrado");
            }
            return paraDTO(problema, produtosPorId(conexao));
        }
    }

    private static Map<Integer, ProdutoDTO> produtosPorId(Connection conexao) throws SQLException {
        Map<Integer, ProdutoDTO> produtos = new HashMap<>();
        for (Produto produto : new ProdutoDAO(conexao).listar()) {
            produtos.put(produto.getId(), ProdutoBO.paraDTO(produto));
        }
        return produtos;
    }

    private static ProblemaDTO paraDTO(Problema problema, Map<Integer, ProdutoDTO> produtos) {
        List<ItemKitDTO> itens = new ArrayList<>();
        problema.getItens().stream()
                .sorted(Comparator.comparing(ItemKit::getOrdem))
                .forEach(item -> {
                    ProdutoDTO produto = produtos.get(item.getProdutoId());
                    if (produto == null || item.getTipo() == null) {
                        System.err.println("[LUME] Item " + item.getOrdem() + " do problema " + problema.getId()
                                + " ignorado: produto ou tipo inválido.");
                        return;
                    }
                    ItemKitDTO dto = new ItemKitDTO();
                    dto.setTipo(item.getTipo().getValor());
                    dto.setMotivo(item.getMotivo());
                    dto.setProduto(produto);
                    itens.add(dto);
                });

        ProblemaDTO dto = new ProblemaDTO();
        dto.setId(problema.getId());
        dto.setTitulo(problema.getTitulo());
        dto.setFrase(problema.getFrase());
        dto.setDescricao(problema.getDescricao());
        dto.setIcone(problema.getIcone());
        dto.setPalavrasChave(new ArrayList<>(problema.getPalavrasChave()));
        dto.setItens(itens);
        return dto;
    }
}
