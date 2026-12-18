import { gql } from "@apollo/client";

export type Conta = { id: string; nome: string; email: string; perfil: "owner" | "seller"; ativo: boolean };
export type Operadora = {
  id: string; nome: string; slug: string | null; cnpj: string | null;
  rSocial: string | null; statusOperadora: boolean | null;
};
export type Resumo = { operadora: Operadora; vouchers: number; carros: number };
export type Frota = { marca: string; modelo: string; cor: string; quantidade: number };
export type Dados = { meuAdminNeofrota: Conta; resumoOperadoras: Resumo[] };
export type Sessao = { token: string; expira: string };

export const login = gql`
  mutation EntrarPainel($email: String!, $senha: String!) {
    loginAdminNeofrota(email: $email, senha: $senha) { token expira }
  }
`;
export const logout = gql`mutation SairPainel { logoutAdminNeofrota }`;
export const painel = gql`
  query DadosPainel {
    meuAdminNeofrota { id nome email perfil ativo }
    resumoOperadoras {
      operadora { id nome slug cnpj rSocial statusOperadora }
      carros vouchers
    }
  }
`;
export const frota = gql`query FrotaPainel { frotaPainel { marca modelo cor quantidade } }`;
export const admins = gql`query EquipePainel { adminNeofrotas { id nome email perfil ativo } }`;
export const criar = gql`
  mutation NovaOperadora($data: OperadoraInput!) { createOperadora(data: $data) { id } }
`;
export const editar = gql`
  mutation EditarOperadora($id: ID!, $data: OperadoraInput!) { updateOperadora(id: $id, data: $data) { id } }
`;
export const novoSeller = gql`
  mutation NovoSeller($data: CriarAdminNeofrotaInput!) { createAdminNeofrota(data: $data) { id } }
`;
export const editarSeller = gql`
  mutation EditarSeller($id: ID!, $data: AtualizarAdminNeofrotaInput!) {
    updateAdminNeofrota(id: $id, data: $data) { id }
  }
`;
export const senha = gql`
  mutation SenhaPainel($atual: String!, $nova: String!) {
    alterarSenhaAdminNeofrota(senhaAtual: $atual, novaSenha: $nova)
  }
`;
export function acesso(token: string) {
  return { fetchPolicy: "no-cache" as const, context: {
    headers: { authorization: "Bearer " + token }, queryDeduplication: false,
  }};
}
export const statusOperadora = gql`
  mutation StatusOperadora($id: ID!, $ativa: Boolean!) {
    definirStatusOperadora(id: $id, ativa: $ativa) { id statusOperadora }
  }
`;
