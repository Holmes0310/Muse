import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LibrarySidebarNavigation } from "./LibrarySidebarNavigation";
import type { LibrarySource } from "@/lib/inspiration/types";

describe("LibrarySidebarNavigation", () => {
  it("shows the create action, system views, and named libraries without conversation history", () => {
    render(<LibrarySidebarNavigation
      sources={[source("brand", "品牌设计"), source("web", "网页设计")]}
      selection={{ kind: "system", view: "all" }}
      onAddLibrary={vi.fn()}
      onSelectSystemView={vi.fn()}
      onSelectLibrary={vi.fn()}
    />);

    expect(screen.getByRole("button", { name: "新建灵感库" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "快速上传" })).toBeInTheDocument();
    const imageInput = document.querySelector('input[type="file"]');
    expect(imageInput).toHaveAttribute("multiple");
    expect(imageInput).toHaveAttribute("accept", "image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml");
    expect(screen.getByRole("button", { name: "全部灵感" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "待整理" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "最近使用" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "灵感漫游" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "回收站" })).toBeInTheDocument();
    expect(screen.getByText("灵感库（2）")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "品牌设计" })).toBeInTheDocument();
    expect(screen.queryByText("新对话")).not.toBeInTheDocument();
  });

  it("selects system and named-library views", () => {
    const onSelectSystemView = vi.fn();
    const onSelectLibrary = vi.fn();
    render(<LibrarySidebarNavigation
      sources={[source("brand", "品牌设计")]}
      selection={{ kind: "library", sourceId: "brand" }}
      onAddLibrary={vi.fn()}
      onSelectSystemView={onSelectSystemView}
      onSelectLibrary={onSelectLibrary}
    />);

    fireEvent.click(screen.getByRole("button", { name: "最近使用" }));
    fireEvent.click(screen.getByRole("button", { name: "品牌设计" }));
    expect(onSelectSystemView).toHaveBeenCalledWith("recent");
    expect(onSelectLibrary).toHaveBeenCalledWith("brand");
    expect(screen.getByRole("button", { name: "品牌设计" })).toHaveAttribute("aria-current", "page");
  });

  it("accepts files dropped from the desktop into a named library", () => {
    const onUploadImages = vi.fn();
    render(<LibrarySidebarNavigation
      sources={[source("pets", "宠物品牌")]}
      selection={{ kind: "system", view: "all" }}
      onAddLibrary={vi.fn()}
      onUploadImages={onUploadImages}
      onMoveAsset={vi.fn().mockResolvedValue(null)}
      onSelectSystemView={vi.fn()}
      onSelectLibrary={vi.fn()}
    />);
    const file = new File(["image"], "pet.png", { type: "image/png" });
    fireEvent.drop(screen.getByRole("button", { name: "宠物品牌" }), { dataTransfer: { files: [file], getData: () => "" } });
    expect(onUploadImages).toHaveBeenCalledWith(expect.objectContaining({ 0: file }), "pets");
  });
});

function source(id: string, displayName: string): LibrarySource {
  return {
    id,
    displayName,
    directoryHandle: { kind: "directory", name: displayName } as FileSystemDirectoryHandle,
    createdAt: "2026-09-02T00:00:00.000Z",
    lastScannedAt: null,
    permissionState: "granted",
    removedAt: null,
  };
}
