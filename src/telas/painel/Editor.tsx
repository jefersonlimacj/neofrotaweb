import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@apollo/client";
import * as api from "./dados";

type Props = {
  alvo: api.Operadora | api.Conta | "nova" | "seller" | "senha";
  token: string;
  fechar: () => void;
  salvo: () => void;
  sair: () => void;
};

export function Editor({ alvo, token, fechar, salvo, sair }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [erro, definirErro] = useState("");
  const conta = typeof alvo === "object" && "perfil" in alvo ? alvo : null;
  const operadora = typeof alvo === "object" && "slug" in alvo ? alvo : null;
  const seller = conta || alvo === "seller";
  const senha = alvo === "senha";
  const titulo = senha ? "Alterar senha" : conta ? "Editar seller" : seller ? "Novo seller" :
    operadora ? "Editar operadora" : "Nova operadora";
  const [gravar, { loading }] = useMutation(senha ? api.senha : conta ? api.editarSeller :
    seller ? api.novoSeller : operadora ? api.editar : api.criar, api.acesso(token));

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    definirErro("");
    const form = new FormData(e.currentTarget);
    const campo = (nome: string) => String(form.get(nome) || "").trim();
    if (!senha && !campo("nome")) return definirErro("Informe o nome.");
    const variables = senha ? { atual: form.get("atual"), nova: form.get("nova") } : {
      id: conta?.id || operadora?.id,
      data: seller ? {
        nome: campo("nome"), email: campo("email"),
        senha: form.get("senha") || undefined,
        ativo: conta ? form.has("ativo") : undefined,
      } : {
        nome: campo("nome"), slug: campo("slug") || null,
        cnpj: campo("cnpj") || null, rSocial: campo("rSocial") || null,
      },
    };
    try {
      await gravar({ variables });
      if (senha) sair();
      else salvo();
    } catch (err) {
      const gql = (err as {graphQLErrors?: {extensions?: {code?: string}; message: string}[]}).graphQLErrors?.[0];
      if (gql?.extensions?.code === "UNAUTHENTICATED") return sair();
      definirErro(gql?.extensions?.code === "BAD_USER_INPUT" ? gql.message :
        "Não foi possível salvar. Confira os dados e tente novamente.");
    }
  }

  return <dialog ref={dialog} aria-labelledby="nfEditor" onCancel={e => {
    e.preventDefault();
    if (!loading) fechar();
  }}>
    <form onSubmit={salvar}>
      <h2 id="nfEditor">{titulo}</h2>
      {senha ? <>
        <p>Após salvar, entre com a nova senha.</p>
        <label>Senha atual<input required type="password" name="atual" autoComplete="current-password" /></label>
        <label>Nova senha<input required type="password" name="nova" autoComplete="new-password" minLength={12} maxLength={256} placeholder="Mínimo de 12 caracteres" /></label>
      </> : <>
        <label>Nome<input name="nome" defaultValue={conta?.nome || operadora?.nome} required maxLength={seller ? 120 : 255}/></label>
        {seller ? <>
          <label>E-mail<input name="email" type="email" defaultValue={conta?.email} required maxLength={255}/></label>
          <label>{conta ? "Nova senha (opcional)" : "Senha"}<input type="password" name="senha" required={!conta} autoComplete="new-password" minLength={12} maxLength={256} placeholder="Mínimo de 12 caracteres"/></label>
          {conta && <label><input name="ativo" type="checkbox" defaultChecked={conta.ativo}/> Conta ativa</label>}
        </> : <>
          <label>Razão social<input name="rSocial" defaultValue={operadora?.rSocial || ""} maxLength={255}/></label>
          <label>CNPJ<input name="cnpj" defaultValue={operadora?.cnpj || ""} maxLength={20}/></label>
          <label>Identificador (slug)<input name="slug" defaultValue={operadora?.slug || ""} maxLength={100}/></label>
        </>}
      </>}
      {erro && <p role="alert">{erro}</p>}
      <footer><button type="button" disabled={loading} onClick={fechar}>Cancelar</button>
        <button className="nfPrincipal" disabled={loading}>{loading ? "Salvando…" : "Salvar"}</button></footer>
    </form>
  </dialog>;
}
