import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { spawnSyncMock } = vi.hoisted(() => ({ spawnSyncMock: vi.fn() }));

vi.mock("child_process", () => ({ default: { spawnSync: spawnSyncMock }, spawnSync: spawnSyncMock }));

import { killProcessOnPort } from "@/core/services/loop-port.service";

describe("killProcessOnPort", () => {
    let killSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        spawnSyncMock.mockReset();
        killSpy = vi.spyOn(process, "kill").mockImplementation(() => true);
    });

    afterEach(() => {
        killSpy.mockRestore();
    });

    it.each([0, -1, 1.5, NaN])("returns false for invalid port %s without calling spawnSync", (port) => {
        expect(killProcessOnPort(port)).toBe(false);
        expect(spawnSyncMock).not.toHaveBeenCalled();
    });

    it("passes the lsof flags as separate argv elements", () => {
        spawnSyncMock.mockReturnValue({ stdout: "" });
        killProcessOnPort(3000);
        expect(spawnSyncMock).toHaveBeenCalledWith(
            "lsof",
            ["-ti", "tcp:3000", "-sTCP:LISTEN"],
            expect.anything(),
        );
    });

    it("returns false when lsof prints nothing", () => {
        spawnSyncMock.mockReturnValue({ stdout: "" });
        expect(killProcessOnPort(3000)).toBe(false);
        expect(killSpy).not.toHaveBeenCalled();
    });

    it("signals every PID with SIGTERM and returns true", () => {
        spawnSyncMock.mockReturnValue({ stdout: "123\n456\n" });
        expect(killProcessOnPort(3000)).toBe(true);
        expect(killSpy).toHaveBeenCalledTimes(2);
        expect(killSpy).toHaveBeenCalledWith(123, "SIGTERM");
        expect(killSpy).toHaveBeenCalledWith(456, "SIGTERM");
    });

    it("ignores blank and non-numeric lines", () => {
        spawnSyncMock.mockReturnValue({ stdout: "\n  \nabc\n789\n" });
        expect(killProcessOnPort(3000)).toBe(true);
        expect(killSpy).toHaveBeenCalledTimes(1);
        expect(killSpy).toHaveBeenCalledWith(789, "SIGTERM");
    });

    it("returns true even if process.kill throws for one PID", () => {
        spawnSyncMock.mockReturnValue({ stdout: "111\n222\n" });
        killSpy.mockImplementationOnce(() => {
            throw new Error("ESRCH");
        });
        expect(killProcessOnPort(3000)).toBe(true);
        expect(killSpy).toHaveBeenCalledWith(222, "SIGTERM");
    });

    it("returns false when spawnSync throws", () => {
        spawnSyncMock.mockImplementation(() => {
            throw new Error("lsof missing");
        });
        expect(killProcessOnPort(3000)).toBe(false);
        expect(killSpy).not.toHaveBeenCalled();
    });
});
