import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  gudang: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("../src/lib/prisma.js", () => ({ default: prismaMock }));

import { createGudang, updateGudang } from "../src/model/gudang/gudang.js";

describe("warehouse master model", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a warehouse with the default active flag", async () => {
    prismaMock.gudang.create.mockResolvedValue({
      id: 8,
      kode: "WH8",
      name: "Gudang Baru",
      isActive: true,
      _count: { barang: 0 },
      jenisItems: [],
    });

    await createGudang({ kode: "WH8", name: "Gudang Baru" });

    expect(prismaMock.gudang.create).toHaveBeenCalledWith({
      data: { kode: "WH8", name: "Gudang Baru", isActive: true },
      select: expect.any(Object),
    });
  });

  it("updates a warehouse without touching removed inventory tables", async () => {
    prismaMock.gudang.update.mockResolvedValue({
      id: 8,
      kode: "WH8",
      name: "Gudang Diperbarui",
      isActive: false,
      _count: { barang: 0 },
      jenisItems: [],
    });

    await updateGudang(8, { name: "Gudang Diperbarui", isActive: false });

    expect(prismaMock.gudang.update).toHaveBeenCalledWith({
      where: { id: 8 },
      data: { name: "Gudang Diperbarui", isActive: false },
      select: expect.any(Object),
    });
  });
});
