# 查询归属与结果有效期

先画出“范围键 → 缓存拥有者 → 观察者”。把身份隔离范围、过滤、排序、页码和语言等实际影响结果的输入放进稳定键，禁止把凭证写入键或诊断。两个组件共享同一查询，沿用已接入的查询库和同一客户端。一次性读取、订阅和写操作分开管理。

- 缓存库已有的请求合并、取消和失效策略优先复用。查询函数把取消信号传到传输层。高频事件合并成受影响键的失效，活跃查询刷新一次，闲置项按现有回收策略释放。
- 自行维护读取时，在开始新一代读取、切换范围和卸载时使原请求失效。成功、异常、finally 三处都核对键与请求身份。下面是单观察者的最小写法，多观察者由缓存拥有者释放最后一个订阅。

```tsx
useEffect(() => {
  let current = true
  const controller = new AbortController()
  read(key, controller.signal).then(
    data => { if (current) setResult({ key, data }) },
    error => { if (current) setResult({ key, error }) },
  )
  return () => { current = false; controller.abort() }
}, [key, revision, read])
```

渲染时还要检查 `result.key === key`，避免新一帧先读到旧范围。上例假定 read 返回 Promise 且引用稳定。初次加载展示占位，同范围后台刷新保留成功内容与焦点，切换范围隔离旧内容。隐藏暂停非必要轮询，在可见且被观察时合并重读。取消读取不表示已经撤销写操作。

用两个可控 Promise 令 B 先完成，再分别完成或拒绝 A，最终数据、错误和 pending 都属于 B。验证卸载、重复挂载、切换范围及最后观察者离开。

## 定时器按绝对期限分段唤醒

已知内容的下一次变化时刻时，由查询拥有者为每个范围维护一份计划。已有查询库能合并刷新和管理重试时，直接沿用。需要自行调度时，让有效期与失败重试分开调度。

| 事件 | 时钟与动作 |
| --- | --- |
| 读取成功 | 清空重试次数。从新快照中找出还未处理的最近有效期限，按与来源对齐的绝对时间计算余量。没有期限就停。 |
| 定时器唤醒 | 从原截止时刻重算余量。还有时间就继续分段等，到期后只交给一个读取者。 |
| 读取失败 | 只对可重试的读取，从失败时起按单调时钟等待下一次退避。用完预算就停，保留错误与手动恢复入口。 |

下面的计划只计算下一步。时钟均以毫秒计。调用方提供宿主能安全安排的正整数单次上限和有限次的重试间隔。用快照确认覆盖到的时间 `through` 排除已处理期限，初始未处理任何期限时可传 `-Infinity`。不能拿请求完成时的本地时间代替快照覆盖范围，否则会错过传输期间刚到期的变化。

```js
function refreshPlan({ wallNow, elapsedNow, sliceMs, retryMs }) {
  let due, now, attempts = 0, required = -Infinity
  return {
    success(deadlines, through) {
      if (!(through >= required)) return false
      attempts = 0
      due = undefined
      now = wallNow
      for (const at of deadlines) {
        if (Number.isFinite(at) && at > through && (due === undefined || at < due)) due = at
      }
      return true
    },
    failure(retryable) {
      due = undefined
      if (!retryable || attempts >= retryMs.length) return
      now = elapsedNow
      due = now() + retryMs[attempts++]
    },
    takeDelay() {
      if (due === undefined) return null
      const remaining = due - now()
      if (remaining > 0) return Math.min(sliceMs, Math.ceil(remaining))
      if (attempts === 0) required = due
      due = undefined
      return 0
    }
  }
}
```

每次调用 `takeDelay()`，正数表示下一段等待毫秒数，`null` 表示无任务，`0` 表示本次调用取得唯一一次读取机会。读取完成后只对仍有效的同一范围调用 `success` 或 `failure`。到期后的响应若还未覆盖触发读取的期限，`success` 返回 `false`。将该次读取计入有界重试并保留原快照，避免旧期限反复触发即时读取。新范围创建新计划，旧范围撤销定时器、中止读取并忽略迟到结果。项目若还限制总重试耗时，将下次允许时间和在途请求一并纳入总预算。

验证时注入两只可独立推进的时钟。初始为 0，截止 130 秒，每段最多 60 秒。第 60、120 秒只续约定时器，第 130 秒连续检查两次应只读一次。回拨绝对时钟会延长剩余等待，休眠越过期限则在恢复时读一次。设重试间隔为 2、5 秒，连续三次可重试失败只安排两次重试。重试期间调整绝对时钟不应提前耗尽预算。

**反例**　每段都请求会退化成轮询。失败时再按已过期的旧时间排队会立即反复请求。依赖回调次数倒计时会在挂起后产生偏差。需要可靠到点执行的工作交给持久调度器，权限和真实有效期由权威端独立核验。
