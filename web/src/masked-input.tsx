import { createSignal } from "solid-js";
import { tr } from "./lang";
import { maskCpf, maskMoney, maskPhone, normalizePastedMoney, phoneIncomplete, validCpf } from "./masks";
import { FieldError } from "./ui";

/** Aplica a máscara mantendo o cursor depois da mesma quantidade de dígitos. */
function applyMask(input: HTMLInputElement, mask: (raw: string) => string, raw = input.value) {
  const caret = input.selectionStart ?? raw.length;
  const atEnd = caret >= input.value.length;
  const before = input.value.slice(0, caret).replace(/[^\d,]/g, "").length;
  const next = mask(raw);
  input.value = next;
  if (!atEnd) {
    let position = 0;
    for (let seen = 0; position < next.length && seen < before; position++)
      if (/[\d,]/.test(next[position])) seen++;
    input.setSelectionRange(position, position);
  }
  return next;
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function CheckedField(
  props: FieldProps & {
    mask: (raw: string) => string;
    problem: (value: string) => string | undefined;
    inputMode: "tel" | "numeric";
  },
) {
  const [left, setLeft] = createSignal(false);
  const message = () => (left() ? props.problem(props.value) : undefined);
  return (
    <label class="field">
      <span>{props.label}</span>
      <input
        inputMode={props.inputMode}
        autocomplete="off"
        value={props.value}
        aria-invalid={message() ? "true" : undefined}
        onInput={(e) => props.onChange(applyMask(e.currentTarget, props.mask))}
        onBlur={() => setLeft(true)}
        onFocus={() => setLeft(false)}
      />
      <FieldError message={message()} />
    </label>
  );
}

export function PhoneField(props: FieldProps) {
  return (
    <CheckedField
      {...props}
      inputMode="tel"
      mask={maskPhone}
      problem={(value) =>
        phoneIncomplete(value)
          ? tr("Telefone incompleto: DDD e número.", "Incomplete phone number.", "Teléfono incompleto.")
          : undefined
      }
    />
  );
}

export function CpfField(props: FieldProps) {
  return (
    <CheckedField
      {...props}
      inputMode="numeric"
      mask={maskCpf}
      problem={(value) =>
        value && !validCpf(value)
          ? tr(
              "Confira o CPF: os dígitos não fecham.",
              "Check the CPF digits.",
              "Revise los dígitos del CPF.",
            )
          : undefined
      }
    />
  );
}

export function MoneyField(props: FieldProps & { placeholder?: string }) {
  return (
    <label class="field">
      <span>{props.label}</span>
      <input
        inputMode="decimal"
        value={props.value}
        placeholder={props.placeholder}
        onInput={(e) => {
          const input = e.currentTarget;
          let raw = input.value;
          const caret = input.selectionStart ?? raw.length;
          if (e.inputType === "insertFromPaste") raw = normalizePastedMoney(raw);
          else if (e.data === ".") raw = `${raw.slice(0, caret - 1)},${raw.slice(caret)}`;
          props.onChange(applyMask(input, maskMoney, raw));
        }}
      />
    </label>
  );
}
