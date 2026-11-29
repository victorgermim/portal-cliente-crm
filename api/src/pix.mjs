// Pix "copia e cola" estático (BR Code do Banco Central) com valor e identificador da fatura.
// Funciona com qualquer banco, sem gateway: o dinheiro cai direto na chave definida em PIX_CHAVE.

const campo = (id, valor) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

// Nome e cidade vão sem acento e em maiúsculas, como os bancos esperam.
const limpa = (t, max) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().trim().slice(0, max);

function crc16(texto) {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, "utf8")) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export const pixConfigurado = () => !!(process.env.PIX_CHAVE && process.env.PIX_NOME && process.env.PIX_CIDADE);

/** Código copia e cola para `valor` reais; `txid` aparece no extrato para achar o pagamento. */
export function codigoPix(valor, txid) {
  if (!pixConfigurado()) return null;
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", process.env.PIX_CHAVE.trim());
  const id = String(txid).replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const corpo =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", Number(valor).toFixed(2)) +
    campo("58", "BR") +
    campo("59", limpa(process.env.PIX_NOME, 25)) +
    campo("60", limpa(process.env.PIX_CIDADE, 15)) +
    campo("62", campo("05", id)) +
    "6304";
  return corpo + crc16(corpo);
}
