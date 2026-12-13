import { BarraInferior } from "@/components/barra-inferior";

export default function LayoutAluno({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="mx-auto w-full max-w-lg flex-1 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-28">
        {children}
      </div>
      <BarraInferior />
    </>
  );
}
