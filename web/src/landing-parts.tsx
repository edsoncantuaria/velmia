import { reveal } from "./landing-motion";

/** Título de seção: serifa grande com uma palavra em itálico; entra ao aparecer na janela. */
export function SectionTitle(props: { id?: string; before: string; em: string; after: string }) {
  return (
    <h2 id={props.id} class="display-title reveal" ref={reveal}>
      {props.before} <em>{props.em}</em> {props.after}
    </h2>
  );
}
