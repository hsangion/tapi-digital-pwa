// Gera os ícones provisórios do PWA (monograma "MS" dourado sobre preto).
// Uso: node scripts/gerar-icones.mjs
// Quando o logo oficial chegar, troque o SVG abaixo pelo arquivo do logo.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const svg = (tamanho, margem) => {
  const r = tamanho / 2 - margem;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${tamanho}" height="${tamanho}">
  <rect width="100%" height="100%" fill="#000000"/>
  <circle cx="${tamanho / 2}" cy="${tamanho / 2}" r="${r}" fill="none" stroke="#9F752D" stroke-width="${tamanho * 0.025}"/>
  <text x="50%" y="${tamanho / 2 + r * 0.26}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="${r * 0.78}" fill="#9F752D">MS</text>
</svg>`);
};

await mkdir("public/icons", { recursive: true });
const saidas = [
  ["public/icons/icon-192.png", 192, 192 * 0.08],
  ["public/icons/icon-512.png", 512, 512 * 0.08],
  ["public/icons/icon-maskable-512.png", 512, 512 * 0.2],
  ["public/icons/apple-touch-icon.png", 180, 180 * 0.12],
];
for (const [arquivo, tamanho, margem] of saidas) {
  await sharp(svg(tamanho, margem)).png().toFile(arquivo);
  console.log("ok", arquivo);
}
await sharp(svg(48, 3)).resize(32, 32).png().toFile("src/app/icon.png");
