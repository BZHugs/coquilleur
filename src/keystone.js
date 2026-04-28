import { getArchitecture } from "./architectures.js";
import { stripAsmComments } from "./format.js";

const KEYSTONE_MAX_ADDRESS = 0xffffffffn;
let keystoneReady = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`impossible de charger ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureKeystone() {
  if (!keystoneReady) {
    keystoneReady = loadScript(`${import.meta.env.BASE_URL}vendor/keystone.min.js`).then(() => {
      if (!window.ks) {
        throw new Error("Keystone.js did not expose the expected global");
      }
      return window.ks;
    });
  }
  return keystoneReady;
}

export async function assembleCode(code, archName, baseAddress) {
  if (baseAddress > KEYSTONE_MAX_ADDRESS) {
    throw new Error("Keystone.js supports base addresses up to 0xffffffff");
  }

  const ks = await ensureKeystone();
  const arch = getArchitecture(archName);
  const assembler = new ks.Keystone(arch.keystoneArch, arch.keystoneMode);
  let result;
  try {
    if (archName === "x86" || archName === "x86_64") {
      assembler.option(ks.OPT_SYNTAX, ks.OPT_SYNTAX_INTEL);
    }
    result = assembler.asm(stripAsmComments(code), Number(baseAddress));
    if (result.failed) {
      throw new Error(ks.strerror(assembler.errno()));
    }
  } finally {
    assembler.close();
  }

  return new Uint8Array(result.mc);
}
