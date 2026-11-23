package br.com.fiap.lume.exception;

import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

@Provider
public class NaoEncontradoExceptionMapper implements ExceptionMapper<NaoEncontradoException> {

    @Override
    public Response toResponse(NaoEncontradoException e) {
        return RespostaErro.criar(Response.Status.NOT_FOUND.getStatusCode(), e.getMessage());
    }
}
