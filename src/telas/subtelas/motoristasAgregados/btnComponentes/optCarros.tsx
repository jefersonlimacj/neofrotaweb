import styled from "styled-components";
import { useTema } from "../../../../hooks/temaContext";
import { useEffect, useState } from "react";
import {
  useCarroAtrelado,
  useAtualizarCarro,
  type DadosCarro,
  useCreateCarro,
  useDefinirMotorista,
  useListaCarrosAgregado,
  useMarcaModelos,
} from "../../../../hooks/useCarros";
import { useParams } from "react-router-dom";
import { useAdminLogado } from "../../../../hooks/AdminLogado";
import CircularProgress from "@mui/material/CircularProgress";
import { useListaRelacaoByFunc } from "../../../../hooks/useRelacaoMotoristas";
import { useMotoristaId } from "../../../../hooks/useMotorista";

interface BtnOptCarrosProps {
  $cor: string;
}

const BtnOptCarros = styled.button<BtnOptCarrosProps>`
  padding: 5px 20px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 5;
  background-color: ${({ $cor }) => $cor};
  border: none;
  border-radius: 12px;
  cursor: pointer;
  color: #181818;
`;

export function OptCarros() {
  const Cor = useTema().Cor;
  const [open, setOpen] = useState<boolean>(false);
  return (
    <div>
      <button
        style={{
          padding: "5px 20px",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 5,
          backgroundColor: Cor.primaria,
          border: "none",
          borderRadius: 12,
          cursor: "pointer",
          color: "#181818",
        }}
        onClick={() => setOpen(!open)}
      >
        <p style={{ fontFamily: "Icone", fontSize: 18 }}>settings</p>
        <p style={{ fontSize: 14, fontWeight: 500 }}>Opções</p>
      </button>
      <ModalCarros open={open} setOpen={setOpen} />
    </div>
  );
}

interface modalInterface {
  $corBase: string;
  $corTexto1: string;
  $sombra: string;
  $corPrimaria: string;
  $modal: boolean;
}

const ModalNovoCarroStyled = styled.div<modalInterface>`
  width: 50%;
  background-color: ${({ $corBase }) => $corBase};
  border-radius: 22px;
  display: flex;
  opacity: ${({ $modal }) => ($modal ? 1 : 0)};
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  padding: 10px;
  gap: 10px;
  border: 1px solid ${({ $corTexto1 }) => $corTexto1 + 50};
  box-shadow: ${({ $sombra }) => $sombra};
  transform: ${({ $modal }) => ($modal ? "scale(1)" : "scale(0.6)")};
  opacity: ${({ $modal }) => ($modal ? 1 : 0)};
  pointer-events: ${({ $modal }) => ($modal ? "auto" : "none")};
  transition: all 0.5s ease-in-out;
  z-index: 10;
`;

type CarroEditavel = Partial<DadosCarro> & { id: string };

function ModalCarros({ open, setOpen }: { open: boolean; setOpen: any }) {
  const { motoristaId } = useParams();
  const [placaBusca, setPlacaBusca] = useState<string>("");
  const [addOpen, setAddOpen] = useState<boolean>(false);
  const [carroEditando, setCarroEditando] = useState<CarroEditavel | null>(null);

  function fecharFormulario() {
    setAddOpen(false);
    setCarroEditando(null);
  }

  function abrirEdicao(carro: CarroEditavel) {
    setCarroEditando(carro);
    setAddOpen(true);
  }
  const Cor = useTema().Cor;
  const [proprietario, setProprietario] = useState<String>("");

  const { listaRelacao, loading } = useListaRelacaoByFunc(String(motoristaId));

  const { listaCarrosAgregado, refetch } = useListaCarrosAgregado(
    String(proprietario),
  );

  const { motorista } = useMotoristaId(motoristaId);

  const { refetch: refetchCarroAtrelado } = useCarroAtrelado(
    String(motoristaId),
  );

  useEffect(() => {
    if (!loading) {
      if (listaRelacao === undefined) {
        setProprietario(String(motoristaId));
      } else {
        setProprietario(listaRelacao?.motoristaComoAgregado?.id);
      }
    }
    refetchCarroAtrelado();
    refetch();
  }, [listaRelacao, loading, motoristaId, addOpen, open, proprietario]);
  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        backgroundColor: Cor.base + 99,
        backdropFilter: "blur(2.5px)",
        position: "absolute",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 10,
        top: 0,
        left: 0,
        opacity: open ? 1 : 0,
        pointerEvents: open ? "auto" : "none",
        transition: "all 0.3s ease-in-out",
      }}
      onClick={() => {
        setOpen(!open);
        fecharFormulario();
      }}
    >
      <FormularioCarro
        key={carroEditando ? `editar-${carroEditando.id}` : `novo-${addOpen}`}
        open={open}
        addOpen={addOpen}
        carro={carroEditando}
        fechar={fecharFormulario}
        aoEditar={async () => {
          await Promise.all([refetch(), refetchCarroAtrelado()]);
        }}
      />
      <ModalNovoCarroStyled
        $corBase={Cor.base2}
        $sombra={Cor.sombra}
        $corTexto1={Cor.texto1}
        onClick={(e) => e.stopPropagation()}
        $corPrimaria={Cor.primaria}
        $modal={open}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <TextoEntrada
            largura={motorista?.tipoMotorista === "Agregado" ? "80%" : "100%"}
            placeholder="Buscar por Placa"
            type="Text"
            value={placaBusca}
            onChange={(e) => setPlacaBusca(e.target.value)}
          />

          {motorista?.tipoMotorista === "Agregado" ? (
            <BtnOptCarros
              $cor={Cor.primaria}
              onClick={() => {
                if (addOpen && !carroEditando) fecharFormulario();
                else {
                  setCarroEditando(null);
                  setAddOpen(true);
                }
              }}
            >
              <p
                style={{
                  fontFamily: "Icone",
                  fontSize: 22,
                  rotate: addOpen ? "45deg" : "0deg",
                  transition: "ease-in-out all 0.6s",
                }}
              >
                add
              </p>
              <p style={{ fontSize: 14, fontWeight: 500 }}>Adicionar</p>
            </BtnOptCarros>
          ) : null}
        </div>
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            height: 290,
            padding: 10,
            backgroundColor: Cor.base,
            borderRadius: 12,
            overflowY: "auto",
            scrollbarWidth: "none",
            gap: 10,
          }}
        >
          {listaCarrosAgregado?.map((c: any) => {
            return <LinhaCarro key={c.id} c={c} setOpen={setOpen} editar={() => abrirEdicao(c)} />;
          })}
        </div>
      </ModalNovoCarroStyled>
    </div>
  );
}

interface AddNovoProps {
  $corBase: string;
  $corTexto1: string;
  $sombra: string;
  $corPrimaria: string;
  $modal: boolean;
  $addOpen: boolean;
}

const AddNovoCarroStyled = styled.div<AddNovoProps>`
  width: 45%;
  min-height: 190px;
  background-color: ${({ $corBase }) => $corBase};
  border-radius: 22px 22px 0 0;
  margin-bottom: ${({ $addOpen }) => ($addOpen ? "-1px" : "-200px")};
  positon: absolute;
  display: flex;
  opacity: ${({ $modal }) => ($modal ? 1 : 0)};
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  padding: 10px;
  gap: 10px;
  border: 1px solid ${({ $corTexto1 }) => $corTexto1 + 50};
  box-shadow: ${({ $sombra }) => $sombra};
  transform: ${({ $modal }) => ($modal ? "scale(1)" : "scale(0.6)")};
  opacity: ${({ $modal }) => ($modal ? 1 : 0)};
  pointer-events: ${({ $modal }) => ($modal ? "auto" : "none")};
  transition: all 0.5s ease-in-out;
  z-index: 9;
`;

function FormularioCarro({
  open,
  addOpen,
  carro,
  fechar,
  aoEditar,
}: {
  open: boolean;
  addOpen: boolean;
  carro: CarroEditavel | null;
  fechar: () => void;
  aoEditar: () => Promise<void>;
}) {
  const Cor = useTema().Cor;

  const { motoristaId } = useParams<{ motoristaId?: string }>();
  const admin = useAdminLogado();

  const operadoraId = admin?.operadora.id;
  const { carros, loading: carregandoCatalogo, error: erroCatalogo } = useMarcaModelos(open && addOpen);

  const [placa, setPlaca] = useState(carro?.placa ?? "");
  const [marca, setMarca] = useState(carro?.marca ?? "");
  const [modelo, setModelo] = useState(carro?.modelo ?? "");
  const [cor, setCor] = useState(carro?.cor ?? "");
  const [crlv, setCrlv] = useState(carro?.crlv ?? "");
  const [chassi, setChassi] = useState(carro?.chassi ?? "");
  const [ano, setAno] = useState(carro?.ano ?? "");
  const [mensagem, setMensagem] = useState("");

  const marcas: { id: string; nome: string }[] = [...(carros?.marcas ?? [])];
  marcas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const modelos: { id: string; nome: string; marcaId: { nome: string } | null }[] = carros?.modelos ?? [];
  const modelosDaMarca = modelos
    .filter((item) => item.marcaId?.nome === marca)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const cores = ["preto", "branco", "cinza", "vermelho", "azul", "outro"];
  const { criar, loading: criando } = useCreateCarro();
  const { atualizarCarro, loading: atualizando } = useAtualizarCarro();
  const loading = criando || atualizando;

  async function salvarCarro() {
    if (loading) return;
    setMensagem("");
    const dados = { placa, marca, modelo, cor, crlv, chassi, ano };
    if (!marca || !modelo || !placa.trim()) {
      setMensagem("Informe marca, modelo e placa.");
      return;
    }

    try {
      if (carro) {
        await atualizarCarro(carro.id, dados);
      } else {
        await criar({
          ...dados,
          agregadoId: motoristaId ? Number(motoristaId) : 0,
          operadoraId: operadoraId ? Number(operadoraId) : null,
        });
      }
    } catch (erro) {
      setMensagem(erro instanceof Error ? erro.message : "Não foi possível salvar o carro.");
      return;
    }

    fechar();
    if (carro) {
      try {
        await aoEditar();
      } catch {
        window.alert("Carro salvo. Reabra as opções para atualizar a lista.");
      }
    }
  }
  return (
    <AddNovoCarroStyled
      $corBase={Cor.base2}
      $sombra={Cor.sombra}
      $corTexto1={Cor.texto1}
      onClick={(e) => e.stopPropagation()}
      $corPrimaria={Cor.primaria}
      $modal={open}
      $addOpen={addOpen}
      inert={!open || !addOpen}
    >
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 10,
        }}
      >
        <select
          style={{
            width: "50%",
            appearance: "none",
            outline: "none",
            border: "none",
            padding: 10,
            backgroundColor: Cor.texto2 + 20,
            borderRadius: 22,
            color: Cor.texto1,
          }}
          aria-label="Marca"
          disabled={carregandoCatalogo}
          value={marca}
          onChange={(e) => {
            setMarca(e.target.value);
            setModelo("");
          }}
        >
          <option style={{ backgroundColor: Cor.base }} value="" disabled>
            {carregandoCatalogo ? "Carregando marcas…" : "Marca"}
          </option>
          {marca && !marcas.some((item) => item.nome === marca) && <option value={marca}>{marca}</option>}
          {marcas.map((marca) => {
            return (
              <option
                key={marca.id}
                value={marca.nome}
                style={{ backgroundColor: Cor.base }}
              >
                {marca.nome}
              </option>
            );
          })}
        </select>
        <select
          style={{
            width: "50%",
            appearance: "none",
            outline: "none",
            border: "none",
            padding: 10,
            backgroundColor: Cor.texto2 + 20,
            borderRadius: 22,
            color: Cor.texto1,
          }}
          aria-label="Modelo"
          disabled={carregandoCatalogo}
          value={modelo}
          onChange={(e) => setModelo(e.target.value)}
        >
          <option style={{ backgroundColor: Cor.base }} value="" disabled>
            Modelo
          </option>
          {modelo && !modelosDaMarca.some((item) => item.nome === modelo) && <option value={modelo}>{modelo}</option>}
          {modelosDaMarca.map((modelo) => {
            return (
              <option
                key={modelo.id}
                value={modelo.nome}
                style={{ backgroundColor: Cor.base, borderRadius: 22 }}
              >
                {modelo.nome}
              </option>
            );
          })}
        </select>
      </div>
      {erroCatalogo && (
        <p role="alert" style={{ color: Cor.texto1 }}>
          Não foi possível carregar marcas e modelos. Reabra o formulário para tentar novamente.
        </p>
      )}
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 10,
        }}
      >
        <TextoEntrada
          placeholder="Placa do Carro"
          type="text"
          largura="32%"
          onChange={(e) => setPlaca(formatPlaca(e.target.value))}
          value={placa}
        />
        <select
          style={{
            width: "32%",
            appearance: "none",
            outline: "none",
            border: "none",
            padding: 10,
            backgroundColor: Cor.texto2 + 20,
            borderRadius: 22,
            color: Cor.texto1,
          }}
          aria-label="Cor"
          value={cor}
          onChange={(e) => setCor(e.target.value)}
        >
          <option value="" disabled>
            Cor
          </option>
          {cor && !cores.includes(cor) && <option value={cor}>{cor}</option>}
          <option value={"preto"} style={{ backgroundColor: Cor.base }}>
            Preto
          </option>
          <option value={"branco"} style={{ backgroundColor: Cor.base }}>
            Branco
          </option>
          <option value={"cinza"} style={{ backgroundColor: Cor.base }}>
            Cinza
          </option>
          <option value={"vermelho"} style={{ backgroundColor: Cor.base }}>
            Vermelho
          </option>
          <option value={"azul"} style={{ backgroundColor: Cor.base }}>
            Azul
          </option>
          <option value={"outro"} style={{ backgroundColor: Cor.base }}>
            Outro
          </option>
        </select>
        <TextoEntrada
          placeholder="Ano Fabricacao"
          type="number"
          largura="32%"
          onChange={(e) => setAno(e.target.value)}
          value={ano}
        />
      </div>
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          gap: 10,
        }}
      >
        <TextoEntrada
          placeholder="Chassi"
          type="text"
          largura="60%"
          onChange={(e) => setChassi(e.target.value)}
          value={chassi}
        />
        <TextoEntrada
          placeholder="Renavan"
          type="text"
          largura="40%"
          onChange={(e) => setCrlv(e.target.value)}
          value={crlv}
        />
      </div>
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "row",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: 10,
        }}
      >
        <strong
          style={{ fontFamily: "Icone", fontSize: 24, color: Cor.texto2 }}
        >
          save
        </strong>
        <p style={{ color: Cor.texto1 }}>{carro ? "Editar Carro" : "Adicionar Novo Carro"}</p>
        {carro && (
          <BtnOptCarros type="button" $cor={Cor.texto2} disabled={loading} onClick={fechar}>
            Cancelar
          </BtnOptCarros>
        )}
        <BtnOptCarros type="button" $cor={Cor.primaria} disabled={loading} onClick={() => void salvarCarro()}>
          {loading ? (
            <CircularProgress
              size={15}
              thickness={8}
              color="inherit"
              sx={{ color: "#181818" }}
            />
          ) : (
            <p style={{ fontSize: 14, color: "#181818" }}>Salvar</p>
          )}
        </BtnOptCarros>
      </div>
      {mensagem && <p role="alert" style={{ fontSize: 12, color: Cor.atencao }}>{mensagem}</p>}
    </AddNovoCarroStyled>
  );
}

function formatPlaca(value: string) {
  return value
    .toUpperCase() // sempre maiúsculo
    .replace(/[^A-Z0-9]/g, "") // remove tudo que não for letra/número
    .replace(/^([A-Z]{3})(\d)/, "$1-$2") // coloca o hífen depois das 3 letras
    .slice(0, 8); // garante no máximo 8 caracteres (AAA-0A00)
}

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

interface LinhaCarroProps {
  $cor: string;
  $linha: string;
}

const LinhaCarroStyled = styled.div<LinhaCarroProps>`
  width: 100%;
  height: 126px;
  flex-shrink: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  background-color: ${({ $cor }) => $cor}10;
  border: 1px solid ${({ $linha }) => $linha};
  border-radius: 28px;
  padding: 10px;
  over-flow: hidden;
  cursor: pointer;
  transition: ease-in-out all 0.2s;

  &:hover {
    scale: 1.015;
    background-color: ${({ $cor }) => $cor}30;
  }
`;

interface BtnProps {
  $cor: string;
}

const BtnSave = styled.div<BtnProps>`
  min-height: 0;
  box-sizing: border-box;
  width: 100%;
  background-color: ${({ $cor }) => $cor}30;
  border-radius: 5px 18px 0 0;
  border-top: 1px solid ${({ $cor }) => $cor}50;
  border-left: 1px solid ${({ $cor }) => $cor}50;
  border-right: 1px solid ${({ $cor }) => $cor}50;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ease-in-out all 0.2s;

  &:hover {
    background-color: ${({ $cor }) => $cor}90;
  }
`;
const BtnDelete = styled.div<BtnProps>`
  min-height: 0;
  box-sizing: border-box;
  width: 100%;
  background-color: ${({ $cor }) => $cor}30;
  color: ${({ $cor }) => $cor};
  border-bottom: 1px solid transparent;
  border-left: 1px solid ${({ $cor }) => $cor}50;
  border-right: 1px solid ${({ $cor }) => $cor}50;
  border-radius: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ease-in-out all 0.2s;

  &:hover {
    background-color: ${({ $cor }) => $cor}90;
  }
`;

const BtnEditarCarro = styled(BtnSave).attrs({ as: "button", type: "button" })`
  border: 1px solid ${({ $cor }) => $cor}50;
  border-top-color: transparent;
  border-radius: 0 0 18px 5px;
  padding: 4px;
  line-height: 1;
  color: ${({ $cor }) => $cor};
  cursor: pointer;
`;

function LinhaCarro({ c, setOpen, editar }: { c: any; setOpen: any; editar: () => void }) {
  const { motoristaId } = useParams();
  const Cor = useTema().Cor;

  const normalize = (text: string) => {
    if (!text) return "";
    return text
      .normalize("NFD") // separa acento
      .replace(/[\u0300-\u036f]/g, "") // remove acento
      .toLowerCase()
      .replace(/\s+/g, "_"); // troca espaços por _
  };

  const linkImg = c
    ? `https://cdn.neofrota.com/storage/v1/object/public/neofrotabkt/carros/${normalize(c.marca)}/${normalize(c.modelo)}/${normalize(c.cor)}.png`
    : "";

  const { vincularMotorista } = useDefinirMotorista();

  const { refetch: refetchCarroAtrelado } = useCarroAtrelado(
    String(motoristaId),
  );

  async function vincularMotoristafunc() {
    await vincularMotorista(c.id, Number(motoristaId));
    refetchCarroAtrelado();
    setOpen(false);
  }
  async function desvincularMotoristafunc() {
    await vincularMotorista(c.id, null);
    refetchCarroAtrelado();
    setOpen(false);
  }

  return (
    <LinhaCarroStyled $cor={Cor.texto2} $linha={Cor.texto2}>
      <img
        src={linkImg}
        alt=""
        style={{ objectFit: "contain", width: "20%" }}
      />

      <div
        style={{
          width: "30%",
          display: "flex",
          flexDirection: "column",
          gap: 5,
          padding: 10,
          borderLeft: `1px solid ${Cor.texto2}`,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <p style={{ color: Cor.texto2, fontSize: 12 }}>Marca / Modelo</p>
          <p style={{ color: Cor.texto1, textWrap: "nowrap" }}>
            {c.marca} - {c.modelo}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <p style={{ color: Cor.texto2, fontSize: 12 }}>Placa</p>
          <p style={{ color: Cor.texto1, fontWeight: 700 }}>{c.placa}</p>
        </div>
      </div>
      {c?.motoristaId?.nome ? (
        <div
          style={{
            width: "35%",
            height: 80,
            backgroundColor: Cor.texto2 + 10,
            border: `1px solid ${Cor.primaria + 90}`,
            borderRadius: 10,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p style={{ color: Cor.texto2, fontSize: 12 }}>Motorista Vinculado:</p>
          <p style={{ color: Cor.texto1 }}>{c?.motoristaId?.nome}</p>
        </div>
      ) : (
        <div
          style={{
            width: "35%",
            height: 80,
            backgroundColor: Cor.texto2 + 10,
            border: `1px solid ${Cor.texto2 + 50}`,
            borderRadius: 10,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <p style={{ color: Cor.texto2 + 90, fontSize: 12 }}>
            Motorista Vinculado:{" "}
          </p>
          <p style={{ color: Cor.texto2 + 99 }}>Sem Motorista Vinculado</p>
        </div>
      )}

      <div
        style={{
          width: "8%",
          height: "100%",
          display: "grid",
          gridTemplateRows: "repeat(3, minmax(0, 1fr))",
        }}
      >
        <BtnSave $cor={Cor.secundaria} title="Vincular" onClick={() => vincularMotoristafunc()}>
          <p
            style={{
              fontFamily: "Icone",
              fontSize: 22,
              color: Cor.secundaria,
              userSelect: "none",
            }}
          >
            link
          </p>
        </BtnSave>
        <BtnDelete
          $cor={Cor.atencao}
          title="Desvincular"
          onClick={() => desvincularMotoristafunc()}
        >
          <p
            style={{
              fontFamily: "Icone",
              fontSize: 22,
              userSelect: "none",
            }}
          >
            link_off
          </p>
        </BtnDelete>
        <BtnEditarCarro $cor={Cor.primaria} title="Editar" aria-label="Editar carro" onClick={editar}>
          <span style={{ fontFamily: "Icone", fontSize: 22 }}>edit</span>
        </BtnEditarCarro>
      </div>
    </LinhaCarroStyled>
  );
}
