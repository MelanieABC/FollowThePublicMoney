import { NextResponse } from "next/server"
import { fetchAllDonations } from "@/lib/data/donations"
import { buildEntityAliasGroups } from "@/lib/data/donor-canonicalization"

export const revalidate = 3600

export async function GET() {
  try {
    const donations = await fetchAllDonations()

    // Build unified groups using donation data
    const groups = buildEntityAliasGroups(
      donations.map((d) => ({
        rawDonorName: d.rawDonorName,
        donorId: d.donorId,
        donorNameEn: d.donorNameEn,
        donorNameHe: d.donorNameHe,
        donorCountry: d.donorCountry,
        donorType: d.donorType,
        donorParentId: d.donorParentId,
        amountILS: d.amountILS,
        recipientOrgNumber: d.recipientOrgNumber,
      }))
    )

    // Compute "before vs after" impact stats
    const totalUniqueRawNames = new Set(donations.map((d) => d.rawDonorName)).size
    const totalCanonicalEntities = groups.length
    const entitiesWithMultipleAliases = groups.filter((g) => g.aliases.length > 1)
    const totalAliasesUnified = entitiesWithMultipleAliases.reduce(
      (sum, g) => sum + g.aliases.length,
      0
    )

    return NextResponse.json(
      {
        groups,
        impact: {
          totalUniqueRawNames,
          totalCanonicalEntities,
          entitiesWithMultipleAliases: entitiesWithMultipleAliases.length,
          totalAliasesUnified,
          reductionPercent:
            totalUniqueRawNames > 0
              ? Math.round(
                  ((totalUniqueRawNames - totalCanonicalEntities) /
                    totalUniqueRawNames) *
                    100
                )
              : 0,
        },
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
