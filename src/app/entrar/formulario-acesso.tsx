"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Etapa = "email" | "codigo";

function mensagemDeErro(mensagem: string) {
  if (/signups? not allowed|user not found/i.test(mensagem)) {
    return "Este e-mail ainda não tem acesso à MS Digital. Confira se é o mesmo e-mail da compra ou fale com seu professor.";
  }
  if (/rate limit|security purposes/i.test(mensagem)) {
    return "Você pediu vários acessos seguidos. Aguarde um minuto e tente de novo.";
  }
  if (/expired|invalid/i.test(mensagem)) {
    return "Código inválido ou vencido. Peça um novo.";
  }
  return "Não foi possível continuar agora. Tente de novo em instantes.";
}

export function FormularioAcesso() {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>("email");
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [mostrarCodigo, setMostrarCodigo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const searchParams = useSearchParams();
  const [erro, setErro] = useState<string | null>(() =>
    searchParams.get("erro") === "link"
      ? "Este link de acesso venceu ou já foi usado. Peça um novo abaixo."
      : null,
  );

  async function enviarAcesso(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        // No piloto, só entra quem já foi cadastrado (pela Hotmart a partir do incremento 2).
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/hoje`,
      },
    });
    setEnviando(false);
    if (error) {
      setErro(mensagemDeErro(error.message));
      return;
    }
    setEtapa("codigo");
  }

  async function confirmarCodigo(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: codigo.trim(),
      type: "email",
    });
    if (error) {
      setEnviando(false);
      setErro(mensagemDeErro(error.message));
      return;
    }
    router.replace("/hoje");
    router.refresh();
  }

  if (etapa === "codigo") {
    return (
      <form onSubmit={confirmarCodigo} className="flex flex-col gap-4">
        <div className="cartao">
          <p className="font-semibold">Confira seu e-mail</p>
          <p className="mt-1 text-neutral-300">
            Enviamos um link de acesso para <strong>{email}</strong>. Abra o
            e-mail neste aparelho e toque no link para entrar.
          </p>
          <p className="mt-3 text-sm text-neutral-400">
            Não chegou? Olhe a caixa de spam ou aguarde um minuto.
          </p>
        </div>
        {!mostrarCodigo ? (
          <button
            type="button"
            className="min-h-11 text-sm text-neutral-300 underline"
            onClick={() => setMostrarCodigo(true)}
          >
            O e-mail trouxe um código? Digite aqui
          </button>
        ) : (
          <>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Código de acesso</span>
              <input
                className="campo text-center text-2xl tracking-[0.4em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                maxLength={10}
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
              />
            </label>
            {erro && (
              <p role="alert" className="text-sm text-[#f4c0af]">
                {erro}
              </p>
            )}
            <button type="submit" className="botao-primario" disabled={enviando}>
              {enviando ? "Entrando…" : "Entrar com o código"}
            </button>
          </>
        )}
        <button
          type="button"
          className="min-h-11 text-sm text-neutral-300 underline"
          onClick={() => {
            setEtapa("email");
            setCodigo("");
            setMostrarCodigo(false);
            setErro(null);
          }}
        >
          Usar outro e-mail
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={enviarAcesso} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">E-mail</span>
        <input
          className="campo"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@exemplo.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {erro && (
        <p role="alert" className="text-sm text-[#f4c0af]">
          {erro}
        </p>
      )}
      <button type="submit" className="botao-primario" disabled={enviando}>
        {enviando ? "Enviando…" : "Receber link de acesso"}
      </button>
      <p className="text-center text-sm text-neutral-400">
        Ainda não é aluno? As inscrições da MS Digital abrem em breve.
      </p>
    </form>
  );
}
