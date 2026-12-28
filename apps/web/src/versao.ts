import releases from "./releases.json";

export const versao = releases[0]!.versao;
const memoria = new Set<string>();
export function marcador(uid: string, tipo: "lida" | "anunciada", marcar = false) {
  const chave = "caju:release:" + uid + ":" + tipo;
  if (marcar) memoria.add(chave);
  try {
    if (marcar) localStorage.setItem(chave, versao);
    return memoria.has(chave) || localStorage.getItem(chave) === versao;
  } catch {
    return memoria.has(chave);
  }
}
