package br.com.fiap.lume.bo;

import br.com.fiap.lume.dao.ProblemaDAO;
import br.com.fiap.lume.dao.ProdutoDAO;
import br.com.fiap.lume.dao.SessaoDAO;
import br.com.fiap.lume.dao.SetorDAO;
import br.com.fiap.lume.dto.SessaoDTO;
import br.com.fiap.lume.exception.ConflitoException;
import br.com.fiap.lume.exception.ValidacaoException;
import br.com.fiap.lume.factory.ConnectionFactory;
import br.com.fiap.lume.model.DecisaoIA;
import br.com.fiap.lume.model.EventoSessao;
import br.com.fiap.lume.model.ModoIA;
import br.com.fiap.lume.model.Sessao;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;
import java.util.function.Function;

public class SessaoBO {

    public static final List<String> MOTIVOS = List.of(
            "Não encontrei o produto",
            "Dúvida sobre qual comprar",
            "Preciso de medida/quantidade",
            "Outro");

    private static final List<String> EVENTOS = Arrays.stream(EventoSessao.values()).map(EventoSessao::getValor).toList();
    private static final List<String> DECISOES = Arrays.stream(DecisaoIA.values()).map(DecisaoIA::getValor).toList();
    private static final List<String> MODOS = Arrays.stream(ModoIA.values()).map(ModoIA::getValor).toList();
    private static final int TAMANHO_ID = 36;
    private static final int TAMANHO_PROBLEMA_DIGITADO = 150;
    private static final int TAMANHO_OBSERVACAO = 120;
    private static final int ORA_CHAVE_DUPLICADA = 1;
    private static final DateTimeFormatter FORMATO_DATA_HORA = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'");

    @FunctionalInterface
    private interface Verificacao {
        boolean existe(int id) throws SQLException;
    }

    public SessaoDTO registrar(SessaoDTO dto) throws SQLException {
        Sessao sessao = validar(dto);

        try (Connection conexao = ConnectionFactory.getConnection()) {
            ProblemaDAO problemaDAO = new ProblemaDAO(conexao);
            exigirExistente("problemaIdentificadoId", sessao.getProblemaIdentificadoId(), problemaDAO::existe);
            exigirExistente("produtoId", sessao.getProdutoId(), new ProdutoDAO(conexao)::existe);
            exigirExistente("setor", sessao.getSetorId(), new SetorDAO(conexao)::existe);
            exigirExistente("iaHipoteseId", sessao.getIaHipoteseId(), problemaDAO::existe);
            exigirExistente("escolhaProblemaId", sessao.getEscolhaProblemaId(), problemaDAO::existe);

            SessaoDAO sessaoDAO = new SessaoDAO(conexao);
            if (sessaoDAO.existe(sessao.getId())) {
                throw sessaoRepetida(sessao.getId());
            }
            try {
                sessaoDAO.inserir(sessao);
            } catch (SQLIntegrityConstraintViolationException e) {
                if (e.getErrorCode() == ORA_CHAVE_DUPLICADA) {
                    throw sessaoRepetida(sessao.getId());
                }
                throw e;
            }
            return paraDTO(sessaoDAO.buscarPorId(sessao.getId()));
        }
    }

    private Sessao validar(SessaoDTO dto) {
        if (dto == null) {
            throw new ValidacaoException("Envie a sessão em JSON no corpo da requisição");
        }

        String id = dto.getId() == null ? null : dto.getId().trim();
        if (id == null || id.isEmpty()) {
            throw new ValidacaoException("id é obrigatório");
        }
        if (id.length() > TAMANHO_ID) {
            throw new ValidacaoException("id deve ter até " + TAMANHO_ID + " caracteres");
        }
        if (dto.getChamouVendedor() == null) {
            throw new ValidacaoException("chamouVendedor é obrigatório (true ou false)");
        }

        String problemaDigitado = dto.getProblemaDigitado() == null ? "" : dto.getProblemaDigitado();
        if (problemaDigitado.length() > TAMANHO_PROBLEMA_DIGITADO) {
            throw new ValidacaoException("problemaDigitado deve ter até " + TAMANHO_PROBLEMA_DIGITADO + " caracteres");
        }
        String observacao = textoOpcional(dto.getObservacao());
        if (observacao != null && observacao.length() > TAMANHO_OBSERVACAO) {
            throw new ValidacaoException("observacao deve ter até " + TAMANHO_OBSERVACAO + " caracteres");
        }
        String motivo = textoOpcional(dto.getMotivo());
        if (motivo != null && !MOTIVOS.contains(motivo)) {
            throw new ValidacaoException("motivo deve ser um destes: " + String.join(", ", MOTIVOS));
        }

        Double probabilidade = dto.getIaProbabilidade();
        if (probabilidade != null && (probabilidade.isNaN() || probabilidade < 0 || probabilidade > 1)) {
            throw new ValidacaoException("iaProbabilidade deve estar entre 0 e 1");
        }

        Sessao sessao = new Sessao();
        sessao.setId(id);
        sessao.setDataHora(lerDataHora(dto.getDataHora()));
        sessao.setProblemaDigitado(problemaDigitado);
        sessao.setProblemaIdentificadoId(dto.getProblemaIdentificadoId());
        sessao.setProdutoId(dto.getProdutoId());
        sessao.setChamouVendedor(paraSimNao(dto.getChamouVendedor()));
        sessao.setSetorId(dto.getSetor());
        sessao.setMotivo(motivo);
        sessao.setObservacao(observacao);
        sessao.setEvento(lerOpcao("evento", dto.getEvento(), EventoSessao::deValor, EVENTOS));
        sessao.setIaHipoteseId(dto.getIaHipoteseId());
        sessao.setIaDecisao(lerOpcao("iaDecisao", dto.getIaDecisao(), DecisaoIA::deValor, DECISOES));
        sessao.setIaProbabilidade(probabilidade);
        sessao.setIaModo(lerOpcao("iaModo", dto.getIaModo(), ModoIA::deValor, MODOS));
        sessao.setEscolhaProblemaId(dto.getEscolhaProblemaId());
        sessao.setEscolheuOutraOpcao(dto.getEscolheuOutraOpcao() == null ? null : paraSimNao(dto.getEscolheuOutraOpcao()));
        return sessao;
    }

    private static LocalDateTime lerDataHora(String valor) {
        if (valor == null || valor.isBlank()) {
            throw new ValidacaoException("dataHora é obrigatória (ISO 8601, ex.: 2026-11-25T14:32:10.000Z)");
        }
        String texto = valor.trim();
        try {
            return OffsetDateTime.parse(texto).withOffsetSameInstant(ZoneOffset.UTC).toLocalDateTime();
        } catch (DateTimeParseException comFuso) {
            try {
                return LocalDateTime.parse(texto);
            } catch (DateTimeParseException semFuso) {
                throw new ValidacaoException("dataHora deve estar em ISO 8601 (ex.: 2026-11-25T14:32:10.000Z)");
            }
        }
    }

    private static <E> E lerOpcao(String campo, String valor, Function<String, E> conversor, List<String> aceitos) {
        String texto = textoOpcional(valor);
        if (texto == null) {
            return null;
        }
        E opcao = conversor.apply(texto);
        if (opcao == null) {
            throw new ValidacaoException(campo + " deve ser um destes: " + String.join(", ", aceitos));
        }
        return opcao;
    }

    private static void exigirExistente(String campo, Integer id, Verificacao verificacao) throws SQLException {
        if (id != null && !verificacao.existe(id)) {
            throw new ValidacaoException(campo + " " + id + " não existe");
        }
    }

    private static ConflitoException sessaoRepetida(String id) {
        return new ConflitoException("Sessão " + id + " já foi registrada");
    }

    private static String textoOpcional(String valor) {
        return valor == null || valor.isBlank() ? null : valor.trim();
    }

    private static String paraSimNao(boolean valor) {
        return valor ? "S" : "N";
    }

    private static Boolean deSimNao(String valor) {
        return valor == null ? null : "S".equalsIgnoreCase(valor);
    }

    private static SessaoDTO paraDTO(Sessao sessao) {
        SessaoDTO dto = new SessaoDTO();
        dto.setId(sessao.getId());
        dto.setDataHora(sessao.getDataHora().format(FORMATO_DATA_HORA));
        dto.setProblemaDigitado(sessao.getProblemaDigitado() == null ? "" : sessao.getProblemaDigitado());
        dto.setProblemaIdentificadoId(sessao.getProblemaIdentificadoId());
        dto.setProdutoId(sessao.getProdutoId());
        dto.setChamouVendedor(deSimNao(sessao.getChamouVendedor()));
        dto.setSetor(sessao.getSetorId());
        dto.setMotivo(sessao.getMotivo());
        dto.setObservacao(sessao.getObservacao());
        dto.setEvento(sessao.getEvento() == null ? null : sessao.getEvento().getValor());
        dto.setIaHipoteseId(sessao.getIaHipoteseId());
        dto.setIaDecisao(sessao.getIaDecisao() == null ? null : sessao.getIaDecisao().getValor());
        dto.setIaProbabilidade(sessao.getIaProbabilidade());
        dto.setIaModo(sessao.getIaModo() == null ? null : sessao.getIaModo().getValor());
        dto.setEscolhaProblemaId(sessao.getEscolhaProblemaId());
        dto.setEscolheuOutraOpcao(deSimNao(sessao.getEscolheuOutraOpcao()));
        return dto;
    }
}
