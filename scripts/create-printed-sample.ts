import { writeFile } from "node:fs/promises";
import { makePrintedFixture } from "./printed-fixture";
await writeFile("public/sample-printed.pdf", await makePrintedFixture());
console.log("Created public/sample-printed.pdf");
