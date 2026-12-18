import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreateLibraryDialog } from "./CreateLibraryDialog";

describe("CreateLibraryDialog", () => {
  it("requires a name and local folder before creating", async () => {
    const handle = directory("参考素材");
    const onCreate = vi.fn().mockResolvedValue({ ok: true, sourceId: "new" });
    render(<CreateLibraryDialog
      open
      supported
      pendingDirectory={null}
      creationError={null}
      onChooseDirectory={vi.fn().mockResolvedValue(handle)}
      onCreate={onCreate}
      onSelectExisting={vi.fn()}
      onClose={vi.fn()}
    />);

    const submit = screen.getByRole("button", { name: "创建灵感库" });
    expect(screen.getByRole("dialog", { name: "创建灵感库" })).toBeInTheDocument();
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "选择本地文件夹" }));
    await waitFor(() => expect(screen.getByLabelText("灵感库名称")).toHaveValue("参考素材"));
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("参考素材", handle));
    expect(screen.getByText("原图保留在本地，Muse 只保存缩略图和索引。")).toBeInTheDocument();
  });

  it("creates an empty library with only a name", async () => {
    const onCreate = vi.fn().mockResolvedValue({ ok: true, sourceId: "empty" });
    render(<CreateLibraryDialog open supported pendingDirectory={null} creationError={null} onChooseDirectory={vi.fn()} onCreate={onCreate} onSelectExisting={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("灵感库名称"), { target: { value: "UX 灵感库" } });
    fireEvent.click(screen.getByRole("button", { name: "创建灵感库" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("UX 灵感库", undefined));
  });

  it("keeps a custom name when a folder is selected", async () => {
    render(<CreateLibraryDialog
      open
      supported
      pendingDirectory={null}
      creationError={null}
      onChooseDirectory={vi.fn().mockResolvedValue(directory("文件夹名称"))}
      onCreate={vi.fn().mockResolvedValue({ ok: true, sourceId: "new" })}
      onSelectExisting={vi.fn()}
      onClose={vi.fn()}
    />);

    fireEvent.change(screen.getByLabelText("灵感库名称"), { target: { value: "品牌设计" } });
    fireEvent.click(screen.getByRole("button", { name: "选择本地文件夹" }));
    await waitFor(() => expect(screen.getByLabelText("灵感库名称")).toHaveValue("品牌设计"));
  });

  it("offers to open the existing library after duplicate detection", async () => {
    const onSelectExisting = vi.fn();
    render(<CreateLibraryDialog
      open
      supported
      pendingDirectory={directory("重复")}
      creationError="该文件夹已关联到“品牌设计”"
      onChooseDirectory={vi.fn()}
      onCreate={vi.fn().mockResolvedValue({ ok: false, reason: "duplicate", sourceId: "brand" })}
      onSelectExisting={onSelectExisting}
      onClose={vi.fn()}
    />);

    fireEvent.change(screen.getByLabelText("灵感库名称"), { target: { value: "重复库" } });
    fireEvent.click(screen.getByRole("button", { name: "创建灵感库" }));
    await waitFor(() => screen.getByRole("button", { name: "前往已有灵感库" }));
    fireEvent.click(screen.getByRole("button", { name: "前往已有灵感库" }));
    expect(onSelectExisting).toHaveBeenCalledWith("brand");
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<CreateLibraryDialog
      open
      supported
      pendingDirectory={null}
      creationError={null}
      onChooseDirectory={vi.fn()}
      onCreate={vi.fn()}
      onSelectExisting={vi.fn()}
      onClose={onClose}
    />);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

function directory(name: string) {
  return { kind: "directory", name } as FileSystemDirectoryHandle;
}
