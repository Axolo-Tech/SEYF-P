import { describe, expect, it, vi } from "vitest";
import { isEtherfuseKycApprovedStatus } from "@/lib/seyf/etherfuse-kyc-guard";

describe("isEtherfuseKycApprovedStatus", () => {
  it("accepts approved statuses for ramp operations", () => {
    expect(isEtherfuseKycApprovedStatus("approved")).toBe(true);
    expect(isEtherfuseKycApprovedStatus("approved_chain_deploying")).toBe(true);
  });

  it("rejects non-approved statuses for ramp operations", () => {
    vi.stubEnv("NEXT_PUBLIC_POLLAR_STELLAR_NETWORK", "mainnet");
    expect(isEtherfuseKycApprovedStatus("not_started")).toBe(false);
    expect(isEtherfuseKycApprovedStatus("proposed")).toBe(false);
    expect(isEtherfuseKycApprovedStatus("rejected")).toBe(false);
  });

  it("en testnet acepta proposed, porque el sandbox no pasa de ahí", () => {
    vi.stubEnv("NEXT_PUBLIC_POLLAR_STELLAR_NETWORK", "testnet");
    expect(isEtherfuseKycApprovedStatus("proposed")).toBe(true);
    expect(isEtherfuseKycApprovedStatus("rejected")).toBe(false);
  });
});
