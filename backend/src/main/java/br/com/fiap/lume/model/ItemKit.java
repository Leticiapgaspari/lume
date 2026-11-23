package br.com.fiap.lume.model;

public class ItemKit {

    private Integer problemaId;
    private Integer ordem;
    private Integer produtoId;
    private TipoItem tipo;
    private String motivo;

    public ItemKit() {
    }

    public Integer getProblemaId() {
        return problemaId;
    }

    public void setProblemaId(Integer problemaId) {
        this.problemaId = problemaId;
    }

    public Integer getOrdem() {
        return ordem;
    }

    public void setOrdem(Integer ordem) {
        this.ordem = ordem;
    }

    public Integer getProdutoId() {
        return produtoId;
    }

    public void setProdutoId(Integer produtoId) {
        this.produtoId = produtoId;
    }

    public TipoItem getTipo() {
        return tipo;
    }

    public void setTipo(TipoItem tipo) {
        this.tipo = tipo;
    }

    public String getMotivo() {
        return motivo;
    }

    public void setMotivo(String motivo) {
        this.motivo = motivo;
    }
}
