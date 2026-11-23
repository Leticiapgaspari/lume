package br.com.fiap.lume.dto;

import jakarta.json.bind.annotation.JsonbPropertyOrder;

@JsonbPropertyOrder({"id", "problemaId", "frase"})
public class IntencaoDTO {

    private Integer id;
    private Integer problemaId;
    private String frase;

    public IntencaoDTO() {
    }

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public Integer getProblemaId() {
        return problemaId;
    }

    public void setProblemaId(Integer problemaId) {
        this.problemaId = problemaId;
    }

    public String getFrase() {
        return frase;
    }

    public void setFrase(String frase) {
        this.frase = frase;
    }
}
