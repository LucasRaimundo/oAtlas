import { z } from "zod";

import { zGetMapMarkersV1MapMarkersGetResponse } from "./generated/zod.gen";

const REQUEST_TIMEOUT_MS = 5_000;

export type MapMarker = z.infer<typeof zGetMapMarkersV1MapMarkersGetResponse>[number];

/** Os marcadores não vieram: API fora, lenta, com erro ou fora do contrato. O globo segue sem eles. */
export class MarkersUnavailableError extends Error {
  override name = "MarkersUnavailableError";
}

type GetMarkersOptions = {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export async function getMarkers(options: GetMarkersOptions = {}): Promise<MapMarker[]> {
  const { baseUrl = process.env.ORTELIUS_API_URL, fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  if (!baseUrl) throw new MarkersUnavailableError("ORTELIUS_API_URL não configurada");

  let response: Response;
  try {
    response = await fetchImpl(new URL("/v1/map/markers", baseUrl), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new MarkersUnavailableError("API do ortelius sem resposta para os marcadores", { cause: error });
  }
  if (!response.ok) throw new MarkersUnavailableError(`API do ortelius respondeu ${response.status} para os marcadores`);

  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    throw new MarkersUnavailableError("resposta dos marcadores não é JSON", { cause: error });
  }
  const parsed = zGetMapMarkersV1MapMarkersGetResponse.safeParse(body);
  if (!parsed.success) {
    throw new MarkersUnavailableError(`marcadores fora do contrato: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
