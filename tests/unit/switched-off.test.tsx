import type { UseQueryResult } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Boundary from "@/components/office/ws/Boundary";
import { ApiError } from "@/lib/api-client";
import { dict } from "@/lib/i18n";

const failed = (error: ApiError) => ({ isPending: false, isError: true, error, refetch: vi.fn() }) as unknown as UseQueryResult<string[]>;
const show = (error: ApiError) => render(<Boundary q={failed(error)} emptyTitle="none">{() => null}</Boundary>);

describe("office lists when a feature is switched off (BM-8)", () => {
  it("says it is not switched on, with nothing to retry", () => {
    show(new ApiError("feature_disabled", 404));
    expect(screen.getByText(dict.bn.capNotOn)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("still offers a retry when loading really failed", () => {
    show(new ApiError("not_found", 404));
    expect(screen.getByRole("button", { name: dict.bn.owRetry })).toBeTruthy();
  });
});
