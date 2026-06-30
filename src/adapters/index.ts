import type { AtsAdapter } from "@/shared/types";
import { genericAdapter } from "@/adapters/generic";
import { greenhouseAdapter } from "@/adapters/greenhouse";
import { leverAdapter } from "@/adapters/lever";
import { atsStubs } from "@/adapters/stubs";

export const adapters: AtsAdapter[] = [greenhouseAdapter, leverAdapter, ...atsStubs, genericAdapter];

export function detectAdapter(url: string, doc: Document = document) {
  const parsed = new URL(url);
  return adapters.find((adapter) => adapter.detect(parsed, doc)) ?? genericAdapter;
}
