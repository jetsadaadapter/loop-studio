import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    assertSafeStoreId,
    deleteJsonStore,
    readJsonStore,
    writeJsonStore,
} from "@/core/services/json-store";

let dir: string;
let file: string;

beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "json-store-test-"));
    file = path.join(dir, "store.json");
});

afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
});

describe("assertSafeStoreId", () => {
    it("accepts letters, digits, underscore and dash", () => {
        expect(assertSafeStoreId("Ab_9-z")).toBe("Ab_9-z");
    });

    it("throws on path traversal ids", () => {
        expect(() => assertSafeStoreId("../x")).toThrow();
        expect(() => assertSafeStoreId("a/b")).toThrow();
    });
});

describe("readJsonStore", () => {
    it("creates the file with the default when missing", () => {
        const def = { items: [1, 2] };
        expect(readJsonStore(file, def)).toEqual(def);
        expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual(def);
    });

    it("returns the default and backs up a corrupt file", () => {
        const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const corrupt = "{not valid json";
        fs.writeFileSync(file, corrupt, "utf8");

        expect(readJsonStore(file, { ok: true })).toEqual({ ok: true });

        const backups = fs.readdirSync(dir).filter((f) => /^store\.json\.corrupt-\d+$/.test(f));
        expect(backups).toHaveLength(1);
        expect(fs.readFileSync(path.join(dir, backups[0]), "utf8")).toBe(corrupt);
        expect(errSpy).toHaveBeenCalled();
    });
});

describe("writeJsonStore", () => {
    it("round-trips data and leaves no temp file", () => {
        const data = { name: "x", list: [1, "two", { three: 3 }] };
        writeJsonStore(file, data);
        expect(readJsonStore(file, {})).toEqual(data);
        expect(fs.readdirSync(dir).some((f) => f.includes(".tmp-"))).toBe(false);
    });
});

describe("deleteJsonStore", () => {
    it("removes the file", () => {
        writeJsonStore(file, { a: 1 });
        deleteJsonStore(file);
        expect(fs.existsSync(file)).toBe(false);
    });

    it("does not throw when the file is already gone", () => {
        expect(() => deleteJsonStore(file)).not.toThrow();
    });
});
