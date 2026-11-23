package br.com.fiap.lume.dto;

import jakarta.json.bind.annotation.JsonbPropertyOrder;

@JsonbPropertyOrder({"id", "dataHora", "problemaDigitado", "problemaIdentificadoId", "produtoId", "chamouVendedor", "setor", "motivo", "observacao", "evento", "iaHipoteseId", "iaDecisao", "iaProbabilidade", "iaModo", "escolhaProblemaId", "escolheuOutraOpcao"})
public class SessaoDTO {

    private String id;
    private String dataHora;
    private String problemaDigitado;
    private Integer problemaIdentificadoId;
    private Integer produtoId;
    private Boolean chamouVendedor;
    private Integer setor;
    private String motivo;
    private String observacao;
    private String evento;
    private Integer iaHipoteseId;
    private String iaDecisao;
    private Double iaProbabilidade;
    private String iaModo;
    private Integer escolhaProblemaId;
    private Boolean escolheuOutraOpcao;

    public SessaoDTO() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getDataHora() {
        return dataHora;
    }

    public void setDataHora(String dataHora) {
        this.dataHora = dataHora;
    }

    public String getProblemaDigitado() {
        return problemaDigitado;
    }

    public void setProblemaDigitado(String problemaDigitado) {
        this.problemaDigitado = problemaDigitado;
    }

    public Integer getProblemaIdentificadoId() {
        return problemaIdentificadoId;
    }

    public void setProblemaIdentificadoId(Integer problemaIdentificadoId) {
        this.problemaIdentificadoId = problemaIdentificadoId;
    }

    public Integer getProdutoId() {
        return produtoId;
    }

    public void setProdutoId(Integer produtoId) {
        this.produtoId = produtoId;
    }

    public Boolean getChamouVendedor() {
        return chamouVendedor;
    }

    public void setChamouVendedor(Boolean chamouVendedor) {
        this.chamouVendedor = chamouVendedor;
    }

    public Integer getSetor() {
        return setor;
    }

    public void setSetor(Integer setor) {
        this.setor = setor;
    }

    public String getMotivo() {
        return motivo;
    }

    public void setMotivo(String motivo) {
        this.motivo = motivo;
    }

    public String getObservacao() {
        return observacao;
    }

    public void setObservacao(String observacao) {
        this.observacao = observacao;
    }

    public String getEvento() {
        return evento;
    }

    public void setEvento(String evento) {
        this.evento = evento;
    }

    public Integer getIaHipoteseId() {
        return iaHipoteseId;
    }

    public void setIaHipoteseId(Integer iaHipoteseId) {
        this.iaHipoteseId = iaHipoteseId;
    }

    public String getIaDecisao() {
        return iaDecisao;
    }

    public void setIaDecisao(String iaDecisao) {
        this.iaDecisao = iaDecisao;
    }

    public Double getIaProbabilidade() {
        return iaProbabilidade;
    }

    public void setIaProbabilidade(Double iaProbabilidade) {
        this.iaProbabilidade = iaProbabilidade;
    }

    public String getIaModo() {
        return iaModo;
    }

    public void setIaModo(String iaModo) {
        this.iaModo = iaModo;
    }

    public Integer getEscolhaProblemaId() {
        return escolhaProblemaId;
    }

    public void setEscolhaProblemaId(Integer escolhaProblemaId) {
        this.escolhaProblemaId = escolhaProblemaId;
    }

    public Boolean getEscolheuOutraOpcao() {
        return escolheuOutraOpcao;
    }

    public void setEscolheuOutraOpcao(Boolean escolheuOutraOpcao) {
        this.escolheuOutraOpcao = escolheuOutraOpcao;
    }
}
