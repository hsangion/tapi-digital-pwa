import Image from "next/image";
import logoCompleto from "../../public/brand/logo-ms-completo.png";
import simbolo from "../../public/brand/logo-ms-simbolo.png";

/** Símbolo MS da Academia Movimento e Saúde Integrada (sem o nome). */
export function Logo({ tamanho = 96 }: { tamanho?: number }) {
  return (
    <Image
      src={simbolo}
      alt="Movimento e Saúde Integrada"
      width={Math.round(tamanho * (simbolo.width / simbolo.height))}
      height={tamanho}
      priority
    />
  );
}

/** Logo completo: símbolo MS e "Movimento e Saúde Integrada". Usar sobre fundo preto. */
export function LogoCompleto({ largura = 260 }: { largura?: number }) {
  return (
    <Image
      src={logoCompleto}
      alt="Movimento e Saúde Integrada"
      width={largura}
      height={Math.round(largura * (logoCompleto.height / logoCompleto.width))}
      priority
    />
  );
}
