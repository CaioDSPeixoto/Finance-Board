import { useEffect, useState } from "react";

export function EstadoDaRede() {
  const [offline, definir] = useState(!navigator.onLine);
  useEffect(() => {
    const atualizar = () => definir(!navigator.onLine);
    window.addEventListener("online", atualizar);
    window.addEventListener("offline", atualizar);
    return () => {
      window.removeEventListener("online", atualizar);
      window.removeEventListener("offline", atualizar);
    };
  }, []);
  if (!offline) return null;
  return <div role="status" className="bg-superficie-alta px-4 py-2 text-center text-sm text-texto">
    Sem conexão. Dados podem estar desatualizados. Confira os lançamentos antes de tentar salvar novamente.
  </div>;
}
