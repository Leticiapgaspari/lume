package br.com.fiap.lume.dto;

import jakarta.json.bind.annotation.JsonbPropertyOrder;

import java.util.List;

@JsonbPropertyOrder({"id", "titulo", "frase", "descricao", "icone", "palavrasChave", "itens"})
public class ProblemaDTO {

    private Integer id;
    private String titulo;
    private String frase;
    private String descricao;
    private String icone;
    private List<String> palavrasChave;
    private List<ItemKitDTO> itens;

    public ProblemaDTO() {
    }

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getTitulo() {
        return titulo;
    }

    public void setTitulo(String titulo) {
        this.titulo = titulo;
    }

    public String getFrase() {
        return frase;
    }

    public void setFrase(String frase) {
        this.frase = frase;
    }

    public String getDescricao() {
        return descricao;
    }

    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public String getIcone() {
        return icone;
    }

    public void setIcone(String icone) {
        this.icone = icone;
    }

    public List<String> getPalavrasChave() {
        return palavrasChave;
    }

    public void setPalavrasChave(List<String> palavrasChave) {
        this.palavrasChave = palavrasChave;
    }

    public List<ItemKitDTO> getItens() {
        return itens;
    }

    public void setItens(List<ItemKitDTO> itens) {
        this.itens = itens;
    }
}
