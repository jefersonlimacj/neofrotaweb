import { gql, useMutation } from "@apollo/client";
import type { ReactNode } from "react";
import { useAdminLogado } from "../hooks/AdminLogado";
import { gerarCsvModelos, lerCsvModelos, type ModeloParaCsv, type NaturezaModeloCsv } from "../hooks/modelosCsv";
import ModalImportacaoCsv from "./modalImportacaoCsv";

const IMPORTAR_MODELOS = gql`
  mutation ImportarModelos($natureza: NaturezaModeloCsv!, $linhas: [ModeloCsvInput!]!) {
    importarModelos(natureza: $natureza, linhas: $linhas) {
      criadas
      atualizadas
    }
  }
`;

export default function AcoesModelosCsv({
  natureza, carregarModelos, recarregar, renderizarBotao,
}: {
  natureza: NaturezaModeloCsv;
  carregarModelos: () => Promise<ModeloParaCsv[]>;
  renderizarBotao?: (abrir: () => void) => ReactNode;
  recarregar: () => Promise<unknown>;
}) {
  const admin = useAdminLogado();
  const [importar] = useMutation<{ importarModelos: { criadas: number; atualizadas: number } }>(IMPORTAR_MODELOS);
  if (admin?.funcao !== "Master" || !admin.operadora?.id) return null;
  const nome = natureza === "Fixo" ? "Fixos" : "Turnos";
  const instrucoes = "Mantenha o ID para atualizar ou deixe-o vazio para criar. Separe os IDs de passageiros com |. Uma lista vazia remove os vínculos. Informe o ID do pedágio, se houver.";

  return (
    <ModalImportacaoCsv
      titulo={`Atualizar ${nome}`}
      escopo={{ rotulo: "Operadora", nome: admin.operadora.nome }}
      instrucoes={natureza === "Fixo"
        ? instrucoes + " Preencha Entrada, Saída ou ambas. Use HH:mm e separe os dias com | (ex.: segunda|quarta)."
        : instrucoes}
      nomeArquivo={`modelos-${nome.toLowerCase()}.csv`}
      gerarArquivo={async () => gerarCsvModelos(natureza, await carregarModelos())}
      renderizarBotao={renderizarBotao}
      lerArquivo={(conteudo) => lerCsvModelos(natureza, conteudo)}
      importar={async (linhas) => {
        const token = localStorage.getItem("token");
        const { data } = await importar({
          variables: { natureza, linhas },
          context: { headers: { authorization: token ? `Bearer ${token}` : "" } },
        });
        if (!data) throw new Error("A API não retornou o resultado da importação.");
        return data.importarModelos;
      }}
      recarregar={recarregar}
    />
  );
}
