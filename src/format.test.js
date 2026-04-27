import { describe, expect, it } from "vitest";
import {
  bytesToEscaped,
  disasmToAssembly,
  formatCompile,
  parseBase,
  parseBytecodes,
  pointerToEscaped,
  stripAsmComments,
} from "./format.js";

describe("format helpers", () => {
  it("parses hexadecimal bases", () => {
    expect(parseBase("0").toString()).toBe("0");
    expect(parseBase("1000").toString()).toBe("4096");
    expect(parseBase("0x1000").toString()).toBe("4096");
  });

  it("parses escaped bytecode and compact hex", () => {
    expect(Array.from(parseBytecodes("\\x50\\x5e"))).toEqual([0x50, 0x5e]);
    expect(Array.from(parseBytecodes("50 5e"))).toEqual([0x50, 0x5e]);
  });

  it("converts leaked pointers to little endian escaped bytes", () => {
    expect(pointerToEscaped(["0x1122334455667788"])).toBe(
      "\\x88\\x77\\x66\\x55\\x44\\x33\\x22\\x11",
    );
    expect(bytesToEscaped(parseBytecodes("0x1122334455667788"))).toBe(
      "\\x88\\x77\\x66\\x55\\x44\\x33\\x22\\x11",
    );
  });

  it("formats bad chars and arrays", () => {
    const out = formatCompile(new Uint8Array([0x90, 0x00, 0x0a]));
    expect(out.size).toBe(3);
    expect(out.escapedRaw).toBe("\\x90\\x00\\x0a");
    expect(out.escapedHtml).toContain('id="bad"');
    expect(out.arrayRaw).toBe("0x90, 0x00, 0x0a");
  });

  it("removes semicolon comments from assembly", () => {
    expect(stripAsmComments("mov rax, 1 ; comment\nret")).toBe("mov rax, 1 \nret\n");
  });

  it("reconstructs labels for direct address operands", () => {
    const rows = [
      { addr: "0x0", mnemonic: "jmp", operands: "0x2" },
      { addr: "0x2", mnemonic: "ret", operands: "" },
    ];
    expect(disasmToAssembly(rows)).toBe("jmp label_0\r\nlabel_0:\r\nret");
  });
});

