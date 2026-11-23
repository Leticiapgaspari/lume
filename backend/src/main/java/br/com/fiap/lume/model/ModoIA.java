package br.com.fiap.lume.model;

public enum ModoIA {
    COMPLETO("completo"),
    CONSERVADOR("conservador");

    private final String valor;

    ModoIA(String valor) {
        this.valor = valor;
    }

    public String getValor() {
        return valor;
    }

    public static ModoIA deValor(String valor) {
        for (ModoIA item : values()) {
            if (item.valor.equals(valor)) {
                return item;
            }
        }
        return null;
    }
}
