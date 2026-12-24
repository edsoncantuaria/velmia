import { Show } from "solid-js";
import { showPhone, telHref } from "./masks";

export function Phone(props: { value: string }) {
  return (
    <Show when={telHref(props.value)} fallback={<>{props.value || "—"}</>}>
      <a class="tel" href={telHref(props.value)}>
        {showPhone(props.value)}
      </a>
    </Show>
  );
}
