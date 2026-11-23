package br.com.fiap.lume.dto;

import jakarta.json.bind.annotation.JsonbPropertyOrder;

@JsonbPropertyOrder({"id", "nome", "categoria", "icone", "descricaoSimples", "descricaoTecnica", "preco", "imagem", "disponivel", "alternativaId", "rendimentoM2PorLitro", "volumeLitros", "localizacao"})
public class ProdutoDTO {

    private Integer id;
    private String nome;
    private String categoria;
    private String icone;
    private String descricaoSimples;
    private String descricaoTecnica;
    private Double preco;
    private String imagem;
    private Boolean disponivel;
    private Integer alternativaId;
    private Double rendimentoM2PorLitro;
    private Double volumeLitros;
    private LocalizacaoDTO localizacao;

    public ProdutoDTO() {
    }

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getCategoria() {
        return categoria;
    }

    public void setCategoria(String categoria) {
        this.categoria = categoria;
    }

    public String getIcone() {
        return icone;
    }

    public void setIcone(String icone) {
        this.icone = icone;
    }

    public String getDescricaoSimples() {
        return descricaoSimples;
    }

    public void setDescricaoSimples(String descricaoSimples) {
        this.descricaoSimples = descricaoSimples;
    }

    public String getDescricaoTecnica() {
        return descricaoTecnica;
    }

    public void setDescricaoTecnica(String descricaoTecnica) {
        this.descricaoTecnica = descricaoTecnica;
    }

    public Double getPreco() {
        return preco;
    }

    public void setPreco(Double preco) {
        this.preco = preco;
    }

    public String getImagem() {
        return imagem;
    }

    public void setImagem(String imagem) {
        this.imagem = imagem;
    }

    public Boolean getDisponivel() {
        return disponivel;
    }

    public void setDisponivel(Boolean disponivel) {
        this.disponivel = disponivel;
    }

    public Integer getAlternativaId() {
        return alternativaId;
    }

    public void setAlternativaId(Integer alternativaId) {
        this.alternativaId = alternativaId;
    }

    public Double getRendimentoM2PorLitro() {
        return rendimentoM2PorLitro;
    }

    public void setRendimentoM2PorLitro(Double rendimentoM2PorLitro) {
        this.rendimentoM2PorLitro = rendimentoM2PorLitro;
    }

    public Double getVolumeLitros() {
        return volumeLitros;
    }

    public void setVolumeLitros(Double volumeLitros) {
        this.volumeLitros = volumeLitros;
    }

    public LocalizacaoDTO getLocalizacao() {
        return localizacao;
    }

    public void setLocalizacao(LocalizacaoDTO localizacao) {
        this.localizacao = localizacao;
    }
}
