const CHAVE_DA_FAMILIA_ESCOLHIDA = "familiaEscolhida";

export function lerFamiliaEscolhida(): string | null {
  return localStorage.getItem(CHAVE_DA_FAMILIA_ESCOLHIDA);
}

export function guardarFamiliaEscolhida({ familiaId }: { familiaId: string }): void {
  localStorage.setItem(CHAVE_DA_FAMILIA_ESCOLHIDA, familiaId);
}