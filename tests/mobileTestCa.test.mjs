import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { exportMobileTestCa } from "../scripts/export-mobile-test-ca.mjs";

test("MOB 2.1: only a valid matching public CA may be exported for a canonical LAN host", () => {
  const dir = mkdtempSync(join(tmpdir(), "andon-ca-test-"));
  try {
    const run = (...args) => execFileSync("openssl", args, { cwd: dir, stdio: "pipe" });
    for (const root of ["root", "other"]) {
      run("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=ANDON Test CA",
        "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign,cRLSign",
        "-keyout", root + ".key", "-out", root + ".pem");
    }
    run("req", "-new", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=andon.test", "-keyout", "leaf.key", "-out", "leaf.csr");
    writeFileSync(join(dir,"extensions.cnf"), "basicConstraints=critical,CA:FALSE\nsubjectAltName=DNS:andon.test,IP:192.168.68.100\nextendedKeyUsage=serverAuth\n");
    run("x509", "-req", "-in", "leaf.csr", "-CA", "root.pem", "-CAkey", "root.key", "-CAcreateserial",
      "-days", "1", "-extfile", "extensions.cnf", "-out", "leaf.pem");
    const opts = { certificatePath: join(dir,"leaf.pem"), rootPath: join(dir,"root.pem"),
      host:"192.168.68.100", outputPath:join(dir,"mobile.cer") };
    const result = exportMobileTestCa(opts);
    const actual = new X509Certificate(readFileSync(opts.outputPath));
    assert.equal(actual.fingerprint256, result.fingerprint256);
    assert.equal(actual.fingerprint256, new X509Certificate(readFileSync(opts.rootPath)).fingerprint256);
    assert.ok(actual.ca);
    assert.throws(() => exportMobileTestCa(opts), /EEXIST/);
    const denied = join(dir, "denied.cer");
    assert.throws(() => exportMobileTestCa({...opts,outputPath:denied,host:"192.168.68.101"}), /SAN/);
    assert.throws(() => exportMobileTestCa({...opts,outputPath:denied,rootPath:join(dir,"other.pem")}), /nao emitiu/);
    assert.throws(() => exportMobileTestCa({...opts,outputPath:denied,rootPath:join(dir,"root.key")}), /certificado publico/);
    assert.throws(() => exportMobileTestCa({...opts,outputPath:denied,rootPath:join(dir,"leaf.pem")}), /CA raiz/);
    assert.ok(!existsSync(denied));
    const dns = exportMobileTestCa({...opts,host:"andon.test",outputPath:join(dir,"dns.cer")});
    assert.equal(dns.fingerprint256,result.fingerprint256);
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
