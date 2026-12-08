import { useEffect, useState } from "react";
import CampoTributacaoModelo, { type TributacaoModelo } from "../../../componentes/campoTributacaoModelo";
import BaseTelas from "../../../componentes/baseTelas";
import EditPerfil from "../../../componentes/editPerfil";
import { useAdminLogado } from "../../../hooks/AdminLogado";
import { useTema } from "../../../hooks/temaContext";
import { useListaClientes } from "../../../hooks/useEmpresaCliente";
import { useUnidadeCliente } from "../../../hooks/useUnidadesClientes";
import { usePedagios } from "../../../hooks/usePedagios";
import styled from "styled-components";
import { usePassageiros } from "../../../hooks/usePassageiros";
import {
  useEditarTurno,
  useModeloTurno,
} from "../../../hooks/useModelosTurnos";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate, useParams } from "react-router-dom";
import "react-day-picker/dist/style.css";
import { ModalSeletorPassageiro } from "../../../componentes/modalAdicionarPassageiros";

export function EditarTurno() {
  return BaseTelas({
    conteudo: (
      <>
        <EditPerfil />
        <NovoVoucherTurnoConteudo />
      </>
    ),
  });
}

function NovoVoucherTurnoConteudo() {
  const { TurnoId } = useParams();

  const { mTurno, loading: CarregandoDados } = useModeloTurno(
    atob(`${TurnoId}`),
  );

  const [empresaCliente, setEmpresaCliente] = useState("");
  const [unidadeCliente, setUnidadeCliente] = useState("");
  const [nomeModelo, setNomeModelo] = useState("");
  const [tributacao, setTributacao] = useState<TributacaoModelo | "">("");
  const [observacao, setObservacao] = useState("");
  const [origem, setOrigem] = useState("");
  const [destino, setDestino] = useState("");

  const [valorViagem, setValorViagem] = useState(0);
  const [valorViagemRepasse, setValorViagemRepasse] = useState(0);
  const [valorDeslocamento, setValorDeslocamento] = useState(0);
  const [valorDeslocamentoRepasse, setValorDeslocamentoRepasse] = useState(0);
  const [valorHoraParada, setValorHoraParada] = useState(0);
  const [valorHoraParadaRepasse, setValorHoraParadaRepasse] = useState(0);

  const [valorPedagio, setValorPedagio] = useState("");

  const [passageirosVoucher, setPassageirosVoucher] = useState([]);

  const passageirosMapeados = passageirosVoucher.map((p: any) => {
    return p.id;
  });

  useEffect(() => {
    if (mTurno) {
      setEmpresaCliente(mTurno.empresaCliente?.id || "");
      setUnidadeCliente(mTurno.unidadeCliente?.id || "");
      setNomeModelo(mTurno.nomeModelo || "");
      setTributacao(mTurno.tributacao ?? "");
      setObservacao(mTurno.observacao || "");
      setOrigem(mTurno.origem || "");
      setDestino(mTurno.destino || "");

      // Valores numéricos
      setValorViagem(mTurno.valorViagem || 0);
      setValorViagemRepasse(mTurno.valorViagemRepasse || 0);
      setValorDeslocamento(mTurno?.valorDeslocamento || 0);
      setValorDeslocamentoRepasse(mTurno?.valorDeslocamentoRepasse || 0);
      setValorHoraParada(mTurno?.valorHoraParada || 0);
      setValorHoraParadaRepasse(mTurno?.valorHoraParadaRepasse || 0);

      // Correção Pedágio (pegando o ID)
      setValorPedagio(mTurno.pedagio?.id || "");

      // Correção Passageiros (extraindo IDs do array de objetos)
      const passageirosAtual =
        mTurno?.passageirosTurno?.map((p: any) => {
          return p.passageiro;
        }) || [];
      setPassageirosVoucher(passageirosAtual);
    }
  }, [mTurno]);

  const { Cor } = useTema();

  const operadoraId = useAdminLogado()?.operadora.id;
  const adminId = useAdminLogado()?.id;

  const gerarPayload = () => {
    return {
      adminUsuarioId: adminId,
      ativo: true,
      destino: destino,
      empresaClienteId: empresaCliente,
      nomeModelo: nomeModelo,
      tributacao: tributacao || null,
      observacao: observacao,
      operadoraId: operadoraId,
      origem: origem,
      passageirosIds: passageirosMapeados,
      unidadeClienteId: unidadeCliente,
      valorDeslocamento: Number(valorDeslocamento),
      valorHoraParada: Number(valorHoraParada),
      valorDeslocamentoRepasse: Number(valorDeslocamentoRepasse),
      valorHoraParadaRepasse: Number(valorHoraParadaRepasse),
      valorPedagio: valorPedagio ? Number(valorPedagio) : null,
      valorViagem: Number(valorViagem),
      valorViagemRepasse: Number(valorViagemRepasse),
    };
  };

  const { editarTurno, loading } = useEditarTurno({ operadoraId });

  const navigate = useNavigate();

  async function editarModeloTurnoFunc() {
    if (
      empresaCliente === "" ||
      unidadeCliente === "" ||
      nomeModelo === "" ||
      origem === "" ||
      destino === ""
    ) {
      alert(
        "Os campos Origem, Destino, Cliente, Unidade e Código do Roteiro são obrigatórios, por vafor verifique!",
      );
      return;
    }

    const payload = gerarPayload();

    await editarTurno(Number(atob(`${TurnoId}`)), payload);

    navigate("/modelosvouchersturnos");
  }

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
          gap: 10,
        }}
      >
        {CarregandoDados ?? (
          <div
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: Cor.base2 + 90,
              position: "absolute",
              backdropFilter: "blur(2px)",
              display: "flex",
              justifyContent: "center",
              alignContent: "center",
            }}
          >
            <CircularProgress
              size={24}
              thickness={8}
              sx={{
                color: Cor.turno,
                "& .MuiCircularProgress-circle": {
                  strokeLinecap: "round",
                },
              }}
            />
          </div>
        )}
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
          <h3 style={{ color: Cor.textoTurno, fontSize: "20px" }}>
            Novo Roteiro Turno
          </h3>
          <div
            style={{
              width: "75%",
              height: 1,
              backgroundColor: Cor.primaria,
            }}
          />
        </div>
        <DadosGerais
          empresaCliente={empresaCliente}
          setEmpresaCliente={setEmpresaCliente}
          unidadeCliente={unidadeCliente}
          setUnidadeCliente={setUnidadeCliente}
          nomeModelo={nomeModelo}
          setNomeModelo={setNomeModelo}
          tributacao={tributacao}
          setTributacao={setTributacao}
          origem={origem}
          setOrigem={setOrigem}
          destino={destino}
          setDestino={setDestino}
        />
        <ValoresFixo
          valorDeslocamento={valorDeslocamento}
          valorDeslocamentoRepasse={valorDeslocamentoRepasse}
          valorHoraParada={valorHoraParada}
          valorHoraParadaRepasse={valorHoraParadaRepasse}
          valorPedagio={valorPedagio}
          valorViagem={valorViagem}
          valorViagemRepasse={valorViagemRepasse}
          setValorDeslocamento={setValorDeslocamento}
          setValorDeslocamentoRepasse={setValorDeslocamentoRepasse}
          setValorHoraParada={setValorHoraParada}
          setValorHoraParadaRepasse={setValorHoraParadaRepasse}
          setValorViagem={setValorViagem}
          setValorViagemRepasse={setValorViagemRepasse}
          setValorPedagio={setValorPedagio}
        />
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            gap: 2,
            padding: 10,
            backgroundColor: Cor.base2,
            borderRadius: 22,
            boxShadow: Cor.sombra,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <p
              style={{
                fontSize: 14,
                color: Cor.textoTurno,
                fontWeight: "bold",
              }}
            >
              Observações
            </p>
            <p style={{ fontSize: 12, color: Cor.texto2, marginBottom: 5 }}>
              Detalhes do modelo do turno abaixo.
            </p>
          </div>
          <textarea
            placeholder="Observações"
            style={{
              width: "100%",
              height: "100px",
              padding: "10px",
              border: `1px solid ${Cor.texto2}50`,
              borderRadius: "18px",
              backgroundColor: Cor.base2,
              resize: "vertical",
              outline: "none",
              color: Cor.texto1,
            }}
            value={observacao}
            onChange={(e) => {
              setObservacao(e.target.value);
            }}
          />
        </div>
        <IncluirPassageiros
          empresaCliente={empresaCliente}
          setPassageirosVoucher={setPassageirosVoucher}
          passageirosVoucher={passageirosVoucher}
        />
        <BtnSalvar
          $cor={Cor.turno}
          $texto={Cor.textoTurno}
          onClick={() => editarModeloTurnoFunc()}
        >
          <p>Salvar</p>
          {loading ? (
            <CircularProgress
              size={24}
              thickness={8}
              sx={{
                color: Cor.turno,
                "& .MuiCircularProgress-circle": {
                  strokeLinecap: "round",
                },
              }}
            />
          ) : (
            <p style={{ fontFamily: "Icone", fontSize: 24 }}>save</p>
          )}
        </BtnSalvar>
      </div>
    </>
  );
}

interface BtnSalvarProps {
  $cor: string;
  $texto: string;
}

const BtnSalvar = styled.div<BtnSalvarProps>`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 15px;
  background-color: ${({ $cor }) => $cor}70;
  padding: 10px 50px;
  border: 1px solid ${({ $cor }) => $cor}CC;
  color: ${({ $texto }) => $texto};
  border-radius: 18px;
  font-weight: bolder;
  cursor: pointer;
  transition: ease-in-out all 0.2s;
  user-select: none;

  &:hover {
    scale: 1.03;
    background-color: ${({ $cor }) => $cor}BB;
    border: 1px solid ${({ $cor }) => $cor}EE;
  }

  &:active {
    scale: 0.97;
    background-color: ${({ $cor }) => $cor};
    border: 1px solid ${({ $cor }) => $cor}EE;
  }
`;

function DadosGerais({
  origem,
  setOrigem,
  destino,
  setDestino,
  empresaCliente,
  setEmpresaCliente,
  unidadeCliente,
  setUnidadeCliente,
  nomeModelo,
  tributacao,
  setTributacao,
  setNomeModelo,
}: {
  origem: string;
  setOrigem: any;
  destino: string;
  setDestino: any;
  empresaCliente: string;
  setEmpresaCliente: any;
  unidadeCliente: string;
  setUnidadeCliente: any;
  nomeModelo: string;
  tributacao: TributacaoModelo | "";
  setTributacao: (valor: TributacaoModelo | "") => void;
  setNomeModelo: any;
}) {
  const { Cor } = useTema();

  const operId = useAdminLogado()?.operadora.id;

  const { listaClientes: listaClientesTotal } = useListaClientes(operId || "0");

  const listaClientes = listaClientesTotal?.filter(
    (c: any) => c.statusCliente === true,
  );

  const { listaUnidades: listaUnidadesTotal, loading } = useUnidadeCliente(
    empresaCliente || "0",
  );

  const listaUnidades = listaUnidadesTotal?.filter(
    (u: any) => u.statusUnidadeCliente === true,
  );

  return (
    <div
      style={{
        width: "100%",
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
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno,
              fontWeight: "bold",
            }}
          >
            Criar Novo Roteiro Turno
          </p>
          <p style={{ fontSize: 12, color: Cor.texto2, marginBottom: 5 }}>
            Preencha a baixo os dados Gerais para criar um novo roteiro turno.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            width: "60%",
            justifyContent: "flex-end",
            gap: 15,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              width: "50%",
              alignItems: "center",
            }}
          >
            <p
              style={{
                fontSize: 14,
                color: Cor.textoTurno + 90,
                fontWeight: "bold",
                margin: 5,
              }}
            >
              Origem:
            </p>
            <div
              style={{
                width: "100%",
                border: `1px solid ${Cor.texto2 + 50}`,
                padding: 10,
                borderRadius: 14,
              }}
            >
              <input
                type="text"
                placeholder="Origem"
                style={{
                  width: "100%",
                  border: "none",
                  outline: "none",
                  backgroundColor: "transparent",
                  color: Cor.texto1,
                }}
                value={origem}
                onChange={(e) => setOrigem(e.target.value)}
              />
            </div>
          </div>
          <p
            style={{
              fontFamily: "Icone",
              fontSize: 35,
              color: Cor.turno,
              userSelect: "none",
            }}
          >
            start
          </p>
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              width: "50%",
              alignItems: "center",
            }}
          >
            <p
              style={{
                fontSize: 14,
                color: Cor.textoTurno + 90,
                fontWeight: "bold",
                margin: 5,
              }}
            >
              Destino:
            </p>
            <div
              style={{
                width: "100%",
                border: `1px solid ${Cor.texto2 + 50}`,
                padding: 10,
                borderRadius: 14,
              }}
            >
              <input
                type="text"
                placeholder="Destino"
                style={{
                  width: "100%",
                  border: "none",
                  outline: "none",
                  backgroundColor: "transparent",
                  color: Cor.texto1,
                }}
                value={destino}
                onChange={(e) => setDestino(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 3fr)) minmax(0, 1fr)",
          gap: 8,
          width: "100%",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Cliente:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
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
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              onChange={(e) => setEmpresaCliente(e.target.value)}
              value={empresaCliente}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto2 + 70 }}
              >
                Selecione uma Empresa
              </option>
              {listaClientes?.map((cliente: any) => {
                return (
                  <option
                    value={cliente.id}
                    key={cliente?.id}
                    style={{
                      backgroundColor: Cor.base2,
                      padding: 15,
                      margin: 10,
                    }}
                  >
                    {cliente?.nome}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Unidade:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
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
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              onChange={(e) => setUnidadeCliente(e.target.value)}
              value={unidadeCliente}
              disabled={loading}
            >
              <option
                value={""}
                style={{ backgroundColor: Cor.base2, color: Cor.texto2 + 70 }}
              >
                Selecione uma Unidade
              </option>
              {listaUnidades?.map((Unidade: any) => {
                return (
                  <option
                    value={Unidade?.id}
                    key={Unidade?.id}
                    style={{
                      backgroundColor: Cor.base2,
                      padding: 15,
                      margin: 10,
                    }}
                  >
                    {Unidade?.nome}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Código do Roteiro:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
              borderRadius: 14,
            }}
          >
            <input
              type="text"
              placeholder="Código do Roteiro"
              style={{
                width: "100%",
                border: "none",
                outline: "none",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              value={nomeModelo}
              onChange={(e) => setNomeModelo(e.target.value)}
            />
          </div>
        </div>
        <CampoTributacaoModelo natureza="Turno" valor={tributacao} onChange={setTributacao} />
      </div>
    </div>
  );
}

function ValoresFixo({
  valorViagem,
  setValorViagem,
  valorViagemRepasse,
  setValorViagemRepasse,
  valorDeslocamento,
  setValorDeslocamento,
  valorDeslocamentoRepasse,
  setValorDeslocamentoRepasse,
  valorHoraParada,
  setValorHoraParada,
  valorHoraParadaRepasse,
  setValorHoraParadaRepasse,
  valorPedagio,
  setValorPedagio,
}: {
  valorViagem: any;
  setValorViagem: any;
  valorViagemRepasse: any;
  setValorViagemRepasse: any;
  valorDeslocamento: any;
  setValorDeslocamento: any;
  valorDeslocamentoRepasse: any;
  setValorDeslocamentoRepasse: any;
  valorHoraParada: any;
  setValorHoraParada: any;
  valorHoraParadaRepasse: any;
  setValorHoraParadaRepasse: any;
  valorPedagio: any;
  setValorPedagio: any;
}) {
  const { Cor } = useTema();

  const operadoraId = useAdminLogado()?.operadora.id;

  const { listaPedagios } = usePedagios(String(operadoraId));
  return (
    <div
      style={{
        width: "100%",
        padding: 15,
        backgroundColor: Cor.base2,
        borderRadius: 22,
        boxShadow: Cor.sombra,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <p
          style={{
            fontSize: 14,
            color: Cor.textoTurno,
            fontWeight: "bold",
          }}
        >
          Valores
        </p>
        <p style={{ fontSize: 12, color: Cor.texto2, marginBottom: 5 }}>
          Informe abaixo os valores que serão cobrados da empresa e repassados
          aos motoristas.
        </p>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          width: "100%",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: "28%" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Valor da Viagem:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
              borderRadius: 14,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Cobrança</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    backgroundColor: "transparent",
                    color: Cor.texto1,
                    fontSize: 14,
                  }}
                  value={valorViagem || ""}
                  onChange={(e) => setValorViagem(e.target.value)}
                />
              </div>
            </div>
            <div
              style={{ width: 1, height: 30, backgroundColor: Cor.textoTurno }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Repasse</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    color: Cor.texto1,
                    fontSize: 14,
                    backgroundColor: "transparent",
                  }}
                  value={valorViagemRepasse || ""}
                  onChange={(e) => setValorViagemRepasse(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: "28%" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Valor Adicional:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
              borderRadius: 14,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: "transparent",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Cobrança</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    color: Cor.texto1,
                    fontSize: 14,
                    backgroundColor: "transparent",
                  }}
                  value={valorDeslocamento || ""}
                  onChange={(e) => setValorDeslocamento(e.target.value)}
                />
              </div>
            </div>
            <div
              style={{ width: 1, height: 30, backgroundColor: Cor.textoTurno }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Repasse</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    color: Cor.texto1,
                    fontSize: 14,
                    backgroundColor: "transparent",
                  }}
                  value={valorDeslocamentoRepasse || ""}
                  onChange={(e) => setValorDeslocamentoRepasse(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: "28%" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Valor Hora Parada:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
              borderRadius: 14,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Cobrança</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    color: Cor.texto1,
                    fontSize: 14,
                    backgroundColor: "transparent",
                  }}
                  value={valorHoraParada || ""}
                  onChange={(e) => setValorHoraParada(e.target.value)}
                />
              </div>
            </div>
            <div
              style={{ width: 1, height: 30, backgroundColor: Cor.textoTurno }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: 11, color: Cor.texto2 }}>Repasse</p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 14, color: Cor.texto1 }}>R$</span>
                <input
                  type="number"
                  placeholder="0,00"
                  style={{
                    width: "100%",
                    border: "none",
                    outline: "none",
                    padding: 5,
                    color: Cor.texto1,
                    fontSize: 14,
                    backgroundColor: "transparent",
                  }}
                  value={valorHoraParadaRepasse || ""}
                  onChange={(e) => setValorHoraParadaRepasse(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: "10%" }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno + 90,
              fontWeight: "bold",
              margin: 5,
            }}
          >
            Pedágio:
          </p>
          <div
            style={{
              width: "100%",
              border: `1px solid ${Cor.texto2 + 50}`,
              padding: 10,
              borderRadius: 14,
            }}
          >
            <select
              style={{
                width: "100%",
                border: "none",
                outline: "none",
                backgroundColor: "transparent",
                color: Cor.texto1,
              }}
              value={valorPedagio || ""}
              disabled
              onChange={(e) => setValorPedagio(e.target.value)}
            >
              <option value="">Selecione</option>
              {listaPedagios.map((p: any) => {
                return (
                  <option
                    style={{ backgroundColor: Cor.base }}
                    value={p.id}
                    key={p.id}
                  >
                    {p.nome}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

function IncluirPassageiros({
  empresaCliente,
  passageirosVoucher,
  setPassageirosVoucher,
}: {
  empresaCliente: any;
  passageirosVoucher: any;
  setPassageirosVoucher: any;
}) {
  const Cor = useTema().Cor;

  const desabilitado = !passageirosVoucher || passageirosVoucher.length === 0;
  return (
    <div
      style={{
        width: "100%",
        padding: 15,
        display: "flex",
        flexDirection: "column",
        gap: 15,
        justifyContent: "space-between",
        backgroundColor: Cor.base2,
        borderRadius: 22,
        boxShadow: Cor.sombra,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <p
            style={{
              fontSize: 14,
              color: Cor.textoTurno,
              fontWeight: "bold",
            }}
          >
            Passageiros:
          </p>
          <p style={{ fontSize: 12, color: Cor.texto2, marginBottom: 5 }}>
            Adicione abaixo os Passageiros ao voucher.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
          }}
        >
          <p style={{ color: Cor.texto2, fontSize: 12 }}>
            Total de Passageiros adicionados{" "}
            <strong style={{ fontSize: 14, color: Cor.textoTurno }}>
              {passageirosVoucher.length}
            </strong>
          </p>
          <SeletorPassageiro
            empresaCliente={empresaCliente}
            passageirosVoucher={passageirosVoucher}
            setPassageirosVoucher={setPassageirosVoucher}
          />
          <button
            disabled={desabilitado}
            style={{
              aspectRatio: 1,
              width: 35,
              backgroundColor: desabilitado
                ? Cor.texto2 + 50
                : Cor.atencao + 50,
              display: "flex",
              border: "none",
              justifyContent: "center",
              alignItems: "center",
              borderRadius: 12,
              cursor: desabilitado ? "default" : "pointer",
            }}
            onClick={() => setPassageirosVoucher([])}
          >
            <p
              style={{
                fontFamily: "Icone",
                fontWeight: "bold",
                color: desabilitado ? Cor.texto2 : Cor.atencao,
              }}
            >
              delete
            </p>
          </button>
        </div>
      </div>
      <div
        style={{
          width: "100%",
          height: 250,
          padding: 15,
          display: "flex",
          flexDirection: "column",
          backgroundColor: Cor.base,
          borderRadius: 22,
          boxShadow: Cor.sombra,
          gap: 5,
          overflowY: "auto",
          scrollbarWidth: "none",
        }}
      >
        {passageirosVoucher.map((passageiro: any) => {
          const selecionado = passageirosVoucher.some(
            (p: any) => p.id === passageiro.id,
          );
          return (
            <LinhaPassageiro
              passageiro={passageiro}
              selecionado={false}
              btnAdd={selecionado}
              setPassageirosVoucher={setPassageirosVoucher}
              key={passageiro.id}
            />
          );
        })}
      </div>
    </div>
  );
}

function SeletorPassageiro({
  empresaCliente,
  passageirosVoucher,
  setPassageirosVoucher,
}: {
  empresaCliente: any;
  passageirosVoucher: any;
  setPassageirosVoucher: any;
}) {
  const { listaPassageiro } = usePassageiros(empresaCliente ?? "");

  const desabilitado = !listaPassageiro || listaPassageiro.length === 0;

  const [cxPesquisa, setCxPesquisa] = useState<boolean>(false);

  const { Cor } = useTema();

  return (
    <>
      <button
        disabled={desabilitado}
        style={{
          height: 35,
          backgroundColor: desabilitado ? Cor.texto2 + 50 : Cor.turno + 50,
          color: desabilitado ? Cor.texto2 : Cor.textoTurno,
          border: "none",
          padding: "8px 25px",
          borderRadius: 12,
          cursor: desabilitado ? "default" : "pointer",
          fontWeight: 700,
        }}
        onClick={() => {
          setCxPesquisa(true);
        }}
      >
        Pesquisar
      </button>
      <ModalSeletorPassageiro
        empresaCliente={empresaCliente}
        passageirosVoucher={passageirosVoucher}
        setPassageirosVoucher={setPassageirosVoucher}
        setCxPesquisa={setCxPesquisa}
        cxPesquisa={cxPesquisa}
      />
    </>
  );
}

function LinhaPassageiro({
  passageiro,
  selecionado,
  setPassageirosVoucher,
  btnAdd,
}: {
  passageiro: any;
  selecionado: boolean;
  setPassageirosVoucher: any;
  btnAdd: any;
}) {
  const Cor = useTema().Cor;

  const adicionarPassageiro = (passageiro: any) => {
    setPassageirosVoucher((prev: any) => {
      const existe = prev.some((p: any) => p.id === passageiro.id);

      if (existe) {
        return prev.filter((p: any) => p.id !== passageiro.id);
      }

      return [...prev, passageiro];
    });
  };

  return (
    <>
      <div
        key={passageiro.id}
        style={{
          width: "100%",
          height: 40,
          border: `1px solid ${Cor.texto2 + 30}`,
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          padding: 5,
          borderRadius: 8,
          backgroundColor: selecionado ? Cor.primaria + 50 : Cor.base2,
          boxShadow: btnAdd ? Cor.sombra : "none",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "30%",
            borderRight: `1px solid ${Cor.texto2 + 50}`,
            marginRight: 10,
          }}
        >
          <p
            style={{
              fontSize: 11,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto2,
            }}
          >
            Nome
          </p>
          <p
            style={{
              fontSize: 14,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto1,
            }}
          >
            {passageiro.nome}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "30%",
            borderRight: `1px solid ${Cor.texto2 + 50}`,
            marginRight: 10,
          }}
        >
          <p
            style={{
              fontSize: 11,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto2,
            }}
          >
            Endereço
          </p>
          <p
            style={{
              fontSize: 14,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto1,
            }}
          >
            {passageiro.endRua}, {passageiro.endBairro}, {passageiro.endCidade}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "20%",
            borderRight: `1px solid ${Cor.texto2 + 50}`,
            marginRight: 10,
          }}
        >
          <p
            style={{
              fontSize: 11,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto2,
            }}
          >
            Centro de Custo
          </p>
          <p
            style={{
              fontSize: 14,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto1,
            }}
          >
            {passageiro.centroCustoClienteId.nome}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "8%",
            borderRight: `1px solid ${Cor.texto2 + 50}`,
          }}
        >
          <p
            style={{
              fontSize: 11,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto2,
            }}
          >
            Horário
          </p>
          <p
            style={{
              fontSize: 14,
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              overflow: "hidden",
              color: Cor.texto1,
            }}
          >
            {passageiro.horarioEmbarque}
          </p>
        </div>
        <div
          style={{
            width: 30,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: 30,
            borderRadius: 8,
            backgroundColor: btnAdd ? Cor.primaria + 90 : Cor.primaria + 50,
            cursor: "pointer",
          }}
          onClick={() => adicionarPassageiro(passageiro)}
        >
          <p
            style={{
              fontFamily: "Icone",
              fontWeight: "bold",
              fontSize: 20,
              color: Cor.primariaTxt,
            }}
          >
            {btnAdd ? "close" : "add"}
          </p>
        </div>
      </div>
    </>
  );
}
