import "./styles.css";
import { ARCHITECTURES } from "./architectures.js";
import { compile, disassemble } from "./engine.js";
import { escapeHtml, computeStats } from "./format.js";
import { SHELLCODES } from "./shellcodes.js";

const DEFAULT_BYTES =
  "\\x50\\x5e\\x48\\x39\\xf0\\x75\\x09\\x48\\xc7\\xc0\\x01\\x00\\x00\\x00\\xeb\\x07\\x48\\xc7\\xc0\\x00\\x00\\x00\\x00\\xc3";

const app = document.querySelector("#app");

app.innerHTML = `
  <main id="content">
    <header id="logo">
      <img src="${import.meta.env.BASE_URL}assets/coquillage.png" alt="Coquilleur" />
      <button id="dark-toggle" type="button" aria-label="Basculer le thème sombre">🌙</button>
    </header>

    <p id="status" role="status"></p>
    <p id="error" role="alert"></p>

    <section id="forms">
      <form id="compile-form">
        <textarea id="code" name="asm" spellcheck="false"></textarea>
        <div class="toolbar">
          <label>Base: <input type="text" name="base" value="0" /></label>
          <label>Shellcodes: <select id="shellcodes" name="shellcodes"></select></label>
          <fieldset>
            ${renderArchRadios("compile-arch")}
          </fieldset>
          <button type="button" id="share-btn">Partager</button>
          <button type="submit" class="btn-primary">Encoquiller</button>
        </div>
      </form>

      <hr />

      <form id="disasm-form">
        <textarea id="bytecodes" name="bytecodes" spellcheck="false">${DEFAULT_BYTES}</textarea>
        <div class="toolbar">
          <label>Base: <input type="text" name="base" value="0" /></label>
          <fieldset>
            ${renderArchRadios("disasm-arch")}
          </fieldset>
          <button type="submit" class="btn-primary">Décoquiller</button>
        </div>
      </form>
    </section>

    <section id="result" hidden></section>
    <footer></footer>
  </main>
`;

const compileForm = document.querySelector("#compile-form");
const disasmForm = document.querySelector("#disasm-form");
const shellcodesSelect = document.querySelector("#shellcodes");
const statusEl = document.querySelector("#status");
const errorEl = document.querySelector("#error");
const resultEl = document.querySelector("#result");
const codeEl = document.querySelector("#code");
const bytecodesEl = document.querySelector("#bytecodes");
const darkToggle = document.querySelector("#dark-toggle");
const shareBtn = document.querySelector("#share-btn");

// --- Dark mode ---
const DARK_KEY = "coquilleur-dark";

function applyDark(dark) {
  document.documentElement.classList.toggle("dark", dark);
  darkToggle.textContent = dark ? "☀️" : "🌙";
}

applyDark(localStorage.getItem(DARK_KEY) !== "0");

darkToggle.addEventListener("click", () => {
  const dark = !document.documentElement.classList.contains("dark");
  applyDark(dark);
  localStorage.setItem(DARK_KEY, dark ? "1" : "0");
});

// --- Shellcode examples ---
for (const [index, shellcode] of SHELLCODES.entries()) {
  const option = document.createElement("option");
  option.value = String(index);
  option.textContent = shellcode.name;
  shellcodesSelect.appendChild(option);
}

loadShellcode(0);

// --- URL sharing ---
function loadFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const asm = params.get("asm");
  const arch = params.get("arch");
  if (asm) {
    try {
      codeEl.value = decodeURIComponent(atob(asm));
    } catch {
      // ignore invalid params
    }
  }
  if (arch && ARCHITECTURES[arch]) {
    for (const radio of document.querySelectorAll('[name="compile-arch"]')) {
      radio.checked = radio.value === arch;
    }
  }
}

loadFromUrl();

shareBtn.addEventListener("click", async () => {
  const arch = document.querySelector('[name="compile-arch"]:checked')?.value ?? "x86_64";
  const params = new URLSearchParams();
  params.set("asm", btoa(encodeURIComponent(codeEl.value)));
  params.set("arch", arch);
  const url = `${window.location.origin}${window.location.pathname}?${params}`;
  await navigator.clipboard.writeText(url);
  const original = shareBtn.textContent;
  shareBtn.textContent = "Lien copié !";
  setTimeout(() => {
    shareBtn.textContent = original;
  }, 1500);
});

shellcodesSelect.addEventListener("change", () => {
  loadShellcode(Number(shellcodesSelect.value));
});

// --- Keyboard shortcuts (Ctrl+Enter to submit) ---
codeEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.ctrlKey) {
    event.preventDefault();
    compileForm.requestSubmit();
  }
});

bytecodesEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.ctrlKey) {
    event.preventDefault();
    disasmForm.requestSubmit();
  }
});

// --- Form submissions ---
compileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(compileForm);
  await runAction(async () => {
    const output = await compile({
      arch: data.get("compile-arch"),
      base: data.get("base"),
      asm: data.get("asm"),
    });
    bytecodesEl.value = output.bytescodes.escapedRaw;
    renderResult(output);
  });
});

disasmForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(disasmForm);
  await runAction(async () => {
    const output = await disassemble({
      arch: data.get("disasm-arch"),
      base: data.get("base"),
      bytecodes: data.get("bytecodes"),
    });
    codeEl.value = output.reconstructedAsm;
    renderResult(output);
  });
});

// --- Helpers ---
function renderArchRadios(name) {
  return Object.keys(ARCHITECTURES)
    .map(
      (arch) => `
        <label>
          <input type="radio" name="${name}" class="${arch}" value="${arch}" ${arch === "x86_64" ? "checked" : ""} />
          ${arch}
        </label>
      `,
    )
    .join("");
}

function loadShellcode(index) {
  const shellcode = SHELLCODES[index];
  codeEl.value = atob(shellcode.shellcode);
  for (const radio of document.querySelectorAll(`input[value="${shellcode.arch}"]`)) {
    radio.checked = true;
  }
  bytecodesEl.value = "";
}

async function runAction(action) {
  errorEl.textContent = "";
  statusEl.innerHTML = '<span class="spinner"></span>Chargement des moteurs...';
  try {
    await action();
    statusEl.innerHTML = "";
    location.hash = "result";
  } catch (error) {
    statusEl.innerHTML = "";
    errorEl.textContent = `Erreur : ${error.message ?? error}`;
  }
}

function setupCopyButton(id, text) {
  const btn = resultEl.querySelector(`#${id}`);
  if (!btn) return;
  btn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(text);
    const original = btn.textContent;
    btn.textContent = "Copié !";
    setTimeout(() => {
      btn.textContent = original;
    }, 1500);
  });
}

function renderResult(output) {
  resultEl.hidden = false;
  const compileHtml = output.bytescodes ? renderCompile(output.bytescodes) : "";
  resultEl.innerHTML = `
    ${compileHtml}
    ${renderDisasm(output.disasmRows)}
    ${output.graphSvg ? `<h2>Graphique :</h2><div id="graph-container" class="raw">${output.graphSvg}</div>` : ""}
  `;

  if (output.bytescodes) {
    const b = output.bytescodes;
    setupCopyButton("copy-escaped", b.escapedRaw);
    setupCopyButton("copy-array", `{${b.arrayRaw}}`);
    setupCopyButton("copy-floats", b.floats);
    setupCopyButton("copy-python", b.python);
    setupCopyButton("copy-c", b.c);
    resultEl.querySelector("#download-bin")?.addEventListener("click", () => downloadBinary(b.bytes));
  }
}

function renderStats(stats) {
  const badPct = stats.total > 0 ? ((stats.badBytes / stats.total) * 100).toFixed(1) : "0.0";
  return `<div class="stats">
    <span>${stats.total} octet${stats.total !== 1 ? "s" : ""}</span>
    <span class="${stats.badBytes > 0 ? "stat-bad" : ""}">${stats.badBytes} octet${stats.badBytes !== 1 ? "s" : ""} interdit${stats.badBytes !== 1 ? "s" : ""} (${badPct}%)</span>
    <span>${stats.uniqueBytes}/256 octets uniques</span>
    <span>Entropie: ${stats.entropy} bits</span>
  </div>`;
}

function renderCompile(bytescodes) {
  const stats = computeStats(bytescodes.bytes);
  return `
    <h2>Code encoquillé :</h2>
    <div class="raw">
      ${renderStats(stats)}
      <h3>Chaîne échappée : <button class="copy-btn" id="copy-escaped" type="button">Copier</button></h3>
      <p>${bytescodes.escapedHtml}</p>
      <h3>Tableau d’octets : <button class="copy-btn" id="copy-array" type="button">Copier</button></h3>
      <p>${bytescodes.arrayHtml}</p>
      <h3>Tableau de flottants : <button class="copy-btn" id="copy-floats" type="button">Copier</button></h3>
      <p>${escapeHtml(bytescodes.floats)}</p>
      <h3>Python: <button class="copy-btn" id="copy-python" type="button">Copier</button></h3>
      <p>${escapeHtml(bytescodes.python)}</p>
      <h3>C/C++: <button class="copy-btn" id="copy-c" type="button">Copier</button></h3>
      <p>${escapeHtml(bytescodes.c)}</p>
      <button id="download-bin" type="button">Télécharger le fichier binaire</button>
    </div>
  `;
}

function renderDisasm(rows) {
  if (!rows?.length) {
    return "";
  }
  return `
    <h2>Code décoquillé :</h2>
    <div id="disasm" class="raw">
      <table>
        <thead>
          <tr><th>addr</th><th>opcodes</th><th>mnemonic</th><th>operands</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) => `
                <tr>
                  <td>${escapeHtml(row.addr)}:</td>
                  <td class="opcodes">${escapeHtml(row.opcodes)}</td>
                  <td id="mnemo">${escapeHtml(row.mnemonic)}</td>
                  <td>${escapeHtml(row.operands)}</td>
                </tr>
              `,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function downloadBinary(bytes) {
  const blob = new Blob([bytes], { type: "application/octet-stream" });
  const anchor = document.createElement("a");
  const url = URL.createObjectURL(blob);
  anchor.href = url;
  anchor.download = `sc_${Math.round(Date.now() / 1000)}.bin`;
  anchor.click();
  URL.revokeObjectURL(url);
}
