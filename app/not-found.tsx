import Link from "next/link"
import { Search, Home } from "lucide-react"

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md text-center space-y-6">
        <div className="text-6xl font-bold text-[rgb(46,46,46)]">404</div>

        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-white">
            הדף לא נמצא
          </h2>
          <p className="text-sm text-[rgb(163,163,163)]">
            הדף המבוקש אינו קיים או שהקישור שגוי.
          </p>
          <p className="text-xs text-[rgb(115,115,115)]">
            The requested page does not exist or the link is broken.
          </p>
        </div>

        <div className="flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Home className="h-4 w-4" />
            לדף הראשי
          </Link>
          <Link
            href="/organizations"
            className="inline-flex items-center gap-2 rounded-lg border border-[rgb(46,46,46)] px-4 py-2.5 text-sm font-medium text-[rgb(163,163,163)] hover:text-white hover:border-[rgb(59,130,246)] transition-colors"
          >
            <Search className="h-4 w-4" />
            לרשימת העמותות
          </Link>
        </div>
      </div>
    </div>
  )
}
