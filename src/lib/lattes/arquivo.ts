import { unzipSync } from "fflate";

/** O arquivo exportado pelo Lattes chega como .zip (com curriculo.xml) ou como .xml, em geral em ISO-8859-1. */
export function lerXmlLattes(bytes: Uint8Array): string {
  let xmlBytes = bytes;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const arquivos = unzipSync(bytes);
    const nomeXml = Object.keys(arquivos).find((n) => n.toLowerCase().endsWith(".xml"));
    if (!nomeXml) throw new Error("O .zip não contém um arquivo .xml do Lattes.");
    xmlBytes = arquivos[nomeXml]!;
  }
  const cabecalho = new TextDecoder("ascii").decode(xmlBytes.slice(0, 200));
  const encoding = cabecalho.match(/encoding=["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "utf-8";
  const latin1 = ["iso-8859-1", "latin1", "windows-1252", "iso8859-1"].includes(encoding);
  return new TextDecoder(latin1 ? "windows-1252" : "utf-8").decode(xmlBytes);
}

export function pareceLattes(nomeArquivo: string, bytes: Uint8Array): boolean {
  const nome = nomeArquivo.toLowerCase();
  if (nome.endsWith(".zip")) return true;
  if (!nome.endsWith(".xml")) return false;
  const inicio = new TextDecoder("ascii").decode(bytes.slice(0, 600));
  return inicio.includes("CURRICULO-VITAE");
}
