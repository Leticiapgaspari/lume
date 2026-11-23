package br.com.fiap.lume.exception;

import jakarta.json.bind.JsonbException;
import jakarta.json.stream.JsonParsingException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

@Provider
public class ErroGeralExceptionMapper implements ExceptionMapper<Throwable> {

    @Override
    public Response toResponse(Throwable e) {
        if (e instanceof WebApplicationException web) {
            int status = web.getResponse().getStatus();
            return RespostaErro.criar(status, mensagemPorStatus(status));
        }
        if (jsonInvalido(e)) {
            return RespostaErro.criar(Response.Status.BAD_REQUEST.getStatusCode(),
                    "JSON inválido: verifique a sintaxe e os tipos dos campos");
        }
        System.err.println("[LUME] Erro inesperado ao processar a requisição:");
        e.printStackTrace();
        return RespostaErro.criar(Response.Status.INTERNAL_SERVER_ERROR.getStatusCode(), "Erro interno");
    }

    private static boolean jsonInvalido(Throwable e) {
        for (Throwable causa = e; causa != null; causa = causa.getCause()) {
            if (causa instanceof JsonbException || causa instanceof JsonParsingException) {
                return true;
            }
        }
        return false;
    }

    private static String mensagemPorStatus(int status) {
        return switch (status) {
            case 400 -> "Requisição inválida: envie um JSON válido no corpo";
            case 404 -> "Recurso não encontrado";
            case 405 -> "Método não permitido neste endereço";
            case 406 -> "Esta API responde apenas em application/json";
            case 415 -> "Envie o corpo em JSON (Content-Type: application/json)";
            default -> status >= 500 ? "Erro interno" : "Requisição não atendida";
        };
    }
}
