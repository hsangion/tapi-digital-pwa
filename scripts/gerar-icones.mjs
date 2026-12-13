// Gera os ícones do PWA a partir do símbolo MS oficial (public/brand/logo-ms-simbolo.png),
// centralizado sobre fundo preto.
// Uso: node scripts/gerar-icones.mjs
// Para melhor nitidez, troque o PNG por uma versão maior (1024 px ou mais) ou vetorial.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const SIMBOLO = "public/brand/logo-ms-simbolo.png";

async function icone(arquivo, tamanho, ocupacao) {
  const lado = Math.round(tamanho * ocupacao);
  const simbolo = await sharp(SIMBOLO)
    .resize(lado, lado, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "lanczos3" })
    .toBuffer();
  await sharp({ create: { width: tamanho, height: tamanho, channels: 4, background: "#000000" } })
    .composite([{ input: simbolo, gravity: "center" }])
    .png()
    .toFile(arquivo);
  console.log("ok", arquivo);
}

await mkdir("public/icons", { recursive: true });
await icone("public/icons/icon-192.png", 192, 0.8);
await icone("public/icons/icon-512.png", 512, 0.8);
await icone("public/icons/icon-maskable-512.png", 512, 0.6); // área segura do ícone adaptável
await icone("public/icons/apple-touch-icon.png", 180, 0.78);
await icone("src/app/icon.png", 32, 0.94);
