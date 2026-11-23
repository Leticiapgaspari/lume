package br.com.fiap.lume.dto;

import jakarta.json.bind.annotation.JsonbPropertyOrder;

@JsonbPropertyOrder({"status", "erro"})
public class ErroDTO {

    private Integer status;
    private String erro;

    public ErroDTO() {
    }

    public ErroDTO(Integer status, String erro) {
        this.status = status;
        this.erro = erro;
    }

    public Integer getStatus() {
        return status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public String getErro() {
        return erro;
    }

    public void setErro(String erro) {
        this.erro = erro;
    }
}
