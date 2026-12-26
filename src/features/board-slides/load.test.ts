import { beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceError } from "@/services/service-error";
import type { ProjectSummary } from "@/services/hierarchy";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/services/project-overview", () => ({ getProjectOverviewData: read }));
vi.mock("@/services/hierarchy", () => ({}));
import { loadProjectInputs } from "./load";

const projects = [{ id: "a", name: "A", health: {} }] as unknown as ProjectSummary[];

describe("loadProjectInputs", () => {
  beforeEach(() => {
    read.mockReset();
  });
  it("tries a timed-out project once more", async () => {
    read.mockRejectedValueOnce(new ServiceError("timeout", "slow")).mockResolvedValueOnce(null);
    expect((await loadProjectInputs(projects, 6)).inputs).toHaveLength(1);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("gives up at the second timeout, and at once on any other error", async () => {
    read.mockRejectedValue(new ServiceError("timeout", "slow"));
    await expect(loadProjectInputs(projects, 6)).rejects.toThrow("slow");
    expect(read).toHaveBeenCalledTimes(2);
    read.mockReset().mockRejectedValue(new ServiceError("forbidden", "no"));
    await expect(loadProjectInputs(projects, 6)).rejects.toThrow("no");
    expect(read).toHaveBeenCalledTimes(1);
  });
});
