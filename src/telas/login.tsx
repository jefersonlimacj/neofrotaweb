import { gql, useMutation } from "@apollo/client";
import { Navigate, useNavigate } from "react-router-dom";
import LoginNeoFrota from "../componentes/LoginNeoFrota";

const LOGIN_MUTATION = gql`
  mutation LoginOperadora($email: String!, $senha: String!) {
    login(email: $email, senha: $senha) {
      token
    }
  }
`;

export default function Login() {
  const navegar = useNavigate();
  const [login, { loading, error }] = useMutation(LOGIN_MUTATION, { fetchPolicy: "no-cache" });
  if (localStorage.getItem("token")) return <Navigate to="/" replace />;

  const mensagem = error?.graphQLErrors[0]?.message;
  let erro = "Não foi possível entrar. Tente novamente.";
  if (mensagem === "Usuário não encontrado." || mensagem === "Email ou senha inválidos.") {
    erro = "Login ou senha inválidos.";
  } else if (mensagem?.startsWith("Operadora desativada.")) {
    erro = "Operadora desativada. Entre em contato com o administrador.";
  }

  return (
    <div className="nfPainel">
      <LoginNeoFrota
        acesso="operadora"
        loading={loading}
        erro={error && erro}
        autenticar={async variables => {
          const resposta = await login({ variables }).catch(() => null);
          const token = resposta?.data?.login?.token;
          if (token) {
            localStorage.setItem("token", token);
            navegar("/", { replace: true });
          }
        }}
      />
    </div>
  );
}
