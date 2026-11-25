package br.com.fiap.lume.dao;

import br.com.fiap.lume.model.DecisaoIA;
import br.com.fiap.lume.model.EventoSessao;
import br.com.fiap.lume.model.ModoIA;
import br.com.fiap.lume.model.Sessao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;

public class SessaoDAO {

    private static final String COLUNAS = "ID_SESSAO, DT_HORA, DS_TEXTO_DIGITADO, ID_PROBLEMA_IDENTIFICADO, ID_PRODUTO, "
            + "ST_CHAMOU_VENDEDOR, ID_SETOR, DS_MOTIVO, DS_OBSERVACAO, TP_EVENTO, ID_IA_HIPOTESE, TP_IA_DECISAO, "
            + "NR_IA_PROBABILIDADE, TP_IA_MODO, ID_ESCOLHA_PROBLEMA, ST_ESCOLHEU_OUTRA";
    private static final String SQL_INSERIR = "INSERT INTO LUME_SESSAO_ATENDIMENTO (" + COLUNAS + ") "
            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    private static final String SQL_BUSCAR = "SELECT " + COLUNAS + " FROM LUME_SESSAO_ATENDIMENTO WHERE ID_SESSAO = ?";
    private static final String SQL_EXISTE = "SELECT 1 FROM LUME_SESSAO_ATENDIMENTO WHERE ID_SESSAO = ?";

    private final Connection conexao;

    public SessaoDAO(Connection conexao) {
        this.conexao = conexao;
    }

    public void inserir(Sessao sessao) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_INSERIR)) {
            ps.setString(1, sessao.getId());
            ps.setTimestamp(2, Timestamp.valueOf(sessao.getDataHora()));
            Colunas.texto(ps, 3, sessao.getProblemaDigitado());
            Colunas.inteiro(ps, 4, sessao.getProblemaIdentificadoId());
            Colunas.inteiro(ps, 5, sessao.getProdutoId());
            ps.setString(6, sessao.getChamouVendedor());
            Colunas.inteiro(ps, 7, sessao.getSetorId());
            Colunas.texto(ps, 8, sessao.getMotivo());
            Colunas.texto(ps, 9, sessao.getObservacao());
            Colunas.texto(ps, 10, sessao.getEvento() == null ? null : sessao.getEvento().getValor());
            Colunas.inteiro(ps, 11, sessao.getIaHipoteseId());
            Colunas.texto(ps, 12, sessao.getIaDecisao() == null ? null : sessao.getIaDecisao().getValor());
            Colunas.decimal(ps, 13, sessao.getIaProbabilidade());
            Colunas.texto(ps, 14, sessao.getIaModo() == null ? null : sessao.getIaModo().getValor());
            Colunas.inteiro(ps, 15, sessao.getEscolhaProblemaId());
            Colunas.texto(ps, 16, sessao.getEscolheuOutraOpcao());
            ps.executeUpdate();
        }
    }

    public Sessao buscarPorId(String id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_BUSCAR)) {
            ps.setString(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? montar(rs) : null;
            }
        }
    }

    public boolean existe(String id) throws SQLException {
        try (PreparedStatement ps = conexao.prepareStatement(SQL_EXISTE)) {
            ps.setString(1, id);
            return Colunas.existe(ps);
        }
    }

    private Sessao montar(ResultSet rs) throws SQLException {
        Sessao sessao = new Sessao();
        sessao.setId(rs.getString("ID_SESSAO"));
        sessao.setDataHora(rs.getTimestamp("DT_HORA").toLocalDateTime());
        sessao.setProblemaDigitado(rs.getString("DS_TEXTO_DIGITADO"));
        sessao.setProblemaIdentificadoId(Colunas.inteiro(rs, "ID_PROBLEMA_IDENTIFICADO"));
        sessao.setProdutoId(Colunas.inteiro(rs, "ID_PRODUTO"));
        sessao.setChamouVendedor(rs.getString("ST_CHAMOU_VENDEDOR"));
        sessao.setSetorId(Colunas.inteiro(rs, "ID_SETOR"));
        sessao.setMotivo(rs.getString("DS_MOTIVO"));
        sessao.setObservacao(rs.getString("DS_OBSERVACAO"));
        sessao.setEvento(EventoSessao.deValor(rs.getString("TP_EVENTO")));
        sessao.setIaHipoteseId(Colunas.inteiro(rs, "ID_IA_HIPOTESE"));
        sessao.setIaDecisao(DecisaoIA.deValor(rs.getString("TP_IA_DECISAO")));
        sessao.setIaProbabilidade(Colunas.decimal(rs, "NR_IA_PROBABILIDADE"));
        sessao.setIaModo(ModoIA.deValor(rs.getString("TP_IA_MODO")));
        sessao.setEscolhaProblemaId(Colunas.inteiro(rs, "ID_ESCOLHA_PROBLEMA"));
        sessao.setEscolheuOutraOpcao(rs.getString("ST_ESCOLHEU_OUTRA"));
        return sessao;
    }
}
