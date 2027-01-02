export type NdaForm = {
  purpose: string;
  /** ISO date (YYYY-MM-DD), as produced by a date input. */
  effectiveDate: string;
  mndaTerm: "years" | "untilTerminated";
  mndaTermYears: string;
  confidentialityTerm: "years" | "perpetuity";
  confidentialityYears: string;
  governingLaw: string;
  jurisdiction: string;
  modifications: string;
  party1Company: string;
  party1Name: string;
  party1Title: string;
  party1Address: string;
  party2Company: string;
  party2Name: string;
  party2Title: string;
  party2Address: string;
};

export type FieldName = keyof NdaForm;
export type FormErrors = Partial<Record<FieldName, string>>;

export const emptyForm: NdaForm = {
  purpose:
    "Evaluating whether to enter into a business relationship with the other party.",
  effectiveDate: "",
  mndaTerm: "years",
  mndaTermYears: "1",
  confidentialityTerm: "years",
  confidentialityYears: "1",
  governingLaw: "",
  jurisdiction: "",
  modifications: "",
  party1Company: "",
  party1Name: "",
  party1Title: "",
  party1Address: "",
  party2Company: "",
  party2Name: "",
  party2Title: "",
  party2Address: "",
};

const REQUIRED: FieldName[] = [
  "purpose",
  "effectiveDate",
  "governingLaw",
  "jurisdiction",
  "party1Company",
  "party1Name",
  "party1Title",
  "party1Address",
  "party2Company",
  "party2Name",
  "party2Title",
  "party2Address",
];

// The PDF uses the built-in Times font, which only covers the Windows-1252
// character set. Anything else has to be caught before the PDF is generated.
const UNSUPPORTED_CHARACTER =
  /[^\s\x20-\x7E\u00A1-\u00FF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/u;

export function validate(form: NdaForm): FormErrors {
  const errors: FormErrors = {};

  for (const field of REQUIRED) {
    if (!form[field].trim()) errors[field] = "This field is required.";
  }

  // Typing "27" as the year gives 0027, so check for a plausible four-digit year.
  if (form.effectiveDate && !/^(19|20)\d\d-/.test(form.effectiveDate)) {
    errors.effectiveDate = "Enter a year from 1900 to 2099.";
  }

  for (const [term, years] of [
    ["mndaTerm", "mndaTermYears"],
    ["confidentialityTerm", "confidentialityYears"],
  ] as const) {
    if (form[term] === "years" && !/^[1-9]\d?$/.test(form[years])) {
      errors[years] = "Enter a whole number of years from 1 to 99.";
    }
  }

  // Each signature table row has to fit on one PDF page.
  for (const field of Object.keys(form) as FieldName[]) {
    const text = form[field].trim();
    if (field.startsWith("party") && (text.length > 300 || text.split("\n").length > 8)) {
      errors[field] = "Use at most 300 characters and 8 lines.";
    }
  }

  for (const field of Object.keys(form) as FieldName[]) {
    const unsupported = form[field].normalize("NFC").match(UNSUPPORTED_CHARACTER);
    if (unsupported) {
      errors[field] =
        `The PDF can't include “${unsupported[0]}”. Please use Latin characters.`;
    }
  }

  return errors;
}

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
