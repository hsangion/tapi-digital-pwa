import { Suspense } from "react";
import { BarraCarregando, BarraInferior } from "@/components/barra-inferior";
import { getUsuarioAtual } from "@/lib/auth";

export default function LayoutAluno({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
        {children}
      </div>
      <Suspense fallback={<BarraCarregando />}>
        <BarraComPapel />
      </Suspense>
    </>
  );
}

async function BarraComPapel() {
  const usuario = await getUsuarioAtual();
  return <BarraInferior equipe={usuario.papel !== "aluno"} />;
}
