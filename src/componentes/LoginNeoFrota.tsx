import { useState, type FormEvent } from "react";
import logo from "../assets/image/Logo-NeoFrotaW.png";
import "../telas/painel/painel.css";

type Props = {
  acesso: "painel" | "operadora";
  loading: boolean;
  erro?: string;
  autenticar: (credenciais: { email: string; senha: string }) => Promise<void>;
};

const icone = (nome: string) => <i aria-hidden="true">{nome}</i>;

export default function LoginNeoFrota({ acesso, loading, erro, autenticar }: Props) {
  const painel = acesso === "painel";
  const [ver, mostrar] = useState(false);

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const dados = new FormData(e.currentTarget);
    void autenticar({
      email: String(dados.get("email")).trim(),
      senha: String(dados.get("senha")),
    });
  }

  return <main className="nfLogin">
    <section>
      <img src={logo} alt="NeoFrota" />
      <div><small>{painel ? "ADMINISTRAÇÃO" : "OPERAÇÃO"}</small><h1>Gestão de<br/>{painel ? "operadoras" : "viagens"}</h1></div>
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
      <small>{painel ? "PAINEL NEOFROTA" : "PORTAL DA OPERADORA"}</small>
      <h2>{painel ? "Entrar no painel" : "Entrar no NeoFrota"}</h2>
      <p>{painel ? "Use sua conta de administrador." : "Use sua conta da operadora."}</p>
      <label>{painel ? "E-mail" : "E-mail ou usuário"}
        <input type={painel ? "email" : "text"} name="email" autoComplete="username"
          autoCapitalize="none" spellCheck={false} required
          placeholder={painel ? "nome@empresa.com" : "Seu e-mail ou nome de usuário"} />
      </label>
      <label>Senha<span className="nfSenha">
        <input type={ver ? "text" : "password"} name="senha" required autoComplete="current-password" placeholder="Sua senha" />
        <button type="button" aria-label={ver ? "Ocultar senha" : "Mostrar senha"} onClick={() => mostrar(!ver)}>{icone(ver ? "visibility_off" : "visibility")}</button>
      </span></label>
      {erro && <p role="alert">{erro}</p>}
      <button className="nfPrincipal" disabled={loading}>{loading ? "Entrando…" : "Entrar"} {icone("arrow_forward")}</button>
    </form>
  </main>;
}
