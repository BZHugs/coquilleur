import { disassembleBytes } from "./capstone.js";
import { assembleCode } from "./keystone.js";
import {
  disasmToAssembly,
  formatCompile,
  parseBase,
  parseBytecodes,
} from "./format.js";
import { renderCfg } from "./graph.js";

export async function compile({ arch, base, asm }) {
  const baseAddress = parseBase(base);
  const bytes = await assembleCode(asm, arch, baseAddress);
  const bytescodes = formatCompile(bytes);
  const disasmRows = await disassembleBytes(bytes, arch, baseAddress);
  const graphSvg = await renderCfg(disasmRows);

  return {
    bytes: bytescodes.bytes,
    bytescodes,
    disasmRows,
    graphSvg,
  };
}

export async function disassemble({ arch, base, bytecodes }) {
  const baseAddress = parseBase(base);
  const bytes = parseBytecodes(bytecodes);
  const disasmRows = await disassembleBytes(bytes, arch, baseAddress);
  const reconstructedAsm = disasmToAssembly(disasmRows);
  const graphSvg = await renderCfg(disasmRows);

  return {
    bytes,
    disasmRows,
    reconstructedAsm,
    graphSvg,
  };
}

