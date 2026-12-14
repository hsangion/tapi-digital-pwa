"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/hoje", rotulo: "Hoje", icone: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
  { href: "/treino", rotulo: "Treino", icone: "M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" },
  { href: "/diario", rotulo: "Diário", icone: "M6 3h11a2 2 0 012 2v16H7a2 2 0 01-2-2V4a1 1 0 011-1zM9 8h6M9 12h6" },
  { href: "/evolucao", rotulo: "Evolução", icone: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/perfil", rotulo: "Perfil", icone: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" },
];

const TURMAS = {
  href: "/turmas",
  rotulo: "Turmas",
  icone: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20a7 7 0 0114 0M16 4.5a3.5 3.5 0 010 6.5M18 14a7 7 0 014 6",
};

/**
 * Barra inferior fixa: Hoje, Treino, Diário, Evolução e Perfil.
 * Para professor e admin, Turmas entra no lugar de Evolução.
 */
export function BarraInferior({ equipe = false }: { equipe?: boolean }) {
  const pathname = usePathname();
  return <Barra equipe={equipe} pathname={pathname} />;
}

/** Mesma barra, sem item marcado, enquanto o papel do usuário carrega. */
export function BarraCarregando() {
  return <Barra equipe={false} pathname="" />;
}

function Barra({ equipe, pathname }: { equipe: boolean; pathname: string }) {
  const itens = equipe ? ITENS.map((item) => (item.href === "/evolucao" ? TURMAS : item)) : ITENS;
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-grafite bg-preto pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-lg">
        {itens.map((item) => {
          const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  ativo ? "text-dourado" : "text-neutral-400"
                }`}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={item.icone} />
                </svg>
                {item.rotulo}
                <span className={`h-0.5 w-6 rounded ${ativo ? "bg-dourado" : "bg-transparent"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
