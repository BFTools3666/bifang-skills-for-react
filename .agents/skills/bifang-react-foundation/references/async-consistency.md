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
