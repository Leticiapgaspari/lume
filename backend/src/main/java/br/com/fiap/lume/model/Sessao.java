package br.com.fiap.lume.model;

import java.time.LocalDateTime;

public class Sessao {

    private String id;
    private LocalDateTime dataHora;
    private String problemaDigitado;
    private Integer problemaIdentificadoId;
    private Integer produtoId;
    private String chamouVendedor;
    private Integer setorId;
    private String motivo;
    private String observacao;
    private EventoSessao evento;
    private Integer iaHipoteseId;
    private DecisaoIA iaDecisao;
    private Double iaProbabilidade;
    private ModoIA iaModo;
    private Integer escolhaProblemaId;
    private String escolheuOutraOpcao;

    public Sessao() {
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public LocalDateTime getDataHora() {
        return dataHora;
    }

    public void setDataHora(LocalDateTime dataHora) {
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

    public String getChamouVendedor() {
        return chamouVendedor;
    }

    public void setChamouVendedor(String chamouVendedor) {
        this.chamouVendedor = chamouVendedor;
    }

    public Integer getSetorId() {
        return setorId;
    }

    public void setSetorId(Integer setorId) {
        this.setorId = setorId;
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

    public EventoSessao getEvento() {
        return evento;
    }

    public void setEvento(EventoSessao evento) {
        this.evento = evento;
    }

    public Integer getIaHipoteseId() {
        return iaHipoteseId;
    }

    public void setIaHipoteseId(Integer iaHipoteseId) {
        this.iaHipoteseId = iaHipoteseId;
    }

    public DecisaoIA getIaDecisao() {
        return iaDecisao;
    }

    public void setIaDecisao(DecisaoIA iaDecisao) {
        this.iaDecisao = iaDecisao;
    }

    public Double getIaProbabilidade() {
        return iaProbabilidade;
    }

    public void setIaProbabilidade(Double iaProbabilidade) {
        this.iaProbabilidade = iaProbabilidade;
    }

    public ModoIA getIaModo() {
        return iaModo;
    }

    public void setIaModo(ModoIA iaModo) {
        this.iaModo = iaModo;
    }

    public Integer getEscolhaProblemaId() {
        return escolhaProblemaId;
    }

    public void setEscolhaProblemaId(Integer escolhaProblemaId) {
        this.escolhaProblemaId = escolhaProblemaId;
    }

    public String getEscolheuOutraOpcao() {
        return escolheuOutraOpcao;
    }

    public void setEscolheuOutraOpcao(String escolheuOutraOpcao) {
        this.escolheuOutraOpcao = escolheuOutraOpcao;
    }
}
