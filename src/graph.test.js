import { describe, expect, it } from "vitest";
import { buildCfgDot } from "./graph.js";

describe("cfg graph", () => {
  it("creates branch and fallthrough edges", () => {
    const dot = buildCfgDot([
      { address: 0, addr: "0x0", mnemonic: "cmp", operands: "rax, rsi" },
      { address: 3, addr: "0x3", mnemonic: "jne", operands: "0x8" },
      { address: 5, addr: "0x5", mnemonic: "mov", operands: "rax, 1" },
      { address: 8, addr: "0x8", mnemonic: "ret", operands: "" },
    ]);

    expect(dot).toContain("digraph cfg");
    expect(dot).toContain('label="branch"');
    expect(dot).toContain('label="fallthrough"');
  });

  it("keeps graphviz line-break escapes active inside block labels", () => {
    const dot = buildCfgDot([
      { address: 0, addr: "0x0", mnemonic: "xor", operands: "rdx, rdx" },
      { address: 3, addr: "0x3", mnemonic: "movabs", operands: "rbx, 0x2f2f62696e2f7368" },
      { address: 13, addr: "0xd", mnemonic: "shr", operands: "rbx, 8" },
    ]);

    expect(dot).toContain("0x0: xor rdx, rdx\\l0x3: movabs");
    expect(dot).not.toContain("rdx, rdx\\\\l0x3");
  });
});
