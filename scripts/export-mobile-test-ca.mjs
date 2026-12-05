import { X509Certificate } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { pathToFileURL } from "node:url";

/** Export only the public, matching laboratory CA; never read a private key. */
export function exportMobileTestCa({ certificatePath, rootPath, host, outputPath }) {
  if (!certificatePath || !rootPath || !host || !outputPath)
    throw new Error("Informe o certificado ativo, CA publica, host canonico e arquivo de saida.");
  const pem = readFileSync(rootPath, "utf8").trim();
  if (!/^-----BEGIN CERTIFICATE-----\s+[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----$/.test(pem))
    throw new Error("A CA deve conter exatamente um certificado publico PEM, sem chave privada.");
  const root = new X509Certificate(pem);
  const leaf = new X509Certificate(readFileSync(certificatePath));
  const now = Date.now();
  for (const cert of [root, leaf]) {
    if (now < Date.parse(cert.validFrom) || now > Date.parse(cert.validTo))
      throw new Error("Certificado ou CA fora da validade.");
  }
  if (!root.ca || root.subject !== root.issuer || !root.verify(root.publicKey))
    throw new Error("Arquivo informado nao e uma CA raiz autoassinada.");
  if (leaf.ca || !leaf.checkIssued(root) || !leaf.verify(root.publicKey))
    throw new Error("A CA informada nao emitiu o certificado ANDON configurado.");
  const matchingHost = isIP(host) ? leaf.checkIP(host) : leaf.checkHost(host, { subject: "never", wildcards: false });
  if (!matchingHost) throw new Error("O SAN do certificado nao contempla o host HTTPS configurado.");
  // DER .cer is accepted by mobile certificate installers. Exclusive create:
  // no overwrite, no PEM/key copying, no automatic publication or trust.
  writeFileSync(outputPath, root.raw, { flag: "wx", mode: 0o600 });
  return { host, fingerprint256: root.fingerprint256, subject: root.subject, outputPath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [certificatePath, rootPath, host, outputPath] = process.argv.slice(2);
    const result = exportMobileTestCa({ certificatePath, rootPath, host, outputPath });
    console.log("CA publica de laboratorio exportada: " + result.outputPath);
    console.log("Host HTTPS conferido: " + result.host);
    console.log("SHA-256 da CA (compare por canal confiavel): " + result.fingerprint256);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
