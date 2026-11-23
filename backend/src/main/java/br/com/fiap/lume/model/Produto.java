package br.com.fiap.lume.model;

public class Produto {

    private Integer id;
    private String nome;
    private Categoria categoria;
    private Setor setor;
    private String icone;
    private String descricaoSimples;
    private String descricaoTecnica;
    private Double preco;
    private String imagem;
    private String disponivel;
    private Integer alternativaId;
    private Double rendimentoM2PorLitro;
    private Double volumeLitros;
    private String prateleira;
    private Integer nivel;
    private String referencia;

    public Produto() {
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

    public Categoria getCategoria() {
        return categoria;
    }

    public void setCategoria(Categoria categoria) {
        this.categoria = categoria;
    }

    public Setor getSetor() {
        return setor;
    }

    public void setSetor(Setor setor) {
        this.setor = setor;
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

    public String getDisponivel() {
        return disponivel;
    }

    public void setDisponivel(String disponivel) {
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

    public String getPrateleira() {
        return prateleira;
    }

    public void setPrateleira(String prateleira) {
        this.prateleira = prateleira;
    }

    public Integer getNivel() {
        return nivel;
    }

    public void setNivel(Integer nivel) {
        this.nivel = nivel;
    }

    public String getReferencia() {
        return referencia;
    }

    public void setReferencia(String referencia) {
        this.referencia = referencia;
    }
}
