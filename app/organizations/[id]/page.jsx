import OrganizationPage from "@/components/pages/org-page-client"

export function generateStaticParams() {
  return [{ id: '_placeholder' }]
}

export default function Page() {
  return <OrganizationPage />
}
