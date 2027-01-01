import { Fala } from "../componentes/Radical";
import { useTextos } from "../textos";
import { ExpressaoDaCaju } from "./ExpressaoDaCaju";

export function CarregamentoCaju({ modo }: { modo: "inicio" | "lista" | "plano" }) {
  const { geral } = useTextos();
  const inicio = modo === "inicio";
  return (
    <div role="status" className={"caju-carrega flex items-center justify-center gap-3 " +
      (inicio ? "min-h-dvh flex-col" : "min-h-20")} data-cena={modo}>
      <div aria-hidden="true" className="relative">
        <div className="caju-personagem">
          <ExpressaoDaCaju grande={inicio} tipo={inicio ? "oi" : modo === "plano" ? "muda" : "recibo"} />
        </div>
        <span className="caju-sombra" />
        {inicio && <><span className="caju-brilho" /><span className="caju-brilho" /></>}
      </div>
      <div className="grid gap-2">
        <span className="text-sm font-semibold"><Fala tom="espera" normal={geral.carregando}/></span>
        <div aria-hidden="true" className="caju-indicador"><i /><i /><i /><i /><i /></div>
      </div>
    </div>
  );
}
