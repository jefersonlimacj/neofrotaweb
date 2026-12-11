import BaseTelas from "../../../componentes/baseTelas";
import EditPerfil from "../../../componentes/editPerfil";
import AcoesModelosCsv from "../../../componentes/acoesModelosCsv";
import { useTema } from "../../../hooks/temaContext";
import { useListaClientes } from "../../../hooks/useEmpresaCliente";
import { useUnidadeCliente } from "../../../hooks/useUnidadesClientes";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useAdminLogado } from "../../../hooks/AdminLogado";
import { useExportarModelosTurnos, useListaModelosTurnoPrev } from "../../../hooks/useModelosTurnos";

type StatusFiltro = "todos" | "ativos" | "inativos";

type FiltrosTurno = {
  busca: string;
  empresa: string;
  unidade: string;
  status: StatusFiltro;
  origem: string;
  destino: string;
};

type Entidade = {
  id?: string | number | null;
  nome?: string | null;
};

type ModeloTurno = {
  id: string | number;
  nomeModelo?: string | null;
  ativo?: boolean | null;
  origem?: string | null;
  observacao?: string | null;
  destino?: string | null;
  empresaCliente?: Entidade | null;
  unidadeCliente?: Entidade | null;
};

const FILTROS_INICIAIS: FiltrosTurno = {
  busca: "",
  empresa: "",
  unidade: "",
  status: "todos",
  origem: "",
  destino: "",
};

const STORAGE_KEY_TURNOS = "neofrota_filtros_modelos_turnos";

// Ignora diferenças de acentuação, caixa e espaços extras.
const normalizar = (valor: unknown): string =>
  String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

const contem = (valor: unknown, termo: string): boolean =>
  normalizar(valor).includes(normalizar(termo));

const mesmoId = (valor: unknown, filtro: string): boolean =>
  String(valor ?? "") === filtro;

/** Os critérios ativos são combinados com AND; cada campo vazio é ignorado. */
function correspondeAosFiltros(
  modelo: ModeloTurno,
  filtros: FiltrosTurno,
): boolean {
  if (
    filtros.busca &&
    !contem(modelo.id, filtros.busca) &&
    !contem(modelo.nomeModelo, filtros.busca)
  ) {
    return false;
  }

  if (filtros.empresa && !mesmoId(modelo.empresaCliente?.id, filtros.empresa)) {
    return false;
  }

  if (filtros.unidade && !mesmoId(modelo.unidadeCliente?.id, filtros.unidade)) {
    return false;
  }

  if (filtros.status === "ativos" && modelo.ativo !== true) return false;
  if (filtros.status === "inativos" && modelo.ativo !== false) return false;
  if (filtros.origem && !contem(modelo.origem, filtros.origem)) return false;
  if (filtros.destino && !contem(modelo.destino, filtros.destino)) return false;

  return true;
}

export function ModelosTurnos() {
  return BaseTelas({
    conteudo: (
      <>
        <EditPerfil />
        <ModeloTurnosConteudo />
      </>
    ),
  });
}

function ModeloTurnosConteudo() {
  const { Cor } = useTema();
  const operadoraId = useAdminLogado()?.operadora?.id;
  const { listaModelosTurno, refetch } = useListaModelosTurnoPrev({ operadoraId });
  const carregarModelosCsv = useExportarModelosTurnos(String(operadoraId ?? ""));

  const [filtros, setFiltros] = useState<FiltrosTurno>(() => {
    const salvo = sessionStorage.getItem(STORAGE_KEY_TURNOS);

    if (salvo) {
      try {
        const filtrosSalvos = JSON.parse(salvo);

        return {
          ...FILTROS_INICIAIS,
          ...filtrosSalvos,
        };
      } catch (error) {
        console.error("Erro ao recuperar filtros de Modelos de Turnos:", error);
      }
    }

    return { ...FILTROS_INICIAIS };
  });

  function alterarFiltro<K extends keyof FiltrosTurno>(
    campo: K,
    valor: FiltrosTurno[K],
  ) {
    setFiltros((anterior) => ({
      ...anterior,
      [campo]: valor,
      ...(campo === "empresa" ? { unidade: "" } : {}),
    }));
  }

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY_TURNOS, JSON.stringify(filtros));
  }, [filtros]);

  const limparFiltros = () => {
    setFiltros({ ...FILTROS_INICIAIS });
    sessionStorage.removeItem(STORAGE_KEY_TURNOS);
  };

  const modelos = useMemo<ModeloTurno[]>(
    () => (Array.isArray(listaModelosTurno) ? listaModelosTurno : []),
    [listaModelosTurno],
  );

  const [ordenacao, setOrdenacao] = useState<Ordenacao>({
    coluna: "nome",
    direcao: "asc",
  });

  function ordenarPor(coluna: ColunaOrdenavel) {
    setOrdenacao((atual) => ({
      coluna,
      direcao: atual.coluna === coluna && atual.direcao === "asc" ? "desc" : "asc",
    }));
  }

  const modelosFiltrados = useMemo(
    () => modelos
      .filter((modelo) => correspondeAosFiltros(modelo, filtros))
      .sort((a, b) => {
        const obterValor = VALORES_ORDENACAO[ordenacao.coluna];
        const resultado = COMPARADOR_TURNOS.compare(obterValor(a), obterValor(b));
        return ordenacao.direcao === "asc" ? resultado : -resultado;
      }),
    [modelos, filtros, ordenacao],
  );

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
          style={{ color: Cor.textoTurno, fontSize: 20, whiteSpace: "nowrap" }}
        >
          Roteiros Turnos
        </h3>
        <div style={{ flex: 1, height: 1, backgroundColor: Cor.primaria }} />
      </div>

      <Filtros
        filtros={filtros}
        alterarFiltro={alterarFiltro}
        limparFiltros={limparFiltros}
        quantidade={modelosFiltrados.length}
        total={modelos.length}
        acaoCsv={
          <AcoesModelosCsv
            natureza="Turno"
            carregarModelos={carregarModelosCsv}
            recarregar={refetch}
            renderizarBotao={(abrir) => (
              <BtnNovoRoteiroTurno
                type="button"
                aria-haspopup="dialog"
                $cor={Cor.turno}
                $texto={Cor.textoTurno}
                onClick={abrir}
              >
                Atualizar Turnos
              </BtnNovoRoteiroTurno>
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
        <div style={{ minWidth: 950 }}>
          <Cabecalho ordenacao={ordenacao} ordenarPor={ordenarPor} />
        </div>
        <div
          style={{
            flex: 1,
            minWidth: 950,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            paddingTop: 10,
            paddingBottom: 10,
            scrollbarColor: `${Cor.secundaria} transparent`,
          }}
        >
          {modelosFiltrados.length > 0 ? (
            modelosFiltrados.map((mv) => (
              <LinhaModeloTurno key={String(mv.id)} mv={mv} />
            ))
          ) : (
            <div
              style={{ textAlign: "center", color: Cor.texto2, padding: 28 }}
            >
              {modelos.length === 0
                ? "Nenhum roteiro de turno cadastrado."
                : "Nenhum roteiro encontrado com os filtros selecionados."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type FiltrosProps = {
  filtros: FiltrosTurno;
  alterarFiltro: <K extends keyof FiltrosTurno>(
    campo: K,
    valor: FiltrosTurno[K],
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
}: FiltrosProps) {
  const { Cor } = useTema();
  const operadoraId = useAdminLogado()?.operadora?.id;
  const { listaClientes } = useListaClientes(String(operadoraId ?? "0"));
  const { listaUnidades, loading } = useUnidadeCliente(filtros.empresa || "0");
  const navigate = useNavigate();

  const estiloCampo: CSSProperties = {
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
  };

  const estiloLabel: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 5,
    minWidth: 0,
    color: Cor.textoTurno,
    fontSize: 13,
    fontWeight: 600,
  };

  const estiloOpcao: CSSProperties = {
    backgroundColor: Cor.base2,
    color: Cor.texto1,
  };

  return (
    <div
      style={{
        width: "100%",
        boxSizing: "border-box",
        marginTop: 10,
        padding: 16,
        backgroundColor: Cor.base2,
        borderRadius: 18,
        boxShadow: Cor.sombra,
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
          <p
            style={{ fontSize: 14, color: Cor.primariaTxt, fontWeight: "bold" }}
          >
            Consulta Roteiros Turnos
          </p>
          <p style={{ fontSize: 12, color: Cor.texto2, marginTop: 4 }}>
            Pesquise por modelo, cliente, unidade, status e trajeto.
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <BtnNovoRoteiroTurno
            type="button"
            $cor={Cor.turno}
            $texto={Cor.textoTurno}
            onClick={() => navigate("/novomodeloturno")}
          >
            <span style={{ fontFamily: "Icone", fontSize: 20 }}>history</span>
            Novo Roteiro Turno
          </BtnNovoRoteiroTurno>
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
        <label style={estiloLabel}>
          Código ou nome do roteiro
          <input
            style={estiloCampo}
            value={filtros.busca}
            placeholder="Ex.: 8 ou Turma C"
            onChange={(e) => alterarFiltro("busca", e.target.value)}
          />
        </label>

        <label style={estiloLabel}>
          Cliente
          <select
            style={estiloCampo}
            value={filtros.empresa}
            onChange={(e) => alterarFiltro("empresa", e.target.value)}
          >
            <option style={estiloOpcao} value="">
              Todos os clientes
            </option>
            {(Array.isArray(listaClientes) ? listaClientes : []).map(
              (cliente: Entidade) => (
                <option
                  style={estiloOpcao}
                  key={String(cliente.id)}
                  value={String(cliente.id)}
                >
                  {cliente.nome ?? "Sem nome"}
                </option>
              ),
            )}
          </select>
        </label>

        <label style={estiloLabel}>
          Unidade
          <select
            style={estiloCampo}
            value={filtros.unidade}
            disabled={!filtros.empresa || loading}
            onChange={(e) => alterarFiltro("unidade", e.target.value)}
          >
            <option style={estiloOpcao} value="">
              {loading && filtros.empresa
                ? "Carregando unidades..."
                : "Todas as unidades"}
            </option>
            {(Array.isArray(listaUnidades) ? listaUnidades : []).map(
              (unidade: Entidade) => (
                <option
                  style={estiloOpcao}
                  key={String(unidade.id)}
                  value={String(unidade.id)}
                >
                  {unidade.nome ?? "Sem nome"}
                </option>
              ),
            )}
          </select>
        </label>

        <label style={estiloLabel}>
          Status
          <select
            style={estiloCampo}
            value={filtros.status}
            onChange={(e) =>
              alterarFiltro("status", e.target.value as StatusFiltro)
            }
          >
            <option style={estiloOpcao} value="todos">
              Todos
            </option>
            <option style={estiloOpcao} value="ativos">
              Ativos
            </option>
            <option style={estiloOpcao} value="inativos">
              Inativos
            </option>
          </select>
        </label>

        <label style={estiloLabel}>
          Origem
          <input
            style={estiloCampo}
            value={filtros.origem}
            placeholder="Ex.: Salvador"
            onChange={(e) => alterarFiltro("origem", e.target.value)}
          />
        </label>

        <label style={estiloLabel}>
          Destino
          <input
            style={estiloCampo}
            value={filtros.destino}
            placeholder="Ex.: Fáb"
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
            ...estiloCampo,
            width: "auto",
            padding: "0 16px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          Limpar filtros
        </button>
      </div>
    </div>
  );
}

const COMPARADOR_TURNOS = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
const VALORES_ORDENACAO = {
  nome: nomeDoRoteiro,
  observacao: (modelo: ModeloTurno) => modelo.observacao?.trim() ?? "",
  rota: (modelo: ModeloTurno) => [modelo.origem?.trim(), modelo.destino?.trim()].join(" "),
  cliente: (modelo: ModeloTurno) => modelo.empresaCliente?.nome?.trim() ?? "",
  unidade: (modelo: ModeloTurno) => modelo.unidadeCliente?.nome?.trim() ?? "",
};

type ColunaOrdenavel = keyof typeof VALORES_ORDENACAO;
type Ordenacao = { coluna: ColunaOrdenavel; direcao: "asc" | "desc" };

const COLUNAS: { titulo: string; chave?: ColunaOrdenavel }[] = [
  { titulo: "Código / Nome do Roteiro", chave: "nome" },
  { titulo: "Observação", chave: "observacao" },
  { titulo: "Rota", chave: "rota" },
  { titulo: "Cliente", chave: "cliente" },
  { titulo: "Unidade", chave: "unidade" },
  { titulo: "Ações" },
];
const LARGURAS_COLUNAS = "minmax(0, 18fr) minmax(0, 22fr) minmax(0, 24fr) minmax(0, 13fr) minmax(0, 12fr) minmax(0, 11fr)";

function nomeDoRoteiro(modelo: ModeloTurno) {
  return modelo.nomeModelo?.trim() || `Roteiro #${modelo.id}`;
}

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
        display: "grid",
        gridTemplateColumns: LARGURAS_COLUNAS,
        width: "100%",
        boxSizing: "border-box",
        backgroundColor: Cor.turno,
        borderRadius: 5,
        padding: "8px 5px",
      }}
    >
      {COLUNAS.map(({ titulo, chave }) => {
        const ativa = chave === ordenacao.coluna;
        const ordem = ordenacao.direcao === "asc" ? "crescente" : "decrescente";
        const proxima = ativa && ordenacao.direcao === "asc" ? "decrescente" : "crescente";

        return (
          <div
            key={titulo}
            style={{
              boxSizing: "border-box",
              textAlign: "center",
              color: Cor.base2,
              fontSize: 13,
              borderLeft: `1px solid ${Cor.base2}40`,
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

function LinhaModeloTurno({ mv }: { mv: ModeloTurno }) {
  const navigate = useNavigate();
  const { Cor } = useTema();
  const ativo = mv.ativo === true;
  const textoLinha = ativo ? Cor.textoTurno : Cor.atencao;
  const modeloIdCodificado = btoa(String(mv.id));
  const observacao = mv.observacao?.trim();
  const estiloCaixa: CSSProperties = {
    width: "100%",
    height: 46,
    display: "grid",
    alignContent: "center",
    gridTemplateColumns: "minmax(0, 1fr)",
    padding: "6px 7px",
    borderRadius: 8,
    border: `1px solid ${Cor.turno}60`,
    backgroundColor: `${Cor.turno}10`,
    boxSizing: "border-box",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };

  const estiloCelula: CSSProperties = {
    boxSizing: "border-box",
    minHeight: 62,
    padding: "8px 10px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
    color: textoLinha,
    textAlign: "center",
    fontSize: 13,
    overflowWrap: "anywhere",
  };

  return (
    <LinhaModeloTurnoStyled
      $cor={ativo ? Cor.texto2 : Cor.atencao}
      onClick={() => navigate(`/editarturno/${modeloIdCodificado}`)}
      title={nomeDoRoteiro(mv)}
    >
      <div style={{ ...estiloCelula, fontWeight: 700, paddingInlineStart: 8 }}>
        <div style={estiloCaixa}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{nomeDoRoteiro(mv)}</span>
        </div>
      </div>

      <div style={estiloCelula}>
        <div style={estiloCaixa} title={observacao}>
          <span
            style={{
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 2,
              lineHeight: "16px",
              maxHeight: 32,
              whiteSpace: "normal",
              overflow: "hidden",
            }}
          >
            {observacao || "—"}
          </span>
        </div>
      </div>

      <div
        style={{
          ...estiloCelula,
          alignItems: "flex-start",
          textAlign: "left",
        }}
      >
        <span>
          Origem: <strong>{mv.origem?.trim() || "-"}</strong>
        </span>
        <span>
          Destino: <strong>{mv.destino?.trim() || "-"}</strong>
        </span>
      </div>

      <div style={{ ...estiloCelula }}>
        {mv.empresaCliente?.nome || "-"}
      </div>

      <div style={{ ...estiloCelula }}>
        {mv.unidadeCliente?.nome || "-"}
      </div>

      <div
        style={{ ...estiloCelula, flexDirection: "row", justifyContent: "flex-end", paddingInline: 0, gap: 8 }}
      >
        <BtnAcaoTurno
          type="button"
          $cor={Cor.primaria}
          title="Editar roteiro"
          aria-label={`Editar roteiro ${mv.nomeModelo ?? mv.id}`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/editarturno/${modeloIdCodificado}`);
          }}
        >
          <span style={{ fontFamily: "Icone" }}>edit</span>
        </BtnAcaoTurno>

        <BtnAcaoTurno
          type="button"
          $cor={Cor.textoTurno}
          title="Gerar vouchers do turno"
          aria-label={`Gerar vouchers do roteiro ${mv.nomeModelo ?? mv.id}`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/gerarcouchersturno/${modeloIdCodificado}`);
          }}
        >
          <span style={{ fontFamily: "Icone" }}>arrow_upload_ready</span>
        </BtnAcaoTurno>
      </div>
    </LinhaModeloTurnoStyled>
  );
}

const BtnNovoRoteiroTurno = styled.button<{ $cor: string; $texto: string }>`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 15px;
  border-radius: 14px;
  border: 1px solid ${({ $cor }) => $cor};
  color: ${({ $texto }) => $texto};
  background-color: ${({ $cor }) => $cor}30;
  cursor: pointer;
  transition: all 0.12s ease-in-out;
  &:hover {
    background-color: ${({ $cor }) => $cor}15;
    transform: scale(1.02);
  }
`;

const LinhaModeloTurnoStyled = styled.div<{ $cor: string }>`
  display: grid;
  grid-template-columns: ${LARGURAS_COLUNAS};
  width: 100%;
  flex-shrink: 0;
  box-sizing: border-box;
  padding: 5px;
  border-radius: 12px;
  border: 1px solid ${({ $cor }) => $cor}30;
  background-color: ${({ $cor }) => $cor}10;
  cursor: pointer;
  transition: background-color 0.12s ease-in-out;
  &:hover {
    background-color: ${({ $cor }) => $cor}25;
  }
  &:active {
    transform: scale(0.995);
  }
`;

const BtnAcaoTurno = styled.button<{ $cor: string }>`
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid ${({ $cor }) => $cor}50;
  background-color: ${({ $cor }) => $cor}30;
  color: ${({ $cor }) => $cor};
  font-size: 24px;
  cursor: pointer;
  transition: all 0.12s ease-in-out;
  &:hover {
    background-color: ${({ $cor }) => $cor}40;
    transform: scale(1.05);
  }
`;
