package br.com.fiap.lume;

import br.com.fiap.lume.factory.ConnectionFactory;
import org.glassfish.grizzly.http.server.HttpServer;
import org.glassfish.jersey.grizzly2.httpserver.GrizzlyHttpServerFactory;
import org.glassfish.jersey.server.ResourceConfig;

import java.io.IOException;
import java.net.BindException;
import java.net.URI;
import java.nio.file.Path;

public class Main {

    public static final int PORTA = 8080;
    public static final String ENDERECO = "http://localhost:" + PORTA;
    private static final URI URI_API = URI.create("http://0.0.0.0:" + PORTA + "/api");

    public static void main(String[] args) throws InterruptedException {
        try {
            ConnectionFactory.validarConfiguracao();
        } catch (IllegalStateException e) {
            System.err.println("[LUME] Não foi possível iniciar: " + e.getMessage());
            System.exit(1);
        }

        HttpServer servidor = criarServidor();
        try {
            servidor.start();
        } catch (BindException e) {
            System.err.println("[LUME] A porta " + PORTA + " já está em uso. Feche o outro programa e tente de novo.");
            System.exit(1);
        } catch (IOException e) {
            System.err.println("[LUME] Não foi possível iniciar o servidor: " + e.getMessage());
            System.exit(1);
        }
        Runtime.getRuntime().addShutdownHook(new Thread(servidor::shutdownNow));

        System.out.println("[LUME] Banco: " + ConnectionFactory.getUrl() + " (usuário " + System.getenv(ConnectionFactory.VARIAVEL_USUARIO).trim() + ")");
        System.out.println("[LUME] API no ar em " + ENDERECO + "/api  (teste: " + ENDERECO + "/api/status)");
        System.out.println("[LUME] Pressione Ctrl+C para encerrar.");
        Thread.currentThread().join();
    }

    private static HttpServer criarServidor() {
        ResourceConfig config = new ResourceConfig().packages("br.com.fiap.lume");
        HttpServer servidor = GrizzlyHttpServerFactory.createHttpServer(URI_API, config, false);

        Path frontend = SiteEstatico.localizarFrontend();
        if (frontend != null) {
            servidor.getServerConfiguration().addHttpHandler(new SiteEstatico(frontend), "/");
            System.out.println("[LUME] Site servido da pasta " + frontend + " em " + ENDERECO + "/");
        } else {
            System.err.println("[LUME] Pasta frontend/ não encontrada: só a API será servida. "
                    + "Rode a partir da pasta backend/ ou defina LUME_FRONTEND_DIR.");
        }
        return servidor;
    }
}
