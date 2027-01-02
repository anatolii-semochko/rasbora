// The commands a visitor is told to type, read from the documentation itself - a mistake in the text fails the test.
import fs from "node:fs";

/** The ``` blocks under a heading, as text. */
export function blocksUnder(file, heading) {
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const start = lines.findIndex((l) => /^##+ /.test(l) && heading.test(l));
  if (start < 0) throw new Error(`${file}: no heading ${heading}`);
  const level = lines[start].match(/^#+/)[0].length;
  const blocks = [];
  let open = null;
  for (const line of lines.slice(start + 1)) {
    if (!open && /^#+ /.test(line) && line.match(/^#+/)[0].length <= level) break;
    if (/^```/.test(line)) {
      if (open) blocks.push(open.join("\n"));
      open = open ? null : [];
    } else open?.push(line);
  }
  if (blocks.length === 0) throw new Error(`${file}: no commands under ${heading}`);
  return blocks;
}

/** Every block of a page that is typed in a terminal (not an output). */
export function allBlocks(file) {
  return [...fs.readFileSync(file, "utf8").matchAll(/^```\n([\s\S]*?)\n```$/gm)].map((m) => m[1]);
}
