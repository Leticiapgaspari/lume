package br.com.fiap.lume.model;

public enum EventoSessao {
    CANCELAMENTO("cancelamento"),
    ESCOLHA("escolha");

    private final String valor;

    EventoSessao(String valor) {
        this.valor = valor;
    }

    public String getValor() {
        return valor;
    }

    public static EventoSessao deValor(String valor) {
        for (EventoSessao item : values()) {
            if (item.valor.equals(valor)) {
                return item;
            }
        }
        return null;
    }
}
