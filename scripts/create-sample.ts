import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from "pdf-lib";
import { writeFile, mkdir } from "node:fs/promises";
const doc = await PDFDocument.create();
doc.setTitle("Community membership application");
doc.setAuthor("Blankbird");
const regular = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const form = doc.getForm();
const ink = rgb(0.16, 0.18, 0.19),
  muted = rgb(0.4, 0.43, 0.44),
  line = rgb(0.78, 0.8, 0.8);
const pages = [doc.addPage([595, 842]), doc.addPage([595, 842])];
function text(
  page: number,
  value: string,
  x: number,
  y: number,
  size = 10,
  heavy = false,
) {
  pages[page].drawText(value, {
    x,
    y,
    size,
    font: heavy ? bold : regular,
    color: ink,
  });
}
function section(page: number, title: string, y: number) {
  text(page, title, 48, y, 13, true);
  pages[page].drawLine({
    start: { x: 48, y: y - 12 },
    end: { x: 547, y: y - 12 },
    color: line,
    thickness: 0.5,
  });
}
function input(
  page: number,
  id: string,
  label: string,
  x: number,
  y: number,
  w: number,
  opts: { required?: boolean; multi?: boolean; h?: number; max?: number } = {},
) {
  text(page, label + (opts.required ? " *" : ""), x, y + (opts.h || 32) + 9);
  const f = form.createTextField(id);
  f.acroField.dict.set(PDFName.of("TU"), PDFString.of(label));
  if (opts.required) f.enableRequired();
  if (opts.multi) f.enableMultiline();
  if (opts.max) f.setMaxLength(opts.max);
  f.addToPage(pages[page], {
    x,
    y,
    width: w,
    height: opts.h || 32,
    borderWidth: 0.6,
    borderColor: line,
    backgroundColor: rgb(0.99, 0.99, 0.99),
    font: regular,
  });
  f.setFontSize(11);
}
for (let i = 0; i < 2; i++) {
  text(i, "THE NEIGHBOURHOOD COLLECTIVE", 48, 786, 10, true);
  text(i, "Community membership", 48, 742, 27, true);
  text(i, "Application form", 48, 718, 12);
  text(i, "A place to connect, contribute, and feel at home.", 48, 689, 10);
  text(
    i,
    "SAMPLE FORM - for trying Blankbird. No application will be submitted.",
    48,
    665,
    9,
  );
  text(i, `Membership application  /  Page ${i + 1} of 2`, 48, 37, 9);
}
section(0, "01  Your details", 620);
input(0, "personal.full_name", "Full name", 48, 548, 499, {
  required: true,
  max: 90,
});
input(0, "personal.email_address", "Email address", 48, 472, 240, {
  required: true,
  max: 100,
});
input(0, "personal.phone_number", "Phone number", 309, 472, 238, { max: 35 });
input(0, "personal.home_address", "Home address", 48, 356, 499, {
  multi: true,
  h: 66,
  max: 220,
});
section(0, "02  Your membership", 306);
text(0, "Membership type *", 48, 262);
const radio = form.createRadioGroup("membership.type");
radio.enableRequired();
radio.acroField.dict.set(PDFName.of("TU"), PDFString.of("Membership type"));
for (const [i, label] of ["Individual", "Household", "Student"].entries()) {
  radio.addOptionToPage(label, pages[0], {
    x: 48 + i * 168,
    y: 230,
    width: 15,
    height: 15,
    borderColor: line,
  });
  text(0, label, 71 + i * 168, 233, 10);
}
text(0, "Preferred way to hear from us", 48, 193);
const dropdown = form.createDropdown("membership.contact_preference");
dropdown.acroField.dict.set(
  PDFName.of("TU"),
  PDFString.of("Preferred way to hear from us"),
);
dropdown.addOptions(["Email", "Phone", "Post"]);
dropdown.addToPage(pages[0], {
  x: 48,
  y: 146,
  width: 240,
  height: 32,
  font: regular,
  borderColor: line,
  borderWidth: 0.6,
});
dropdown.clear();
dropdown.setFontSize(11);
text(0, "* Required fields. Please complete both pages.", 48, 97, 9);
section(1, "03  A little about you", 620);
input(
  1,
  "about.interests",
  "What would you like to get involved in?",
  48,
  466,
  499,
  { multi: true, h: 100, max: 450 },
);
input(
  1,
  "about.accessibility",
  "Anything we can do to help you take part?",
  48,
  304,
  499,
  { multi: true, h: 100, max: 450 },
);
section(1, "04  Keep in touch", 258);
const checkbox = form.createCheckBox("updates.opt_in");
checkbox.acroField.dict.set(
  PDFName.of("TU"),
  PDFString.of("Would you like occasional community news?"),
);
checkbox.addToPage(pages[1], {
  x: 48,
  y: 208,
  width: 16,
  height: 16,
  borderColor: line,
});
text(1, "I would like occasional community news.", 75, 211);
text(1, "Thank you for being part of the neighbourhood.", 48, 142, 12, true);
text(
  1,
  "This is a demonstration form. Your information stays in your browser.",
  48,
  117,
  9,
);
await mkdir("public", { recursive: true });
await writeFile("public/sample-membership.pdf", await doc.save());
console.log("Created public/sample-membership.pdf");
