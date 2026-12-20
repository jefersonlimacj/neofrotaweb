import { useEffect, useRef, useState, type FormEvent } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import { Link } from "react-router-dom";
import { apiUrl } from "../../apiUrl";
import { acesso } from "./dados";
import "./catalogo.css";

const consulta = gql`
  query CatalogoPainel {
    catalogoCarros { avisoFotos cores marcas { id nome modelos { id nome pasta fotosPorCor { cor versao } } } }
  }
`;
const novaMarca = gql`
  mutation NovaMarca($nome: String!) { cadastrarMarca(nome: $nome) { id nome } }
`;
const novoModelo = gql`
  mutation NovoModelo($marcaId: ID!, $nome: String!) {
    cadastrarModelo(marcaId: $marcaId, nome: $nome) { id nome }
  }
`;
type Modelo = { id: string; nome: string; pasta: string | null; fotosPorCor: { cor: string; versao: number }[] };
type Marca = { id: string; nome: string; modelos: Modelo[] };
type Dados = { catalogoCarros: { marcas: Marca[]; cores: string[]; avisoFotos: string | null } };
type Foto = { modelo: Modelo; marca: string; cor: string };
type Props = { token: string; owner: boolean; sair: () => void };
const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/_/g," ");
const titulo = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const chave = (f: Foto) => f.modelo.id + "-" + f.cor;
const urlFoto = (f: Foto, versao = f.modelo.fotosPorCor.find(item => item.cor === f.cor)?.versao) =>
  "https://cdn.neofrota.com/storage/v1/object/public/neofrotabkt/carros/" +
  f.modelo.pasta + "/" + f.cor + ".png" + (versao ? "?v=" + versao : "");
const limite = 40;

function Imagem({ foto, versao }: { foto: Foto; versao?: number }) {
  const [falhou, falhar] = useState(false);
  if (!foto.modelo.pasta || falhou) return <div className="nfSemFoto">
    <i aria-hidden="true">image_not_supported</i>
    {foto.modelo.pasta ? "Foto indisponível" : "Nome de pasta inválido"}
  </div>;
  return <img loading="lazy" src={urlFoto(foto, versao)} onError={() => falhar(true)}
    alt={[foto.marca, foto.modelo.nome, foto.cor].join(" ")}/>;
}

export function Catalogo({ token, owner, sair }: Props) {
  const op = acesso(token);
  const { data, loading, error, refetch } = useQuery<Dados>(consulta, { ...op, notifyOnNetworkStatusChange: true });
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [cor, setCor] = useState("");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(0);
  const [versoes, setVersoes] = useState<Record<string, number>>({});
  const [aviso, informar] = useState("");
  const [editor, abrir] = useState<"marca" | "modelo" | Foto | null>(null);
  const [erro, alertar] = useState("");
  const [arquivo, selecionar] = useState<File | null>(null);
  const [preview, exibir] = useState("");
  const [ocupado, aguardar] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [criar] = useMutation(editor === "marca" ? novaMarca : novoModelo, op);
  const foto = typeof editor === "object" ? editor : null;
  const expirou = error?.graphQLErrors.some(e => e.extensions?.code === "UNAUTHENTICATED");
  useEffect(() => { if (expirou) sair(); }, [expirou, sair]);
  useEffect(() => { if (editor) dialog.current?.showModal(); }, [editor]);
  useEffect(() => {
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    exibir(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  function fechar() {
    abrir(null); alertar(""); selecionar(null); exibir("");
  }
  function filtrarMarca(id: string) {
    setMarca(id); setModelo(""); setPagina(0);
  }
  function limpar() {
    filtrarMarca(""); setCor(""); setBusca(""); informar("");
  }
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!owner || ocupado) return;
    const campos = new FormData(e.currentTarget);
    alertar("");
    aguardar(true);
    try {
      if (foto) {
        if (!arquivo || arquivo.size > 5 * 1024 * 1024 || arquivo.type !== "image/png")
          return alertar("Selecione um PNG de até 5 MB.");
        const imagem = new Image();
        imagem.src = preview;
        try { await imagem.decode(); } catch { return alertar("Não foi possível abrir a imagem."); }
        if (imagem.naturalWidth > 4096 || imagem.naturalHeight > 4096)
          return alertar("A imagem deve ter até 4096 × 4096 pixels.");
        const descricao = [foto.marca, foto.modelo.nome, titulo(foto.cor)].join(" · ");
        if (!window.confirm("Publicar a foto de " + descricao + "? Essa ação substitui a imagem atual para todas as operadoras.")) return;
        const resp = await fetch(apiUrl + "/catalogo/" + foto.modelo.id + "/" + foto.cor, {
          method: "PUT", headers: { authorization: "Bearer " + token, "Content-Type": "image/png" }, body: arquivo,
        });
        if (resp.status === 401) return sair();
        const resultado = await resp.json().catch(() => null);
        if (!resp.ok || !resultado?.versao) return alertar(resultado?.erro || "Falha no envio. Confira a conexão e o limite de tamanho do servidor.");
        setVersoes(antes => ({ ...antes, [chave(foto)]: resultado.versao }));
        informar("Foto publicada · " + descricao);
        void refetch().catch(() => informar("Foto publicada. Recarregue o catálogo para atualizar as cores."));
      } else {
        const nome = String(campos.get("nome") || "").trim();
        const marcaId = String(campos.get("marcaId") || "");
        if (!nome) return alertar("Informe o nome.");
        const { data: resposta } = await criar({ variables: { nome, marcaId } });
        limpar();
        filtrarMarca(resposta.cadastrarMarca?.id || marcaId);
        setModelo(resposta.cadastrarModelo?.id || "");
        informar(nome + (editor === "marca" ? " cadastrada. Agora adicione um modelo." : " cadastrado. Selecione a cor para enviar a foto."));
        void refetch().catch(() => informar("Cadastro salvo. Recarregue o catálogo."));
      }
      fechar();
    } catch (err) {
      const gqlErro = (err as {graphQLErrors?: {extensions?: {code?: string}; message: string}[]}).graphQLErrors?.[0];
      if (gqlErro?.extensions?.code === "UNAUTHENTICATED") return sair();
      alertar(gqlErro?.extensions?.code === "BAD_USER_INPUT" ? gqlErro.message : "Não foi possível salvar. Tente novamente.");
    } finally { aguardar(false); }
  }

  if (!data) return loading ? <p>Carregando catálogo…</p> : <>
    <p role="alert">{error?.graphQLErrors.some(e => e.extensions?.code === "GRAPHQL_VALIDATION_FAILED")
      ? "A API não reconheceu a consulta do catálogo. Confira a versão publicada."
      : "Não foi possível carregar o catálogo."}</p>
    <button onClick={() => void refetch().catch(() => undefined)}>Tentar novamente</button>
  </>;
  const { marcas, cores, avisoFotos } = data.catalogoCarros;
  const modelos = marcas.filter(m => !marca || m.id === marca)
    .flatMap(m => m.modelos.map(item => ({ modelo: item, marca: m.nome, marcaId: m.id })));
  const resultados = modelos.filter(m => (!modelo || modelo === m.modelo.id) &&
    normalizar(m.marca + " " + m.modelo.nome).includes(normalizar(busca.trim())));
  const fotos = resultados.flatMap(m => {
    const opcoes = avisoFotos ? cores.slice(0, 6) : m.modelo.fotosPorCor.map(item => item.cor);
    return (cor ? [cor] : opcoes).map(c => ({ ...m, cor: c }));
  });
  const paginas = marca ? 1 : Math.ceil(fotos.length / limite);
  const atual = Math.min(pagina, Math.max(0, paginas - 1));
  const fotosVisiveis = marca ? fotos : fotos.slice(atual * limite, (atual + 1) * limite);
  const opcoes = marcas.map(m => <option key={m.id} value={m.id}>{m.nome}</option>);
  const paginar = (n: number) => {
    setPagina(n);
    window.scrollTo({ top: 0 });
  };

  return <div className="nfCatalogo">
    <header><div><small>CATÁLOGO NEOFROTA</small><h1>Carros e cores</h1>
      <Link to="/painel/frota/vinculados">Ver veículos vinculados às operadoras →</Link></div>
      {owner && <div className="nfAcoes">
        <button className="nfBorda" onClick={() => abrir("marca")}>+ Nova marca</button>
        <button disabled={!marcas.length} className="nfPrincipal" onClick={() => abrir("modelo")}>+ Novo modelo</button>
      </div>}
    </header>
    {avisoFotos && <section role="status">
      <p>{avisoFotos} A galeria tenta abrir as fotos públicas diretamente. Algumas cores podem não ter foto.</p>
      <button disabled={loading} onClick={() => void refetch().catch(() => undefined)}>
        {loading ? "Consultando…" : "Tentar listar fotos novamente"}
      </button>
    </section>}
    <section className="nfFiltros" aria-label="Filtros do catálogo">
      <label>Pesquisar<input type="search" placeholder="Marca ou modelo" value={busca}
        onChange={e => { setBusca(e.target.value); setPagina(0); }}/></label>
      <label>Marca<select value={marca} onChange={e => filtrarMarca(e.target.value)}>
        <option value="">Todas as marcas</option>{opcoes}
      </select></label>
      <label>Modelo<select value={modelo} onChange={e => { setModelo(e.target.value); setPagina(0); }}>
        <option value="">Todos os modelos</option>
        {modelos.map(m => <option key={m.modelo.id} value={m.modelo.id}>{marca ? "" : m.marca + " · "}{m.modelo.nome}</option>)}
      </select></label>
      <label>Cor<select value={cor} onChange={e => { setCor(e.target.value); setPagina(0); }}>
        <option value="">{avisoFotos ? "6 cores principais" : "Cores existentes"}</option>
        {cores.map(c => <option key={c} value={c}>{titulo(c)}</option>)}
      </select></label>
      <button onClick={limpar}>Limpar</button>
    </section>
    {aviso && <p role="status">{aviso}</p>}
    <header><strong>{resultados.length} {resultados.length === 1 ? "modelo" : "modelos"}</strong>
      {paginas > 1 && <div className="nfAcoes">
        <button disabled={!atual} onClick={() => paginar(atual - 1)}>Anterior</button>
        <span>{atual + 1} / {paginas}</span>
        <button disabled={atual + 1 >= paginas} onClick={() => paginar(atual + 1)}>Próxima</button>
      </div>}
    </header>
    {!resultados.length && <p>{marca && !modelos.length ? "Esta marca ainda não possui modelos." : "Nenhum modelo encontrado com esses filtros."}</p>}
    {!!resultados.length && !fotos.length && <p>Nenhuma foto disponível para os modelos selecionados.
      {owner && " Selecione uma cor para enviar uma foto."}</p>}
    <div className="nfGaleria">{fotosVisiveis.map(f => (
      <article key={chave(f)}>
        <div className="nfFoto"><Imagem foto={f} versao={versoes[chave(f)]}
          key={versoes[chave(f)] ?? (avisoFotos ? "publica" : "catalogo")}/></div>
        <div><small>{f.marca}</small><h2>{f.modelo.nome}</h2>
          <footer><span>{titulo(f.cor)}</span>{owner && cores.includes(f.cor) && <button disabled={!f.modelo.pasta}
            onClick={() => abrir(f)} aria-label={["Atualizar foto", f.marca, f.modelo.nome, f.cor].join(" ")}>
            <i aria-hidden="true">add_photo_alternate</i>Atualizar foto</button>}</footer>
        </div>
      </article>
    ))}</div>
    {editor && owner && <dialog ref={dialog} aria-labelledby="nfCadCarro" onCancel={e => {
      e.preventDefault(); if (!ocupado) fechar();
    }}>
      <form onSubmit={salvar}>
        <h2 id="nfCadCarro">{foto ? "Atualizar foto" : editor === "marca" ? "Nova marca" : "Novo modelo"}</h2>
        {foto ? <>
          <strong>{foto.marca} · {foto.modelo.nome} · {titulo(foto.cor)}</strong>
          <div className="nfFoto">{preview ? <img src={preview} alt="Prévia da nova foto"/> :
            <Imagem foto={foto} versao={versoes[chave(foto)]}/>}</div>
          <label>Arquivo PNG · Até 5 MB<input type="file" required accept="image/png" onChange={e => {
            alertar(""); exibir(""); selecionar(e.target.files?.[0] || null);
          }}/></label>
          <p>Use uma imagem de até 4096 × 4096 pixels, de preferência com fundo transparente.</p>
        </> : <>
          {editor === "modelo" && <label>Marca<select name="marcaId" defaultValue={marca} required>
            <option value="">Escolha a marca</option>{opcoes}</select></label>}
          <label>{editor === "marca" ? "Nome da marca" : "Nome do modelo"}
            <input name="nome" maxLength={50} required placeholder={editor === "marca" ? "Ex. BYD" : "Ex. Dolphin Mini"}/></label>
        </>}
        {erro && <p role="alert">{erro}</p>}
        <footer><button type="button" disabled={ocupado} onClick={fechar}>Cancelar</button>
          <button className="nfPrincipal" disabled={ocupado || (!!foto && !preview)}>
            {ocupado ? "Salvando…" : foto ? "Publicar foto" : "Cadastrar"}</button></footer>
      </form>
    </dialog>}
  </div>;
}
