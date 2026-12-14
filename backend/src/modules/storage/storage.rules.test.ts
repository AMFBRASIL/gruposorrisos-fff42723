import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildObjectKey, decodeBase64Content, isStorageUse, sanitizeFileName } from "./storage.rules.js";

describe("storage.rules", () => {
  it("aceita usos conhecidos", () => {
    assert.equal(isStorageUse("nfe"), true);
    assert.equal(isStorageUse("outro"), false);
  });

  it("sanitiza nome de arquivo", () => {
    assert.equal(sanitizeFileName("../../nota<xml>.xml"), "nota_xml_.xml");
  });

  it("monta chave com prefixo e uso", () => {
    const key = buildObjectKey("gruposorrisos/", "documentos", "contrato.pdf");
    assert.match(key, /^gruposorrisos\/documentos\/.+-contrato\.pdf$/);
  });

  it("decodifica base64 e rejeita vazio", () => {
    const buf = decodeBase64Content(Buffer.from("ok").toString("base64"));
    assert.equal(buf.toString("utf8"), "ok");
    assert.throws(() => decodeBase64Content(""));
  });
});
