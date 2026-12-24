import type { ReactNode } from "react";
import type { Cartao } from "../api/financeiro";
import { classes } from "../tema/classes";
import { BANDEIRAS, EMISSORES, montarFundoDoEmissor, type Bandeira, type Emissor } from "../tema/marcasDeCartao";
import { useTextos } from "../textos";
import { SeloDaBandeira, SeloDoEmissor } from "./MarcasDeCartao";

export function CartaoDePlastico({ cartao, children }: { cartao: Pick<Cartao, "nome" | "titular" | "emissor" | "bandeira">; children?: ReactNode }) {
  const textos = useTextos();
  const fundo = montarFundoDoEmissor({ emissor: cartao.emissor });
  return (
    <div
      className={`relative flex min-h-36 flex-col justify-between gap-4 overflow-hidden rounded-3xl p-5 shadow-lg shadow-fundo-profundo/50 ${fundo ? "" : classes.cartaoDestaque}`}
      style={fundo}
    >
      <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-texto/10" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {!fundo && <SeloDoEmissor emissor={cartao.emissor} />}
          <div className="min-w-0">
            <p className="truncate text-lg font-bold leading-tight">{cartao.nome}</p>
            <p className="truncate text-sm opacity-80">
              {cartao.emissor !== "outro" && cartao.nome !== textos.cartoes.emissores[cartao.emissor] && `${textos.cartoes.emissores[cartao.emissor]}${textos.formato.separador}`}
              {cartao.titular}
            </p>
          </div>
        </div>
        <SeloDaBandeira bandeira={cartao.bandeira} />
      </div>
      {children && <div className="relative">{children}</div>}
    </div>
  );
}

export function EscolhaDeEmissorEBandeira({
  emissor,
  bandeira,
  aoMudarEmissor,
  aoMudarBandeira,
}: {
  emissor: Emissor;
  bandeira: Bandeira;
  aoMudarEmissor: (emissor: Emissor) => void;
  aoMudarBandeira: (bandeira: Bandeira) => void;
}) {
  const textos = useTextos();
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className={`mb-1.5 ${classes.rotuloDeCampo}`}>{textos.cartoes.rotuloDoEmissor}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {EMISSORES.map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={emissor === opcao}
              onClick={() => aoMudarEmissor(opcao)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-xs font-medium ${emissor === opcao ? "border-destaque bg-destaque-fundo text-texto" : "border-borda bg-superficie text-texto-suave hover:bg-superficie-alta"}`}
            >
              <SeloDoEmissor emissor={opcao} tamanho="pequeno" />
              {textos.cartoes.emissores[opcao]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className={classes.rotuloDeCampo}>
        {textos.cartoes.rotuloDaBandeira}
        <select value={bandeira} onChange={(evento) => aoMudarBandeira(evento.target.value as Bandeira)} className={`${classes.selecao} w-full`}>
          {BANDEIRAS.map((opcao) => (
            <option key={opcao} value={opcao}>
              {textos.cartoes.bandeiras[opcao]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
