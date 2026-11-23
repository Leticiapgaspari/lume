package br.com.fiap.lume.resource;

import br.com.fiap.lume.bo.SetorBO;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;

import java.sql.SQLException;

@Path("/setores")
@Produces(Json.UTF8)
public class SetorResource {

    private final SetorBO setorBO = new SetorBO();

    @GET
    public Response listar() throws SQLException {
        return Response.ok(setorBO.listar()).build();
    }
}
