package br.com.fiap.lume.resource;

import br.com.fiap.lume.bo.IntencaoBO;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;

import java.sql.SQLException;

@Path("/intencoes")
@Produces(Json.UTF8)
public class IntencaoResource {

    private final IntencaoBO intencaoBO = new IntencaoBO();

    @GET
    public Response listar() throws SQLException {
        return Response.ok(intencaoBO.listar()).build();
    }
}
