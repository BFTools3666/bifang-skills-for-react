# React 组件、Hook 与派生计算

把手写逻辑拆成“谁保存状态”和“谁执行通用操作”。例如筛选控件保存输入草稿，路由保存已确认条件，查询层按条件管理结果。换组件、换防抖函数或换集合操作时，分别核对这三处的变化。

## 组件和 Hook

- 优先用项目已封装的语义组件和当前组件库。替换受控输入前，核对回调交付的是事件还是值，清空返回空串还是 `null`，焦点、键盘操作、可访问名称和表单错误能否保留。检查候选库的 React 同级依赖及宿主 Provider，避免再创建一套主题、表单状态或查询缓存。
- 输入框即时更新草稿，防抖只延后提交筛选条件。优先用已有 Hook，把等待时间、首尾触发、参数更新、立即执行和取消逐项映射到原约定。只有函数工具时，让每个已挂载实例保有自己的调度器。避免每次渲染重建，也避免在模块顶层共享。按实际库的清理约定处理范围变化及卸载，排查闭包里的旧参数。[React Effect 清理](https://react.dev/reference/react/useEffect)
- 假设停止输入 200 毫秒后才提交。第 0 和 80 毫秒分别输入 `a`、`ab`，中间重渲染一次。到 279 毫秒仍未提交，280 毫秒只收到 `ab`。另测输入法组合中间值、确认后定时器再次到期、两个组件同时输入和到期前卸载。若确认要求立即提交，核实 `flush` 后是否仍需取消计时器，确保不会重复提交。已发出的读取按[查询归属](async-consistency.md)隔离。

## 纯计算的替换

从已有数据直接派生结果。先写出重复项取舍、空值、排序和输入能否修改，再选已有库的分组、去重或排序函数。不要用 effect 把结果再存一份。大列表还要核对是否在每行重复扫描全集，按[渲染与资源测量](render-efficiency.md)决定是否缓存。

例如只显示每个标识的首条可见记录，顺序按首次可见的位置。已有库提供保留首项的 `uniqBy` 时，先过滤再去重。下面的用例可传入项目实际导入的函数和测试断言 `assert`，也可用同一组输入验证原实现。

```js
function checkVisibleRows(uniqBy, assert) {
  const rows = Object.freeze([
    { id: 0, visible: false, value: 'hidden' },
    { id: 2, visible: true, value: 'first' },
    { id: 0, visible: true, value: 'zero' },
    { id: 2, visible: true, value: 'last' }
  ].map(Object.freeze))
  const result = uniqBy(rows.filter(row => row.visible), row => row.id)
  assert.deepEqual(result, [rows[1], rows[2]])
  assert.deepEqual(uniqBy([], row => row.id), [])
}
```

先去重会丢失标识 0。以最后一项覆盖前一项会把 `first` 换成 `last`。按数字键枚举对象还可能改变顺序。只核对条数会漏掉这些差异中的两种。
