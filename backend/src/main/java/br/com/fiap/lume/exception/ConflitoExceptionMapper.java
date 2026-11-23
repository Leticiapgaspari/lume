package br.com.fiap.lume.exception;

import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

@Provider
public class ConflitoExceptionMapper implements ExceptionMapper<ConflitoException> {

    @Override
    public Response toResponse(ConflitoException e) {
        return RespostaErro.criar(Response.Status.CONFLICT.getStatusCode(), e.getMessage());
    }
}
