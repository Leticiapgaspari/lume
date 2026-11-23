package br.com.fiap.lume.resource;

import br.com.fiap.lume.bo.SessaoBO;
import br.com.fiap.lume.dto.SessaoDTO;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.sql.SQLException;

@Path("/sessoes")
@Produces(Json.UTF8)
public class SessaoResource {

    private final SessaoBO sessaoBO = new SessaoBO();

    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    public Response registrar(SessaoDTO sessao) throws SQLException {
        return Response.status(Response.Status.CREATED).entity(sessaoBO.registrar(sessao)).build();
    }
}
