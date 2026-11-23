package br.com.fiap.lume.bo;

import br.com.fiap.lume.exception.ValidacaoException;

final class Identificador {

    private Identificador() {
    }

    static int converter(String valor) {
        String texto = valor == null ? "" : valor.trim();
        if (!texto.matches("-?\\d{1,9}")) {
            throw new ValidacaoException("O id deve ser um número inteiro (recebido: \"" + texto + "\")");
        }
        return Integer.parseInt(texto);
    }
}
