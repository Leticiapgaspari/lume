package br.com.fiap.lume.model;

public enum DecisaoIA {
    CONFIANTE("confiante"),
    DUVIDA("duvida"),
    NAO_RECONHECIDO("nao_reconhecido");

    private final String valor;

    DecisaoIA(String valor) {
        this.valor = valor;
    }

    public String getValor() {
        return valor;
    }

    public static DecisaoIA deValor(String valor) {
        for (DecisaoIA item : values()) {
            if (item.valor.equals(valor)) {
                return item;
            }
        }
        return null;
    }
}
