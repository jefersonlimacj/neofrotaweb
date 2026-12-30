import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import BaseTelas from "../componentes/baseTelas";
import EditPerfil from "../componentes/editPerfil";
import { useTema } from "../hooks/temaContext";
import { useAdminLogado } from "../hooks/AdminLogado";
import { useMotorista } from "../hooks/useMotorista";
import { useListaClientes } from "../hooks/useEmpresaCliente";
import { useUnidadeCliente } from "../hooks/useUnidadesClientes";
import { useListaAdminFuncionario } from "../hooks/useAdminFuncionario";
import { useSolicitante } from "../hooks/useSolicitantes";
import {
  GET_VOUCHERS_EXPORTACAO,
  GET_VOUCHERS_EXPORTACAO_IDS,
  useEditarVoucher,
  usePaginaVouchersRelatorio,
  useVouchersIds,
} from "../hooks/useVouchers";
import styled from "styled-components";
import CircularProgress from "@mui/material/CircularProgress";
import {
  List,
  ListItemButton,
  Popover,
  TextField,
  createFilterOptions,
} from "@mui/material";
import { gql, useLazyQuery, useQuery } from "@apollo/client";
import { exportarPlanilhaFunc } from "../hooks/exportarPlanilha";
import ModalPreviewVoucher from "../componentes/modalPreviewVoucher";
import { useNavigate } from "react-router-dom";
import { useModelosFixos } from "../hooks/useModelosFixos";
import { useListaModelosTurnoPrev } from "../hooks/useModelosTurnos";
import {
  exportarVouchersPDF,
  formatarDataHoraProg,
} from "../hooks/exportarVouchersPDF";
import ModalEditarMassa from "../componentes/ModalEditarMassa";
import HistoricoVoucher from "../componentes/HistoricoVoucher";

const ALTURA_CONTROLE_FILTRO = 39;

const ROTAS_FILTRO_RELATORIO = gql`
  query RotasFiltroRelatorio($operadoraId: ID!, $empresaClienteId: ID) {
    rotas(operadoraId: $operadoraId, empresaClienteId: $empresaClienteId) {
      id
      origem
      destino
    }
  }
`;

const filtrarOpcoesRelatorio = createFilterOptions<{
  id: string;
  nome: string;
}>({
  stringify: ({ id, nome }) => `${nome} ${id}`,
  trim: true,
});

type OpcaoRelatorio = {
  id: string | number;
  nome?: string;
  nomeModelo?: string;
  origem?: string;
  destino?: string;
};

function mapearOpcoes(
  itens: OpcaoRelatorio[] | null | undefined,
  obterNome: (item: OpcaoRelatorio) => string | undefined,
) {
  return (itens ?? []).map((item) => ({
    id: String(item.id),
    nome: obterNome(item) || String(item.id),
  }));
}

function SeletorFiltroRelatorio({
  rotulo,
  rotuloTodos = "Todos",
  opcoes,
  valor,
  onChange,
}: {
  rotulo: string;
  rotuloTodos?: string;
  opcoes: { id: string; nome: string }[];
  valor: string;
  onChange: (id: string, aplicar: boolean) => void;
}) {
  const { Cor } = useTema();
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  const [busca, setBusca] = useState("");
  const [indiceDestacado, setIndiceDestacado] = useState(-1);
  const [selecionadoComMouse, setSelecionadoComMouse] = useState(false);
  const idLista = useId();
  const campoBusca = useRef<HTMLInputElement>(null);
  const aberto = ancora !== null;
  const selecionado = opcoes.find(({ id }) => id === valor);
  const filtradas = filtrarOpcoesRelatorio(
    [{ id: "", nome: rotuloTodos }, ...opcoes],
    { inputValue: busca, getOptionLabel: ({ nome }) => nome },
  );

  const idDestacado =
    aberto && filtradas[indiceDestacado]
      ? `${idLista}-${indiceDestacado}`
      : undefined;

  useEffect(() => {
    if (idDestacado) {
      document
        .getElementById(idDestacado)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [idDestacado]);

  function selecionar(id: string, aplicar = false, comMouse = false) {
    onChange(id, aplicar);
    setSelecionadoComMouse(comMouse);
    setAncora(null);
  }

  return (
    <>
      <button
        type="button"
        aria-label={`${rotulo}, ${selecionado?.nome ?? rotuloTodos}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        data-enter-filtrar={selecionadoComMouse && !aberto}
        onClick={(evento) => {
          setBusca("");
          setIndiceDestacado(-1);
          setSelecionadoComMouse(false);
          setAncora(evento.currentTarget);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          height: ALTURA_CONTROLE_FILTRO,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          border: `1px solid ${Cor.texto2 + 50}`,
          borderRadius: 14,
          padding: "0 10px",
          backgroundColor: "transparent",
          color: Cor.texto1,
          fontSize: 12,
          cursor: "pointer",
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {selecionado?.nome ?? rotuloTodos}
        </span>
        <span aria-hidden="true" style={{ fontFamily: "Icone", fontSize: 18 }}>
          keyboard_arrow_down
        </span>
      </button>
      <Popover
        open={aberto}
        anchorEl={ancora}
        onClose={() => setAncora(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{
          transition: { onEntered: () => campoBusca.current?.focus() },
          paper: {
            role: "dialog",
            "aria-label": rotulo,
            sx: {
              mt: 0.5,
              width: ancora?.offsetWidth,
              borderRadius: "14px",
              border: "1px solid " + Cor.texto2 + 50,
              bgcolor: Cor.base2,
              color: Cor.texto1,
              boxShadow: Cor.sombra,
              p: 1,
            },
          },
        }}
      >
        <TextField
          autoFocus
          inputRef={campoBusca}
          fullWidth
          size="small"
          value={busca}
          placeholder="Buscar..."
          onChange={(evento) => {
            setBusca(evento.target.value);
            setIndiceDestacado(-1);
          }}
          onKeyDown={(evento) => {
            if (evento.nativeEvent.isComposing || !filtradas.length) return;
            if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
              evento.preventDefault();
              const descendo = evento.key === "ArrowDown";
              setIndiceDestacado((indice) => {
                if (indice < 0) return descendo ? 0 : filtradas.length - 1;
                return Math.max(
                  0,
                  Math.min(filtradas.length - 1, indice + (descendo ? 1 : -1)),
                );
              });
              return;
            }

            const opcao =
              filtradas[indiceDestacado] ??
              (filtradas.length === 1 ? filtradas[0] : undefined);
            if (evento.key === "Enter" && opcao) {
              evento.preventDefault();
              selecionar(opcao.id, true);
            }
          }}
          slotProps={{
            htmlInput: {
              role: "combobox",
              "aria-label": `Buscar em ${rotulo}`,
              "aria-autocomplete": "list",
              "aria-expanded": aberto,
              "aria-controls": idLista,
              "aria-activedescendant": idDestacado,
            },
          }}
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: "12px",
              fontSize: 12,
              color: Cor.texto1,
            },
          }}
        />
        <List
          disablePadding
          id={idLista}
          role="listbox"
          aria-label={rotulo}
          sx={{
            maxHeight: 240,
            overflowY: "auto",
            scrollbarWidth: "none",
            mt: 0.5,
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          {filtradas.map(({ id, nome }, indice) => (
            <li key={id} role="presentation">
              <ListItemButton
                component="button"
                type="button"
                id={`${idLista}-${indice}`}
                role="option"
                aria-selected={id === valor}
                tabIndex={-1}
                selected={id === valor}
                onClick={() => selecionar(id, false, true)}
                sx={{
                  width: "100%",
                  borderRadius: 1,
                  fontSize: 12,
                  boxSizing: "border-box",
                  border: `3px solid ${indice === indiceDestacado ? Cor.primaria : "transparent"}`,
                }}
              >
                {nome}
              </ListItemButton>
            </li>
          ))}
        </List>
        {!filtradas.length && (
          <p role="status" style={{ padding: 8, fontSize: 12 }}>
            Nenhum resultado encontrado.
          </p>
        )}
      </Popover>
    </>
  );
}

function Relatorios() {
  return BaseTelas({
    conteudo: (
      <>
        <EditPerfil />
        <RelatorioConteudo />
      </>
    ),
  });
}

export default Relatorios;

interface VoucherExportacao {
  id: string;
  origem: string;
  assinatura: string;
  destino: string;
  dataHoraProgramado: string;
  dataHoraCriacao: string;
  dataHoraConclusao: string;
  dataHoraValidacao: string;
  valorViagem: number;
  valorViagemRepasse: number;
  valorDeslocamento: number;
  valorDeslocamentoRepasse: number;
  valorHoraParada: number;
  valorHoraParadaRepasse: number;
  valorPedagio: number;
  valorEstacionamento: number;
  qntTempoParado: number;
  natureza: string;
  tipoCorrida: string;
  status: string;
  observacao: string;
  observacaoMotorista: string;
  carro: {
    id: string;
    placa: string;
    marca: string;
    modelo: string;
    cor: string;
    ano: string;
  };
  validacaoCliente: boolean;
  validador: {
    id: string;
    nome: string;
    funcao: string;
    fotoUrlSolicitante: string;
  };
  modeloFixo: {
    id: string;
    nomeModelo: string;
    ativo: boolean;
  };
  modeloTurno: {
    id: string;
    nomeModelo: string;
    ativo: boolean;
  };
  adminUsuario: {
    id: string;
    nome: string;
  };
  empresaCliente: {
    id: string;
    nome: string;
    statusCliente: string;
  };
  motorista: {
    id: string;
    nome: string;
    tipoMotorista: string;
    statusCnh: string;
  };
  unidadeCliente: {
    id: string;
    nome: string;
    endRua: string;
    endNumero: string;
    endBairro: string;
    endCep: string;
    endCidade: string;
    endComplemento: string;
    endUf: string;
  };
  passageiros?: Array<{
    id: string;
    horarioEmbarqueReal: string;
    passageiroId: {
      id: string;
      nome: string;
      matricula: string;
      endBairro: string;
      endCidade: string;
      centroCustoClienteId: {
        codigo: string;
        id: string;
        nome: string;
      };
    };
    rateio: number;
    statusPresenca: string;
  }>;
  rota: {
    id: string;
    origem: string;
    destino: string;
    tributacao: string;
  };
  solicitante: {
    id: string;
    nome: string;
    funcao: string;
  };
}

const STORAGE_KEY = "@NeoFrota:FiltroRelatorioVouchers";

function RelatorioConteudo() {
  const { Cor } = useTema();

  const nomeOperadora = useAdminLogado()?.operadora.nome;

  const operadoraId = useAdminLogado()?.operadora.id;

  const [visivel, setVisivel] = useState<boolean>(false);

  const [exportando, setExportando] = useState(false);

  const [modalPreveiw, setModalPreview] = useState(false);
  const [voucherPreview, setVoucherPreview] = useState<any>(null);

  const formatarParaYMD = (data: Date) => {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
  };

  const hoje = new Date();
  const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);

  const [filtro, setFiltro] = useState<any>(() => {
    const salvo = sessionStorage.getItem(STORAGE_KEY);
    if (salvo) {
      try {
        return JSON.parse(salvo);
      } catch (e) {
        console.error("Erro ao recuperar filtro do sessionStorage", e);
      }
    }
    return {
      operadoraId: String(operadoraId),
      adminUsuarioId: "",
      dataFim: formatarParaYMD(ultimoDia),
      dataInicio: formatarParaYMD(primeiroDia),
      empresaClienteId: "",
      motoristaId: "",
      natureza: "",
      solicitanteId: "",
      modeloFixoId: "",
      modeloTurnoId: "",
      rotaId: "",
      status: "Concluido",
      tipoCorrida: "",
      unidadeClienteId: "",
      validacaoCliente: null,
    };
  });

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(filtro));
  }, [filtro]);

  const [pagina, setPagina] = useState(1);
  const [limite, setLimite] = useState(50);

  const [idsParaBusca, setIdsParaBusca] = useState<string[]>([]);

  const {
    listaVouchersIds,
    loading: loadingBuscaIds,
    refetch: recarregarIds,
  } = useVouchersIds(idsParaBusca, String(operadoraId));

  // Identifica se existe uma pesquisa por ID
  const temBuscaPorId = useMemo(() => {
    return idsParaBusca.some((id) => String(id).trim() !== "");
  }, [idsParaBusca]);

  const {
    lista: listaPrincipal,
    total,
    loading,
    error,
    resumo,
    erroResumo,
    refetch,
  } = usePaginaVouchersRelatorio(filtro, pagina, limite, temBuscaPorId);

  // IDs atualmente pesquisados
  const idsPesquisados = useMemo(() => {
    return new Set(idsParaBusca.map((id) => String(id).trim()));
  }, [idsParaBusca]);

  // Define quais vouchers serão exibidos
  const listaRelatorio = useMemo(() => {
    if (temBuscaPorId) {
      return (listaVouchersIds ?? []).filter((voucher: any) =>
        idsPesquisados.has(String(voucher.id)),
      );
    }

    return listaPrincipal ?? [];
  }, [temBuscaPorId, listaVouchersIds, idsPesquisados, listaPrincipal]);

  const totalVouchers = temBuscaPorId ? listaRelatorio.length : total;
  const totalPaginas = Math.max(1, Math.ceil((totalVouchers ?? 0) / limite));
  const carregandoLista = temBuscaPorId ? loadingBuscaIds : loading;
  const listaPagina = useMemo(() => {
    if (!temBuscaPorId) return listaRelatorio;
    return listaRelatorio.slice((pagina - 1) * limite, pagina * limite);
  }, [temBuscaPorId, listaRelatorio, pagina, limite]);

  useEffect(() => {
    if (
      !carregandoLista &&
      totalVouchers !== undefined &&
      pagina > totalPaginas
    ) {
      setPagina(totalPaginas);
    }
  }, [carregandoLista, pagina, totalPaginas, totalVouchers]);

  const paginaAnteriorDesabilitada = carregandoLista || pagina <= 1;
  const proximaPaginaDesabilitada = carregandoLista || pagina >= totalPaginas;
  const paginacao = (
    <PaginacaoVouchers aria-label="Paginação de vouchers">
      <span>
        {totalVouchers === undefined ? "—" : `${totalVouchers} vouchers`}
      </span>
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        Vouchers por página
        <select
          onChange={(event) => {
            setLimite(Number(event.currentTarget.value));
            setPagina(1);
          }}
          style={{
            padding: 5,
            borderRadius: 22,
            outline: "none",
            textAlign: "center",
            backgroundColor: Cor.texto2 + 50,
            color: Cor.texto1,
          }}
        >
          {[50, 100, 500, 1000, 5000, 10000].map((quantidade) => (
            <option
              style={{
                textAlign: "center",
                backgroundColor: Cor.base2,
                color: Cor.texto1,
              }}
              key={quantidade}
              value={quantidade}
            >
              {quantidade}
            </option>
          ))}
        </select>
      </label>
      <ControlePaginacao
        as="button"
        type="button"
        $cor={paginaAnteriorDesabilitada ? Cor.texto2 : Cor.primaria}
        $cursor="pointer"
        disabled={paginaAnteriorDesabilitada}
        onClick={() => setPagina(pagina - 1)}
      >
        Anterior
      </ControlePaginacao>
      <span>
        Página {Math.min(pagina, totalPaginas)} de {totalPaginas}
      </span>
      <ControlePaginacao
        as="button"
        type="button"
        $cor={proximaPaginaDesabilitada ? Cor.texto2 : Cor.primaria}
        $cursor="pointer"
        disabled={proximaPaginaDesabilitada}
        onClick={() => setPagina(pagina + 1)}
      >
        Próxima
      </ControlePaginacao>
    </PaginacaoVouchers>
  );

  const [buscarDadosExportacao, { loading: CarregandoExportacao }] =
    useLazyQuery(GET_VOUCHERS_EXPORTACAO, {
      fetchPolicy: "network-only",
    });

  const [buscarDadosExportacaoIds] = useLazyQuery(GET_VOUCHERS_EXPORTACAO_IDS, {
    fetchPolicy: "network-only",
  });

  const extrairData = (dataString: string | null | undefined) => {
    if (!dataString) return "-";
    const data = new Date(dataString);
    if (isNaN(data.getTime())) return dataString;
    return data.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  };

  const extrairHora = (dataString: string | null | undefined) => {
    if (!dataString) return "-";
    const data = new Date(dataString);
    if (isNaN(data.getTime())) return dataString;
    return data.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "UTC",
    });
  };

  const obterVouchersParaExportacao = async (): Promise<
    VoucherExportacao[]
  > => {
    // =========================================
    // 1. PESQUISA POR ID TEM PRIORIDADE
    // =========================================

    if (temBuscaPorId) {
      // Evita exportar antes de concluir a pesquisa
      if (loadingBuscaIds) {
        throw new Error("Aguarde a conclusão da pesquisa por ID.");
      }

      // Utiliza somente os IDs dos vouchers
      // que realmente aparecem no relatório
      const ids = [
        ...new Set(listaRelatorio.map((voucher: any) => String(voucher.id))),
      ];

      if (ids.length === 0) {
        return [];
      }

      if (!operadoraId) {
        throw new Error("Operadora não identificada.");
      }

      // Busca todos os campos necessários
      // para Excel e PDF, somente desses IDs
      const { data } = await buscarDadosExportacaoIds({
        variables: {
          ids,
          operadoraId: String(operadoraId),
        },
      });

      const vouchers = (data?.vouchersIds ?? []) as VoucherExportacao[];

      // Mantém exatamente os IDs exibidos e
      // a ordem da lista do relatório
      const vouchersPorId = new Map(
        vouchers.map((voucher) => [String(voucher.id), voucher]),
      );

      return ids
        .map((id) => vouchersPorId.get(id as string))
        .filter(
          (voucher): voucher is VoucherExportacao => voucher !== undefined,
        );
    }

    // =========================================
    // 2. EXPORTAÇÃO PELOS FILTROS GERAIS
    // =========================================

    const { data } = await buscarDadosExportacao({
      variables: { filtro },
    });

    console.log("Dados exportação:", data?.vouchersFiltrados);

    return (data?.vouchersFiltrados ?? []) as VoucherExportacao[];
  };

  const prepararDadosParaExcel = (vouchers: VoucherExportacao[]) => {
    return vouchers.map((voucher) => {
      // 1. Montamos um objeto base com os dados que vêm antes dos passageiros

      const totalCobranca =
        (voucher.valorViagem || 0) +
        (voucher.valorDeslocamento || 0) +
        (voucher.valorPedagio || 0) +
        (voucher.qntTempoParado || 0) * (voucher.valorHoraParada || 0);

      const totalRepasse =
        (voucher.valorViagemRepasse || 0) +
        (voucher.valorDeslocamentoRepasse || 0) +
        (voucher.valorPedagio || 0) +
        (voucher.qntTempoParado || 0) * (voucher.valorHoraParadaRepasse || 0);

      const linhaExcel: any = {
        ID: voucher.id,
        Observação: voucher.observacao,
        Status: voucher.status,
        "Data Programada": extrairData(voucher.dataHoraProgramado),
        "Hora Programada": extrairHora(voucher.dataHoraProgramado),
        "Data Conclusão": extrairData(voucher.dataHoraConclusao),
        "Hora Conclusão": extrairHora(voucher.dataHoraConclusao),
        "Empresa Cliente": voucher.empresaCliente?.nome || "-",
        "Unidade Cliente": voucher.unidadeCliente?.nome || "-",
        Motorista: voucher.motorista?.nome || "Sem motorista",
        "Observação Motorista": voucher.observacaoMotorista || "-",
        "Veículo (Placa)": voucher.carro?.placa || "-",
        Origem: voucher.rota?.origem || voucher.origem || "-",
        Destino: voucher.rota?.destino || voucher.destino || "-",
        Tributação: voucher.rota?.tributacao || "-",
        "Cod. Fixo":
          voucher.natureza === "Fixo"
            ? voucher.modeloFixo?.nomeModelo || "-"
            : "-",
        "Cod.Turno":
          voucher.natureza === "Turno"
            ? voucher.modeloTurno?.nomeModelo || "_"
            : "-",
        Rota:
          voucher.natureza === "Extra"
            ? voucher.rota
              ? `Rota ID: ${voucher.rota.id} - ${voucher.rota.origem} X ${voucher.rota.destino}`
              : `Rota não vinculada - ${voucher.origem || "-"} X ${voucher.destino || "-"}`
            : "-",
        Solicitante:
          voucher.natureza === "Extra" ? voucher.solicitante?.nome || "-" : "-",
        Natureza: voucher.natureza,
        "Tipo de Corrida": voucher.tipoCorrida,
        "Valor Viagem": voucher.valorViagem || 0,
        "Valor Deslocamento": voucher.valorDeslocamento || 0,
        "Valor Hora Parada":
          voucher.valorHoraParada * voucher.qntTempoParado || 0,
        "Tempo Parado": voucher.qntTempoParado || 0,
        "Valor Viagem Repasse": voucher.valorViagemRepasse || 0,
        "Valor Deslocamento Repasse": voucher.valorDeslocamentoRepasse || 0,
        "Valor Hora Parada Repasse":
          voucher.valorHoraParadaRepasse * voucher.qntTempoParado || 0,
        "Valor Pedágio": voucher.valorPedagio || 0,
        "Total Cobrança": totalCobranca,
        "Total Repasse": totalRepasse,
      };

      if (voucher.passageiros && voucher.passageiros.length > 0) {
        // Identifica a quantidade de passageiros válidos para o rateio
        const totalConsideradosNoRateio = voucher.passageiros.filter(
          (p: any) =>
            p.statusPresenca === "Presente" || p.statusPresenca === "Agendado",
        ).length;

        voucher.passageiros.forEach((p, index) => {
          const nome = p.passageiroId?.nome || "Sem nome";
          const status = p.statusPresenca || "Sem status";
          const centroCusto =
            p.passageiroId?.centroCustoClienteId?.nome || "Sem Centro de Custo";
          const centroCustoCod =
            p.passageiroId?.centroCustoClienteId?.codigo || "--";

          let custoPassageiro: any = 0;
          const participaDaDivisao =
            status === "Presente" || status === "Agendado";

          if (participaDaDivisao && totalConsideradosNoRateio > 0) {
            custoPassageiro = {
              f: `${totalCobranca}/${totalConsideradosNoRateio}`,
              t: "n",
            };
          }

          // Mantendo as 4 colunas em sequência na mesma linha Excel
          linhaExcel[`Passageiro ${index + 1}`] = `${nome}`;
          linhaExcel[`Passageiro ${index + 1} Status`] = `${status}`;
          linhaExcel[`Passageiro ${index + 1} CC`] =
            `${centroCusto} - ${centroCustoCod}`;
          linhaExcel[`Passageiro ${index + 1} Custo (Rateio)`] =
            custoPassageiro;
        });
      } else {
        linhaExcel["Passageiro 1"] = "Sem passageiros";
      }

      return linhaExcel;
    });
  };

  // ------------------------------------ FUNÇÃO NOVA PARA EXTRAÇÃO DE RELATÓRIOS -----------------------------------//

  const prepararDadosParaExcelCentroCusto = (vouchers: VoucherExportacao[]) => {
    return vouchers.flatMap((voucher: any) => {
      // 1. Calculamos o custo total atualizado da cobrança
      const totalCobranca =
        (voucher.valorViagem || 0) +
        (voucher.valorDeslocamento || 0) +
        (voucher.valorPedagio || 0) +
        (voucher.qntTempoParado || 0) * (voucher.valorHoraParada || 0);

      // 2. Montamos os dados base da viagem
      const dadosBaseViagem = {
        "ID do Voucher": voucher.id,
        "Data Programada": extrairData(voucher.dataHoraProgramado),
        "Hora Programada": extrairHora(voucher.dataHoraProgramado),
        "Empresa Cliente": voucher.empresaCliente?.nome || "-",
        "Unidade Cliente": voucher.unidadeCliente?.nome || "-",
        Solicitante: voucher.solicitante?.nome || "-",
        Origem: voucher.rota?.origem || voucher.origem || "-",
        Destino: voucher.rota?.destino || voucher.destino || "-",
        tributação: voucher.rota?.tributacao || "-",
        Natureza: voucher.natureza,
        "Tipo de Corrida": voucher.tipoCorrida,
        Motorista: voucher.motorista?.nome || "Sem motorista",
        "Custo Total da Corrida": parseFloat(totalCobranca.toFixed(2)),
      };

      // 3. Se não houver passageiros
      if (!voucher.passageiros || voucher.passageiros.length === 0) {
        return [
          {
            ...dadosBaseViagem,
            Passageiro: "Sem passageiros",
            "Status Presença": "-",
            "Centro de Custo": "-",
            "Código CC": "-",
            "Rateio (%)": 0,
            "Custo do Passageiro": parseFloat(totalCobranca.toFixed(2)),
          },
        ];
      }

      // NOVO PASSO: Identificar a quantidade exata de passageiros PRESENTES neste voucher
      const totalConsideradosNoRateio = voucher.passageiros.filter(
        (p: any) =>
          p.statusPresenca === "Presente" || p.statusPresenca === "Agendado",
      ).length;

      // 4. Mapeamos os passageiros
      return voucher.passageiros.map((p: any) => {
        const nome = p.passageiroId?.nome || "Sem nome";
        const status = p.statusPresenca || "Sem status";
        const centroCusto =
          p.passageiroId?.centroCustoClienteId?.nome || "Sem Centro de Custo";
        const centroCustoCod =
          p.passageiroId?.centroCustoClienteId?.codigo || "--";

        // Variáveis zeradas por padrão (garante que "Ausente" ou outros fiquem zerados)
        let custoPassageiro: any = 0;
        let porcentagemRateio = 0;

        // Cria a regra: Só participa da divisão de custos quem estiver Presente ou Agendado
        const participaDaDivisao =
          status === "Presente" || status === "Agendado";

        // Aplica o rateio APENAS se o passageiro passar na regra de divisão
        if (participaDaDivisao && totalConsideradosNoRateio > 0) {
          // Insere a fórmula do Excel dinamicamente
          custoPassageiro = {
            f: `${totalCobranca}/${totalConsideradosNoRateio}`,
            t: "n",
          };
          // Calcula a porcentagem igualitária
          porcentagemRateio = parseFloat(
            (100 / totalConsideradosNoRateio).toFixed(2),
          );
        }
        return {
          ...dadosBaseViagem,
          "Rateio (%)": porcentagemRateio,
          "Custo do Passageiro": custoPassageiro,
          Passageiro: nome,
          "Status Presença": status,
          "Centro de Custo": centroCusto,
          "Código CC": centroCustoCod,

          Observação: voucher.observacao || "-",
        };
      });
    });
  };

  const executarExportacao = async (
    gerarArquivo: (vouchers: VoucherExportacao[]) => void | Promise<void>,
  ) => {
    if (exportando) return;

    setExportando(true);

    try {
      const vouchers = await obterVouchersParaExportacao();

      if (vouchers.length === 0) {
        alert("Nenhum voucher encontrado para exportação.");
        return;
      }

      await gerarArquivo(vouchers);
    } catch (error) {
      console.error("Erro na exportação:", error);

      alert(
        error instanceof Error ? error.message : "Ocorreu um erro ao exportar.",
      );
    } finally {
      setExportando(false);
    }
  };

  // RELATÓRIO GERAL
  const ExportarRelatorioGeral = async () => {
    await executarExportacao((vouchers) => {
      const dados = prepararDadosParaExcel(vouchers);

      exportarPlanilhaFunc(
        dados,
        `Relatorio_${nomeOperadora}_Geral_${formatarParaYMD(hoje)}`,
        "xlsx",
      );
    });
  };

  // RELATÓRIO POR CENTRO DE CUSTO
  const ExportarRelatorioCentroCusto = async () => {
    await executarExportacao((vouchers) => {
      const dados = prepararDadosParaExcelCentroCusto(vouchers);

      exportarPlanilhaFunc(
        dados,
        `Relatorio_${nomeOperadora}_CentroCusto_${formatarParaYMD(hoje)}`,
        "xlsx",
      );
    });
  };

  // IMPRESSÃO DE VOUCHERS EM PDF
  const ExportarPDF = async () => {
    await executarExportacao((vouchers) => {
      exportarVouchersPDF(vouchers, {
        nome: nomeOperadora || "NEOFROTA GESTÃO DE TRANSPORTES",
      });
    });
  };

  return (
    <>
      <div
        style={{
          width: "100%",
          display: "flex",
          padding: "25px 15px 15px 15px",
          flexDirection: "column",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 5,
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "row",
            justifyContent: "flex-start",
            alignItems: "center",
            gap: 10,
          }}
        >
          <h3 style={{ color: Cor.secundaria, fontSize: "20px" }}>
            Relatórios
          </h3>
          <div
            style={{
              width: "75%",
              height: 1,
              backgroundColor: Cor.primaria,
            }}
          />
        </div>
        <ModalPreviewVoucher
          setVisivel={setModalPreview}
          visivel={modalPreveiw}
          v={voucherPreview}
        />
        {temBuscaPorId || resumo ? (
          <ResumoValores
            listaRelatorio={temBuscaPorId ? listaRelatorio : []}
            resumo={temBuscaPorId ? undefined : resumo}
          />
        ) : (
          <p role="status">
            {erroResumo ? (
              <strong
                style={{
                  color: Cor.atencao,
                  padding: "5px 20px",
                  backgroundColor: Cor.atencao + 20,
                  border: `1px solid ${Cor.atencao + 90}`,
                  borderRadius: 22,
                }}
              >
                Não foi possível carregar o resumo.
              </strong>
            ) : (
              <strong
                style={{
                  color: Cor.primaria,
                  padding: "5px 20px",
                  backgroundColor: Cor.primaria + 20,
                  border: `1px solid ${Cor.primaria + 90}`,
                  borderRadius: 22,
                }}
              >
                Carregando resumo…
              </strong>
            )}
          </p>
        )}
        <BaseFiltros
          filtroAtivo={filtro}
          setFiltroAtivo={(novoFiltro: typeof filtro) => {
            setPagina(1);
            setFiltro(novoFiltro);
          }}
          setIdsParaBusca={(ids: string[]) => {
            setPagina(1);
            setIdsParaBusca(ids);
          }}
          exportarRelatorioGeral={ExportarRelatorioGeral}
          exportarRelatorioCentroCusto={ExportarRelatorioCentroCusto}
          exportarPDF={ExportarPDF}
          carregandoExportacao={CarregandoExportacao}
        />
        {error && !temBuscaPorId && (
          <strong
            role="alert"
            style={{
              color: Cor.atencao,
              padding: "5px 20px",
              backgroundColor: Cor.atencao + 20,
              border: `1px solid ${Cor.atencao + 90}`,
              borderRadius: 22,
            }}
          >
            Não foi possível carregar os vouchers.
          </strong>
        )}
        <TabelaVouchersFiltrados
          listaFiltro={listaPagina}
          loading={carregandoLista}
          setVisivel={setVisivel}
          visivel={visivel}
          refetch={temBuscaPorId ? recarregarIds : refetch}
          setV={setVoucherPreview}
          setM={setModalPreview}
          paginacao={paginacao}
        />
      </div>
    </>
  );
}

interface BtnNatuzeraProps {
  $cor: string;
  $corTexto: string;
}

const BtnNatuzera = styled.div<BtnNatuzeraProps>`
  width: 95%;
  padding: 1px;
  border-radius: 14px;
  background-color: ${({ $cor }) => $cor + 50};
  border: 1px solid ${({ $cor }) => $cor + 90};
  font-size: 12px;
  color: ${({ $corTexto }) => $corTexto};
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  gap: 5px;
  user-select: none;
  transition: ease-in-out all 0.1s;

  &:hover {
    scale: 1.04;
    background-color: ${({ $cor }) => $cor + 70};
  }
`;

interface BtnStatusProps {
  $cor: string;
}

const BtnStatus = styled.div<BtnStatusProps>`
  width: 100%;
  padding: 1px;
  border-radius: 14px;
  background-color: ${({ $cor }) => $cor + 50};
  border: 1px solid ${({ $cor }) => $cor + 90};
  font-size: 12px;
  color: ${({ $cor }) => $cor};
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  gap: 5px;
  user-select: none;
  transition: ease-in-out all 0.1s;

  &:hover {
    scale: 1.04;
    background-color: ${({ $cor }) => $cor + 70};
  }
`;

interface LinhaTabelaProps {
  $base: string;
  $linha: string;
  $texto: string;
}

const LinhaTabela = styled.div<LinhaTabelaProps>`
  display: flex;
  flex-direction: row;
  padding-left: 5px;
  padding-right: 5px;
  width: 100%;
  height: 35px;
  justify-content: space-between;
  align-items: center;
  background-color: ${({ $base }) => $base};
  border-bottom: 1px solid ${({ $linha }) => $linha};
  color: ${({ $texto }) => $texto};
  font-size: 14px;
  cursor: pointer;
  transition: ease-in-out all 0.1s;

  &:hover {
    background-color: ${({ $texto }) => $texto + 20};
  }
`;

function TabelaVouchersFiltrados({
  listaFiltro,
  loading,
  setVisivel,
  visivel,
  refetch,
  setV,
  setM,
  paginacao,
}: {
  listaFiltro: any;
  loading: any;
  setVisivel: any;
  visivel: any;
  refetch: any;
  setV: any;
  setM: any;
  paginacao: React.ReactNode;
}) {
  const { Cor } = useTema();

  const [voucherHoverId, setHoveredVoucherId] = useState<string | null>(null);

  const [obsMotorista, setObsMotorista] = useState<string | null>(null);

  const [selecionados, setSelecionados] = useState<any[]>([]);
  const programacoes = useMemo(() => {
    if (!visivel || !selecionados.length) return [];
    const ids = new Set(selecionados);
    return listaFiltro.filter((v: { id: string | number }) => ids.has(v.id));
  }, [visivel, listaFiltro, selecionados]);

  useEffect(() => {
    setSelecionados([]);
  }, [listaFiltro]);

  const selecionarLinhaVoucher = (id: any) => {
    setSelecionados((prev) => {
      const isSelecionado = prev.includes(id);

      const novaLista = isSelecionado
        ? prev.filter((itemId) => itemId !== id)
        : [...prev, id];

      return novaLista;
    });
  };

  const selecionarTodosVouchers = () => {
    if (selecionados.length === listaFiltro.length) {
      setSelecionados([]);
    } else {
      const todosIds = listaFiltro.map((v: any) => v.id);
      setSelecionados(todosIds);
    }
  };

  const [posicaoMenu, setPosicaoMenu] = useState({ x: 0, y: 0 });
  const [menuAbertoId, setMenuAbertoId] = useState<string | null>(null);
  const [historicoId, setHistoricoId] = useState<number | null>(null);

  const abrirMiniMenu = (e: React.MouseEvent, id: string) => {
    e.preventDefault(); // Evita o menu nativo se for clique direito

    // Captura a posição exata onde o mouse clicou na tela
    setPosicaoMenu({
      x: Math.max(4, Math.min(e.clientX, window.innerWidth - 160)),
      y: Math.max(4, Math.min(e.clientY, window.innerHeight - 270)),
    });

    // Alterna o menu da linha correspondente
    setMenuAbertoId((prev) => (prev === id ? null : id));
  };

  useEffect(() => {
    const lidarComCliqueFora = () => {
      // Se o menu estiver aberto, fechamos ele ao clicar fora
      if (menuAbertoId !== null) {
        setMenuAbertoId(null);
      }
    };

    if (menuAbertoId !== null) {
      window.addEventListener("click", lidarComCliqueFora);
    }

    return () => {
      window.removeEventListener("click", lidarComCliqueFora);
    };
  }, [menuAbertoId]);

  const { editar } = useEditarVoucher();

  const cancelarVoucher = async (voucherId: any) => {
    try {
      await editar({
        id: String(voucherId),
        status: "Cancelado",
      });

      refetch();
    } catch (error) {
      console.error("Erro ao editar voucher:", error);
      alert("Erro ao editar voucher");
    }
  };

  const fecharVoucher = async (voucherId: any) => {
    try {
      await editar({
        id: String(voucherId),
        status: "Concluido",
      });
    } catch (error) {
      console.error("Erro ao editar voucher:", error);
      alert("Erro ao editar voucher");
    }
    refetch();
  };

  const Cabecalho = (
    <div
      style={{
        backgroundColor: Cor.texto2 + 90,
        width: "100%",
        height: "6%",
        borderRadius: "16px 16px 0 0",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 5,
        fontSize: 12,
        fontWeight: "bold",
        color: Cor.texto1,
      }}
    >
      <p
        style={{
          width: "2%",
          textAlign: "center",
          fontFamily: "Icone",
          fontSize: 16,
          fontWeight: 400,
          cursor: "pointer",
        }}
        onClick={selecionarTodosVouchers}
      >
        {selecionados.length > 0 && selecionados.length === listaFiltro.length
          ? "indeterminate_check_box"
          : "square"}
      </p>
      <p style={{ width: "5%", textAlign: "center" }}>Id</p>
      <p style={{ width: "17%" }}>Cliente / Unidade</p>
      <p style={{ width: "8%" }}>Solici/Cod</p>
      <p style={{ width: "13%" }}>Motorista</p>
      <p style={{ width: "10%" }}>Data / Hora</p>
      <p style={{ width: "15%" }}>Origem - Destino</p>
      <p style={{ width: "8%" }}>Natureza</p>
      <p style={{ width: "10%" }}>Status</p>
      <p style={{ width: "6%" }}>Valor</p>
      <p style={{ width: "6%", textAlign: "right", paddingRight: 10 }}>
        Infos.
      </p>
    </div>
  );
  const admin = useAdminLogado();
  const navigate = useNavigate();
  return (
    <div
      style={{
        backgroundColor: Cor.base2,
        width: "100%",
        height: "90vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        borderRadius: 20,
        padding: 5,
        boxShadow: Cor.sombra,
      }}
    >
      {Cabecalho}
      <style>{`
          .scrollbox::-webkit-scrollbar {
            width: 5px;
          }
          .scrollbox::-webkit-scrollbar-track {
            background: ${Cor.texto2 + 30};
          }
          .scrollbox::-webkit-scrollbar-thumb {
            background-color: ${Cor.primaria};
            border-radius: 10px;
          }
        `}</style>
      <div
        className="scrollbox"
        style={{
          backgroundColor: Cor.base,
          width: "100%",
          height: "88%",
          display: "flex",
          flexDirection: "column",
          overflow: "auto",
          scrollbarColor: Cor.primaria,
        }}
      >
        {loading ? (
          <div
            style={{
              width: "100%",
              height: 60,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <CircularProgress
              size={24}
              thickness={5}
              sx={{
                color: Cor.primaria,
                "& .MuiCircularProgress-linear": {
                  strokeLinecap: "round",
                },
              }}
            />
          </div>
        ) : (
          listaFiltro.map((v: any) => {
            const valorTotal =
              v.valorViagem +
              v.valorDeslocamento +
              v.valorPedagio +
              v.valorHoraParada * v.qntTempoParado;

            return (
              <LinhaTabela
                $base={Cor.base2}
                $linha={Cor.texto2 + 40}
                $texto={Cor.texto1}
                key={v.id}
                onClick={() => {
                  (setV(v), setM(true));
                }}
                onContextMenu={
                  admin?.funcao === "Oper"
                    ? undefined
                    : (e) => abrirMiniMenu(e, v.id)
                }
              >
                {menuAbertoId === v.id && (
                  <div
                    style={{
                      position: "fixed",
                      top: `${posicaoMenu.y}px`,
                      left: `${posicaoMenu.x}px`,
                      backgroundColor: Cor.base2,
                      color: Cor.texto1,
                      border: `1px solid ${Cor.texto2 + 10}`,
                      boxShadow: "4px 4px 12px rgba(0,0,0,0.2)",
                      borderRadius: "8px",
                      zIndex: 9999,
                      display: "flex",
                      flexDirection: "column",
                      minWidth: "120px",
                      maxHeight: "calc(100vh - 8px)",
                      overflowY: "auto",
                    }}
                    onClick={(e) => e.stopPropagation()} // Impede que o clique dentro feche o menu instantaneamente
                  >
                    <p style={{ fontWeight: "bold", fontSize: 12, margin: 8 }}>
                      Ações - ID: {v.id}
                    </p>
                    <div
                      style={{
                        width: "100%",
                        height: 1,
                        backgroundColor: Cor.texto1 + 10,
                        marginBottom: 4,
                      }}
                    />
                    <BtnMiniMenu
                      $cor={Cor.ativo}
                      onClick={() => {
                        // redefinirVoucher(v)
                        setMenuAbertoId(null);
                        alert("Função Indisponível no momento!");
                      }}
                    >
                      <p
                        style={{
                          fontFamily: "Icone",
                          marginRight: 5,
                          fontSize: 18,
                        }}
                      >
                        autorenew
                      </p>
                      <p>Redefinir</p>
                    </BtnMiniMenu>
                    <BtnMiniMenu
                      $cor={Cor.inativo}
                      onClick={() => {
                        cancelarVoucher(v.id);
                        setMenuAbertoId(null);
                      }}
                    >
                      <p
                        style={{
                          fontFamily: "Icone",
                          marginRight: 5,
                          fontSize: 18,
                        }}
                      >
                        disabled_by_default
                      </p>
                      <p>Cancelar</p>
                    </BtnMiniMenu>
                    {v.status === "Concluido" ? null : (
                      <BtnMiniMenu
                        $cor={Cor.secundaria}
                        onClick={() => {
                          fecharVoucher(v.id);
                          setMenuAbertoId(null);
                        }}
                      >
                        <p
                          style={{
                            fontFamily: "Icone",
                            marginRight: 5,
                            fontSize: 18,
                          }}
                        >
                          bookmark_added
                        </p>
                        <p>Fechar</p>
                      </BtnMiniMenu>
                    )}
                    <div
                      style={{
                        width: "100%",
                        height: 1,
                        backgroundColor: Cor.texto1 + 10,
                        marginBottom: 4,
                      }}
                    />
                    <BtnMiniMenu
                      $cor={Cor.primaria}
                      onClick={() => {
                        // Sua ação aqui
                        navigate(`/editarVoucher/${v.natureza}/${btoa(v.id)}`);
                        setMenuAbertoId(null);
                      }}
                    >
                      <p
                        style={{
                          fontFamily: "Icone",
                          marginRight: 5,
                          fontSize: 18,
                        }}
                      >
                        edit_note
                      </p>
                      <p>Editar</p>
                    </BtnMiniMenu>
                    <BtnMiniMenu
                      $cor={Cor.primaria}
                      onClick={() => {
                        setMenuAbertoId(null);
                        setHistoricoId(Number(v.id));
                      }}
                    >
                      <p
                        style={{
                          fontFamily: "Icone",
                          marginRight: 5,
                          fontSize: 18,
                        }}
                      >
                        history
                      </p>
                      <p>Histórico</p>
                    </BtnMiniMenu>
                  </div>
                )}
                <p
                  style={{
                    width: "2%",
                    textAlign: "center",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    fontFamily: "Icone",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                    fontSize: 18,
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    (e.stopPropagation(), selecionarLinhaVoucher(v.id));
                  }}
                >
                  {selecionados.includes(v.id) ? "check_box" : "square"}
                </p>
                <p
                  style={{
                    width: "5%",
                    textAlign: "center",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  {v.id}
                </p>
                <div
                  title={` ${v.empresaCliente.nome} / ${v.unidadeCliente.nome}`}
                  style={{
                    width: "17%",
                    display: "flex",
                    flexDirection: "row",
                    gap: 3,
                    alignItems: "center",
                    justifyContent: "flex-start",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  <img
                    src={v.empresaCliente.fotoLogoCliente}
                    style={{
                      width: 25,
                      height: 25,
                      minWidth: 25,
                      borderRadius: 5,
                    }}
                  />
                  <p
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {v.empresaCliente.nome} / {v.unidadeCliente.nome}
                  </p>
                </div>

                <p
                  style={{
                    width: "8%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    justifyContent: "flex-start",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                  title={
                    v.natureza === "Extra"
                      ? v.solicitante?.nome || ""
                      : v.natureza === "Fixo"
                        ? v.modeloFixo?.nomeModelo || ""
                        : v.modeloTurno?.nomeModelo || ""
                  }
                >
                  {v.natureza === "Extra"
                    ? v.solicitante?.nome || ""
                    : v.natureza === "Fixo"
                      ? v.modeloFixo?.nomeModelo || ""
                      : v.modeloTurno?.nomeModelo || ""}
                </p>
                <div
                  title={`${v.motorista.nome}`}
                  style={{
                    width: "13%",
                    whiteSpace: "nowrap",
                    textOverflow: "ellipsis",
                    display: "flex",
                    flexDirection: "row",
                    gap: 5,
                    justifyContent: "flex-start",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  <div
                    style={{
                      display: v.observacaoMotorista ? "flex" : "none",
                      justifyContent: "center",
                      alignItems: "center",
                      cursor: "pointer",
                      position: "relative",
                      width: "10%",
                    }}
                    onMouseEnter={() => setObsMotorista(v.id)}
                    onMouseLeave={() => setObsMotorista(null)}
                  >
                    <p
                      style={{
                        fontFamily: "Icone",
                        fontWeight: "bold",
                        fontSize: 20,
                        color: Cor.atencao,
                      }}
                    >
                      circle_notifications
                    </p>
                    {obsMotorista === v.id && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: "120%",
                          left: "50%",
                          transform: "translateX(-50%)",
                          backgroundColor: Cor.base2,
                          color: Cor.texto1,
                          border: `1px solid ${Cor.texto2}`,
                          padding: "8px 12px",
                          borderRadius: "6px",
                          whiteSpace: "nowrap",
                          fontSize: "12px",
                          boxShadow: "0px 4px 6px rgba(0,0,0,0.1)",
                          zIndex: 10,
                        }}
                      >
                        {v.observacaoMotorista}
                        <div
                          style={{
                            position: "absolute",
                            bottom: "-8px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: "10px",
                            height: "10px",
                            backgroundColor: Cor.base2,
                            borderBottom: `1px solid ${Cor.texto2}`,
                            borderRight: `1px solid ${Cor.texto2}`,
                            rotate: "45deg",
                          }}
                        ></div>
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      width: v.observacaoMotorista ? "90%" : "100%",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                      textOverflow: "ellipsis",
                      display: "flex",
                      flexDirection: "row",
                    }}
                  >
                    <p>{v.motorista.nome}</p>
                  </div>
                </div>

                <p
                  style={{
                    width: "10%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    justifyContent: "flex-start",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  {formatarDataHoraProg(v.dataHoraProgramado)}
                </p>
                <p
                  title={`${v.origem} - ${v.destino}`}
                  style={{
                    width: "15%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    justifyContent: "flex-start",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  {v.origem} - {v.destino}
                </p>
                <div
                  style={{
                    width: "8%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 1,
                  }}
                >
                  <BtnNatuzera
                    $cor={
                      v.natureza === "Fixo"
                        ? Cor.fixo
                        : v.natureza === "Extra"
                          ? Cor.extra
                          : Cor.turno
                    }
                    $corTexto={
                      v.natureza === "Fixo"
                        ? Cor.textoFixo
                        : v.natureza === "Extra"
                          ? Cor.textoExtra
                          : Cor.textoTurno
                    }
                  >
                    {v.natureza} -
                    <p
                      style={{
                        // fontFamily: "Icone",
                        fontWeight: "bolder",
                        fontSize: 12,
                      }}
                    >
                      {v.tipoCorrida === "Entrada" ? "En" : "Sa"}
                    </p>
                  </BtnNatuzera>
                </div>
                <div
                  style={{
                    width: "10%",
                    whiteSpace: "nowrap",
                    // overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    height: "100%",
                    borderRight: `1px solid ${Cor.texto2 + 40}`,
                    padding: 5,
                  }}
                >
                  <BtnStatus
                    $cor={
                      v.status === "Aberto"
                        ? Cor.texto2
                        : v.status === "Concluido"
                          ? Cor.ativo
                          : Cor.inativo
                    }
                    style={{ position: "relative" }}
                    onMouseEnter={() => setHoveredVoucherId(v.id)}
                    onMouseLeave={() => setHoveredVoucherId(null)}
                  >
                    {v.status}
                    {v.status === "Concluido" && voucherHoverId === v.id && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: "120%",
                          left: "50%",
                          transform: "translateX(-50%)",
                          backgroundColor: Cor.base2,
                          color: Cor.texto1,
                          border: `1px solid ${Cor.texto2}`,
                          padding: "8px 12px",
                          borderRadius: "6px",
                          whiteSpace: "nowrap",
                          fontSize: "12px",
                          boxShadow: "0px 4px 6px rgba(0,0,0,0.1)",
                          zIndex: 10,
                        }}
                      >
                        Assinado em:{" "}
                        {new Date(v.dataHoraConclusao).toLocaleString("pt-BR")}
                        <div
                          style={{
                            position: "absolute",
                            bottom: "-8px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: "10px",
                            height: "10px",
                            backgroundColor: Cor.base2,
                            borderBottom: `1px solid ${Cor.texto2}`,
                            borderRight: `1px solid ${Cor.texto2}`,
                            rotate: "45deg",
                          }}
                        ></div>
                      </div>
                    )}
                    {v.status === "Cancelado" && voucherHoverId === v.id && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: "120%",
                          width: 150,
                          left: "50%",
                          transform: "translateX(-50%)",
                          backgroundColor: Cor.base2,
                          color: Cor.texto1,
                          border: `1px solid ${Cor.texto2}`,
                          padding: "8px 12px",
                          borderRadius: "6px",
                          whiteSpace: "pre-wrap",
                          textAlign: "center",
                          fontSize: "12px",
                          boxShadow: "0px 4px 6px rgba(0,0,0,0.1)",
                          zIndex: 10,
                        }}
                      >
                        {v.observacao}
                        <div
                          style={{
                            position: "absolute",
                            bottom: "-8px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: "10px",
                            height: "10px",
                            backgroundColor: Cor.base2,
                            borderBottom: `1px solid ${Cor.texto2}`,
                            borderRight: `1px solid ${Cor.texto2}`,
                            rotate: "45deg",
                          }}
                        ></div>
                      </div>
                    )}
                    <p
                      style={{
                        fontFamily: "Icone",
                        fontWeight: 100,
                        fontSize: 18,
                      }}
                    >
                      {v.status === "Cancelado"
                        ? "cancel"
                        : v.status === "Aberto"
                          ? "hourglass"
                          : "check_circle"}
                    </p>
                  </BtnStatus>
                </div>
                <div
                  style={{
                    width: "12%",
                    display: "flex",
                    justifyContent: "flex-start",
                    alignItems: "center",
                  }}
                >
                  <p
                    style={{
                      width: "100%",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "flex",
                      justifyContent: "flex-start",
                      alignItems: "center",
                      height: "100%",
                      padding: 5,
                    }}
                  >
                    {Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(Number(valorTotal))}
                  </p>
                  <p
                    title={
                      v?.qntTempoParado > 0
                        ? "Tempo Parado: " + v.qntTempoParado + "h"
                        : "undefined"
                    }
                    style={{
                      fontFamily: "Icone",
                      fontWeight: "bold",
                      color:
                        v?.qntTempoParado > 0 ? Cor.primaria : Cor.texto2 + 90,
                      fontSize: 20,
                    }}
                  >
                    av_timer
                  </p>
                  <p
                    title={
                      v?.validacaoCliente === true
                        ? "Voucher Validado"
                        : "Não Validado"
                    }
                    style={{
                      fontFamily: "Icone",
                      fontWeight: "bold",
                      // color: Cor.texto2 + 90,
                      color:
                        v?.validacaoCliente === true
                          ? Cor.primaria
                          : Cor.texto2 + 90,
                      fontSize: 20,
                    }}
                  >
                    done_all
                  </p>

                  <p
                    style={{
                      fontFamily: "Icone",
                      fontWeight: "bold",
                      color:
                        v?.valorPedagio > 0 ? Cor.primaria : Cor.texto2 + 90,
                      fontSize: 20,
                    }}
                    title={`Pedágio adicionado: ${Intl.NumberFormat("pt-BR", {
                      style: "currency",
                      currency: "BRL",
                    }).format(Number(v?.valorPedagio || 0))}`}
                  >
                    price_check
                  </p>
                </div>
              </LinhaTabela>
            );
          })
        )}
      </div>
      <div
        style={{
          backgroundColor: Cor.texto1 + 20,
          width: "100%",
          borderRadius: "0 0 16px 16px",
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          justifyContent: "space-between",
          alignItems: "center",
          padding: 10,
          fontSize: 12,
          fontWeight: "bold",
          color: Cor.texto1,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
          }}
        >
          <p
            style={{
              whiteSpace: "nowrap",
              color: selecionados.length > 0 ? Cor.primaria : Cor.texto2,
            }}
          >
            {selecionados.length} -{" "}
            {selecionados.length > 1
              ? "Vouchers Selecionados"
              : "Voucher Selecionado"}
          </p>
          <BtnAcaoEmMassa
            $cor={selecionados.length > 0 ? Cor.primaria : Cor.texto2}
            $cursor={selecionados.length > 0 ? "pointer" : "auto"}
            onClick={() => setVisivel(true)}
            style={{
              pointerEvents: selecionados.length === 0 ? "none" : "auto",
            }}
          >
            Ação em Massa
          </BtnAcaoEmMassa>

          {historicoId !== null && (
            <HistoricoVoucher
              voucherId={historicoId}
              fechar={() => setHistoricoId(null)}
            />
          )}
          <ModalEditarMassa
            aoSalvar={() => setSelecionados([])}
            setVisivel={setVisivel}
            visivel={visivel}
            idsSelecionados={selecionados}
            programacoes={programacoes}
            refetch={refetch}
          />
        </div>
        {paginacao}
      </div>
    </div>
  );
}

interface BtnMiniMenuProps {
  $cor: string;
}

const BtnMiniMenu = styled.div<BtnMiniMenuProps>`
  width: 150px;
  background-color: transparent;
  padding: 5px;
  border-radius: 4px;
  display: flex;
  margin-left: 8px;
  margin-right: 8px;
  margin-bottom: 4px;
  align-items: center;
  justify-content: flex-start;
  transition: ease-in-out all 0.2s;
  user-select: none;
  cursor: pointer;
  border: 1px solid transparent;

  &:hover {
    scale: 1.02;
    background-color: ${({ $cor }) => $cor + "08"};
    border: 1px solid ${({ $cor }) => $cor + 15};
    scale: 1.02;
    color: ${({ $cor }) => $cor + 90};
  }

  &:active {
    background-color: ${({ $cor }) => $cor + 15};
    border: 1px solid ${({ $cor }) => $cor + 35};
    scale: 0.98;
    ${({ $cor }) => $cor}
  }
`;

interface BtnAcaoEmMassaProps {
  $cor: string;
  $cursor: string;
}

const BtnAcaoEmMassa = styled.div<BtnAcaoEmMassaProps>`
  width: 150px;
  background-color: ${({ $cor }) => $cor + 50};
  border: 1px solid ${({ $cor }) => $cor + 90};
  padding: 5px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ease-in-out all 0.1s;
  user-select: none;
  cursor: ${({ $cursor }) => $cursor};
  color: ${({ $cor }) => $cor};

  &:hover {
    scale: 1.02;
    background-color: ${({ $cor }) => $cor + "CC"};
    border: 1px solid ${({ $cor }) => $cor};
    color: #053058;
  }

  &:active {
    background-color: ${({ $cor }) => $cor};
    scale: 0.98;
  }
`;

const PaginacaoVouchers = styled.nav`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  white-space: nowrap;
`;

const ControlePaginacao = styled(BtnAcaoEmMassa)`
  width: auto;
  padding-inline: 12px;
  font: inherit;
  font-weight: normal;
  text-align: center;

  &:disabled {
    pointer-events: none;
  }
`;

interface CardProps {
  $cor: string;
  $direction: string;
  $padding: string;
}

const Card = styled.div<CardProps>`
  width: 25%;
  height: 100px;
  border-radius: 14px;
  background-color: ${({ $cor }) => $cor + 50};
  padding: ${({ $padding }) => $padding};
  display: flex;
  flex-direction: ${({ $direction }) => $direction};
  justify-content: space-between;
  transition: ease-in-out all 0.1s;
  user-select: none;
  cursor: pointer;

  &:hover {
    background-color: ${({ $cor }) => $cor + 70};
    scale: 1.02;
  }

  &:active {
    background-color: ${({ $cor }) => $cor + 90};
    scale: 0.98;
  }
`;

const CardT = styled.div<CardProps>`
  width: 25%;
  height: 100px;
  border-radius: 14px;
  background-color: ${({ $cor }) => $cor};
  padding: ${({ $padding }) => $padding};
  display: flex;
  flex-direction: ${({ $direction }) => $direction};
  justify-content: space-between;
  transition: ease-in-out all 0.1s;
  user-select: none;
  cursor: pointer;

  &:hover {
    background-color: ${({ $cor }) => $cor + "BB"};
    scale: 1.02;
  }

  &:active {
    background-color: ${({ $cor }) => $cor + "CC"};
    scale: 0.98;
  }
`;

interface ResumoVouchers {
  viagem: number;
  viagemRepasse: number;
  deslocamento: number;
  deslocamentoRepasse: number;
  pedagio: number;
  horaParada: number;
  horaParadaRepasse: number;
  qntHP: number;
  totalMotoristas: number;
  totalFixos: number;
  totalExtras: number;
  totalTurnos: number;
}

function ResumoValores({
  listaRelatorio,
  resumo,
}: {
  listaRelatorio: any[];
  resumo?: ResumoVouchers;
}) {
  const totais =
    resumo ??
    listaRelatorio.reduce(
      (soma: any, voucher: any) => {
        const totalHoraParadaVoucher =
          (voucher.valorHoraParada || 0) * (voucher.qntTempoParado || 0);
        const totalHoraParadaRepasseVoucher =
          (voucher.valorHoraParadaRepasse || 0) * (voucher.qntTempoParado || 0);

        return {
          viagem: soma.viagem + (voucher.valorViagem || 0),
          viagemRepasse: soma.viagemRepasse + (voucher.valorViagemRepasse || 0),
          deslocamento: soma.deslocamento + (voucher.valorDeslocamento || 0),
          deslocamentoRepasse:
            soma.deslocamentoRepasse + (voucher.valorDeslocamentoRepasse || 0),
          pedagio: soma.pedagio + (voucher.valorPedagio || 0),
          // Aqui somamos os valores já calculados com o tempo parado
          horaParada: soma.horaParada + totalHoraParadaVoucher,
          horaParadaRepasse:
            soma.horaParadaRepasse + totalHoraParadaRepasseVoucher,
        };
      },
      {
        viagem: 0,
        viagemRepasse: 0,
        deslocamento: 0,
        deslocamentoRepasse: 0,
        pedagio: 0,
        horaParada: 0,
        horaParadaRepasse: 0,
      },
    );

  const totalViagem =
    totais.viagem + totais.deslocamento + totais.pedagio + totais.horaParada;

  const totalRepasse =
    totais.viagemRepasse +
    totais.deslocamentoRepasse +
    totais.pedagio +
    totais.horaParadaRepasse;

  const totalMotoristas =
    resumo?.totalMotoristas ??
    new Set(
      listaRelatorio.map((voucher) => voucher.motorista?.id).filter(Boolean),
    ).size;
  const lucro = totalViagem - totalRepasse;
  const porcentLucro = totalViagem ? (lucro / totalViagem) * 100 : 0;
  const qntHP =
    resumo?.qntHP ??
    listaRelatorio.reduce(
      (soma, voucher) => soma + (voucher.qntTempoParado || 0),
      0,
    );
  const valorCobrancaHp = totais.horaParada;
  const valorRepasseHp = totais.horaParadaRepasse;
  const totalFixos =
    resumo?.totalFixos ??
    listaRelatorio.filter((v) => v.natureza === "Fixo").length;
  const totalExtras =
    resumo?.totalExtras ??
    listaRelatorio.filter((v) => v.natureza === "Extra").length;
  const totalTurnos =
    resumo?.totalTurnos ??
    listaRelatorio.filter((v) => v.natureza === "Turno").length;

  function formatarValor(valor: any) {
    const valorFormatado = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(valor);
    return valorFormatado;
  }

  function formatPorcentagem(valor: any) {
    const valorFormatado = new Intl.NumberFormat("pt-BR", {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(valor);

    return valorFormatado;
  }

  const { Cor } = useTema();
  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "row",
        gap: 10,
        padding: 15,
        marginTop: 10,
        backgroundColor: Cor.base2,
        borderRadius: 22,
        boxShadow: Cor.sombra,
      }}
    >
      {/* Card Faturamento Bruto */}
      <CardT $cor={Cor.primaria} $direction="column" $padding="10px">
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <p style={{ fontWeight: "bolder", color: "#FFF", fontSize: 14 }}>
            Faturamento Bruto
          </p>
          <p
            style={{
              fontFamily: "Icone",
              fontWeight: "bolder",
              fontSize: 24,
              color: "#FFFF",
            }}
          >
            local_activity
          </p>
        </div>
        <p style={{ fontWeight: "bolder", color: "#FFFF", fontSize: 30 }}>
          {formatarValor(totalViagem)}
        </p>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: 5,
            alignItems: "center",
          }}
        >
          <p style={{ color: "#FFFF", fontSize: 12 }}>Fat. líquido:</p>
          <p style={{ fontWeight: "bolder", color: "#FFFF", fontSize: 16 }}>
            {formatarValor(totalViagem - totalRepasse)} |{" "}
            <strong style={{ color: Cor.ativo }}>
              {formatPorcentagem(porcentLucro / 100)}
            </strong>
          </p>
        </div>
      </CardT>
      {/* Card Repasse Motoristas */}
      <Card $cor={Cor.texto2} $direction="column" $padding="10px">
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <p style={{ fontWeight: "bolder", color: Cor.texto1, fontSize: 14 }}>
            Total Repasses
          </p>
          <p
            style={{
              fontFamily: "Icone",
              fontWeight: "bolder",
              fontSize: 24,
              color: Cor.texto1,
            }}
          >
            car_tag
          </p>
        </div>
        <p style={{ fontWeight: "bolder", color: Cor.atencao, fontSize: 28 }}>
          {formatarValor(totalRepasse)}
        </p>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: 5,
            alignItems: "center",
          }}
        >
          <p style={{ color: Cor.texto1, fontSize: 12 }}>Total de: </p>
          <p
            style={{
              color: Cor.texto1,
              fontSize: 16,
              display: "flex",
              flexDirection: "row",
              gap: 5,
              alignItems: "center",
            }}
          >
            <strong style={{ color: Cor.secundaria, fontSize: 20 }}>
              {totalMotoristas}
            </strong>{" "}
            motoristas
          </p>
        </div>
      </Card>
      {/* Card Horas Paradas */}
      <Card $cor={Cor.texto2} $direction="row" $padding="8px">
        <div
          style={{
            width: "50%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <p
            style={{
              color: Cor.texto1,
              fontSize: 14,
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Total de Horas Paradas:
          </p>
          <p
            style={{
              fontSize: 34,
              textAlign: "center",
              fontWeight: "bold",
              color: Cor.secundaria,
            }}
          >
            {qntHP}h
          </p>
        </div>
        <div
          style={{
            width: 1,
            height: "100%",
            backgroundColor: Cor.texto2,
            margin: "0 5px",
          }}
        />
        <div
          style={{
            width: "50%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "Flex-start",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "Flex-start",
            }}
          >
            <p style={{ fontSize: 12, textAlign: "center", color: Cor.texto1 }}>
              Cobrança:{" "}
            </p>
            <strong
              style={{
                fontSize: 16,
                textAlign: "center",
                color: Cor.secundaria,
              }}
            >
              {formatarValor(valorCobrancaHp)}
            </strong>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "Flex-start",
            }}
          >
            <p style={{ fontSize: 12, textAlign: "center", color: Cor.texto1 }}>
              Repasse:
            </p>
            <strong
              style={{
                fontSize: 16,
                textAlign: "center",
                color: Cor.secundaria,
              }}
            >
              {formatarValor(valorRepasseHp)}
            </strong>
          </div>
        </div>
      </Card>
      {/* Card Naturezas Voucher   */}
      <Card $cor={Cor.texto2} $direction="row" $padding="5px">
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: "33%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              gap: 5,
              borderRadius: "10px 0 0 10px",
              background:
                totalFixos === 0
                  ? `linear-gradient(to top, ${Cor.texto2 + 60},${Cor.texto2 + 15})`
                  : `linear-gradient(to top, ${Cor.fixo + 40},${Cor.fixo + 10})`,
            }}
          >
            <p
              style={{
                fontWeight: "bolder",
                color: totalFixos === 0 ? Cor.texto2 : Cor.textoFixo,
                fontSize: 32,
                borderBottom:
                  totalFixos === 0
                    ? `1px solid ${Cor.texto2}`
                    : `1px solid ${Cor.fixo}`,
                width: "70%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {totalFixos}
            </p>
            <p
              style={{
                color: totalFixos === 0 ? Cor.texto2 : Cor.textoFixo,
                fontWeight: 500,
              }}
            >
              Fixos
            </p>
          </div>
          <div
            style={{
              width: 1,
              height: "100%",
              backgroundColor: Cor.texto2,
            }}
          />
          <div
            style={{
              width: "33%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              gap: 5,
              background:
                totalExtras === 0
                  ? `linear-gradient(to top, ${Cor.texto2 + 60},${Cor.texto2 + 15})`
                  : `linear-gradient(to top, ${Cor.extra + 40},${Cor.extra + 10})`,
            }}
          >
            <p
              style={{
                fontWeight: "bolder",
                color: totalExtras === 0 ? Cor.texto2 : Cor.textoExtra,
                fontSize: 32,
                borderBottom:
                  totalExtras === 0
                    ? `1px solid ${Cor.texto2}`
                    : `1px solid ${Cor.extra}`,
                width: "70%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {totalExtras}
            </p>
            <p
              style={{
                color: totalExtras === 0 ? Cor.texto2 : Cor.textoExtra,
                fontWeight: 500,
              }}
            >
              Extras
            </p>
          </div>
          <div
            style={{
              width: 1,
              height: "100%",
              backgroundColor: Cor.texto2,
            }}
          />
          <div
            style={{
              width: "33%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              gap: 5,
              borderRadius: "0 10px 10px 0",
              background:
                totalTurnos === 0
                  ? `linear-gradient(to top, ${Cor.texto2 + 60},${Cor.texto2 + 15})`
                  : `linear-gradient(to top, ${Cor.turno + 40},${Cor.turno + 10})`,
            }}
          >
            <p
              style={{
                fontWeight: "bolder",
                color: totalTurnos === 0 ? Cor.texto2 : Cor.textoTurno,
                fontSize: 32,
                borderBottom:
                  totalTurnos === 0
                    ? `1px solid ${Cor.texto2}`
                    : `1px solid ${Cor.turno}`,
                width: "70%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {totalTurnos}
            </p>
            <p
              style={{
                color: totalTurnos === 0 ? Cor.texto2 : Cor.textoTurno,
                fontWeight: 500,
              }}
            >
              Turnos
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function BaseFiltros({
  filtroAtivo,
  setFiltroAtivo,
  setIdsParaBusca,
  exportarRelatorioGeral,
  exportarRelatorioCentroCusto,
  carregandoExportacao,
  exportarPDF,
}: {
  filtroAtivo: any;
  setFiltroAtivo: any;
  setIdsParaBusca: any;
  exportarRelatorioGeral: any;
  exportarRelatorioCentroCusto: any;
  exportarPDF: any;
  carregandoExportacao: any;
}) {
  const [filtro, setFiltro] = useState(filtroAtivo);
  const [numerosVouchers, setNumerosVouchers] = useState("");

  const operId = useAdminLogado()?.operadora.id;

  const { listaMotoristas } = useMotorista(operId);
  const { listaClientes } = useListaClientes(operId || "0");
  const { listaUnidades, loading } = useUnidadeCliente(
    filtro.empresaClienteId || "0",
  );
  const { listaModelos } = useModelosFixos(String(operId));

  const listaModelosEmpresa = listaModelos.filter((modelo: any) => {
    if (!filtro.empresaClienteId) return true;
    return (
      String(modelo.empresaCliente?.id) === String(filtro.empresaClienteId)
    );
  });

  const opcoesRoteirosFixos = mapearOpcoes(
    listaModelosEmpresa,
    (item) => item.nomeModelo,
  );

  const empresaClienteId = filtro.empresaClienteId
    ? String(filtro.empresaClienteId)
    : undefined;
  const { listaModelosTurno } = useListaModelosTurnoPrev({
    operadoraId: String(operId || "0"),
    empresaClienteId,
  });
  const { data: dadosRotas } = useQuery<{ rotas: OpcaoRelatorio[] | null }>(
    ROTAS_FILTRO_RELATORIO,
    {
      variables: { operadoraId: String(operId), empresaClienteId },
      skip: !operId,
      fetchPolicy: "cache-and-network",
    },
  );

  const { solicitantes } = useSolicitante(filtro.empresaClienteId || "0");
  const { listAdminFuncionario } = useListaAdminFuncionario(String(operId));

  const handleChange = (campo: string, valor: string, aplicar = false) => {
    const mudouCliente =
      campo === "empresaClienteId" &&
      valor &&
      String(filtro.empresaClienteId) !== valor;
    const proximoFiltro = {
      ...filtro,
      ...(mudouCliente
        ? { modeloFixoId: null, modeloTurnoId: null, rotaId: null }
        : {}),
      [campo]: valor === "" ? null : valor,
    };
    setFiltro(proximoFiltro);
    if (aplicar) setFiltroAtivo(proximoFiltro);
  };

  const handleMudancaExclusiva = (
    campo: string,
    valor: string,
    aplicar = false,
  ) => {
    const proximoFiltro = {
      ...filtro,
      modeloFixoId: null,
      modeloTurnoId: null,
      rotaId: null,
      [campo]: valor === "" ? null : valor,
    };
    setFiltro(proximoFiltro);
    if (aplicar) setFiltroAtivo(proximoFiltro);
  };

  const handleFiltrar = useCallback(() => {
    setFiltroAtivo(filtro);
  }, [setFiltroAtivo, filtro]);

  useEffect(() => {
    function filtrarComEnter(evento: KeyboardEvent) {
      if (
        evento.key !== "Enter" ||
        evento.defaultPrevented ||
        evento.isComposing ||
        evento.repeat ||
        evento.altKey ||
        evento.ctrlKey ||
        evento.metaKey ||
        evento.shiftKey
      ) {
        return;
      }

      const alvo = evento.target;
      if (
        alvo instanceof Element &&
        !alvo.closest('[data-enter-filtrar="true"]') &&
        alvo.closest(
          'button, a[href], select, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]',
        )
      ) {
        return;
      }

      evento.preventDefault();
      handleFiltrar();
    }

    window.addEventListener("keydown", filtrarComEnter);
    return () => window.removeEventListener("keydown", filtrarComEnter);
  }, [handleFiltrar]);

  const buscarPorIds = () => {
    const idsProcessados = numerosVouchers
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id !== "");

    setIdsParaBusca(idsProcessados);
  };

  const hoje = new Date();
  const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);

  const formatarParaYMD = (data: Date) => {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
  };

  const operadoraId = useAdminLogado()?.operadora.id || "0";

  const limparFiltros = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setFiltro({
      operadoraId: String(operadoraId),
      adminUsuarioId: "",
      dataFim: formatarParaYMD(ultimoDia),
      dataInicio: formatarParaYMD(primeiroDia),
      empresaClienteId: "",
      motoristaId: "",
      natureza: "",
      solicitanteId: "",
      modeloFixoId: "",
      modeloTurnoId: "",
      rotaId: "",
      status: "Concluido",
      tipoCorrida: "",
      unidadeClienteId: "",
      validacaoCliente: null,
    });
  };

  const [menuExportacaoAberto, setMenuExportacaoAberto] = useState(false);

  const { Cor } = useTema();
  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: 15,
        marginTop: 10,
        backgroundColor: Cor.base2,
        borderRadius: 22,
        boxShadow: Cor.sombra,
        opacity: loading ? 0.5 : 1,
      }}
    >
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <p style={{ fontSize: 12, color: Cor.texto1 }}>
          Filtro de <br></br>Pesquisa
        </p>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            width: "50%",
            gap: 5,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <p
              style={{
                fontSize: 12,
                color: Cor.texto1,
                fontWeight: "bolder",
                whiteSpace: "nowrap",
              }}
            >
              Digite aqui 1 ou mais vouchers Ids:
            </p>
            <p
              style={{ fontWeight: "normal", fontSize: 11, color: Cor.texto1 }}
            >
              *separando com uma "," vírgula.
            </p>
          </div>

          <TextoEntrada
            placeholder="Ids dos Vouchers"
            value={numerosVouchers}
            largura="60%"
            type="text"
            onChange={(e: any) => setNumerosVouchers(e.target.value)}
          />
          <BtnFiltrar
            $cor={Cor.primaria}
            $textoCor={"#222"}
            onClick={() => {
              buscarPorIds();
            }}
          >
            Buscar
          </BtnFiltrar>
        </div>
      </div>
      <div
        style={{
          width: "100%",
          height: 1,
          backgroundColor: Cor.secundaria,
        }}
      />
      <div
        style={{ width: "100%", display: "flex", flexDirection: "row", gap: 5 }}
      >
        <div
          style={{
            width: "15%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p style={{ fontSize: 12, color: Cor.texto1 }}>De: </p>{" "}
          <TextoEntrada
            type="date"
            largura="80%"
            value={filtro.dataInicio || ""}
            onChange={(e) => handleChange("dataInicio", e.target.value)}
            placeholder="-"
          />
        </div>
        <div
          style={{
            width: "15%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p style={{ fontSize: 12, color: Cor.texto1 }}>Até: </p>{" "}
          <TextoEntrada
            type="date"
            largura="80%"
            value={filtro.dataFim || ""}
            onChange={(e) => handleChange("dataFim", e.target.value)}
            placeholder="-"
          />
        </div>
        <div
          style={{
            width: "35%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Cliente:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Cliente"
            opcoes={mapearOpcoes(listaClientes, (item) => item.nome)}
            valor={String(filtro.empresaClienteId || "")}
            onChange={(id, aplicar) =>
              handleChange("empresaClienteId", id, aplicar)
            }
          />
        </div>
        <div
          style={{
            width: "35%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Unidade:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Unidade"
            rotuloTodos="Todas"
            opcoes={mapearOpcoes(listaUnidades, (item) => item.nome)}
            valor={String(filtro.unidadeClienteId || "")}
            onChange={(id, aplicar) =>
              handleChange("unidadeClienteId", id, aplicar)
            }
          />
        </div>
      </div>
      <div
        style={{
          width: "100%",
          height: 1,
          backgroundColor: Cor.secundaria + 25,
        }}
      />
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 5,
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            width: "32%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Motorista:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Motorista"
            opcoes={mapearOpcoes(listaMotoristas, (item) => item.nome)}
            valor={String(filtro.motoristaId || "")}
            onChange={(id, aplicar) => handleChange("motoristaId", id, aplicar)}
          />
        </div>
        <div
          style={{
            width: "32%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Solicitante:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Solicitante"
            opcoes={mapearOpcoes(solicitantes, (item) => item.nome)}
            valor={String(filtro.solicitanteId || "")}
            onChange={(id, aplicar) =>
              handleChange("solicitanteId", id, aplicar)
            }
          />
        </div>
        <div
          style={{
            width: "32%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Operador:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Operador"
            opcoes={mapearOpcoes(listAdminFuncionario, (item) => item.nome)}
            valor={String(filtro.adminUsuarioId || "")}
            onChange={(id, aplicar) =>
              handleChange("adminUsuarioId", id, aplicar)
            }
          />
        </div>
      </div>
      <div
        style={{
          width: "100%",
          height: 1,
          backgroundColor: Cor.secundaria + 25,
        }}
      />
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 5,
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            width: "28%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Cod. Roteiro Fixo:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Código do roteiro fixo"
            opcoes={opcoesRoteirosFixos}
            valor={String(filtro.modeloFixoId || "")}
            onChange={(id, aplicar) =>
              handleMudancaExclusiva("modeloFixoId", id, aplicar)
            }
          />
        </div>
        <div
          style={{
            width: "28%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Cod. Roteiros Turno:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Código do roteiro de turno"
            opcoes={mapearOpcoes(listaModelosTurno, (item) => item.nomeModelo)}
            valor={String(filtro.modeloTurnoId || "")}
            onChange={(id, aplicar) =>
              handleMudancaExclusiva("modeloTurnoId", id, aplicar)
            }
          />
        </div>
        <div
          style={{
            width: "28%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Rota:
          </p>
          <SeletorFiltroRelatorio
            rotulo="Rota"
            opcoes={mapearOpcoes(dadosRotas?.rotas, (item) =>
              [item.origem, item.destino].filter(Boolean).join(" - "),
            )}
            valor={String(filtro.rotaId || "")}
            onChange={(id, aplicar) =>
              handleMudancaExclusiva("rotaId", id, aplicar)
            }
          />
        </div>
        <div
          style={{
            width: "16%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Validados:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              height: ALTURA_CONTROLE_FILTRO,
              boxSizing: "border-box",
              padding: "0 10px",
              borderRadius: 14,
            }}
          >
            <select
              name=""
              id=""
              style={{
                outline: "none",
                border: "none",
                width: "100%",
                height: "100%",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              value={String(filtro.validacaoCliente ?? "")}
              onChange={(e) => {
                const valor = e.currentTarget.value;

                setFiltro((anterior: typeof filtro) => ({
                  ...anterior,
                  validacaoCliente: valor === "" ? null : valor === "true",
                }));
              }}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto2 + 70 }}
              >
                Todos
              </option>
              <option
                value={"true"}
                style={{ backgroundColor: Cor.base2, color: Cor.texto2 + 70 }}
              >
                Sim
              </option>
              <option
                value={"false"}
                style={{ backgroundColor: Cor.base2, color: Cor.texto2 + 70 }}
              >
                Não
              </option>
            </select>
          </div>
        </div>
      </div>
      <div
        style={{
          width: "100%",
          height: 1,
          backgroundColor: Cor.secundaria + 25,
        }}
      />
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 5,
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            width: "22%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Tipo da Corrida:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              height: ALTURA_CONTROLE_FILTRO,
              boxSizing: "border-box",
              padding: "0 10px",
              borderRadius: 14,
            }}
          >
            <select
              name=""
              id=""
              style={{
                outline: "none",
                border: "none",
                width: "100%",
                height: "100%",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              onChange={(e) => handleChange("tipoCorrida", e.target.value)}
              value={filtro.tipoCorrida}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Todos
              </option>
              <option
                value="Entrada"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Entrada
              </option>
              <option
                value="Saida"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Saída
              </option>
            </select>
          </div>
        </div>
        <div
          style={{
            width: "22%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Natureza Voucher:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              height: ALTURA_CONTROLE_FILTRO,
              boxSizing: "border-box",
              padding: "0 10px",
              borderRadius: 14,
            }}
          >
            <select
              name=""
              id=""
              style={{
                outline: "none",
                border: "none",
                width: "100%",
                height: "100%",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              onChange={(e) => handleChange("natureza", e.target.value)}
              value={filtro.natureza}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Todos
              </option>
              <option
                value="Extra"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Extra
              </option>
              <option
                value="Fixo"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Fixo
              </option>
              <option
                value="Turno"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Turno
              </option>
            </select>
          </div>
        </div>
        <div
          style={{
            width: "22%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: Cor.texto1,
              margin: 5,
            }}
          >
            Status Voucher:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              height: ALTURA_CONTROLE_FILTRO,
              boxSizing: "border-box",
              padding: "0 10px",
              borderRadius: 14,
            }}
          >
            <select
              name=""
              id=""
              style={{
                outline: "none",
                border: "none",
                width: "100%",
                height: "100%",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              onChange={(e) => handleChange("status", e.target.value)}
              value={filtro.status}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Todos
              </option>
              <option
                value="Aberto"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Aberto
              </option>
              <option
                value="Concluido"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Concluido
              </option>
              <option
                value="Cancelado"
                style={{ backgroundColor: Cor.base2, color: Cor.texto1 }}
              >
                Cancelado
              </option>
            </select>
          </div>
        </div>
        <div
          style={{
            width: "34%",
            display: "flex",
            flexDirection: "row",
            gap: 5,
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          <BtnFiltrar
            $cor={Cor.primaria}
            $textoCor={"#222"}
            onClick={handleFiltrar}
          >
            Filtrar
          </BtnFiltrar>
          <ExportarContainer>
            <BotaoExportar
              type="button"
              $cor={Cor.texto2}
              $textoCor={"#222"}
              aria-expanded={menuExportacaoAberto}
              aria-haspopup="menu"
              onClick={() => setMenuExportacaoAberto(!menuExportacaoAberto)}
            >
              {carregandoExportacao ? "Exportando..." : "Exportar"}
              <span
                style={{
                  display: "inline-block",
                  transition: "transform 0.3s ease",
                  transform: menuExportacaoAberto
                    ? "rotate(180deg)"
                    : "rotate(0deg)",
                }}
              >
                ▾
              </span>
            </BotaoExportar>

            <MenuExportacao
              $aberto={menuExportacaoAberto}
              $bg={Cor.base2}
              role="menu"
            >
              <ItemExportacao
                type="button"
                $textoCor={Cor.texto1}
                role="menuitem"
                onClick={() => {
                  exportarRelatorioGeral();
                  setMenuExportacaoAberto(false);
                }}
              >
                Relatório Geral
              </ItemExportacao>
              <ItemExportacao
                type="button"
                $textoCor={Cor.texto1}
                role="menuitem"
                onClick={() => {
                  exportarRelatorioCentroCusto();
                  setMenuExportacaoAberto(false);
                }}
              >
                Relatório Centro de Custo
              </ItemExportacao>
              <ItemExportacao
                type="button"
                $textoCor={Cor.texto1}
                role="menuitem"
                onClick={() => {
                  exportarPDF();
                  setMenuExportacaoAberto(false);
                }}
              >
                Imprimir Vouchers
              </ItemExportacao>
            </MenuExportacao>
          </ExportarContainer>

          <BtnLimpar
            $cor={Cor.atencao}
            $textoCor={"#222"}
            onClick={() => limparFiltros()}
            title="Limpar Filtro de Buscas"
          >
            <p style={{ fontFamily: "Icone", fontSize: 25 }}>
              cleaning_services
            </p>
          </BtnLimpar>
        </div>
      </div>
    </div>
  );
}

interface BtnLimparProps {
  $cor: string;
  $textoCor: string;
}

const BtnLimpar = styled.div<BtnLimparProps>`
  width: 15%;
  background-color: ${({ $cor }) => $cor};
  height: ${ALTURA_CONTROLE_FILTRO}px;
  box-sizing: border-box;
  padding: 0 6.5px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ease-in-out all 0.1s;
  user-select: none;
  cursor: pointer;
  color: ${({ $textoCor }) => $textoCor};

  &:hover {
    scale: 1.02;
  }

  &:active {
    scale: 0.98;
  }
`;

interface BtnFiltrarProps {
  $cor: string;
  $textoCor: string;
}

const BtnFiltrar = styled.div<BtnFiltrarProps>`
  width: 45%;
  background-color: ${({ $cor }) => $cor};
  height: ${ALTURA_CONTROLE_FILTRO}px;
  box-sizing: border-box;
  padding: 0 12px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ease-in-out all 0.1s;
  user-select: none;
  cursor: pointer;
  opacity: 1;
  color: ${({ $textoCor }) => $textoCor};

  &:hover {
    scale: 1.02;
  }

  &:active {
    scale: 0.98;
    opacity: 0.2;
  }
`;

const ExportarContainer = styled.div`
  position: relative;
  width: 45%;
  flex-shrink: 0;
  z-index: 1;
`;

// Botão principal
const BotaoExportar = styled.button<{ $cor: string; $textoCor: string }>`
  width: 100%;
  background-color: ${({ $cor }) => $cor};
  height: ${ALTURA_CONTROLE_FILTRO}px;
  box-sizing: border-box;
  padding: 0 12px;
  border-radius: 14px;
  border: none;
  color: ${({ $textoCor }) => $textoCor};

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  font: inherit;
  cursor: pointer;
  user-select: none;

  transition:
    transform 0.2s ease,
    opacity 0.2s ease;

  &:hover {
    transform: scale(1.02);
  }

  &:active {
    transform: scale(0.98);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.7;
  }
`;

// Dropdown animado
const MenuExportacao = styled.div<{ $aberto: boolean; $bg: string }>`
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 100%;
  box-sizing: border-box;
  z-index: 30;

  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px;

  background-color: ${({ $bg }) => $bg};
  border-radius: 12px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  backdrop-filter: blur(8px);

  transform-origin: top center;

  opacity: ${({ $aberto }) => ($aberto ? 1 : 0)};
  transform: ${({ $aberto }) =>
    $aberto ? "translateY(0) scaleY(1)" : "translateY(-12px) scaleY(0.95)"};

  visibility: ${({ $aberto }) => ($aberto ? "visible" : "hidden")};

  pointer-events: ${({ $aberto }) => ($aberto ? "auto" : "none")};

  transition:
    opacity 0.25s ease,
    transform 0.3s cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0.25s ease;
`;

// Itens do menu
const ItemExportacao = styled.button<{ $textoCor: string }>`
  width: 100%;
  padding: 11px 10px;

  background: transparent;
  border: none;
  border-radius: 8px;

  color: ${({ $textoCor }) => $textoCor};
  font: inherit;
  font-size: 14px;
  text-align: left;

  cursor: pointer;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease;

  &:hover {
    background-color: rgba(128, 128, 128, 0.12);
    transform: translateX(3px);
  }

  &:active {
    transform: scale(0.98);
  }
`;

function TextoEntrada({
  placeholder,
  onChange,
  value,
  type,
  largura,
}: {
  placeholder: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  value: string;
  type: string;
  largura: string;
}) {
  const Cor = useTema().Cor;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        width: largura,
        height: 40,
        backgroundColor: Cor.texto2 + 20,
        padding: 10,
        borderRadius: 22,
      }}
    >
      <input
        type={type}
        placeholder={placeholder}
        onChange={onChange}
        value={value}
        style={{
          backgroundColor: "transparent",
          color: Cor.texto1,
          border: "none",
          outline: "none",
          width: "100%",
        }}
      />
    </div>
  );
}
