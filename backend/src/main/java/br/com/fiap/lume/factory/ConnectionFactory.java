package br.com.fiap.lume.factory;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

public final class ConnectionFactory {

    public static final String VARIAVEL_URL = "LUME_DB_URL";
    public static final String VARIAVEL_USUARIO = "LUME_DB_USER";
    public static final String VARIAVEL_SENHA = "LUME_DB_PASSWORD";
    private static final String URL_PADRAO = "jdbc:oracle:thin:@oracle.fiap.com.br:1521:orcl";
    private static final String TEMPO_LIMITE_CONEXAO_MS = "10000";

    private ConnectionFactory() {
    }

    public static void validarConfiguracao() {
        List<String> faltando = new ArrayList<>();
        if (variavel(VARIAVEL_USUARIO) == null) {
            faltando.add(VARIAVEL_USUARIO);
        }
        if (variavel(VARIAVEL_SENHA) == null) {
            faltando.add(VARIAVEL_SENHA);
        }
        if (!faltando.isEmpty()) {
            throw new IllegalStateException("Variável de ambiente obrigatória não definida: " + String.join(" e ", faltando)
                    + ". Defina " + VARIAVEL_USUARIO + " (RM do dono do schema) e " + VARIAVEL_SENHA
                    + " (senha do Oracle). No IntelliJ: Run > Edit Configurations > Environment variables.");
        }
    }

    public static String getUrl() {
        String url = variavel(VARIAVEL_URL);
        return url == null ? URL_PADRAO : url;
    }

    public static Connection getConnection() throws SQLException {
        Properties propriedades = new Properties();
        propriedades.setProperty("user", valorObrigatorio(VARIAVEL_USUARIO));
        propriedades.setProperty("password", valorObrigatorio(VARIAVEL_SENHA));
        propriedades.setProperty("oracle.net.CONNECT_TIMEOUT", TEMPO_LIMITE_CONEXAO_MS);
        return DriverManager.getConnection(getUrl(), propriedades);
    }

    public static boolean bancoDisponivel() {
        try (Connection conexao = getConnection()) {
            return conexao.isValid(5);
        } catch (SQLException e) {
            System.err.println("[LUME] Banco de dados indisponível: " + e.getMessage());
            return false;
        }
    }

    private static String valorObrigatorio(String nome) throws SQLException {
        String valor = variavel(nome);
        if (valor == null) {
            throw new SQLException("Variável de ambiente " + nome + " não definida");
        }
        return valor;
    }

    private static String variavel(String nome) {
        String valor = System.getenv(nome);
        return valor == null || valor.isBlank() ? null : valor.trim();
    }
}
