const PREFIXO_DA_CHAVE = "notificacoesVistas:";

export function lerNotificacoesVistas({ familiaId }: { familiaId: string }): Set<string> {
  try {
    const guardadas = JSON.parse(localStorage.getItem(PREFIXO_DA_CHAVE + familiaId) ?? "[]") as unknown;
    return new Set(Array.isArray(guardadas) ? guardadas.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

export function guardarNotificacoesVistas({ familiaId, ids }: { familiaId: string; ids: string[] }): void {
  localStorage.setItem(PREFIXO_DA_CHAVE + familiaId, JSON.stringify(ids));
}
