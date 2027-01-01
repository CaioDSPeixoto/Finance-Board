import { useRadical } from "../componentes/Radical";
const reacoes = {
  livro: "0% 0%", selo: "100% 0%", muda: "0% 100%", recibo: "100% 100%",
};
const posicoes = {
  ...reacoes,
  brilho:"0% 0%", atenta:"0% 100%",
  festa: "0% 0%",
  preocupada: "100% 0%",
  pensando: "0% 100%",
  feliz: "100% 100%",
};
export type Expressao = "novidades" | "oi" | keyof typeof posicoes;

export function ExpressaoDaCaju({ tipo, grande = false, pequena = false }: { tipo: Expressao; grande?: boolean; pequena?: boolean }) {
  const tamanho = pequena ? "h-10 w-10" : grande ? "h-32 w-32" : "h-16 w-16";
  if (useRadical()) {
    const arte = ["festa","selo","brilho","feliz","muda"].includes(tipo) ? "trofeu" :
      ["novidades","livro","recibo"].includes(tipo) ? "aviso" : tipo === "oi" || tipo === "pensando" ? "deboche" : "brava";
    return <img alt="" src={"/caju-"+arte+".png"} className={tamanho+" shrink-0 object-contain"+(tipo==="festa"?" caju-festa":"")}/>;
  }
  if (tipo === "novidades") return <img src="/caju-novidades.png" className={tamanho + " shrink-0 object-contain"} alt="" />;
  if (tipo === "oi") return <img src="/caju-192.png" className={tamanho + " shrink-0"} alt="" />;
  if(tipo==="brilho" || tipo==="atenta") return <span aria-hidden className={tamanho+" relative block shrink-0 caju-"+tipo}>
    <span className="caju-expressao block h-full w-full" style={{backgroundPosition:posicoes[tipo]}}/>
    <span className="absolute -top-1 right-0 text-xl font-black text-destaque-claro">{tipo==="brilho"?"✨":"?"}</span>
  </span>;
  return <span aria-hidden className={tamanho + " block shrink-0 caju-expressao " + (tipo === "festa" ? "caju-festa" : "")}
    style={{ backgroundImage: tipo in reacoes ? "url(/caju-reacoes.png)" : undefined, backgroundPosition: posicoes[tipo] }} />;
}
