import { gql, useMutation } from "@apollo/client";
import ModalImportacaoCsv from "../../../componentes/modalImportacaoCsv";
import { gerarCsvRotas, lerCsvRotas } from "./rotasCsv";

const IMPORTAR_ROTAS = gql`
  mutation ImportarRotas($empresaId: ID!, $linhas: [RotaImportacaoInput!]!) {
    importarRotas(empresaId: $empresaId, linhas: $linhas) {
      criadas
      atualizadas
    }
  }
`;

export default function AcoesRotasCsv({
  empresaId,
  empresaNome,
  rotas,
  recarregar,
}: {
  empresaId: string;
  empresaNome: string;
  rotas: Parameters<typeof gerarCsvRotas>[0] | undefined;
  recarregar: () => Promise<unknown>;
}) {
  const [importar] = useMutation<{
    importarRotas: { criadas: number; atualizadas: number };
  }>(IMPORTAR_ROTAS);

  return (
    <ModalImportacaoCsv
      titulo="Atualizar Rotas"
      escopo={{ rotulo: "Empresa", nome: empresaNome }}
      instrucoes="Mantenha o ID para atualizar ou deixe-o vazio para criar. Valores vazios gravam zero e um ID de pedágio vazio remove o vínculo."
      nomeArquivo={`rotas-${empresaId}.csv`}
      gerarArquivo={rotas ? () => gerarCsvRotas(rotas) : undefined}
      lerArquivo={lerCsvRotas}
      importar={async (linhas) => {
        const token = localStorage.getItem("token");
        const { data } = await importar({
          variables: { empresaId, linhas },
          context: { headers: { authorization: token ? `Bearer ${token}` : "" } },
        });
        if (!data) throw new Error("A API não retornou o resultado da importação.");
        return data.importarRotas;
      }}
      recarregar={recarregar}
    />
  );
}
