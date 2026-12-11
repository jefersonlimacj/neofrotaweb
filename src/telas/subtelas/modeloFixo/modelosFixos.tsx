import BaseTelas from "../../../componentes/baseTelas";
import EditPerfil from "../../../componentes/editPerfil";
import AcoesModelosCsv from "../../../componentes/acoesModelosCsv";
import { useTema } from "../../../hooks/temaContext";
import { useListaClientes } from "../../../hooks/useEmpresaCliente";
import { useUnidadeCliente } from "../../../hooks/useUnidadesClientes";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useMotorista } from "../../../hooks/useMotorista";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useAdminLogado } from "../../../hooks/AdminLogado";
import {
  useEditarModeloVoucherFixo,
  useExportarModelosFixos,
  useModelosFixos,
} from "../../../hooks/useModelosFixos";
import CircularProgress from "@mui/material/CircularProgress";

type DiaSemana =
  | "segunda"
  | "terca"
  | "quarta"
  | "quinta"
  | "sexta"
  | "sabado"
  | "domingo";
type StatusFiltro = "todos" | "ativos" | "inativos";
type TipoFiltro = "" | "Entrada" | "Saida";
type FiltrosModelo = {
  busca: string;
  empresa: string;
  unidade: string;
  status: StatusFiltro;
  tipo: TipoFiltro;
  motorista: string;
  veiculo: string;
  horario: string;
  diaSemana: "" | DiaSemana;
  origem: string;
  destino: string;
};

type Identificavel = { id?: string | number; nome?: string | null };
type Configuracao = {
  id?: string | number;
  tipo?: string | null;
  origem?: string | null;
  destino?: string | null;
  horario?: string | null;
  motorista?: Identificavel | null;
  carro?: {
    placa?: string | null;
    marca?: string | null;
    modelo?: string | null;
    cor?: string | null;
  } | null;
} & Partial<Record<DiaSemana, boolean>>;
type Modelo = {
  id: string | number;
  nomeModelo?: string | null;
  ativo?: boolean;
  empresaCliente?: Identificavel | null;
  unidadeCliente?: Identificavel | null;
  configuracoes?: Configuracao[] | null;
};

const FILTROS_INICIAIS: FiltrosModelo = {
  busca: "",
  empresa: "",
  unidade: "",
  status: "todos",
  tipo: "",
  motorista: "",
  veiculo: "",
  horario: "",
  diaSemana: "",
  origem: "",
  destino: "",
};

const STORAGE_KEY_FIXOS = "neofrota_filtros_modelos_fixos";

const DIAS: { valor: DiaSemana; titulo: string }[] = [
  { valor: "segunda", titulo: "Segunda-feira" },
  { valor: "terca", titulo: "Terça-feira" },
  { valor: "quarta", titulo: "Quarta-feira" },
  { valor: "quinta", titulo: "Quinta-feira" },
  { valor: "sexta", titulo: "Sexta-feira" },
  { valor: "sabado", titulo: "Sábado" },
  { valor: "domingo", titulo: "Domingo" },
];

const texto = (valor: unknown) =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const contem = (valor: unknown, filtro: string) =>
  texto(valor).includes(texto(filtro));
const mesmoId = (a: unknown, b: unknown) => String(a ?? "") === String(b ?? "");

/** Todos os campos de configuração devem coincidir na MESMA configuração. */
function correspondeAoFiltro(modelo: Modelo, filtros: FiltrosModelo): boolean {
  if (
    filtros.busca &&
    !(
      contem(modelo.id, filtros.busca) ||
      contem(modelo.nomeModelo, filtros.busca)
    )
  )
    return false;
  if (filtros.status === "ativos" && modelo.ativo !== true) return false;
  if (filtros.status === "inativos" && modelo.ativo !== false) return false;
  if (filtros.empresa && !mesmoId(modelo.empresaCliente?.id, filtros.empresa))
    return false;
  if (filtros.unidade && !mesmoId(modelo.unidadeCliente?.id, filtros.unidade))
    return false;

  const temFiltroConfig = Boolean(
    filtros.tipo ||
    filtros.motorista ||
    filtros.veiculo ||
    filtros.horario ||
    filtros.diaSemana ||
    filtros.origem ||
    filtros.destino,
  );
  if (!temFiltroConfig) return true;

  return (modelo.configuracoes ?? []).some((config) => {
    if (filtros.tipo && texto(config.tipo) !== texto(filtros.tipo))
      return false;
    if (filtros.motorista && !mesmoId(config.motorista?.id, filtros.motorista))
      return false;
    if (
      filtros.veiculo &&
      ![
        config.carro?.placa,
        config.carro?.marca,
        config.carro?.modelo,
        config.carro?.cor,
      ].some((item) => contem(item, filtros.veiculo))
    )
      return false;
    if (filtros.horario && !contem(config.horario, filtros.horario))
      return false;
    if (filtros.diaSemana && config[filtros.diaSemana] !== true) return false;
    if (filtros.origem && !contem(config.origem, filtros.origem)) return false;
    if (filtros.destino && !contem(config.destino, filtros.destino))
      return false;
    return true;
  });
}

export function ModelosFixos() {
  return BaseTelas({
    conteudo: (
      <>
        <EditPerfil />
        <ModeloFixosConteudo />
      </>
    ),
  });
}

function ModeloFixosConteudo() {
  const { Cor } = useTema();
  const operadoraId = useAdminLogado()?.operadora?.id;
  const { listaModelos, refetch, loading, error } = useModelosFixos(String(operadoraId ?? ""));
  const carregarModelosCsv = useExportarModelosFixos(String(operadoraId ?? ""));

  const [filtros, setFiltros] = useState<FiltrosModelo>(() => {
    try {
      const salvo = sessionStorage.getItem(STORAGE_KEY_FIXOS);

      if (salvo) {
        const recuperado = JSON.parse(salvo);

        if (
          recuperado &&
          typeof recuperado === "object" &&
          !Array.isArray(recuperado)
        ) {
          return {
            ...FILTROS_INICIAIS,
            ...recuperado,
          };
        }
      }
    } catch (error) {
      console.error("Erro ao recuperar filtros de Modelos Fixos:", error);
    }

    return { ...FILTROS_INICIAIS };
  });

  const [statusAlterados, setStatusAlterados] = useState<
    Record<string, boolean>
  >({});

  const alterarFiltro = <K extends keyof FiltrosModelo>(
    campo: K,
    valor: FiltrosModelo[K],
  ) => {
    setFiltros((anterior) => ({
      ...anterior,
      [campo]: valor,
      ...(campo === "empresa" ? { unidade: "" } : {}),
    }));
  };

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY_FIXOS, JSON.stringify(filtros));
    } catch (error) {
      console.error("Erro ao salvar filtros de Modelos Fixos:", error);
    }
  }, [filtros]);

  const limparFiltros = () => setFiltros({ ...FILTROS_INICIAIS });

  const [ordenacao, setOrdenacao] = useState<Ordenacao>({ coluna: "nome", direcao: "asc" });

  function ordenarPor(coluna: ColunaOrdenavel) {
    setOrdenacao((atual) => ({
      coluna,
      direcao: atual.coluna === coluna && atual.direcao === "asc" ? "desc" : "asc",
    }));
  }

  const modelosFiltrados = useMemo(() => {
    const modelos = Array.isArray(listaModelos)
      ? (listaModelos as Modelo[])
      : [];
    return modelos
      .map((modelo) => ({
        ...modelo,
        ativo: statusAlterados[String(modelo.id)] ?? modelo.ativo,
      }))
      .filter((modelo) => correspondeAoFiltro(modelo, filtros))
      .sort((a, b) => {
        const obterValor = VALORES_ORDENACAO[ordenacao.coluna];
        const resultado = COMPARADOR_FIXOS.compare(obterValor(a), obterValor(b));
        return ordenacao.direcao === "asc" ? resultado : -resultado;
      });
  }, [listaModelos, filtros, statusAlterados, ordenacao]);

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        padding: "25px 15px 15px",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h3
          style={{ color: Cor.textoFixo, fontSize: 20, whiteSpace: "nowrap" }}
        >
          Roteiros Fixos
        </h3>
        <div style={{ flex: 1, height: 1, backgroundColor: Cor.primaria }} />
      </div>
      <Filtros
        filtros={filtros}
        alterarFiltro={alterarFiltro}
        limparFiltros={limparFiltros}
        quantidade={modelosFiltrados.length}
        total={Array.isArray(listaModelos) ? listaModelos.length : 0}
        acaoCsv={
          <AcoesModelosCsv
            natureza="Fixo"
            carregarModelos={carregarModelosCsv}
            recarregar={refetch}
            renderizarBotao={(abrir) => (
              <BtnNovoRoteiroFixo
                type="button"
                aria-haspopup="dialog"
                $cor={Cor.fixo}
                $texto={Cor.textoFixo}
                onClick={abrir}
              >
                Atualizar Fixos
              </BtnNovoRoteiroFixo>
            )}
          />
        }
      />
      <div
        style={{
          height: "100vh",
          overflowX: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ minWidth: 1000 }}>
          <Cabecalho ordenacao={ordenacao} ordenarPor={ordenarPor} />
        </div>
        <div
          style={{
            minWidth: 1000,
            overflowY: "auto",
            paddingTop: 10,
            display: "flex",
            overflowX: "auto",
            flexDirection: "column",
            gap: 5,
            scrollbarColor: `${Cor.secundaria} transparent`,
          }}
        >
          {modelosFiltrados.length ? (
            modelosFiltrados.map((mv) => (
              <LinhaModeloFixo
                key={mv.id}
                mv={mv}
                onStatusChange={(ativo) =>
                  setStatusAlterados((anterior) => ({
                    ...anterior,
                    [String(mv.id)]: ativo,
                  }))
                }
              />
            ))
          ) : (
            <div
              style={{ textAlign: "center", color: Cor.texto2, padding: 28 }}
            >
              {loading ? "Carregando roteiros..." : error ? (
                <span role="alert">Não foi possível carregar os roteiros fixos. {error.message}</span>
              ) : "Nenhum roteiro encontrado com os filtros selecionados."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type PropsFiltros = {
  filtros: FiltrosModelo;
  alterarFiltro: <K extends keyof FiltrosModelo>(
    campo: K,
    valor: FiltrosModelo[K],
  ) => void;
  limparFiltros: () => void;
  quantidade: number;
  total: number;
  acaoCsv: ReactNode;
};

function Filtros({
  filtros,
  alterarFiltro,
  limparFiltros,
  quantidade,
  total,
  acaoCsv,
}: PropsFiltros) {
  const { Cor } = useTema();
  const operId = useAdminLogado()?.operadora?.id;
  const { listaMotoristas } = useMotorista(operId);
  const { listaClientes } = useListaClientes(String(operId ?? "0"));
  const { listaUnidades, loading } = useUnidadeCliente(filtros.empresa || "0");
  const navigate = useNavigate();

  const inputStyle: CSSProperties = {
    width: "100%",
    height: 40,
    boxSizing: "border-box",
    outline: "none",
    border: `1px solid ${Cor.texto2}50`,
    borderRadius: 11,
    backgroundColor: Cor.base2,
    color: Cor.texto1,
    padding: "0 11px",
    fontSize: 13,
    colorScheme: "normal",
  };
  const labelStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    minWidth: 0,
    color: Cor.textoFixo,
    fontSize: 13,
    fontWeight: 600,
  };
  const opcaoStyle: CSSProperties = {
    backgroundColor: Cor.base2,
    color: Cor.texto1,
  };

  return (
    <div
      style={{
        width: "100%",
        marginTop: 10,
        padding: 16,
        backgroundColor: Cor.base2,
        borderRadius: 18,
        boxShadow: Cor.sombra,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <div
            style={{ fontSize: 14, color: Cor.primariaTxt, fontWeight: "bold" }}
          >
            Consulta Roteiros Fixos
          </div>
          <div style={{ fontSize: 12, color: Cor.texto2, marginTop: 4 }}>
            Filtre por dados do roteiro e de suas configurações.
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <BtnNovoRoteiroFixo
            type="button"
            $cor={Cor.fixo}
            $texto={Cor.textoFixo}
            onClick={() => navigate("/novofixo")}
          >
            + Novo Roteiro Fixo
          </BtnNovoRoteiroFixo>
          {acaoCsv}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
        }}
      >
        <label style={labelStyle}>
          Código ou nome do roteiro
          <input
            style={inputStyle}
            value={filtros.busca}
            placeholder="Digite código ou nome"
            onChange={(e) => alterarFiltro("busca", e.target.value)}
          />
        </label>
        <label style={labelStyle}>
          Cliente
          <select
            style={inputStyle}
            value={filtros.empresa}
            onChange={(e) => alterarFiltro("empresa", e.target.value)}
          >
            <option style={opcaoStyle} value="">
              Todos os clientes
            </option>
            {(listaClientes ?? []).map((item: any) => (
              <option style={opcaoStyle} value={item.id} key={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Unidade
          <select
            style={inputStyle}
            value={filtros.unidade}
            disabled={!filtros.empresa || loading}
            onChange={(e) => alterarFiltro("unidade", e.target.value)}
          >
            <option style={opcaoStyle} value="">
              {loading ? "Carregando..." : "Todas as unidades"}
            </option>
            {(listaUnidades ?? []).map((item: any) => (
              <option style={opcaoStyle} value={item.id} key={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Status
          <select
            style={inputStyle}
            value={filtros.status}
            onChange={(e) =>
              alterarFiltro("status", e.target.value as StatusFiltro)
            }
          >
            <option style={opcaoStyle} value="todos">
              Todos
            </option>
            <option style={opcaoStyle} value="ativos">
              Ativos
            </option>
            <option style={opcaoStyle} value="inativos">
              Inativos
            </option>
          </select>
        </label>
        <label style={labelStyle}>
          Tipo de roteiro
          <select
            style={inputStyle}
            value={filtros.tipo}
            onChange={(e) =>
              alterarFiltro("tipo", e.target.value as TipoFiltro)
            }
          >
            <option style={opcaoStyle} value="">
              Entrada e saída
            </option>
            <option style={opcaoStyle} value="Entrada">
              Entrada
            </option>
            <option style={opcaoStyle} value="Saida">
              Saída
            </option>
          </select>
        </label>
        <label style={labelStyle}>
          Motorista
          <select
            style={inputStyle}
            value={filtros.motorista}
            onChange={(e) => alterarFiltro("motorista", e.target.value)}
          >
            <option style={opcaoStyle} value="">
              Todos os motoristas
            </option>
            {(listaMotoristas ?? []).map((item: any) => (
              <option style={opcaoStyle} value={item.id} key={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Veículo
          <input
            style={inputStyle}
            value={filtros.veiculo}
            placeholder="Placa, marca, modelo ou cor"
            onChange={(e) => alterarFiltro("veiculo", e.target.value)}
          />
        </label>
        <label style={labelStyle}>
          Horário
          <input
            style={inputStyle}
            type="time"
            value={filtros.horario}
            onChange={(e) => alterarFiltro("horario", e.target.value)}
          />
        </label>
        <label style={labelStyle}>
          Dia da semana
          <select
            style={inputStyle}
            value={filtros.diaSemana}
            onChange={(e) =>
              alterarFiltro(
                "diaSemana",
                e.target.value as FiltrosModelo["diaSemana"],
              )
            }
          >
            <option style={opcaoStyle} value="">
              Todos os dias
            </option>
            {DIAS.map((dia) => (
              <option style={opcaoStyle} value={dia.valor} key={dia.valor}>
                {dia.titulo}
              </option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Origem
          <input
            style={inputStyle}
            value={filtros.origem}
            placeholder="Buscar origem"
            onChange={(e) => alterarFiltro("origem", e.target.value)}
          />
        </label>
        <label style={labelStyle}>
          Destino
          <input
            style={inputStyle}
            value={filtros.destino}
            placeholder="Buscar destino"
            onChange={(e) => alterarFiltro("destino", e.target.value)}
          />
        </label>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          marginTop: 14,
        }}
      >
        <span style={{ color: Cor.texto2, fontSize: 12 }}>
          {quantidade} de {total} roteiros encontrados
        </span>
        <button
          type="button"
          onClick={limparFiltros}
          style={{
            ...inputStyle,
            width: "auto",
            cursor: "pointer",
            padding: "0 16px",
            fontWeight: 600,
          }}
        >
          Limpar filtros
        </button>
      </div>
    </div>
  );
}

function obterConfiguracoes(modelo: Modelo) {
  return {
    entrada: modelo.configuracoes?.find((config) => texto(config.tipo) === "entrada"),
    saida: modelo.configuracoes?.find((config) => texto(config.tipo) === "saida"),
  };
}

const COMPARADOR_FIXOS = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
const VALORES_ORDENACAO = {
  nome: (modelo: Modelo) => modelo.nomeModelo?.trim() || `Roteiro #${modelo.id}`,
  rota: (modelo: Modelo) => {
    const rota = modelo.configuracoes?.[0];
    return [rota?.origem?.trim(), rota?.destino?.trim()].join(" ");
  },
  tipo: (modelo: Modelo) => {
    const { entrada, saida } = obterConfiguracoes(modelo);
    return [entrada && "Entrada", saida && "Saída"].filter(Boolean).join(" e ");
  },
  cliente: (modelo: Modelo) => modelo.empresaCliente?.nome?.trim() ?? "",
  unidade: (modelo: Modelo) => modelo.unidadeCliente?.nome?.trim() ?? "",
  motoristas: (modelo: Modelo) => {
    const { entrada, saida } = obterConfiguracoes(modelo);
    return [entrada?.motorista?.nome?.trim(), saida?.motorista?.nome?.trim()].filter(Boolean).join(" ");
  },
};

type ColunaOrdenavel = keyof typeof VALORES_ORDENACAO;
type Ordenacao = { coluna: ColunaOrdenavel; direcao: "asc" | "desc" };

const COLUNAS: { titulo: string; largura: string; chave?: ColunaOrdenavel }[] = [
  { titulo: "Código do Roteiro", largura: "20%", chave: "nome" },
  { titulo: "Rota", largura: "20%", chave: "rota" },
  { titulo: "Tipo", largura: "8%", chave: "tipo" },
  { titulo: "Cliente", largura: "12%", chave: "cliente" },
  { titulo: "Unidade", largura: "15%", chave: "unidade" },
  { titulo: "Motoristas", largura: "20%", chave: "motoristas" },
  { titulo: "Ação", largura: "5%" },
];

function Cabecalho({
  ordenacao,
  ordenarPor,
}: {
  ordenacao: Ordenacao;
  ordenarPor: (coluna: ColunaOrdenavel) => void;
}) {
  const { Cor } = useTema();
  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        borderRadius: 5,
        backgroundColor: Cor.fixo,
        padding: "8px 5px",
        boxSizing: "border-box",
      }}
    >
      {COLUNAS.map(({ titulo, largura, chave }) => {
        const ativa = chave === ordenacao.coluna;
        const ordem = ordenacao.direcao === "asc" ? "crescente" : "decrescente";
        const proxima = ativa && ordenacao.direcao === "asc" ? "decrescente" : "crescente";

        return (
          <div
            key={titulo}
            style={{
              width: largura,
              textAlign: "center",
              color: Cor.base2,
              fontSize: 13,
              borderLeft: `1px solid ${Cor.base2}40`,
              boxSizing: "border-box",
            }}
          >
            {chave ? (
              <button
                type="button"
                onClick={() => ordenarPor(chave)}
                aria-label={`${titulo}${ativa ? `, ordem atual ${ordem}` : ""}. Ordenar em ordem ${proxima}.`}
                style={{
                  width: "100%", border: 0, background: "transparent", color: "inherit",
                  font: "inherit", fontWeight: ativa ? 700 : 400, cursor: "pointer",
                }}
              >
                {titulo} <span aria-hidden="true">{ativa ? (ordenacao.direcao === "asc" ? "↑" : "↓") : "↕"}</span>
              </button>
            ) : titulo}
          </div>
        );
      })}
    </div>
  );
}

function LinhaModeloFixo({
  mv,
  onStatusChange,
}: {
  mv: Modelo;
  onStatusChange: (ativo: boolean) => void;
}) {
  const navigate = useNavigate();
  const operId = useAdminLogado()?.operadora?.id;
  const { Cor } = useTema();
  const statusVoucher = Boolean(mv.ativo);
  const { editarModeloVoucherFixo, loading } = useEditarModeloVoucherFixo(
    String(operId ?? "0"),
  );
  const { entrada, saida } = obterConfiguracoes(mv);
  const corTexto = statusVoucher ? Cor.textoFixo : Cor.atencao;
  const cellStyle: CSSProperties = {
    padding: "5px 8px",
    minHeight: 60,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    overflow: "hidden",
    boxSizing: "border-box",
    color: corTexto,
    textAlign: "center",
    fontSize: 13,
  };
  const alterarStatus = async () => {
    if (loading) return;
    const novoStatus = !statusVoucher;
    try {
      await editarModeloVoucherFixo(mv.id as any, { ativo: novoStatus });
      onStatusChange(novoStatus);
    } catch (erro) {
      console.error("Não foi possível atualizar o status do roteiro", erro);
    }
  };
  return (
    <LinhaModeloFixoStyled
      $cor={statusVoucher ? Cor.texto2 : Cor.atencao}
      onClick={() => navigate(`/editarfixo/${btoa(String(mv.id))}`)}
    >
      <div style={{ ...cellStyle, width: "20%", fontWeight: 700 }}>
        {mv.nomeModelo || `Roteiro #${mv.id}`}
      </div>
      <div style={{ ...cellStyle, width: "20%", textAlign: "left" }}>
        <span>
          Origem: <strong>{mv.configuracoes?.[0]?.origem || "-"}</strong>
        </span>
        <span>
          Destino: <strong>{mv.configuracoes?.[0]?.destino || "-"}</strong>
        </span>
      </div>
      <div style={{ ...cellStyle, width: "8%" }}>
        <span>{entrada ? "Entrada" : "-"}</span>
        <span>{saida ? "Saída" : "-"}</span>
      </div>
      <div style={{ ...cellStyle, width: "12%" }}>
        {mv.empresaCliente?.nome || "-"}
      </div>
      <div style={{ ...cellStyle, width: "15%" }}>
        {mv.unidadeCliente?.nome || "-"}
      </div>
      <div style={{ ...cellStyle, width: "20%" }}>
        <span>{entrada?.motorista?.nome || "-"}</span>
        <span>{saida?.motorista?.nome || "-"}</span>
      </div>
      <div style={{ ...cellStyle, width: "5%", padding: 2 }}>
        <button
          type="button"
          disabled={loading}
          title={statusVoucher ? "Desativar roteiro" : "Ativar roteiro"}
          onClick={(e) => {
            e.stopPropagation();
            void alterarStatus();
          }}
          style={{
            cursor: loading ? "wait" : "pointer",
            border: `1px solid ${statusVoucher ? Cor.ativo : Cor.atencao}`,
            color: statusVoucher ? Cor.ativo : Cor.atencao,
            background: "transparent",
            borderRadius: 9,
            height: 42,
          }}
        >
          {loading ? (
            <CircularProgress size={18} />
          ) : (
            <span style={{ fontFamily: "Icone", fontSize: 20 }}>
              {statusVoucher ? "autoplay" : "autopause"}
            </span>
          )}
        </button>
      </div>
    </LinhaModeloFixoStyled>
  );
}

const BtnNovoRoteiroFixo = styled.button<{ $cor: string; $texto: string }>`
  display: flex;
  gap: 5px;
  padding: 10px 15px;
  justify-content: center;
  align-items: center;
  border-radius: 14px;
  background-color: ${({ $cor }) => $cor}30;
  color: ${({ $texto }) => $texto};
  cursor: pointer;
  border: 1px solid ${({ $cor }) => $cor};
  transition: all 0.12s;
  &:hover {
    background-color: ${({ $cor }) => $cor}15;
    transform: scale(1.02);
  }
`;
const LinhaModeloFixoStyled = styled.div<{ $cor: string }>`
  width: 100%;
  flex-shrink: 0;
  background-color: ${({ $cor }) => $cor}10;
  border-radius: 12px;
  padding: 5px;
  border: 1px solid ${({ $cor }) => $cor}30;
  display: flex;
  box-sizing: border-box;
  cursor: pointer;
  transition: background 0.12s;
  &:hover {
    background-color: ${({ $cor }) => $cor}25;
  }
`;
