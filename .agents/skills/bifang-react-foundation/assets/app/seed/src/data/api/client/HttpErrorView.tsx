import { Alert, Button, Group, Stack, Text, Title } from "@mantine/core"
import { useAtomValue } from "jotai"
import { useEffect, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { describeHttpError } from "./httpErrors"
import { clearHttpFeedback, httpFeedbackAtom, reportHttpError } from "./httpFeedback"

/** 动作拒绝仍走统一反馈，不产生事件处理器的未处理 Promise。 */
function runErrorAction(action: () => void | Promise<void>): void {
  void Promise.resolve().then(action).catch(reportHttpError)
}

/** 恢复动作由当前消费者提供，只有真实认证入口存在时才提供重新认证按钮。 */
export interface HttpErrorViewProps {
  error: unknown
  onRetry?: () => void | Promise<void>
  retrying?: boolean
  homeLink?: ReactNode
  onAuthenticate?: () => void | Promise<void>
  headingOrder?: 1 | 2
}

/** 用固定文案区分 401、403 与其他错误，不展示原始异常或自动重放写操作。 */
export function HttpErrorView({
  error,
  onRetry,
  retrying,
  homeLink,
  onAuthenticate,
  headingOrder = 2
}: HttpErrorViewProps) {
  const { t } = useTranslation()
  const presentation = describeHttpError(error)
  useEffect(() => {
    clearHttpFeedback(error)
  }, [error])
  return (
    <Stack gap="md">
      <div role={presentation.kind === "cancelled" ? "status" : "alert"}>
        <Title order={headingOrder}>{t(presentation.titleKey)}</Title>
        <Text mt="sm">{t(presentation.descriptionKey)}</Text>
      </div>
      <Group>
        {presentation.canRetry && onRetry !== undefined && (
          <Button onClick={() => runErrorAction(onRetry)} loading={retrying}>
            {t("routeRetry")}
          </Button>
        )}
        {presentation.kind === "authentication" && onAuthenticate !== undefined && (
          <Button onClick={() => runErrorAction(onAuthenticate)}>{t("httpAuthenticate")}</Button>
        )}
        {homeLink}
      </Group>
    </Stack>
  )
}

/** 直接请求、后台刷新与 mutation 的持续反馈保留现有内容，关闭只清理提示。 */
export function HttpFeedback() {
  const { t } = useTranslation()
  const presentation = useAtomValue(httpFeedbackAtom)
  if (presentation === null) return null
  return (
    <Alert
      color={
        presentation.kind === "cancelled"
          ? "blue"
          : presentation.kind === "authentication" || presentation.kind === "forbidden"
            ? "orange"
            : "red"
      }
      role="alert"
      title={t(presentation.titleKey)}
      withCloseButton
      closeButtonLabel={t("httpDismiss")}
      onClose={() => clearHttpFeedback()}
    >
      {t(presentation.descriptionKey)}
    </Alert>
  )
}
