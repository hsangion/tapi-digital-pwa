/** Boas-vindas e diagnóstico: telas de leitura e escrita, no modo claro e sem a barra inferior. */
export default function LayoutJornada({ children }: LayoutProps<"/">) {
  return (
    <div className="tema-claro flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
