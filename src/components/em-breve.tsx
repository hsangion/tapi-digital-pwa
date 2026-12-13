export function EmBreve({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main>
      <h1 className="titulo-tela text-3xl">{titulo}</h1>
      <div className="cartao mt-6">
        <p className="text-neutral-300">{texto}</p>
      </div>
    </main>
  );
}
