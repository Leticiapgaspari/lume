package br.com.fiap.lume.resource;

import br.com.fiap.lume.bo.ProdutoBO;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;

import java.sql.SQLException;

@Path("/produtos")
@Produces(Json.UTF8)
public class ProdutoResource {

    private final ProdutoBO produtoBO = new ProdutoBO();

    @GET
    public Response listar() throws SQLException {
        return Response.ok(produtoBO.listar()).build();
    }

    @GET
    @Path("/{id}")
    public Response buscarPorId(@PathParam("id") String id) throws SQLException {
        return Response.ok(produtoBO.buscarPorId(id)).build();
    }
}
