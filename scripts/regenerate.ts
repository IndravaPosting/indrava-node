// npm run generate [path-or-url-of-openapi.json]
import { readFileSync, writeFileSync } from "node:fs";
import { generate } from "./generate.ts";

const source = process.argv[2] ?? "openapi.json";
const text = /^https?:/.test(source) ? await (await fetch(source)).text() : readFileSync(source, "utf8");
writeFileSync(new URL("../src/operations.ts", import.meta.url), generate(JSON.parse(text)));
console.log(`src/operations.ts written from ${source}`);
