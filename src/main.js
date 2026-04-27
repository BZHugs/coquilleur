import "./styles.css";
import { ARCHITECTURES } from "./architectures.js";
import { compile, disassemble } from "./engine.js";
import { escapeHtml } from "./format.js";
import { SHELLCODES } from "./shellcodes.js";

const DEFAULT_BYTES =
  "\\x50\\x5e\\x48\\x39\\xf0\\x75\\x09\\x48\\xc7\\xc0\\x01\\x00\\x00\\x00\\xeb\\x07\\x48\\xc7\\xc0\\x00\\x00\\x00\\x00\\xc3";

const app = document.querySelector("#app");

app.innerHTML = `
  <main id="content">
    <header id="logo">
      <img src="/assets/coquillage.png" alt="Coquilleur" />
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
          <button type="submit">Encoquiller</button>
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
          <button type="submit">Decoquiller</button>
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

for (const [index, shellcode] of SHELLCODES.entries()) {
  const option = document.createElement("option");
  option.value = String(index);
  option.textContent = shellcode.name;
  shellcodesSelect.appendChild(option);
}

loadShellcode(0);

shellcodesSelect.addEventListener("change", () => {
  loadShellcode(Number(shellcodesSelect.value));
});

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
  statusEl.textContent = "Chargement des moteurs...";
  try {
    await action();
    statusEl.textContent = "";
    location.hash = "result";
  } catch (error) {
    statusEl.textContent = "";
    errorEl.textContent = `Error: ${error.message ?? error}`;
  }
}

function renderResult(output) {
  resultEl.hidden = false;
  const compileHtml = output.bytescodes ? renderCompile(output.bytescodes) : "";
  resultEl.innerHTML = `
    ${compileHtml}
    ${renderDisasm(output.disasmRows)}
    ${output.graphSvg ? `<h2>Graphique:</h2><div id="graph-container" class="raw">${output.graphSvg}</div>` : ""}
  `;
  const downloadButton = resultEl.querySelector("#download-bin");
  if (downloadButton && output.bytescodes) {
    downloadButton.addEventListener("click", () => downloadBinary(output.bytescodes.bytes));
  }
}

function renderCompile(bytescodes) {
  return `
    <h2>Code encoquille:</h2>
    <div class="raw">
      <h3>Longueur du code encoquille:</h3>
      <p>${bytescodes.size} octet${bytescodes.size > 1 ? "s" : ""}</p>
      <h3>Chaine echappee:</h3>
      <p>${bytescodes.escapedHtml}</p>
      <h3>Tableau d'octet:</h3>
      <p>${bytescodes.arrayHtml}</p>
      <h3>Tableau de flottant:</h3>
      <p>${escapeHtml(bytescodes.floats)}</p>
      <button id="download-bin" type="button">Telecharger le fichier binaire</button>
    </div>
  `;
}

function renderDisasm(rows) {
  if (!rows?.length) {
    return "";
  }
  return `
    <h2>Code decoquille:</h2>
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

