package br.com.fiap.lume.model;

public enum TipoItem {
    PRINCIPAL("principal"),
    FERRAMENTA("ferramenta"),
    COMPLEMENTAR("complementar"),
    SEGURANCA("seguranca");

    private final String valor;

    TipoItem(String valor) {
        this.valor = valor;
    }

    public String getValor() {
        return valor;
    }

    public static TipoItem deValor(String valor) {
        for (TipoItem tipo : values()) {
            if (tipo.valor.equals(valor)) {
                return tipo;
            }
        }
        return null;
    }
}
