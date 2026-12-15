import { Suspense } from "react";
import { BarraCarregando, BarraInferior } from "@/components/barra-inferior";
import { SeletorModo } from "@/components/seletor-modo";
import { getUsuarioAtual } from "@/lib/auth";

export default function LayoutAluno({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
        <Suspense>
          <Modo />
        </Suspense>
        {children}
      </div>
      <Suspense fallback={<BarraCarregando />}>
        <BarraComPapel />
      </Suspense>
    </>
  );
}

/** Seletor "Minha jornada" / "Meus alunos", só para quem é aluno e equipe ao mesmo tempo. */
async function Modo() {
  const usuario = await getUsuarioAtual();
  return usuario.podeTrocarModo ? <SeletorModo modo={usuario.modo} /> : null;
}

async function BarraComPapel() {
  const usuario = await getUsuarioAtual();
  return <BarraInferior equipe={usuario.papel !== "aluno"} />;
}
