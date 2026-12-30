# React 容器延迟挂载与实例清理

条件渲染、Portal 或过渡可能让容器晚于父组件出现。只在父组件首次挂载时读取 `ref.current` 会错过这个节点，修改它也不会触发渲染。用稳定的回调 ref 接收真实节点，让副作用跟随节点替换和移除。[React 的 ref 与渲染](https://react.dev/reference/react/useRef)

下例在组件中调用 `const setHost = useWidget(start, onError)`，将 `ref={setHost}` 交给容器。保持两个函数的引用稳定。`start` 是异步函数，返回只释放本次实例的函数。若初始化支持取消，将 `signal` 传给实际任务。即使卸载后才拿到释放函数，也要立即执行。

```js
function attach(node, start, onError) {
  const controller = new AbortController()
  const { signal } = controller
  let dispose
  start(node, signal).then(
    release => {
      if (signal.aborted) release()
      else dispose = release
    },
    error => { if (!signal.aborted) onError(error) }
  )
  return () => {
    controller.abort()
    dispose?.()
  }
}

function useWidget(start, onError) {
  const [host, setHost] = useState(null)
  useEffect(() => {
    if (host) return attach(host, start, onError)
  }, [host, start, onError])
  return setHost
}
```

保持父组件挂载，保留真实过渡，让子节点依次为“空 → A → B → 空”。每一步等初始化完成，核对创建 A、释放 A、创建 B、释放 B 的顺序。再让 A 的初始化晚于 B 完成，确认释放 A 不影响 B。开发模式可能额外执行副作用，检查稳定后只有当前实例，最终无残留。
