import assert from "node:assert/strict";
import { getBrowserListStorage, validateListColumnLayout } from "./listColumnLayout.ts";
import { getPageSelectionState, toggleListPageSelection, toggleListSelection } from "./listSelectionState.ts";

/** 覆盖列宽、存储获取与选择状态契约。 */
function runListLayoutContractTests(): void {
  for (const widthWeight of [0, -1, Infinity, 0.5, 101]) {
    assert.throws(() => validateListColumnLayout([{ widthWeight }]), /widthWeight/);
  }
  validateListColumnLayout([{ widthWeight: 2, numeric: true }, {}]);
  assert.equal(getBrowserListStorage("session"), undefined);
  // 单选替换、多选切换和页头范围都以稳定 ID 为准。
  const original = new Set(["other-page", "a"]);
  assert.deepEqual([...toggleListSelection(original, "b", "single")], ["b"]);
  assert.deepEqual([...toggleListSelection(original, "a", "single")], ["a"]);
  assert.deepEqual([...toggleListSelection(original, "a", "multiple")], ["other-page"]);
  assert.deepEqual([...toggleListPageSelection(original, ["a", "b"])], ["other-page", "a", "b"]);
  assert.deepEqual([...toggleListPageSelection(new Set(["other-page", "a", "b"]), ["a", "b"])], ["other-page"]);
  assert.deepEqual([...toggleListPageSelection(original, [])], [...original]);
  assert.deepEqual(getPageSelectionState(original, ["a", "b"]), { all: false, some: true });
  assert.deepEqual(getPageSelectionState(new Set(["a", "b"]), ["a", "b"]), { all: true, some: false });
  assert.deepEqual(getPageSelectionState(original, []), { all: false, some: false });
  assert.deepEqual([...original], ["other-page", "a"]);
}

runListLayoutContractTests();
