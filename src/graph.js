import { Graphviz } from "@hpcc-js/wasm-graphviz";
import { escapeHtml } from "./format.js";

let graphvizReady = null;

async function getGraphviz() {
  if (!graphvizReady) {
    graphvizReady = Graphviz.load();
  }
  return graphvizReady;
}

function escapeDot(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function blockLabel(block) {
  return `${block.rows
    .map((row) => escapeDot(`${row.addr}: ${row.mnemonic} ${row.operands}`.trim()))
    .join("\\l")}\\l`;
}

function blockWidth(block) {
  const maxLineLength = Math.max(
    ...block.rows.map((row) => `${row.addr}: ${row.mnemonic} ${row.operands}`.trim().length),
  );
  return Math.max(1.2, maxLineLength * 0.115 + 0.55).toFixed(2);
}

function branchTarget(row) {
  const matches = row.operands.match(/0x[0-9a-f]+/gi);
  if (!matches?.length) {
    return null;
  }
  return Number.parseInt(matches[matches.length - 1], 16);
}

function isRet(mnemonic) {
  return /^(ret|retn|retf|bx lr)$/i.test(mnemonic);
}

function isCall(mnemonic) {
  return /^(call|bl|blr)$/i.test(mnemonic);
}

function isConditionalJump(mnemonic) {
  return /^(j(?!mp\b).+|b\..+|cbz|cbnz|tbz|tbnz)$/i.test(mnemonic);
}

function isUnconditionalJump(mnemonic) {
  return /^(jmp|b|br|bx)$/i.test(mnemonic);
}

function endsBlock(row) {
  return (
    isRet(row.mnemonic) ||
    isCall(row.mnemonic) ||
    isConditionalJump(row.mnemonic) ||
    isUnconditionalJump(row.mnemonic)
  );
}

export function buildCfgDot(rows) {
  const instructions = rows.filter((row) => !row.data);
  if (!instructions.length) {
    return "";
  }

  const instructionAddresses = new Set(instructions.map((row) => row.address));
  const leaders = new Set([instructions[0].address]);

  for (let index = 0; index < instructions.length; index += 1) {
    const row = instructions[index];
    const target = branchTarget(row);
    if (target !== null && instructionAddresses.has(target)) {
      leaders.add(target);
    }
    if (endsBlock(row) && instructions[index + 1]) {
      leaders.add(instructions[index + 1].address);
    }
  }

  const blocks = [];
  let current = null;
  for (const row of instructions) {
    if (leaders.has(row.address)) {
      current = { id: `n${blocks.length}`, start: row.address, rows: [] };
      blocks.push(current);
    }
    current.rows.push(row);
  }

  const blockByStart = new Map(blocks.map((block) => [block.start, block]));
  const blockByAddress = new Map();
  for (const block of blocks) {
    for (const row of block.rows) {
      blockByAddress.set(row.address, block);
    }
  }

  const edges = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const last = block.rows[block.rows.length - 1];
    const target = branchTarget(last);

    if (target !== null && blockByAddress.has(target)) {
      edges.push([block.id, blockByAddress.get(target).id, "branch"]);
    }

    const next = blocks[index + 1];
    if (next && !isRet(last.mnemonic) && !isUnconditionalJump(last.mnemonic)) {
      edges.push([block.id, next.id, isConditionalJump(last.mnemonic) ? "fallthrough" : "next"]);
    }

    if (isCall(last.mnemonic) && next) {
      edges.push([block.id, next.id, "return"]);
    }
  }

  const nodes = blocks
    .map((block) => {
      return `  ${block.id} [shape=box, width="${blockWidth(block)}", fontname="Courier", label="${blockLabel(block)}"];`;
    })
    .join("\n");

  const edgeLines = edges
    .filter((edge, index, all) => all.findIndex((other) => other.join("|") === edge.join("|")) === index)
    .map(([from, to, label]) => `  ${from} -> ${to} [label="${label}"];`)
    .join("\n");

  return `digraph cfg {
  graph [rankdir=TB, bgcolor="transparent", pad="0.25", nodesep="0.45", ranksep="0.55"];
  node [style="rounded,filled", fillcolor="#ffffff", color="#263238", fontname="Courier", fontsize=12, margin="0.18,0.12"];
  edge [color="#263238", fontname="Arial", fontsize=10];
${nodes}
${edgeLines}
}`;
}

export async function renderCfg(rows) {
  const dot = buildCfgDot(rows);
  if (!dot) {
    return "";
  }
  const graphviz = await getGraphviz();
  try {
    return graphviz.layout(dot, "svg", "dot");
  } catch (error) {
    return `<pre>${escapeHtml(dot)}\n\n${escapeHtml(error.message)}</pre>`;
  }
}
