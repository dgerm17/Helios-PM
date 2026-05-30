import { describe, it, expect } from "vitest";
import {
  basename,
  fileNameKey,
  cleanFileName,
  resolveFileStatus,
  linkState,
  type VaultFileIndex,
  type VaultFileStatus,
} from "../src/lib/vault/resolveFileStatus";

function makeIndex(
  files: Array<{ name: string; version_num?: number | null; locked_by?: string | null }>,
): VaultFileIndex {
  const m: VaultFileIndex = new Map();
  files.forEach((f, i) => {
    const key = fileNameKey(f.name);
    if (!key) return;
    const status: VaultFileStatus = {
      file_id: `file-${i}`,
      name: f.name,
      present: true,
      version_num: f.version_num ?? null,
      locked_by: f.locked_by ?? null,
      latest_author: null,
    };
    m.set(key, status);
  });
  return m;
}

describe("basename", () => {
  it("strips forward-slash directories", () => {
    expect(basename("a/b/c.sldprt")).toBe("c.sldprt");
  });
  it("strips backslash directories", () => {
    expect(basename("a\\b\\c.pdf")).toBe("c.pdf");
  });
  it("returns the input when there is no separator", () => {
    expect(basename("c.pdf")).toBe("c.pdf");
  });
});

describe("fileNameKey", () => {
  it("lowercases, strips path, and trims", () => {
    expect(fileNameKey("  Sub/Front-Upright.SLDPRT ")).toBe("front-upright.sldprt");
  });
  it("returns null for blank / nullish input", () => {
    expect(fileNameKey("")).toBeNull();
    expect(fileNameKey("   ")).toBeNull();
    expect(fileNameKey(null)).toBeNull();
    expect(fileNameKey(undefined)).toBeNull();
  });
});

describe("cleanFileName", () => {
  it("trims but preserves original case (for storage)", () => {
    expect(cleanFileName("  Front-Upright.SLDPRT  ")).toBe("Front-Upright.SLDPRT");
  });
  it("returns null for blank", () => {
    expect(cleanFileName("   ")).toBeNull();
    expect(cleanFileName(null)).toBeNull();
  });
});

describe("resolveFileStatus", () => {
  const index = makeIndex([
    { name: "front-upright.sldprt", version_num: 3, locked_by: "user-1" },
    { name: "main-hoop.sldprt", version_num: 1 },
  ]);

  it("matches case-insensitively and path-insensitively", () => {
    const a = resolveFileStatus("FRONT-UPRIGHT.SLDPRT", index);
    expect(a?.file_id).toBe("file-0");
    expect(a?.version_num).toBe(3);
    expect(a?.locked_by).toBe("user-1");

    const b = resolveFileStatus("cad/main-hoop.sldprt", index);
    expect(b?.version_num).toBe(1);
  });

  it("returns null for an unlinked task", () => {
    expect(resolveFileStatus(null, index)).toBeNull();
    expect(resolveFileStatus("", index)).toBeNull();
  });

  it("returns null when the file is not in the vault", () => {
    expect(resolveFileStatus("missing.sldprt", index)).toBeNull();
  });
});

describe("linkState", () => {
  const index = makeIndex([{ name: "a.sldprt" }]);
  it("classifies unlinked / in_vault / missing", () => {
    expect(linkState(null, index)).toBe("unlinked");
    expect(linkState("a.sldprt", index)).toBe("in_vault");
    expect(linkState("b.sldprt", index)).toBe("missing");
  });
});
