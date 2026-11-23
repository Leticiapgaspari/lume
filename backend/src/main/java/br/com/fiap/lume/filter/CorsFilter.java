package br.com.fiap.lume.filter;

import jakarta.ws.rs.HttpMethod;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.container.PreMatching;
import jakarta.ws.rs.core.MultivaluedMap;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

@Provider
@PreMatching
public class CorsFilter implements ContainerRequestFilter, ContainerResponseFilter {

    @Override
    public void filter(ContainerRequestContext requisicao) {
        if (HttpMethod.OPTIONS.equalsIgnoreCase(requisicao.getMethod())) {
            requisicao.abortWith(Response.ok().build());
        }
    }

    @Override
    public void filter(ContainerRequestContext requisicao, ContainerResponseContext resposta) {
        MultivaluedMap<String, Object> cabecalhos = resposta.getHeaders();
        cabecalhos.putSingle("Access-Control-Allow-Origin", "*");
        cabecalhos.putSingle("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        cabecalhos.putSingle("Access-Control-Allow-Headers", "Content-Type, Accept");
        cabecalhos.putSingle("Access-Control-Max-Age", "86400");
    }
}
