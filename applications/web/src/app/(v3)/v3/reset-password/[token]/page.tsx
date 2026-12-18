import { type Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { hashPassword } from "@/auth/auth"
import { deleteUserSessions, updateUserByEmail } from "@/database/users"
import { logger } from "@/logging"
import { consumePasswordResetToken } from "@/passwordReset"
import { requestClient } from "@/requestClient"

import {
  ResetPasswordForm,
  type ResetPasswordFormData,
} from "./ResetPasswordForm"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ResetPasswordPage")
  return {
    title: t("title"),
  }
}

export default async function ResetPasswordPage(props: {
  params: Promise<{ token: string }>
}) {
  const { token } = await props.params

  async function resetPassword(data: ResetPasswordFormData) {
    "use server"

    const { password } = data
    if (!password) return

    const reqHeaders = await headers()
    const basePath = reqHeaders.get("x-v3-rewritten") === "1" ? "" : "/v3"
    const client = requestClient(reqHeaders)

    const result = await consumePasswordResetToken(token)
    if (!result) {
      logger.info({
        msg: "Password reset link was invalid or expired",
        ...client,
      })
      redirect(`${basePath}/login?error=reset-invalid`)
    }

    const hashedPassword = await hashPassword(password)
    const userId = await updateUserByEmail(result.email, { hashedPassword })
    await deleteUserSessions(userId)

    logger.info({
      msg: "Password reset completed, all sessions signed out",
      userId,
      ...client,
    })

    redirect(`${basePath}/login?reset=success`)
  }

  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <ResetPasswordForm resetPasswordAction={resetPassword} />
      </div>
    </div>
  )
}
