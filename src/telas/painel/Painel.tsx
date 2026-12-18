import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import logo from "../../assets/image/Logo-NeoFrotaW.png";
import * as api from "./dados";
import { Editor } from "./Editor";
import { PerfilOperadora } from "./PerfilOperadora";
import { Catalogo } from "./Catalogo";
import "./painel.css";

const chave = "neofrota.painel";
function lerSessao(): api.Sessao | null {
  try {
    const valor = JSON.parse(sessionStorage.getItem(chave) || "null");
    if (valor?.token && Date.parse(valor.expira) > Date.now()) return valor;
  } catch { return null; }
  return null;
}
const abas = [
  ["dashboard", "Visão geral", "dashboard"],
  ["operadoras", "Operadoras", "business"],
  ["frota", "Carros e cores", "directions_car"],
  ["vouchers", "Vouchers", "confirmation_number"],
  ["equipe", "Administradores", "group"],
];
const formatar = (n: number) => n.toLocaleString("pt-BR");
const texto = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const icone = (s: string) => <i aria-hidden="true">{s}</i>;

export default function Painel() {
  const [sessao, definir] = useState(lerSessao);
  const navegar = useNavigate();
  useEffect(() => {
    if (!sessao) return;
    const timer = setTimeout(() => {
      sessionStorage.removeItem(chave);
      definir(null);
    }, Date.parse(sessao.expira) - Date.now());
    return () => clearTimeout(timer);
  }, [sessao]);

  function mudar(s: api.Sessao | null) {
    if (s) sessionStorage.setItem(chave, JSON.stringify(s));
    else sessionStorage.removeItem(chave);
    definir(s);
    navegar(s ? "/painel/dashboard" : "/painel", { replace: true });
  }
  return <div className="nfPainel">
    {sessao ? <Dashboard token={sessao.token} sair={() => mudar(null)} /> :
      <Entrar entrar={mudar} />}
  </div>;
}

function Entrar({ entrar }: { entrar: (s: api.Sessao) => void }) {
  const [login, { loading, error }] = useMutation(api.login, { fetchPolicy: "no-cache" });
  const [ver, mostrar] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const variables = Object.fromEntries(new FormData(e.currentTarget));
    const resposta = await login({ variables }).catch(() => null);
    if (resposta?.data) entrar(resposta.data.loginAdminNeofrota);
  }
  return <main className="nfLogin">
    <section>
      <img src={logo} alt="NeoFrota" />
      <div><small>ADMINISTRAÇÃO</small><h1>Gestão de<br/>operadoras</h1></div>
      <svg viewBox="0 0 600 320" aria-hidden="true">
        <defs><pattern id="nfGrid" width="80" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <rect width="80" height="60" rx="9" fill="none" stroke="#ffffff14" strokeWidth="4"/>
        </pattern></defs>
        <rect width="600" height="320" fill="url(#nfGrid)"/>
        <path d="M-10 285L166 207Q182 200 189 216L202 245Q209 260 225 253L366 190Q382 183 375 167L340 89Q333 73 349 66L461 16" fill="none" stroke="#ff941a" strokeWidth="6"/>
        {[ [181,207],[376,179],[461,16] ].map(([x,y]) => <circle key={x} cx={x} cy={y} r="10" stroke="white" strokeWidth="5" fill="#ff941a"/>)}
      </svg>
    </section>
    <form onSubmit={enviar}>
      <small>PAINEL NEOFROTA</small><h2>Entrar no painel</h2>
      <p>Use sua conta de administrador.</p>
      <label>E-mail<input type="email" name="email" autoComplete="username" required placeholder="nome@empresa.com" /></label>
      <label>Senha<span className="nfSenha">
        <input type={ver ? "text" : "password"} name="senha" required autoComplete="current-password" placeholder="Sua senha" />
        <button type="button" aria-label={ver ? "Ocultar senha" : "Mostrar senha"} onClick={() => mostrar(!ver)}>{icone(ver ? "visibility_off" : "visibility")}</button>
      </span></label>
      {error && <p role="alert">{error.graphQLErrors[0]?.extensions?.code === "UNAUTHENTICATED" ? "E-mail ou senha inválidos." : "Não foi possível acessar o painel. Tente novamente."}</p>}
      <button className="nfPrincipal" disabled={loading}>{loading ? "Entrando…" : "Entrar"} {icone("arrow_forward")}</button>
    </form>
  </main>;
}

function Dashboard({ token, sair }: { token: string; sair: () => void }) {
  const navegar = useNavigate();
  const [, , aba = "", clienteId] = useLocation().pathname.split("/");
  const [busca, buscar] = useState("");
  const [editor, abrir] = useState<api.Operadora | api.Conta | "nova" | "seller" | "senha" | null>(null);
  const op = api.acesso(token);
  const principal = useQuery<api.Dados>(api.painel, op);
  const owner = principal.data?.meuAdminNeofrota.perfil === "owner";
  const galeria = aba === "frota" && clienteId !== "vinculados";
  const carros = useQuery<{frotaPainel: api.Frota[]}>(api.frota, { ...op, skip: aba !== "frota" || galeria || !principal.data });
  const equipe = useQuery<{adminNeofrotas: api.Conta[]}>(api.admins, { ...op, skip: aba !== "equipe" || !owner });
  const [logout] = useMutation(api.logout, op);
  const [alterarStatus, { loading: alterando }] = useMutation(api.statusOperadora, op);
  const [aviso, avisar] = useState("");
  async function mudarStatus(o: api.Operadora) {
    if (!owner || alterando) return;
    const ativa = !o.statusOperadora;
    const acao = ativa ? "Ativar" : "Desativar";
    const efeito = ativa ? "Novos logins serão permitidos." :
      "Novos logins serão bloqueados. Sessões abertas continuarão válidas.";
    if (!window.confirm(acao + " a operadora " + o.nome + "?\n\n" + efeito)) return;
    avisar("");
    try {
      await alterarStatus({ variables: { id: o.id, ativa } });
    } catch {
      avisar("Não foi possível alterar a situação de " + o.nome + ". Confira seu acesso e tente novamente.");
      return;
    }
    avisar(o.nome + (ativa ? " ativada." : " desativada."));
    await principal.refetch().catch(() => avisar("Situação alterada. Recarregue a lista para conferir."));
  }
  const consulta = aba === "equipe" ? equipe : aba === "frota" ? carros : principal;
  const erro = principal.error || consulta.error;
  const invalida = erro?.graphQLErrors.some(e => e.extensions?.code === "UNAUTHENTICATED");
  useEffect(() => { if (invalida) sair(); }, [invalida, sair]);
  useEffect(() => { buscar(""); abrir(null); }, [aba]);
  function encerrar() {
    void logout().catch(() => undefined);
    sair();
  }
  if (!principal.data) return <main className="nfEspera">{principal.loading ? "Carregando painel…" : <>
    <p role="alert">Não foi possível carregar o painel.</p>
    <button onClick={() => principal.refetch()}>Tentar novamente</button><button onClick={encerrar}>Sair</button>
  </>}</main>;
  const { meuAdminNeofrota: eu, resumoOperadoras: lista } = principal.data;
  const menu = abas.filter(([id]) => id !== "equipe" || owner);
  const titulo = menu.find(([id]) => id === aba)?.[1];
  if (!titulo) return <Navigate to="/painel/dashboard" replace />;
  const ir = (id: string) => navegar("/painel/" + id);
  const cliente = aba === "operadoras" && clienteId
    ? lista.find(r => r.operadora.id === clienteId)?.operadora : undefined;
  if (aba === "operadoras" && clienteId && !cliente) return <Navigate to="/painel/operadoras" replace />;
  const geral = aba === "dashboard";
  const relatorio = aba === "vouchers";
  const total = lista.reduce((s, r) => s + r.vouchers, 0);
  const corresponde = (...campos: (string | null)[]) => texto(campos.join(" ")).includes(texto(busca.trim()));
  const linhas = lista.filter(({operadora:o}) => corresponde(o.nome, o.cnpj, o.slug));
  if (geral || relatorio) linhas.sort((a,b) => b.vouchers - a.vouchers);
  const frota = carros.data?.frotaPainel.filter(c => corresponde(c.marca,c.modelo,c.cor)) || [];
  const pessoas = equipe.data?.adminNeofrotas.filter(c => corresponde(c.nome,c.email)) || [];
  const vazio = aba === "frota" ? !frota.length : aba === "equipe" ? !pessoas.length : !linhas.length;
  const cards = [
    ["Operadoras ativas", lista.filter(r => r.operadora.statusOperadora).length, "business", "operadoras"],
    ["Carros vinculados", lista.reduce((s,r) => s+r.carros,0), "directions_car", "frota/vinculados"],
    ["Vouchers gerados", total, "confirmation_number", "vouchers"],
  ] as const;
  return <div className="nfLayout">
    <aside><img src={logo} alt="NeoFrota" />
      <nav>{menu.map(([id,nome,simbolo]) => <button key={id} aria-current={id === aba ? "page" : undefined} onClick={() => ir(id)}>{icone(simbolo)}{nome}</button>)}</nav>
      <footer><strong>{eu.nome}</strong><span>{eu.perfil}</span>
        <button onClick={() => abrir("senha")}>{icone("lock")}Alterar senha</button>
        <button onClick={encerrar}>{icone("logout")}Sair</button>
      </footer>
    </aside>
    <main>
      {galeria ? <Catalogo token={token} owner={owner} sair={sair} /> :
      cliente ? <PerfilOperadora key={cliente.id} operadora={cliente} token={token}
        voltar={() => ir("operadoras")} sair={sair} /> : <>
      <header><div><small>PAINEL ADMINISTRATIVO</small><h1>{titulo}</h1></div>
        {(geral || aba === "operadoras") && <button className="nfPrincipal" onClick={() => abrir("nova")}>{icone("add")}Nova operadora</button>}
        {aba === "frota" && <button onClick={() => ir("frota")}>← Voltar ao catálogo</button>}
        {aba === "equipe" && <button className="nfPrincipal" onClick={() => abrir("seller")}>{icone("add")}Novo seller</button>}
      </header>
      {geral && <section className="nfCards">{cards.map(([nome,n,simbolo,id]) =>
        <button key={id} onClick={() => ir(id)}>{icone(simbolo)}{nome}<b>{formatar(n)}</b></button>)}</section>}
      <section className="nfTabela">
        <header><div><h2>{geral ? "Operadoras com mais vouchers" : relatorio ? "Vouchers por operadora" : aba === "frota" ? "Veículos vinculados às operadoras" : "Cadastros"}</h2>
        {(geral || relatorio) && <p>Todo o histórico · Todos os status</p>}</div>
        {geral ? <button onClick={() => ir("vouchers")}>Ver relatório {icone("arrow_forward")}</button> :
        <input type="search" aria-label="Pesquisar" value={busca} onChange={e => buscar(e.target.value)} placeholder={aba === "frota" ? "Marca, modelo ou cor" : "Pesquisar…"} />}</header>
        {aba === "operadoras" && aviso && <p role="status">{aviso}</p>}
        {erro ? <p role="alert">Não foi possível consultar os dados. <button onClick={() => consulta.refetch()}>Tentar novamente</button></p> :
        consulta.loading ? <p>Carregando…</p> : vazio ? <p>Nenhum registro encontrado.</p> :
        <div className="nfScroll"><table>
          {aba === "frota" ? <>
            <thead><tr><th>Marca</th><th>Modelo</th><th>Cor</th><th>Quantidade</th></tr></thead>
            <tbody>{frota.map(c => <tr key={JSON.stringify(c)}><td>{c.marca}</td><td>{c.modelo}</td><td>{c.cor}</td><td>{c.quantidade}</td></tr>)}</tbody>
          </> : aba === "equipe" ? <>
            <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th><th>Ações</th></tr></thead>
            <tbody>{pessoas.map(c => <tr key={c.id}><td>{c.nome}</td><td>{c.email}</td><td>{c.perfil}</td><td>{c.ativo ? "Ativo" : "Inativo"}</td><td>{c.perfil === "seller" && <button onClick={() => abrir(c)}>Editar</button>}</td></tr>)}</tbody>
          </> : <>
            <thead><tr><th>Operadora</th><th>Situação</th><th>Carros</th><th>Vouchers</th>{aba === "operadoras" && <th>Ações</th>}</tr></thead>
            <tbody>{linhas.slice(0, geral ? 8 : linhas.length).map(({operadora:o,carros:n,vouchers}) =>
              <tr key={o.id}><td><Link className="nfPerfilLink" to={"/painel/operadoras/" + o.id}>{o.nome}</Link><p>{o.cnpj || o.slug}</p></td><td><span className={o.statusOperadora ? "nfAtiva" : "nfInativa"}>{o.statusOperadora ? "Ativa" : "Inativa"}</span></td>
              <td>{formatar(n)}</td><td><strong>{formatar(vouchers)}</strong>{(geral || relatorio) && <progress value={vouchers} max={linhas[0].vouchers || 1}/>}</td>
              {aba === "operadoras" && <td><div className="nfAcoes">
                <button onClick={() => ir("operadoras/" + o.id)}>Perfil</button>
                <button onClick={() => abrir(o)}>Editar</button>
                {owner && <button disabled={alterando} onClick={() => mudarStatus(o)}
                  className={o.statusOperadora ? "nfDesativar" : "nfAtivar"}>
                  {o.statusOperadora ? "Desativar" : "Ativar"}
                </button>}
              </div></td>}</tr>)}</tbody>
          </>}
        </table></div>}
      </section>
      </>}
    </main>
    {editor && <Editor alvo={editor} token={token} fechar={() => abrir(null)} sair={sair}
      salvo={() => { abrir(null); void consulta.refetch().catch(() => undefined); }}/>}
  </div>;
}


