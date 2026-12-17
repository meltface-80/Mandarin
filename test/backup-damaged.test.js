"use strict";
/*
 * A damaged backup file (bug list item 643, Admin/Backup.Tar.cs ReadBackup): a part whose size is negative is refused
 * with words the page can show, never a raw error. The file read by the C# server's own reader (score's "backup"
 * job), as a restore reads it.
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { built } = require("./server");
const { score } = require("./score");

const readBackup = (file) => score({ fn: "backup", reads: [{ file, db: null }] }).read[0];
const skip = built();

/* A tar header for [name] saying [size] (as written, so it can say what no tar writer would). */
function header(name, size) {
  const h = Buffer.alloc(512);
  h.write(name, 0, "utf8");
  h.write("0000644\0", 100); h.write("0000000\0", 108); h.write("0000000\0", 116);
  h.write(size.padEnd(11, " ") + "\0", 124);
  h.write("00000000000\0", 136);
  h.write("        ", 148); h.write("0", 156);
  let sum = 0; for (const b of h) sum += b;
  h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148);
  return h;
}

test("a part of a negative size is refused, said in words", { skip }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bk-damaged-"));
  try {
    const file = path.join(dir, "neg.tar.gz");
    fs.writeFileSync(file, zlib.gzipSync(Buffer.concat([header("server.json", "-1"), Buffer.alloc(1024)])));
    const r = readBackup(file);
    assert.match(String(r.error), /damaged/, JSON.stringify(r));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
