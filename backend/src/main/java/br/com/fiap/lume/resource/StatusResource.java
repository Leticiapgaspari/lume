package br.com.fiap.lume.resource;

import br.com.fiap.lume.factory.ConnectionFactory;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Response;

import java.util.LinkedHashMap;
import java.util.Map;

@Path("/status")
@Produces(Json.UTF8)
public class StatusResource {

    @GET
    public Response verificar() {
        boolean bancoOk = ConnectionFactory.bancoDisponivel();
        Map<String, String> corpo = new LinkedHashMap<>();
        corpo.put("status", "ok");
        corpo.put("banco", bancoOk ? "ok" : "indisponivel");
        Response.Status status = bancoOk ? Response.Status.OK : Response.Status.SERVICE_UNAVAILABLE;
        return Response.status(status).entity(corpo).build();
    }
}
