"use client"

import { useEffect } from "react"
import { AlertCircle, RefreshCw, Home } from "lucide-react"
import Link from "next/link"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("[FTM] Page error:", error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
          <AlertCircle className="h-8 w-8 text-red-400" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-white">
            שגיאה בטעינת הדף
          </h2>
          <p className="text-sm text-[rgb(163,163,163)]">
            אירעה שגיאה בלתי צפויה. ייתכן שמקור הנתונים אינו זמין כרגע.
          </p>
          <p className="text-xs text-[rgb(115,115,115)]">
            An unexpected error occurred. The data source may be temporarily unavailable.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            נסה שוב
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-[rgb(46,46,46)] px-4 py-2.5 text-sm font-medium text-[rgb(163,163,163)] hover:text-white hover:border-[rgb(59,130,246)] transition-colors"
          >
            <Home className="h-4 w-4" />
            לדף הראשי
          </Link>
        </div>
      </div>
    </div>
  )
}
