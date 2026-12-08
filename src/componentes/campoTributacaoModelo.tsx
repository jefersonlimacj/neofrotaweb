import { useTema } from "../hooks/temaContext";

export type TributacaoModelo = "ICMS" | "ISS";

export default function CampoTributacaoModelo({
  natureza,
  valor,
  onChange,
}: {
  natureza: "Fixo" | "Turno";
  valor: TributacaoModelo | "";
  onChange: (valor: TributacaoModelo | "") => void;
}) {
  const { Cor } = useTema();
  const corRotulo = natureza === "Fixo" ? Cor.textoFixo + 90 : Cor.textoTurno + 90;

  return (
    <label style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <span style={{ fontSize: 14, fontWeight: "bold", color: corRotulo, margin: 5 }}>
        Tributação
      </span>
      <span
        style={{
          padding: 10,
          border: `1px solid ${Cor.texto2 + 50}`,
          borderRadius: 14,
        }}
      >
        <select
          value={valor}
          onChange={(evento) => {
            const selecionado = evento.target.value;
            onChange(selecionado === "ISS" || selecionado === "ICMS" ? selecionado : "");
          }}
          style={{ width: "100%", border: "none", backgroundColor: "transparent", color: Cor.texto1 }}
        >
          <option value="">Não definida</option>
          <option value="ICMS">ICMS</option>
          <option value="ISS">ISS</option>
        </select>
      </span>
    </label>
  );
}
