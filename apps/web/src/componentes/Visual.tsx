import { CarregamentoCaju } from "./CarregamentoCaju";
import type { ReactNode } from "react";
import { useValoresOcultos } from "../api/usuario";
import { classes } from "../tema/classes";
import { useTextos } from "../textos";
import { Icone, type NomeDoIcone } from "./Icone";

export type TomVisual = "destaque" | "sucesso" | "aviso" | "perigo" | "neutro";

const CLASSES_DO_TOM: Record<TomVisual, string> = {
  destaque: "bg-destaque-fundo text-destaque-claro",
  sucesso: "bg-sucesso-fundo text-sucesso",
  aviso: "bg-aviso-fundo text-aviso",
  perigo: "bg-perigo-fundo text-perigo",
  neutro: "bg-superficie-alta text-texto-suave",
};

const CLASSES_DA_BARRA: Record<TomVisual, string> = {
  destaque: "bg-destaque-claro",
  sucesso: "bg-sucesso",
  aviso: "bg-aviso",
  perigo: "bg-perigo",
  neutro: "bg-texto-suave",
};

export function IconeEmCirculo({ icone, tom, tamanho = "normal" }: { icone: NomeDoIcone; tom: TomVisual; tamanho?: "normal" | "pequeno" }) {
  const dimensao = tamanho === "pequeno" ? "h-9 w-9 rounded-xl" : "h-11 w-11 rounded-2xl";
  return (
    <span className={`flex shrink-0 items-center justify-center ${dimensao} ${CLASSES_DO_TOM[tom]}`}>
      <Icone nome={icone} tamanho={tamanho === "pequeno" ? 18 : 22} />
    </span>
  );
}

export function BarraDeProgresso({ parte, total, tom, rotulo }: { parte: number; total: number; tom: TomVisual; rotulo: string }) {
  const percentual = total > 0 ? Math.min(100, Math.max(0, (parte / total) * 100)) : 0;
  const ocultos = useValoresOcultos();
  return (
    <div
      role="progressbar"
      aria-label={ocultos ? undefined : rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percentual)}
      className="h-2 overflow-hidden rounded-full bg-superficie-alta"
    >
      <div className={`h-full rounded-full ${CLASSES_DA_BARRA[tom]}`} style={{ width: `${percentual}%` }} />
    </div>
  );
}

export function EstadoVazio({ icone, titulo, texto, acao }: { icone: NomeDoIcone; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-borda px-4 py-8 text-center">
      <IconeEmCirculo icone={icone} tom="neutro" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{titulo}</p>
        {texto && <p className={`${classes.textoSuave} max-w-sm`}>{texto}</p>}
      </div>
      {acao}
    </div>
  );
}

export function EstadoDeErro({ mensagem, aoTentarDeNovo }: { mensagem: string; aoTentarDeNovo?: () => void }) {
  const textos = useTextos();
  return (
    <div role="alert" className={`${classes.alertaDeErro} items-center justify-between`}>
      <span className="flex items-start gap-2">
        <Icone nome="alerta" tamanho={18} />
        <span>{mensagem}</span>
      </span>
      {aoTentarDeNovo && (
        <button type="button" onClick={aoTentarDeNovo} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 font-semibold underline-offset-2 hover:underline">
          <Icone nome="atualizar" tamanho={16} />
          {textos.geral.tentarDeNovo}
        </button>
      )}
    </div>
  );
}

export function EsqueletoDeLista({ linhas = 3 }: { linhas?: number }) {
  const textos = useTextos();
  return (
    <div className="flex flex-col gap-2">
      {linhas === 1 && <span role="status" className="sr-only">{textos.geral.carregando}</span>}
      {linhas > 1 && <CarregamentoCaju modo="lista" />}
      {Array.from({ length: Math.max(1, linhas - 1) }, (_, indice) => (
        <div key={indice} className="caju-esqueleto h-16 rounded-2xl bg-superficie" />
      ))}
    </div>
  );
}

export function Secao({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className={classes.tituloDaSecao}>{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}
