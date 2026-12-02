import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { zEntityDetail } from "../generated/zod.gen";

const dir = fileURLToPath(new URL("../../../e2e/fixtures/entities/", import.meta.url));
const files = readdirSync(dir).filter((name) => name.endsWith(".json"));

// A API de mentira dos testes de ponta a ponta só serve dados que a API real poderia produzir: quando o contrato
// muda (api:sync), estes arquivos precisam mudar junto.
describe("e2e fixtures", () => {
  it("exist", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)("%s follows the API contract", (name) => {
    const body: unknown = JSON.parse(readFileSync(`${dir}${name}`, "utf8"));
    const parsed = zEntityDetail.safeParse(body);

    expect(parsed.error?.issues ?? []).toEqual([]);
    expect(`${parsed.data?.slug}.json`).toBe(name);
  });
});
