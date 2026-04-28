import { Const } from "capstone-wasm";

export const ARCHITECTURES = {
  x86_64: {
    label: "x86_64",
    capstoneArch: Const.CS_ARCH_X86,
    capstoneMode: Const.CS_MODE_64,
    keystoneArch: 4,
    keystoneMode: 8,
    codeMirrorMode: "asm64",
  },
  x86: {
    label: "x86",
    capstoneArch: Const.CS_ARCH_X86,
    capstoneMode: Const.CS_MODE_32,
    keystoneArch: 4,
    keystoneMode: 4,
    codeMirrorMode: "asm86",
  },
  arm: {
    label: "arm",
    capstoneArch: Const.CS_ARCH_ARM,
    capstoneMode: Const.CS_MODE_ARM,
    keystoneArch: 1,
    keystoneMode: 1,
    codeMirrorMode: "asmarm",
  },
  aarch64: {
    label: "aarch64",
    capstoneArch: Const.CS_ARCH_ARM64,
    capstoneMode: Const.CS_MODE_LITTLE_ENDIAN,
    keystoneArch: 2,
    keystoneMode: 0,
    codeMirrorMode: "asmaarch64",
  },
};

export function getArchitecture(name) {
  const architecture = ARCHITECTURES[name];
  if (!architecture) {
    throw new Error("architecture invalide");
  }
  return architecture;
}
