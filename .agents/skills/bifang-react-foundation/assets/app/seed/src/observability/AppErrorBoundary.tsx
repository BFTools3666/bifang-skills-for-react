import { Component, type ErrorInfo, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { createLogger } from "./logger"

/** 说明 AppErrorBoundaryProps 的稳定结构与职责边界。 */
interface AppErrorBoundaryProps {
  children: ReactNode
}

/** 说明 LoggedErrorBoundaryProps 的稳定结构与职责边界。 */
interface LoggedErrorBoundaryProps extends AppErrorBoundaryProps {
  fallback: ReactNode
}

/** 说明 AppErrorBoundaryState 的稳定结构与职责边界。 */
interface AppErrorBoundaryState {
  failed: boolean
}

const logger = createLogger("render")

/** 说明 LoggedErrorBoundary 的稳定结构与职责边界。 */
class LoggedErrorBoundary extends Component<LoggedErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false }

  /** 说明当前方法的稳定职责与行为边界。 */
  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true }
  }

  /** 说明当前方法的稳定职责与行为边界。 */
  componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error("render_failed", { component: "react", error, details: info.componentStack })
  }

  /** 说明当前方法的稳定职责与行为边界。 */
  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** 说明 AppErrorBoundary 的稳定结构与职责边界。 */
export function AppErrorBoundary({ children }: AppErrorBoundaryProps) {
  const { t } = useTranslation()
  return (
    <LoggedErrorBoundary fallback={<div role="alert">{t("unexpectedError")}</div>}>
      {children}
    </LoggedErrorBoundary>
  )
}
