import type { ReactNode } from "react";
import type { FieldName, FormErrors, NdaForm } from "../lib/form";

type Props = {
  form: NdaForm;
  errors: FormErrors;
  onChange: (field: FieldName, value: string) => void;
};

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-2 focus:outline-blue-600/30 aria-invalid:border-red-600";

export function NdaFormFields({ form, errors, onChange }: Props) {
  const field = (name: FieldName) => ({
    name,
    value: form[name],
    error: errors[name],
    onChange,
  });

  return (
    <div className="space-y-6">
      <Section title="Agreement">
        <TextField
          {...field("purpose")}
          label="Purpose"
          hint="How confidential information may be used."
          multiline
        />
        <TextField {...field("effectiveDate")} label="Effective date" type="date" />
      </Section>

      <Section title="MNDA term" hint="How long this agreement lasts.">
        <TermChoice
          name="mndaTerm"
          selected={form.mndaTerm}
          yearsField={{ ...field("mndaTermYears"), label: "Years until the MNDA expires" }}
          otherValue="untilTerminated"
          otherLabel="Continues until terminated"
          onChange={onChange}
        />
      </Section>

      <Section
        title="Term of confidentiality"
        hint="How long confidential information stays protected. Trade secrets are protected for as long as they remain trade secrets."
      >
        <TermChoice
          name="confidentialityTerm"
          selected={form.confidentialityTerm}
          yearsField={{ ...field("confidentialityYears"), label: "Years of confidentiality" }}
          otherValue="perpetuity"
          otherLabel="In perpetuity"
          onChange={onChange}
        />
      </Section>

      <Section title="Governing law and jurisdiction">
        <TextField
          {...field("governingLaw")}
          label="Governing law (US state)"
          placeholder="Delaware"
        />
        <TextField
          {...field("jurisdiction")}
          label="Jurisdiction"
          hint="The city or county and state whose courts will hear disputes."
          placeholder="New Castle, DE"
        />
      </Section>

      {([1, 2] as const).map((party) => (
        <Section key={party} title={`Party ${party}`}>
          <TextField {...field(`party${party}Company`)} label="Company" />
          <TextField {...field(`party${party}Name`)} label="Signatory's name" />
          <TextField {...field(`party${party}Title`)} label="Signatory's title" />
          <TextField
            {...field(`party${party}Address`)}
            label="Notice address"
            hint="Email or postal address for formal notices."
            multiline
          />
        </Section>
      ))}

      <Section title="Modifications">
        <TextField
          {...field("modifications")}
          label="Changes to the standard terms (optional)"
          hint="These override the standard terms. Leave blank if there are none."
          multiline
        />
      </Section>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <legend className="float-left mb-4 w-full font-semibold text-slate-900">
        {title}
        {hint && <span className="block text-sm font-normal text-slate-600">{hint}</span>}
      </legend>
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}

type TextFieldProps = {
  name: FieldName;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  type?: "text" | "date" | "number";
  multiline?: boolean;
  onChange: Props["onChange"];
};

function TextField({ name, label, value, error, hint, placeholder, type = "text", multiline, onChange }: TextFieldProps) {
  const describedBy =
    [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  const shared = {
    id: name,
    name,
    value,
    placeholder,
    className: inputClass,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };

  return (
    <div className="space-y-1">
      <label htmlFor={name} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-slate-600">
          {hint}
        </p>
      )}
      {multiline ? (
        <textarea {...shared} rows={2} onChange={(event) => onChange(name, event.target.value)} />
      ) : (
        <input
          {...shared}
          type={type}
          min={type === "number" ? 1 : undefined}
          max={type === "number" ? 99 : undefined}
          onChange={(event) => onChange(name, event.target.value)}
        />
      )}
      {error && (
        <p id={`${name}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type TermChoiceProps = {
  name: "mndaTerm" | "confidentialityTerm";
  selected: string;
  yearsField: TextFieldProps;
  otherValue: string;
  otherLabel: string;
  onChange: Props["onChange"];
};

function TermChoice({ name, selected, yearsField, otherValue, otherLabel, onChange }: TermChoiceProps) {
  const radio = (value: string, label: string) => (
    <label className="flex items-center gap-2 text-sm text-slate-800">
      <input
        type="radio"
        name={name}
        value={value}
        checked={selected === value}
        onChange={() => onChange(name, value)}
      />
      {label}
    </label>
  );

  return (
    <>
      {radio("years", "Fixed number of years")}
      {selected === "years" && (
        <div className="pl-6">
          <TextField {...yearsField} type="number" />
        </div>
      )}
      {radio(otherValue, otherLabel)}
    </>
  );
}
