package br.com.fiap.lume.exception;

import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

@Provider
public class ValidacaoExceptionMapper implements ExceptionMapper<ValidacaoException> {

    @Override
    public Response toResponse(ValidacaoException e) {
        return RespostaErro.criar(Response.Status.BAD_REQUEST.getStatusCode(), e.getMessage());
    }
}
