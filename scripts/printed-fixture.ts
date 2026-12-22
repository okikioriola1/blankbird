import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
export async function makePrintedFixture() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const textFont = await doc.embedFont(StandardFonts.Helvetica);
  const symbol = await doc.embedFont(
    new Uint8Array(
      await readFile(
        new URL("./assets/NotoSansSymbols2-Regular.ttf", import.meta.url),
      ),
    ),
    { subset: true },
  );
  const pages = [
    doc.addPage([595, 842]),
    doc.addPage([595, 842]),
    doc.addPage([595, 842]),
  ];
  const text = (p: number, s: string, x: number, y: number, size = 12) =>
    pages[p].drawText(s, {
      x,
      y,
      size,
      font: textFont,
      color: rgb(0.12, 0.15, 0.18),
    });
  const boxes = (p: number, choices: string[], y: number, x = 100) => {
    for (const choice of choices) {
      pages[p].drawText("☐", { x, y, size: 12, font: symbol });
      text(p, choice, x + 15, y);
      x += 15 + textFont.widthOfTextAtSize(choice, 12) + 12;
    }
  };
  text(0, "Community volunteer application", 60, 790, 22);
  text(
    0,
    "Sample form. For demonstration only; nothing is submitted.",
    60,
    761,
    10,
  );
  text(0, "Section 1: Your details", 60, 710, 16);
  text(0, "Full Name: ______________________________________", 80, 675);
  text(0, "Home Address: ___________________________________", 80, 643);
  text(0, "______________________________________________", 80, 627);
  text(0, "Phone Number: _________________________________", 80, 595);
  text(0, "Would you like occasional updates?", 80, 550);
  boxes(0, ["Yes", "No"], 550, 300);
  text(0, "Days Available (tick all that apply):", 80, 510);
  boxes(0, ["Monday", "Tuesday", "Wednesday"], 489, 80);
  text(1, "Section 2: References", 60, 780, 16);
  text(1, "Reference 1", 80, 744);
  text(1, "Name: ______________________________________", 80, 722);
  text(1, "Phone Number: ______________________________", 80, 700);
  text(1, "Reference 2 (if required)", 80, 660);
  text(1, "Name: ______________________________________", 80, 638);
  text(1, "Phone Number: ______________________________", 80, 616);
  text(1, "Available Hours:", 80, 580);
  text(1, "____________________________________________", 80, 564);
  text(1, "Document Number: __________ Expiry Date:", 80, 520);
  text(1, "(if applicable): ___________________________", 80, 504);
  text(2, "Section 3: Declaration & Consent", 60, 780, 16);
  text(2, "I confirm that the information I provide is accurate.", 80, 740);
  text(2, "Employee Name: _______________________________", 80, 705);
  text(2, "Signature: ___________________________________", 80, 675);
  text(2, "Date: _______________________________________", 80, 645);
  text(2, "For Office Use Only - Documents Verified:", 80, 590);
  boxes(2, ["ID", "References"], 564, 80);
  text(2, "Verified By: _________________________________", 80, 530);
  return new Uint8Array(await doc.save());
}
