import EntityPageClient from "@/components/pages/entity-page-client"

export function generateStaticParams() {
  return [{ id: "_placeholder" }]
}

export default function Page() {
  return <EntityPageClient />
}
