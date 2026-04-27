import {
  Capstone,
  Const,
  loadCapstone as loadCapstoneRuntime,
} from "capstone-wasm";
import { getArchitecture } from "./architectures.js";
import { formatOpcodes, hexAddress, hexByte } from "./format.js";

let capstoneReady = null;

async function ensureCapstone() {
  if (!capstoneReady) {
    capstoneReady = loadCapstoneRuntime({
      locateFile: () => `${import.meta.env.BASE_URL}vendor/capstone.wasm`,
    });
  }
  await capstoneReady;
}

export async function disassembleBytes(bytes, archName, baseAddress) {
  await ensureCapstone();
  const arch = getArchitecture(archName);
  const decoder = new Capstone(arch.capstoneArch, arch.capstoneMode);
  decoder.setOption(Const.CS_OPT_DETAIL, Const.CS_OPT_ON);

  const rows = [];
  let offset = 0;
  try {
    while (offset < bytes.length) {
      const address = Number(baseAddress) + offset;
      const instructions = decoder.disasm(bytes.slice(offset), {
        address,
        count: 1,
      });

      if (instructions.length > 0 && instructions[0].size > 0) {
        const instruction = instructions[0];
        rows.push({
          address,
          addr: hexAddress(address),
          bytes: Array.from(instruction.bytes),
          opcodes: formatOpcodes(instruction.bytes),
          mnemonic: instruction.mnemonic,
          operands: instruction.opStr,
        });
        offset += instruction.size;
        continue;
      }

      rows.push({
        address,
        addr: hexAddress(address),
        bytes: [bytes[offset]],
        opcodes: `${hexByte(bytes[offset])} `,
        mnemonic: ".db",
        operands: `0x${hexByte(bytes[offset])}`,
        data: true,
      });
      offset += 1;
    }
  } finally {
    decoder.close();
  }
  return rows;
}

