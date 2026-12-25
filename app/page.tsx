import { DataProvider } from "@/lib/data/data-provider"
import { DashboardContent } from "@/components/dashboard/dashboard-content"

export default function HomePage() {
  return (
    <DataProvider>
      <DashboardContent />
    </DataProvider>
  )
}
