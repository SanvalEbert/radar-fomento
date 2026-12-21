import { permanentRedirect } from "next/navigation";

/** Endereço antigo do manual. */
export default function AjudaAntiga() {
  permanentRedirect("/manual");
}
