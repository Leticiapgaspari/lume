package br.com.fiap.lume;

import org.glassfish.grizzly.http.server.Request;
import org.glassfish.grizzly.http.server.Response;
import org.glassfish.grizzly.http.server.StaticHttpHandler;
import org.glassfish.grizzly.http.util.HttpStatus;
import org.glassfish.grizzly.http.util.MimeType;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

public class SiteEstatico extends StaticHttpHandler {

    private static final String VARIAVEL_PASTA = "LUME_FRONTEND_DIR";
    private static final List<String> PASTAS_PROVAVEIS = List.of("../frontend", "frontend", "../../frontend");

    static {
        MimeType.add("json", "application/json");
    }

    private final Path pagina404;

    public SiteEstatico(Path pasta) {
        super(pasta.toString());
        this.pagina404 = pasta.resolve("404.html");
        setFileCacheEnabled(false);
    }

    public static Path localizarFrontend() {
        String configurada = System.getenv(VARIAVEL_PASTA);
        if (configurada != null && !configurada.isBlank()) {
            Path pasta = Path.of(configurada.trim()).toAbsolutePath().normalize();
            return Files.isRegularFile(pasta.resolve("index.html")) ? pasta : null;
        }
        for (String candidata : PASTAS_PROVAVEIS) {
            Path pasta = Path.of(candidata).toAbsolutePath().normalize();
            if (Files.isRegularFile(pasta.resolve("index.html"))) {
                return pasta;
            }
        }
        return null;
    }

    @Override
    protected boolean handle(String uri, Request requisicao, Response resposta) throws Exception {
        if (uri.contains("/.")) {
            return false;
        }
        return super.handle(uri, requisicao, resposta);
    }

    @Override
    protected void onMissingResource(Request requisicao, Response resposta) throws Exception {
        String uri = getRelativeURI(requisicao);
        if (uri != null && semExtensao(uri) && handle(uri + ".html", requisicao, resposta)) {
            return;
        }
        enviar404(resposta);
    }

    private static boolean semExtensao(String uri) {
        String ultimo = uri.substring(uri.lastIndexOf('/') + 1);
        return !ultimo.isEmpty() && !ultimo.contains(".");
    }

    private void enviar404(Response resposta) throws IOException {
        resposta.setStatus(HttpStatus.NOT_FOUND_404);
        resposta.setContentType("text/html;charset=UTF-8");
        if (!Files.isRegularFile(pagina404)) {
            resposta.getWriter().write("<h1>404 - Página não encontrada</h1>");
            return;
        }
        byte[] conteudo = Files.readAllBytes(pagina404);
        resposta.setContentLength(conteudo.length);
        try (OutputStream saida = resposta.getOutputStream()) {
            saida.write(conteudo);
        }
    }
}
