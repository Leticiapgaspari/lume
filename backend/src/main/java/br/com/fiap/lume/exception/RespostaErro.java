package br.com.fiap.lume.exception;

import br.com.fiap.lume.dto.ErroDTO;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

final class RespostaErro {

    private static final MediaType JSON_UTF8 = MediaType.APPLICATION_JSON_TYPE.withCharset("UTF-8");

    private RespostaErro() {
    }

    static Response criar(int status, String mensagem) {
        return Response.status(status)
                .type(JSON_UTF8)
                .entity(new ErroDTO(status, mensagem))
                .build();
    }
}
