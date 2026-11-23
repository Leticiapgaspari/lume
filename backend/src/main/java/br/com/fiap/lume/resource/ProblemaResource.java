package br.com.fiap.lume.resource;

import br.com.fiap.lume.bo.ProblemaBO;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;

import java.sql.SQLException;

@Path("/problemas")
@Produces(Json.UTF8)
public class ProblemaResource {

    private final ProblemaBO problemaBO = new ProblemaBO();

    @GET
    public Response listar() throws SQLException {
        return Response.ok(problemaBO.listar()).build();
    }

    @GET
    @Path("/{id}")
    public Response buscarPorId(@PathParam("id") String id) throws SQLException {
        return Response.ok(problemaBO.buscarPorId(id)).build();
    }
}
