package br.com.fiap.lume.model;

public class Intencao {

    private Integer id;
    private Integer problemaId;
    private String frase;

    public Intencao() {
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
