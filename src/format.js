const BAD_CHARS = new Set(["00", "0a"]);

export function hexByte(value) {
  return Number(value).toString(16).padStart(2, "0");
}

export function hexAddress(value) {
  return `0x${Number(value).toString(16)}`;
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function parseBase(raw) {
  const value = String(raw ?? "").trim();
  if (!value) {
    throw new Error("base invalide");
  }
  const base = value.toLowerCase().startsWith("0x")
    ? BigInt(value)
    : BigInt(`0x${value}`);
  if (base < 0n) {
    throw new Error("la base ne peut pas être négative");
  }
  if (base > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("la base est trop grande pour le désassemblage navigateur");
  }
  return base;
}

export function pointerToEscaped(lines) {
  const bytes = [];
  for (const line of lines) {
    const text = line.trim();
    if (!text) {
      continue;
    }
    let value = BigInt(text);
    for (let index = 0; index < 8; index += 1) {
      bytes.push(Number((value >> BigInt(index * 8)) & 0xffn));
    }
  }
  return bytesToEscaped(bytes);
}

export function bytesToEscaped(bytes) {
  return Array.from(bytes, (byte) => `\\x${hexByte(byte)}`).join("");
}

export function parseBytecodes(raw) {
  const input = String(raw ?? "").trim();
  if (!input) {
    throw new Error("aucun bytecode");
  }
  if (input.startsWith("0x")) {
    return parseBytecodes(pointerToEscaped(input.split(/\s+/)));
  }

  const bytes = [];
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];
    if (char === "\\" && next === "x") {
      const hex = input.slice(index + 2, index + 4);
      if (!/^[0-9a-f]{2}$/i.test(hex)) {
        throw new Error(`séquence d’octet invalide \\x${hex}`);
      }
      bytes.push(Number.parseInt(hex, 16));
      index += 3;
      continue;
    }
    if (/\s/.test(char)) {
      continue;
    }
    if (/^[0-9a-f]{2}$/i.test(input.slice(index, index + 2))) {
      bytes.push(Number.parseInt(input.slice(index, index + 2), 16));
      index += 1;
      continue;
    }
    bytes.push(char.charCodeAt(0) & 0xff);
  }
  return new Uint8Array(bytes);
}

export function formatOpcodes(bytes) {
  const out = [];
  for (let index = 0; index < bytes.length && index < 4; index += 1) {
    out.push(hexByte(bytes[index]));
  }
  return `${out.join(" ")}${bytes.length > 4 ? " ..." : out.length ? " " : ""}`;
}

export function stripAsmComments(code) {
  return `${String(code ?? "")}\n`.replace(/;.+\n/g, "\n");
}

export function computeStats(bytes) {
  const rawBytes = Array.from(bytes);
  const n = rawBytes.length;
  const freq = new Uint32Array(256);
  for (const byte of rawBytes) freq[byte]++;
  const badBytes = freq[0x00] + freq[0x0a];
  const uniqueBytes = Array.from(freq).filter((c) => c > 0).length;
  let entropy = 0;
  if (n > 0) {
    for (const count of freq) {
      if (count === 0) continue;
      const p = count / n;
      entropy -= p * Math.log2(p);
    }
  }
  return { total: n, badBytes, uniqueBytes, entropy: Math.round(entropy * 100) / 100 };
}

export function formatCompile(bytes) {
  const rawBytes = Array.from(bytes);
  const escapedRaw = bytesToEscaped(rawBytes);
  const arrayRaw = rawBytes.map((byte) => `0x${hexByte(byte)}`).join(", ");
  const escapedHtml = rawBytes
    .map((byte) => {
      const hex = hexByte(byte);
      return BAD_CHARS.has(hex)
        ? `<b id="bad">\\x${hex}</b>`
        : `\\x${hex}`;
    })
    .join("");
  const arrayHtml = `{${rawBytes
    .map((byte) => {
      const hex = hexByte(byte);
      return BAD_CHARS.has(hex)
        ? `<b id="bad">0x${hex}</b>`
        : `0x${hex}`;
    })
    .join(", ")}}`;

  const padding = 8 - (rawBytes.length % 8);
  const padded = rawBytes.concat(new Array(padding).fill(0));
  const floats = [];
  for (let index = 0; index < padded.length; index += 8) {
    const chunk = padded.slice(index, index + 8).reverse();
    const buffer = new ArrayBuffer(8);
    const view = new DataView(buffer);
    chunk.forEach((byte, byteIndex) => view.setUint8(byteIndex, byte));
    floats.push(view.getFloat64(0, true));
  }

  const python = `b"${escapedRaw}"`;
  const c = `unsigned char sc[] = { ${arrayRaw} };`;

  return {
    bytes: new Uint8Array(rawBytes),
    size: rawBytes.length,
    escapedRaw,
    escapedHtml,
    arrayRaw,
    arrayHtml,
    floats: `[${floats.join(", ")}]`,
    python,
    c,
  };
}

export function disasmToAssembly(rows) {
  const mutable = rows.map((row) => ({ ...row }));
  const byAddress = new Map(mutable.map((row) => [row.addr, row]));
  let labelCount = 0;
  for (const row of mutable) {
    if (byAddress.has(row.operands)) {
      const label = `label_${labelCount}`;
      byAddress.get(row.operands).label = `${label}:`;
      row.operands = label;
      labelCount += 1;
    }
  }

  const assembly = [];
  for (const row of mutable) {
    if (row.label) {
      assembly.push(row.label);
    }
    assembly.push(`${row.mnemonic}${row.operands ? ` ${row.operands}` : ""}`);
  }
  return assembly.join("\r\n");
}
